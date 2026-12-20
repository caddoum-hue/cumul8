import { describe, it, expect, beforeAll } from "vitest";
import { admin, anon, key, newCard, newEstablishment, newUser, rpc, rpcError, sql } from "./helpers";
import { sha256Hex, walletScanToken, newSerial } from "@/lib/wallet/tokens";

const SECRET = "s".repeat(48);

async function addPass(access: string, platform: "apple" | "google") {
  const serial = newSerial();
  const out = await rpc<{ serial: string }>(admin, "wallet_ensure_pass", {
    p_access_secret: access, p_platform: platform, p_serial: serial, p_scan_hash: sha256Hex(walletScanToken(SECRET, serial)),
  });
  return { serial: out.serial, token: walletScanToken(SECRET, out.serial) };
}

async function cardWithPass(est: { id: string; slug: string }, owner: Awaited<ReturnType<typeof newUser>>, platform: "apple" | "google" = "google") {
  const card = await newCard(est.slug);
  const p = await addPass(card.access_secret, platform);
  const found = await rpc<any>(owner.client, "staff_lookup", { p_est: est.id, p_scan_token: p.token });
  return { ...card, ...p, cardId: found.card_id as string };
}

const clearPending = (est: string) => sql("update public.wallet_passes set sync_pending=false where establishment_id=$1", [est]);
const pendingSerials = async (est: string) =>
  (await sql<{ serial: string }>("select serial from public.wallet_passes where establishment_id=$1 and sync_pending", [est])).map((r) => r.serial);

