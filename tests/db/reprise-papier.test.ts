import { beforeEach, describe, expect, it } from "vitest";
import { admin, anon, key, newCard, newEstablishment, newUser, rpc, rpcError, sql } from "./helpers";

type U = Awaited<ReturnType<typeof newUser>>;

describe("Reprise d'une carte papier", () => {
  let owner: U, other: U;
  beforeEach(async () => { owner = await newUser("papier"); other = await newUser("papier-autre"); });

  const setup = async (o: { threshold?: number; cooldown?: number } = {}) => {
    const est = await newEstablishment(owner.client, { threshold: 8, cooldown: 0, ...o });
    const c = await newCard(est.slug);
    const card = await rpc<any>(owner.client, "staff_lookup", { p_est: est.id, p_scan_token: c.scan });
    const reprendre = (n: number | null, k: string = key(), who = owner.client) => ({ p: { p_est: est.id, p_card_id: card.card_id, p_count: n, p_idempotency_key: k }, who });
    const ok = (n: number, k?: string) => { const r = reprendre(n, k); return rpc<any>(r.who, "staff_import_paper", r.p); };
    const ko = (n: number | null, k?: string, who?: U["client"]) => { const r = reprendre(n, k, who); return rpcError(r.who, "staff_import_paper", r.p); };
    const tampon = () => rpc<any>(owner.client, "staff_add_stamp", { p_est: est.id, p_card_id: card.card_id, p_idempotency_key: key() });
    const annuler = (ev: number) => ({ p_est: est.id, p_event_id: ev, p_reason: "erreur de saisie", p_idempotency_key: key() });
    return { est, c, card, ok, ko, tampon, annuler };
  };

  it("reprend les tampons une seule fois, sans bloquer le tampon du jour ni compter comme un passage", async () => {
    const { est, card, ok, ko, tampon } = await setup({ cooldown: 3600 });
    expect(card.can_import_paper).toBe(true);
    const k = key();
    expect(await ok(6, k)).toMatchObject({ stamp_balance: 6, replayed: false, reward_earned: false, can_import_paper: false, last_stamp_at: null });
    expect(await ok(6, k)).toMatchObject({ stamp_balance: 6, replayed: true });
    expect(await ko(5, k)).toMatch(/invalid_input/);
    expect(await ko(2)).toMatch(/paper_already_imported/);
    expect(await tampon()).toMatchObject({ stamp_balance: 7 });
    const home = await rpc<any>(owner.client, "owner_home", { p_est: est.id });
    expect(home.passages).toBe(1);
    const fiche = await rpc<any>(owner.client, "owner_client_detail", { p_est: est.id, p_card: card.card_id });
    expect(fiche.events[1]).toMatchObject({ kind: "paper_import", delta: 6 });
  });

  it("deux reprises simultanées : une seule passe", async () => {
    const { card, ok } = await setup();
    const r = await Promise.allSettled([ok(3), ok(3)]);
    expect(r.filter((x) => x.status === "fulfilled")).toHaveLength(1);
    const [row] = await sql<{ stamp_balance: number }>("select stamp_balance from public.cards where id=$1", [card.card_id]);
    expect(row.stamp_balance).toBe(3);
  });

  it("refuse les nombres hors limites, les autres commerces, le réglage coupé et l'essai terminé", async () => {
    const { est, ko, c } = await setup();
    for (const n of [0, -1, 8, null]) expect(await ko(n)).toMatch(/invalid_input/);
    expect(await ko(3, key(), other.client)).toMatch(/forbidden/);
    expect(await ko(3, key(), anon())).toMatch(/permission denied|not_authenticated/);
    expect(await rpcError(other.client, "owner_set_paper_import", { p_est: est.id, p_enabled: false })).toMatch(/forbidden/);
    await rpc(owner.client, "owner_set_paper_import", { p_est: est.id, p_enabled: false });
    expect(await rpc<any>(owner.client, "staff_lookup", { p_est: est.id, p_scan_token: c.scan })).toMatchObject({ can_import_paper: false });
    expect(await ko(3)).toMatch(/paper_import_disabled/);
    await rpc(owner.client, "owner_set_paper_import", { p_est: est.id, p_enabled: true });
    await sql("update public.establishments set trial_ends_at = now() - interval '1 day' where id=$1", [est.id]);
    expect(await ko(3)).toMatch(/establishment_inactive/);
  });

  it("débloque un cadeau avec les tampons déjà présents, puis l'annulation remet tout en ordre", async () => {
    const { ok, tampon, annuler } = await setup();
    for (let i = 0; i < 5; i++) await tampon();
    const r = await ok(6);
    expect(r).toMatchObject({ stamp_balance: 3, reward_earned: true });
    expect(await rpcError(other.client, "owner_reverse_paper_import", annuler(r.event_id))).toMatch(/forbidden/);
    // L'annulation d'un simple tampon ne s'applique pas à une reprise.
    expect(await rpcError(owner.client, "owner_reverse_stamp", annuler(r.event_id))).toMatch(/not_found/);
    const a = await rpc<any>(owner.client, "owner_reverse_paper_import", annuler(r.event_id));
    expect(a).toMatchObject({ stamp_balance: 5, rewards_available: [], can_import_paper: true });
    expect(await rpcError(owner.client, "owner_reverse_paper_import", annuler(r.event_id))).toMatch(/already_reversed/);
    expect(await ok(2)).toMatchObject({ stamp_balance: 7 });
  });

  it("refuse l'annulation si le cadeau débloqué a déjà été remis", async () => {
    const { est, ok, tampon, annuler } = await setup({ threshold: 4 });
    const r = await ok(3);
    const s = await tampon();
    await rpc(owner.client, "staff_redeem_reward", { p_est: est.id, p_reward_id: s.rewards_available[0].id, p_idempotency_key: key() });
    expect(await rpcError(owner.client, "owner_reverse_paper_import", annuler(r.event_id))).toMatch(/reward_already_used/);
  });

  it("pas de notification « plus qu'un tampon » pour une reprise, mais toujours pour un vrai tampon", async () => {
    const { c, card, ok, tampon, annuler } = await setup();
    await rpc(admin, "wallet_ensure_pass", { p_access_secret: c.access_secret, p_platform: "apple", p_serial: `serie-${key()}`, p_scan_hash: key().replace(/-/g, "").repeat(2) });
    const presque = async () => (await sql("select 1 from public.wallet_messages where card_id=$1 and kind='presque'", [card.card_id])).length;
    const r = await ok(7);
    expect(await presque()).toBe(0);
    await rpc(owner.client, "owner_reverse_paper_import", annuler(r.event_id));
    await ok(6);
    await tampon();
    expect(await presque()).toBe(1);
  });

  it("tablette du comptoir : reprise attribuée à l'employé", async () => {
    const { est, card } = await setup();
    await rpc(owner.client, "owner_counter_staff_add", { p_est: est.id, p_label: "Léa", p_pin: "2580" });
    const { code } = await rpc<{ code: string }>(owner.client, "owner_counter_pairing", { p_est: est.id });
    const { token } = await rpc<{ token: string }>(anon(), "counter_pair", { p_code: code });
    const args = { p_token: token, p_card_id: card.card_id, p_count: 4, p_idempotency_key: key() };
    expect(await rpc(anon(), "counter_import_paper", { ...args, p_pin: "0000" })).toEqual({ error: "counter_pin_invalid" });
    expect(await rpc<any>(anon(), "counter_import_paper", { ...args, p_pin: "2580" })).toMatchObject({ stamp_balance: 4, staff_label: "Léa" });
    const fiche = await rpc<any>(owner.client, "owner_client_detail", { p_est: est.id, p_card: card.card_id });
    expect(fiche.events[0]).toMatchObject({ kind: "paper_import", by: "Léa" });
  });
});
