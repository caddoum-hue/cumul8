import { describe, it, expect, beforeAll, beforeEach } from "vitest";
import { admin, key, newCard, newEstablishment, newUser, rpc, rpcError, sql } from "./helpers";
import { sha256Hex, walletScanToken, newSerial } from "@/lib/wallet/tokens";

const SECRET = "s".repeat(48);
type U = Awaited<ReturnType<typeof newUser>>;

async function card(est: { id: string; slug: string }, owner: U, wallet = true) {
  const c = await newCard(est.slug);
  if (wallet) {
    const serial = newSerial();
    await rpc(admin, "wallet_ensure_pass", { p_access_secret: c.access_secret, p_platform: "google", p_serial: serial, p_scan_hash: sha256Hex(walletScanToken(SECRET, serial)) });
  }
  const l = await rpc<any>(owner.client, "staff_lookup", { p_est: est.id, p_scan_token: c.scan });
  return { ...c, id: l.card_id as string };
}
const stamp = (o: U, est: string, c: string) => rpc(o.client, "staff_add_stamp", { p_est: est, p_card_id: c, p_idempotency_key: key() });
const parisDay = (offset: number) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(new Date(Date.now() + offset * 86_400_000));

describe("Lot P1 : aujourd'hui, clients, messages programmés", () => {
  let owner: U;
  let other: U;
  beforeAll(async () => { other = await newUser("p1-other"); });
  beforeEach(async () => { owner = await newUser("p1-owner"); });

  it("aujourd'hui : passages du jour, jour habituel, actions", async () => {
    const est = await newEstablishment(owner.client, { threshold: 4, cooldown: 0 });
    const a = await card(est, owner);
    const b = await card(est, owner, false);
    for (let i = 0; i < 3; i++) await stamp(owner, est.id, a.id);
    await stamp(owner, est.id, b.id);
    let t = await rpc<any>(owner.client, "owner_today", { p_est: est.id });
    expect(t).toMatchObject({ stamps: 4, new_cards: 2, weeks: 0, usual_so_far: null });
    expect(t.actions).toMatchObject({ proches_wallet: 1, wallet_total: 1, cards_total: 2 });
    // Activé il y a 3 semaines, 6 tampons il y a 7 jours (registre antidaté dans une transaction de test).
    await sql("update public.establishments set trial_started_at = now() - interval '21 days' where id=$1", [est.id]);
    for (let i = 0; i < 6; i++) await stamp(owner, est.id, b.id);
    await sql(`begin; alter table public.loyalty_events disable trigger loyalty_events_immutable;
      update public.loyalty_events set created_at = created_at - interval '7 days' where id in
        (select id from public.loyalty_events where card_id = '${b.id}' order by id desc limit 6);
      alter table public.loyalty_events enable trigger loyalty_events_immutable; commit;`);
    t = await rpc<any>(owner.client, "owner_today", { p_est: est.id });
    expect(t.weeks).toBe(3);
    expect(Number(t.usual_day)).toBe(2);
    expect(await rpcError(other.client, "owner_today", { p_est: est.id })).toMatch(/forbidden/);
  });

  it("clients : liste par groupe, pagination, fiche, rien pour un autre commerce", async () => {
    const est = await newEstablishment(owner.client, { threshold: 5, cooldown: 0 });
    const a = await card(est, owner);
    for (let i = 0; i < 4; i++) await stamp(owner, est.id, a.id);
    const b = await card(est, owner, false);
    await sql("update public.cards set created_at = now() - interval '60 days' where id=$1", [b.id]);
    const all = await rpc<any>(owner.client, "owner_clients", { p_est: est.id });
    expect(all.total).toBe(2);
    expect(all.groups).toMatchObject({ all: 2, nouveaux: 1, reguliers: 1, absents: 1, proches: 1 });
    expect(all.rows[0]).toMatchObject({ card_id: a.id, stamp_balance: 4, threshold: 5, visits_30d: 4, wallet: true });
    expect(all.rows[0].first_name).toBeNull(); // prénom jamais donné par ce client
    expect(JSON.stringify(all.rows)).not.toContain("birth");
    const abs = await rpc<any>(owner.client, "owner_clients", { p_est: est.id, p_group: "absents" });
    expect(abs.rows.map((r: any) => r.card_id)).toEqual([b.id]);
    expect((await rpc<any>(owner.client, "owner_clients", { p_est: est.id, p_offset: 1, p_limit: 1 })).rows).toHaveLength(1);
    const d = await rpc<any>(owner.client, "owner_client_detail", { p_est: est.id, p_card: a.id });
    expect(d.events).toHaveLength(4);
    expect(d.groups).toEqual(expect.arrayContaining(["nouveaux", "reguliers", "proches"]));
    expect(d.wallet).toEqual(["google"]);
    expect(await rpcError(other.client, "owner_clients", { p_est: est.id })).toMatch(/forbidden/);
    expect(await rpcError(other.client, "owner_client_detail", { p_est: est.id, p_card: a.id })).toMatch(/forbidden/);
    const est2 = await newEstablishment(owner.client, { threshold: 5, cooldown: 0 });
    expect(await rpcError(owner.client, "owner_client_detail", { p_est: est2.id, p_card: a.id })).toMatch(/not_found/);
    expect(await rpcError(owner.client, "owner_clients", { p_est: est.id, p_group: "vip" })).toMatch(/invalid_input/);
  });

  it("messages programmés : invisibles avant le jour J, partent le matin, annulables, quotas", async () => {
    const est = await newEstablishment(owner.client, { threshold: 5, cooldown: 0 });
    await rpc(owner.client, "owner_update_message_settings", { p_est: est.id, p_gift_enabled: false, p_gift_days: 7, p_gift_text: "abc",
      p_winback_enabled: false, p_winback_days: 30, p_winback_text: "abc", p_welcome_enabled: false, p_almost_enabled: false });
    const a = await card(est, owner);
    const serial = (await sql<any>("select serial from public.wallet_passes where card_id=$1", [a.id]))[0].serial;
    expect(await rpcError(owner.client, "owner_send_promo", { p_est: est.id, p_body: "Trop tôt", p_date: parisDay(0) })).toMatch(/invalid_input/);
    expect(await rpcError(owner.client, "owner_send_promo", { p_est: est.id, p_body: "Trop loin", p_date: parisDay(40) })).toMatch(/invalid_input/);
    const r = await rpc<any>(owner.client, "owner_send_promo", { p_est: est.id, p_body: "Soirée dégustation vendredi", p_date: parisDay(2) });
    expect(r.scheduled_for).toBeTruthy();
    expect((await rpc<any>(admin, "wallet_pass_data", { p_serial: serial })).message).toBeNull();
    let v = await rpc<any>(owner.client, "owner_wallet_messages", { p_est: est.id });
    expect(v.scheduled).toHaveLength(1);
    expect(v.promos).toHaveLength(0);
    // Une autre promo le même jour : refusée (moins de 24 h). Une promo maintenant reste possible.
    expect(await rpcError(owner.client, "owner_send_promo", { p_est: est.id, p_body: "Autre promo", p_date: parisDay(2) })).toBe("message_quota_scheduled");
    expect((await rpc<any>(owner.client, "owner_send_promo", { p_est: est.id, p_body: "Promo du jour" })).recipients).toBe(1);
    // Jour J : la tâche du matin la fait partir.
    await sql("update public.wallet_messages set scheduled_for = now() - interval '1 minute' where establishment_id=$1 and scheduled_for is not null", [est.id]);
    await sql("update public.wallet_passes set sync_pending=false where establishment_id=$1", [est.id]);
    expect(await rpc(admin, "wallet_release_scheduled")).toEqual({ sent: 1, skipped: 0 });
    expect((await rpc<any>(admin, "wallet_pass_data", { p_serial: serial })).message.body).toBe("Soirée dégustation vendredi");
    expect(await sql("select 1 from public.wallet_passes where card_id=$1 and sync_pending", [a.id])).toHaveLength(1);
    v = await rpc<any>(owner.client, "owner_wallet_messages", { p_est: est.id });
    expect(v.scheduled).toHaveLength(0);
    expect(v.promos[0]).toMatchObject({ body: "Soirée dégustation vendredi", recipients: 1, scheduled: true });
    expect(await rpc(admin, "wallet_release_scheduled")).toEqual({ sent: 0, skipped: 0 });
    // Annulation avant départ.
    await sql("delete from public.wallet_messages where establishment_id=$1", [est.id]);
    await rpc(owner.client, "owner_send_promo", { p_est: est.id, p_body: "À annuler", p_date: parisDay(5) });
    const id = (await rpc<any>(owner.client, "owner_wallet_messages", { p_est: est.id })).scheduled[0].id;
    expect(await rpcError(other.client, "owner_cancel_scheduled", { p_est: est.id, p_message: id })).toMatch(/forbidden/);
    await rpc(owner.client, "owner_cancel_scheduled", { p_est: est.id, p_message: id });
    expect((await rpc<any>(owner.client, "owner_wallet_messages", { p_est: est.id })).scheduled).toHaveLength(0);
    expect((await owner.client.rpc("wallet_release_scheduled")).error).not.toBeNull();
  });
});