describe("Messages du commerçant via le Wallet", () => {
  let owner: Awaited<ReturnType<typeof newUser>>;
  let other: Awaited<ReturnType<typeof newUser>>;
  let est: { id: string; slug: string };

  beforeAll(async () => {
    owner = await newUser("m-owner");
    other = await newUser("m-other");
    est = await newEstablishment(owner.client, { threshold: 3, cooldown: 0 });
  });

  it("tables et fonctions fermées aux visiteurs, aux autres commerces et au service seulement pour l'automate", async () => {
    for (const t of ["wallet_messages", "wallet_message_settings"]) {
      for (const client of [anon(), owner.client]) {
        const { data, error } = await client.from(t).select("*").limit(1);
        expect(error !== null || (data ?? []).length === 0, t).toBe(true);
      }
    }
    expect((await anon().rpc("owner_send_promo", { p_est: est.id, p_body: "Bonjour à tous" })).error).not.toBeNull();
    expect(await rpcError(other.client, "owner_send_promo", { p_est: est.id, p_body: "Bonjour à tous" })).toMatch(/forbidden/);
    expect(await rpcError(other.client, "owner_wallet_messages", { p_est: est.id })).toMatch(/forbidden/);
    expect((await owner.client.rpc("wallet_run_automations", {})).error).not.toBeNull();
  });

  it("promo : refusée sans client joignable, puis envoyée aux seules cartes ajoutées à un Wallet", async () => {
    const e2 = await newEstablishment(owner.client, { threshold: 3, cooldown: 0 });
    expect(await rpcError(owner.client, "owner_send_promo", { p_est: e2.id, p_body: "Promo du jour" })).toBe("no_wallet_recipients");
    await newCard(e2.slug); // carte sans Wallet : pas destinataire
    const a = await cardWithPass(e2, owner, "apple");
    const g = await cardWithPass(e2, owner, "google");
    await addPass(g.access_secret, "apple"); // même client sur deux Wallets : compté une fois
    await clearPending(e2.id);
    const r = await rpc<any>(owner.client, "owner_send_promo", { p_est: e2.id, p_body: "  Aujourd'hui   -20 % sur les cafés  " });
    expect(r.recipients).toBe(2);
    expect((await pendingSerials(e2.id)).sort()).toHaveLength(3);
    const d = await rpc<any>(admin, "wallet_pass_data", { p_serial: a.serial });
    expect(d.message).toMatchObject({ kind: "promo", body: "Aujourd'hui -20 % sur les cafés" });
    // Un pass ajouté après l'envoi ne reçoit pas l'ancienne promo.
    const late = await cardWithPass(e2, owner, "google");
    expect((await rpc<any>(admin, "wallet_pass_data", { p_serial: late.serial })).message).toBeNull();
    const view = await rpc<any>(owner.client, "owner_wallet_messages", { p_est: e2.id });
    expect(view.recipients).toBe(3);
    expect(view.promos[0]).toMatchObject({ body: "Aujourd'hui -20 % sur les cafés", recipients: 2 });
  });

  it("anti-spam : 1 promo par 24 h, 3 par 7 jours, pas deux fois le même texte", async () => {
    const e3 = await newEstablishment(owner.client, { threshold: 3, cooldown: 0 });
    await cardWithPass(e3, owner);
    await rpc(owner.client, "owner_send_promo", { p_est: e3.id, p_body: "Message numéro un" });
    const q = await rpc<any>(owner.client, "owner_send_promo", { p_est: e3.id, p_body: "Message numéro deux" });
    expect(q.error).toBe("message_quota");
    expect(new Date(q.next_at).getTime()).toBeGreaterThan(Date.now() + 23 * 3600_000);
    await sql("update public.wallet_messages set created_at = now() - interval '2 days' where establishment_id=$1", [e3.id]);
    expect((await rpc<any>(owner.client, "owner_send_promo", { p_est: e3.id, p_body: "message NUMÉRO un" })).error).toBe("message_duplicate");
    await rpc(owner.client, "owner_send_promo", { p_est: e3.id, p_body: "Message numéro deux" });
    await sql("update public.wallet_messages set created_at = now() - interval '25 hours' where establishment_id=$1 and created_at > now() - interval '1 day'", [e3.id]);
    await rpc(owner.client, "owner_send_promo", { p_est: e3.id, p_body: "Message numéro trois" });
    await sql("update public.wallet_messages set created_at = now() - interval '25 hours' where establishment_id=$1 and created_at > now() - interval '1 day'", [e3.id]);
    expect((await rpc<any>(owner.client, "owner_send_promo", { p_est: e3.id, p_body: "Message numéro quatre" })).error).toBe("message_quota");
    expect(await rpcError(owner.client, "owner_send_promo", { p_est: e3.id, p_body: "x".repeat(141) })).toMatch(/invalid_input/);
  });

  it("réglages : valeurs par défaut, enregistrement et bornes", async () => {
    const v = await rpc<any>(owner.client, "owner_wallet_messages", { p_est: est.id });
    expect(v.settings).toMatchObject({ gift_enabled: true, gift_days: 7, winback_enabled: false, winback_days: 30 });
    await rpc(owner.client, "owner_update_message_settings", {
      p_est: est.id, p_gift_enabled: true, p_gift_days: 5, p_gift_text: "Votre {cadeau} vous attend !",
      p_winback_enabled: true, p_winback_days: 20, p_winback_text: "Vous nous manquez, plus que {reste} tampons !",
      // Relances bienvenue et « plus qu'un tampon » testées à part (relances.test.ts).
      p_welcome_enabled: false, p_almost_enabled: false,
    });
    expect((await rpc<any>(owner.client, "owner_wallet_messages", { p_est: est.id })).settings).toMatchObject({ gift_days: 5, winback_enabled: true, winback_days: 20 });
    expect(await rpcError(owner.client, "owner_update_message_settings", {
      p_est: est.id, p_gift_enabled: true, p_gift_days: 1, p_gift_text: "abc", p_winback_enabled: true, p_winback_days: 20, p_winback_text: "abc",
    })).toMatch(/invalid_input/);
    expect(await rpcError(other.client, "owner_update_message_settings", {
      p_est: est.id, p_gift_enabled: false, p_gift_days: 5, p_gift_text: "abc", p_winback_enabled: false, p_winback_days: 20, p_winback_text: "abc",
    })).toMatch(/forbidden/);
  });

  it("automate : rappel cadeau une seule fois, relance une fois par absence, pause de 3 jours, cartes sans Wallet ignorées", async () => {
    // Réglages du test précédent : cadeau après 5 jours, relance après 20 jours.
    const gift = await cardWithPass(est, owner);
    for (let i = 0; i < 3; i++) await rpc(owner.client, "staff_add_stamp", { p_est: est.id, p_card_id: gift.cardId, p_idempotency_key: key() });
    const absent = await cardWithPass(est, owner, "apple");
    await rpc(owner.client, "staff_add_stamp", { p_est: est.id, p_card_id: absent.cardId, p_idempotency_key: key() });
    const noWallet = await newCard(est.slug);
    const nw = await rpc<any>(owner.client, "staff_lookup", { p_est: est.id, p_scan_token: noWallet.scan });
    await rpc(owner.client, "staff_add_stamp", { p_est: est.id, p_card_id: nw.card_id, p_idempotency_key: key() });

    // Rien tant que les délais ne sont pas écoulés.
    let r = await rpc<any>(admin, "wallet_run_automations", {});
    expect(await sql("select 1 from public.wallet_messages where card_id = any($1)", [[gift.cardId, absent.cardId, nw.card_id]])).toHaveLength(0);

    await sql("update public.rewards set created_at = now() - interval '6 days' where card_id=$1", [gift.cardId]);
    await sql("update public.cards set last_stamp_at = now() - interval '21 days', created_at = now() - interval '40 days' where id = any($1)", [[absent.cardId, nw.card_id]]);
    await clearPending(est.id);
    r = await rpc<any>(admin, "wallet_run_automations", {});
    expect(r.cadeau).toBeGreaterThanOrEqual(1);
    expect(r.relance).toBeGreaterThanOrEqual(1);
    const g = await rpc<any>(admin, "wallet_pass_data", { p_serial: gift.serial });
    expect(g.message).toMatchObject({ kind: "cadeau", body: "Votre un café offert vous attend !" });
    const a = await rpc<any>(admin, "wallet_pass_data", { p_serial: absent.serial });
    expect(a.message).toMatchObject({ kind: "relance", body: "Vous nous manquez, plus que 2 tampons !" });
    expect(await sql("select 1 from public.wallet_messages where card_id=$1", [nw.card_id])).toHaveLength(0);
    expect((await pendingSerials(est.id)).sort()).toEqual([gift.serial, absent.serial].sort());

    // Relancer l'automate le même jour ou plus tard : pas de doublon.
    await sql("update public.wallet_messages set created_at = now() - interval '4 days' where card_id = any($1)", [[gift.cardId, absent.cardId]]);
    await rpc(admin, "wallet_run_automations", {});
    expect(await sql("select 1 from public.wallet_messages where card_id = any($1)", [[gift.cardId, absent.cardId]])).toHaveLength(2);

    // Le client revient puis s'absente à nouveau : nouvelle relance, texte identique daté pour qu'Apple notifie.
    await rpc(owner.client, "staff_add_stamp", { p_est: est.id, p_card_id: absent.cardId, p_idempotency_key: key() });
    await rpc(owner.client, "staff_add_stamp", { p_est: est.id, p_card_id: absent.cardId, p_idempotency_key: key() });
    await rpc(owner.client, "staff_add_stamp", { p_est: est.id, p_card_id: absent.cardId, p_idempotency_key: key() });
    await sql("update public.cards set last_stamp_at = now() - interval '25 days' where id=$1", [absent.cardId]);
    await sql("update public.wallet_messages set created_at = now() - interval '26 days' where card_id=$1", [absent.cardId]);
    await sql("update public.rewards set status='cancelled', cancelled_at=now() where card_id=$1", [absent.cardId]);
    await sql("update public.cards set stamp_balance = 1 where id=$1", [absent.cardId]);
    await rpc(admin, "wallet_run_automations", {});
    const msgs = await sql<any>("select body from public.wallet_messages where card_id=$1 and kind='relance' order by created_at", [absent.cardId]);
    expect(msgs).toHaveLength(2);
    expect(msgs[1].body).toMatch(/^Vous nous manquez, plus que 2 tampons ! \(\d\d\/\d\d\)$/);

    // Établissement en fin d'essai : plus rien d'automatique.
    const quiet = await cardWithPass(est, owner);
    await sql("update public.cards set last_stamp_at = now() - interval '30 days' where id=$1", [quiet.cardId]);
    await sql("update public.establishments set trial_ends_at = now() - interval '1 day' where id=$1", [est.id]);
    await rpc(admin, "wallet_run_automations", {});
    expect(await sql("select 1 from public.wallet_messages where card_id=$1", [quiet.cardId])).toHaveLength(0);
    await sql("update public.establishments set trial_ends_at = now() + interval '20 days' where id=$1", [est.id]);
  });

  it("Google : le message transmis est mémorisé pour ne notifier qu'une fois", async () => {
    const c = await cardWithPass(est, owner);
    await sql("update public.wallet_message_settings set gift_enabled=false, winback_enabled=false where establishment_id=$1", [est.id]);
    await sql("delete from public.wallet_messages where establishment_id=$1 and kind='promo'", [est.id]);
    await rpc(owner.client, "owner_send_promo", { p_est: est.id, p_body: "Fermé lundi, ouvert dimanche" });
    const [p] = await rpc<any[]>(admin, "wallet_pending", { p_card: c.cardId });
    expect(p.notified_message_id).toBeNull();
    const d = await rpc<any>(admin, "wallet_pass_data", { p_serial: c.serial });
    await rpc(admin, "wallet_sync_result", { p_serial: c.serial, p_seen: p.updated_at, p_ok: true, p_error: null, p_message: d.message.id });
    await rpc(owner.client, "staff_add_stamp", { p_est: est.id, p_card_id: c.cardId, p_idempotency_key: key() });
    const [p2] = await rpc<any[]>(admin, "wallet_pending", { p_card: c.cardId });
    expect(p2.notified_message_id).toBe(d.message.id);
  });
});
