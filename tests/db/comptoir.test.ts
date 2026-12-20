import { describe, it, expect, beforeEach } from "vitest";
import { anon, key, newCard, newEstablishment, newUser, rpc, rpcError, sql } from "./helpers";

type U = Awaited<ReturnType<typeof newUser>>;

async function pairedDevice(owner: U, estId: string) {
  const { code } = await rpc<{ code: string }>(owner.client, "owner_counter_pairing", { p_est: estId, p_label: "Caisse" });
  expect(code).toMatch(/^[A-Z2-9]{4}-[A-Z2-9]{4}$/);
  const r = await rpc<{ token: string }>(anon(), "counter_pair", { p_code: code.toLowerCase() });
  return { token: r.token, code };
}

describe("Mode comptoir", () => {
  let owner: U;
  let other: U;
  beforeEach(async () => { owner = await newUser("cpt-owner"); other = await newUser("cpt-other"); });

  it("appairage à usage unique, tampon et cadeau attribués à l'employé, sans dérogation", async () => {
    const est = await newEstablishment(owner.client, { threshold: 2, cooldown: 0 });
    await rpc(owner.client, "owner_counter_staff_add", { p_est: est.id, p_label: "Léa", p_pin: "2580" });
    expect(await rpcError(owner.client, "owner_counter_staff_add", { p_est: est.id, p_label: "Tom", p_pin: "2580" })).toMatch(/counter_pin_taken/);
    expect(await rpcError(other.client, "owner_counter_staff_add", { p_est: est.id, p_label: "X", p_pin: "1111" })).toMatch(/forbidden/);
    const { token, code } = await pairedDevice(owner, est.id);
    // Le code ne sert qu'une fois.
    expect(await rpc(anon(), "counter_pair", { p_code: code })).toMatchObject({ error: "counter_pairing_invalid" });

    const a = anon();
    expect(await rpc(a, "counter_session", { p_token: token })).toMatchObject({ est_id: est.id, device_label: "Caisse", staff_count: 1 });
    expect(await rpc(a, "counter_check_pin", { p_token: token, p_pin: "2580" })).toEqual({ staff_label: "Léa" });

    const c = await newCard(est.slug);
    const l = await rpc<any>(a, "counter_lookup", { p_token: token, p_pin: "2580", p_scan_token: c.scan });
    const k = key();
    const s1 = await rpc<any>(a, "counter_add_stamp", { p_token: token, p_pin: "2580", p_card_id: l.card_id, p_idempotency_key: k });
    expect(s1).toMatchObject({ stamp_balance: 1, replayed: false, staff_label: "Léa" });
    // Rejeu idempotent : pas de second tampon.
    expect(await rpc<any>(a, "counter_add_stamp", { p_token: token, p_pin: "2580", p_card_id: l.card_id, p_idempotency_key: k })).toMatchObject({ stamp_balance: 1, replayed: true });
    const s2 = await rpc<any>(a, "counter_add_stamp", { p_token: token, p_pin: "2580", p_card_id: l.card_id, p_idempotency_key: key() });
    expect(s2.reward_earned).toBe(true);
    const rd = await rpc<any>(a, "counter_redeem_reward", { p_token: token, p_pin: "2580", p_reward_id: s2.rewards_available[0].id, p_idempotency_key: key() });
    expect(rd).toMatchObject({ staff_label: "Léa" });
    expect(rd).not.toHaveProperty("event_id");

    const st = await rpc<any>(owner.client, "owner_counter_state", { p_est: est.id });
    expect(st.staff[0]).toMatchObject({ label: "Léa", stamps_30d: 2, rewards_30d: 1 });
    expect(st.devices).toHaveLength(1);
    const fiche = await rpc<any>(owner.client, "owner_client_detail", { p_est: est.id, p_card: l.card_id });
    expect(fiche.events.every((e: any) => e.by === "Léa")).toBe(true);
    // Auteur dans le registre = le gérant qui a relié la tablette.
    const [ev] = await sql<{ actor_user_id: string }>("select actor_user_id from public.loyalty_events where card_id=$1 limit 1", [l.card_id]);
    expect(ev.actor_user_id).toBe(owner.id);

    // Délai entre deux tampons : jamais de dérogation depuis la tablette.
    await sql("update public.establishments set scan_cooldown_seconds = 3600 where id=$1", [est.id]);
    expect(await rpcError(a, "counter_add_stamp", { p_token: token, p_pin: "2580", p_card_id: l.card_id, p_idempotency_key: key() })).toMatch(/cooldown/);
  });

  it("code faux compté, blocage après 5 essais, tablette déliée et employé retiré", async () => {
    const est = await newEstablishment(owner.client, { threshold: 5, cooldown: 0 });
    const staffId = await rpc<string>(owner.client, "owner_counter_staff_add", { p_est: est.id, p_label: "Sam", p_pin: "7391" });
    const { token } = await pairedDevice(owner, est.id);
    const a = anon();
    const c = await newCard(est.slug);
    // Sans bon code : rien (ni recherche de carte ni tampon).
    expect(await rpc(a, "counter_lookup", { p_token: token, p_pin: "0000", p_scan_token: c.scan })).toEqual({ error: "counter_pin_invalid" });
    for (let i = 0; i < 4; i++) expect(await rpc(a, "counter_check_pin", { p_token: token, p_pin: "1000" })).toEqual({ error: "counter_pin_invalid" });
    expect(await rpcError(a, "counter_check_pin", { p_token: token, p_pin: "7391" })).toMatch(/counter_locked/);
    await sql("delete from private.rate_limits where bucket like 'counter_pin_fail:%'");
    expect(await rpc(a, "counter_check_pin", { p_token: token, p_pin: "7391" })).toEqual({ staff_label: "Sam" });

    // Employé retiré : son code ne marche plus.
    await rpc(owner.client, "owner_counter_staff_remove", { p_est: est.id, p_staff: staffId });
    expect(await rpc(a, "counter_check_pin", { p_token: token, p_pin: "7391" })).toEqual({ error: "counter_pin_invalid" });

    // Tablette déliée par le gérant : plus rien ne passe.
    await rpc(owner.client, "owner_counter_staff_add", { p_est: est.id, p_label: "Sam", p_pin: "7391" });
    const st = await rpc<any>(owner.client, "owner_counter_state", { p_est: est.id });
    await rpc(owner.client, "owner_counter_device_revoke", { p_est: est.id, p_device: st.devices[0].id });
    expect(await rpcError(a, "counter_check_pin", { p_token: token, p_pin: "7391" })).toMatch(/counter_device_revoked/);
    expect(await rpcError(a, "counter_session", { p_token: "x".repeat(43) })).toMatch(/counter_device_revoked/);

    // La tablette se délie elle-même.
    const t2 = (await pairedDevice(owner, est.id)).token;
    await rpc(a, "counter_unpair", { p_token: t2 });
    expect(await rpcError(a, "counter_session", { p_token: t2 })).toMatch(/counter_device_revoked/);
  });

  it("tables fermées en lecture directe, appareil d'un autre commerce sans effet", async () => {
    const est = await newEstablishment(owner.client, { threshold: 5, cooldown: 0 });
    const est2 = await newEstablishment(other.client, { threshold: 5, cooldown: 0 });
    await rpc(owner.client, "owner_counter_staff_add", { p_est: est.id, p_label: "Léa", p_pin: "2580" });
    const { token } = await pairedDevice(owner, est.id);
    const c2 = await newCard(est2.slug);
    expect(await rpcError(anon(), "counter_lookup", { p_token: token, p_pin: "2580", p_scan_token: c2.scan })).toMatch(/card_not_found/);
    for (const t of ["counter_staff", "counter_devices", "counter_pairings", "counter_actions"]) {
      const { data, error } = await owner.client.from(t).select("*");
      expect(error ?? (data ?? []).length === 0).toBeTruthy();
    }
    expect(await rpcError(owner.client, "owner_counter_staff_add", { p_est: est.id, p_label: "Z", p_pin: "12a4" })).toMatch(/invalid_input/);
  });
});
