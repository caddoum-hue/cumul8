import { describe, it, expect, beforeAll, beforeEach } from "vitest";
import { admin, anon, key, newCard, newEstablishment, newUser, rpc, rpcError, sql } from "./helpers";
import { sha256Hex, walletScanToken, newSerial } from "@/lib/wallet/tokens";

const SECRET = "s".repeat(48);

async function cardWithPass(est: { id: string; slug: string }, owner: Awaited<ReturnType<typeof newUser>>, platform: "apple" | "google" = "google") {
  const card = await newCard(est.slug);
  const serial = newSerial();
  const out = await rpc<{ serial: string }>(admin, "wallet_ensure_pass", {
    p_access_secret: card.access_secret, p_platform: platform, p_serial: serial, p_scan_hash: sha256Hex(walletScanToken(SECRET, serial)),
  });
  const found = await rpc<any>(owner.client, "staff_lookup", { p_est: est.id, p_scan_token: walletScanToken(SECRET, out.serial) });
  return { ...card, serial: out.serial, cardId: found.card_id as string };
}
const stamp = (owner: Awaited<ReturnType<typeof newUser>>, est: string, card: string) =>
  rpc<any>(owner.client, "staff_add_stamp", { p_est: est, p_card_id: card, p_idempotency_key: key() });
const messages = (card: string) => sql<any>("select kind, body from public.wallet_messages where card_id=$1 order by created_at", [card]);
const settings = (owner: Awaited<ReturnType<typeof newUser>>, est: string, extra: Record<string, unknown> = {}) =>
  rpc(owner.client, "owner_update_message_settings", {
    p_est: est, p_gift_enabled: false, p_gift_days: 7, p_gift_text: "Votre {cadeau} vous attend !",
    p_winback_enabled: false, p_winback_days: 30, p_winback_text: "Vous nous manquez !", ...extra,
  });

describe("Relances, groupes, suivi, avis Google et anniversaire", () => {
  let owner: Awaited<ReturnType<typeof newUser>>;
  let other: Awaited<ReturnType<typeof newUser>>;

  beforeAll(async () => { other = await newUser("r-other"); });
  // Un gérant par test : la création d'établissements est limitée par compte.
  beforeEach(async () => { owner = await newUser("r-owner"); });

  it("« plus qu'un tampon » : juste après le tampon, une fois par cycle, seulement avec un Wallet et si activé", async () => {
    const est = await newEstablishment(owner.client, { threshold: 4, cooldown: 0 });
    const c = await cardWithPass(est, owner, "apple");
    const noWallet = await newCard(est.slug);
    const nw = await rpc<any>(owner.client, "staff_lookup", { p_est: est.id, p_scan_token: noWallet.scan });
    for (let i = 0; i < 2; i++) { await stamp(owner, est.id, c.cardId); await stamp(owner, est.id, nw.card_id); }
    expect(await messages(c.cardId)).toHaveLength(0);
    await stamp(owner, est.id, c.cardId);
    await stamp(owner, est.id, nw.card_id);
    expect(await messages(c.cardId)).toEqual([{ kind: "presque", body: "Plus qu'un tampon avant votre cadeau : un café offert !" }]);
    expect(await messages(nw.card_id)).toHaveLength(0);
    expect((await rpc<any>(admin, "wallet_pass_data", { p_serial: c.serial })).message.kind).toBe("presque");
    // Cadeau gagné, puis désactivation : plus rien.
    await stamp(owner, est.id, c.cardId);
    await settings(owner, est.id, { p_almost_enabled: false });
    for (let i = 0; i < 3; i++) await stamp(owner, est.id, c.cardId);
    expect(await messages(c.cardId)).toHaveLength(1);
  });

  it("bienvenue : envoyée par la tâche du matin, une seule fois, pas avant 10 minutes", async () => {
    const est = await newEstablishment(owner.client, { threshold: 8, cooldown: 0 });
    const c = await cardWithPass(est, owner);
    await rpc(admin, "wallet_run_automations", {});
    expect(await messages(c.cardId)).toHaveLength(0);
    await sql("update public.wallet_passes set created_at = now() - interval '1 hour' where card_id=$1", [c.cardId]);
    const r = await rpc<any>(admin, "wallet_run_automations", {});
    expect(r.bienvenue).toBeGreaterThanOrEqual(1);
    const [m] = await messages(c.cardId);
    expect(m.kind).toBe("bienvenue");
    expect(m.body).toMatch(/^Bienvenue chez .+ ! un café offert vous attend au bout de 8 tampons\.$/);
    await sql("update public.wallet_messages set created_at = now() - interval '5 days' where card_id=$1", [c.cardId]);
    await rpc(admin, "wallet_run_automations", {});
    expect(await messages(c.cardId)).toHaveLength(1);
  });

  it("promo ciblée : groupes comptés, destinataires figés, seuls eux voient et reçoivent le message", async () => {
    const est = await newEstablishment(owner.client, { threshold: 5, cooldown: 0 });
    await settings(owner, est.id, { p_almost_enabled: false, p_welcome_enabled: false });
    const near = await cardWithPass(est, owner);
    for (let i = 0; i < 3; i++) await stamp(owner, est.id, near.cardId);
    const fresh = await cardWithPass(est, owner);
    const absent = await cardWithPass(est, owner, "apple");
    await sql("update public.cards set created_at = now() - interval '60 days', last_stamp_at = now() - interval '45 days' where id=$1", [absent.cardId]);
    const v = await rpc<any>(owner.client, "owner_wallet_messages", { p_est: est.id });
    expect(v.groups).toMatchObject({ all: 3, nouveaux: 2, reguliers: 1, absents: 1, proches: 1, cadeau: 0 });
    expect(await rpcError(owner.client, "owner_send_promo", { p_est: est.id, p_body: "Un cadeau vous attend", p_audience: "cadeau" })).toBe("no_group_recipients");
    expect(await rpcError(owner.client, "owner_send_promo", { p_est: est.id, p_body: "Test", p_audience: "vip" })).toMatch(/invalid_input/);
    await sql("update public.wallet_passes set sync_pending=false where establishment_id=$1", [est.id]);
    const r = await rpc<any>(owner.client, "owner_send_promo", { p_est: est.id, p_body: "Vous nous manquez, café offert cette semaine", p_audience: "absents" });
    expect(r.recipients).toBe(1);
    const pending = await sql<any>("select card_id from public.wallet_passes where establishment_id=$1 and sync_pending", [est.id]);
    expect(pending.map((p) => p.card_id)).toEqual([absent.cardId]);
    expect((await rpc<any>(admin, "wallet_pass_data", { p_serial: absent.serial })).message.body).toBe("Vous nous manquez, café offert cette semaine");
    expect((await rpc<any>(admin, "wallet_pass_data", { p_serial: fresh.serial })).message).toBeNull();
    expect(await rpcError(other.client, "owner_send_promo", { p_est: est.id, p_body: "Intrus", p_audience: "all" })).toMatch(/forbidden/);
  });

  it("suivi : clients revenus dans les 7 jours après un message", async () => {
    const est = await newEstablishment(owner.client, { threshold: 10, cooldown: 0 });
    await settings(owner, est.id, { p_almost_enabled: false, p_welcome_enabled: false });
    const a = await cardWithPass(est, owner);
    const b = await cardWithPass(est, owner);
    await sql("update public.wallet_passes set created_at = now() - interval '1 day' where establishment_id=$1", [est.id]);
    await rpc(owner.client, "owner_send_promo", { p_est: est.id, p_body: "Nouveau : le chai latte est là" });
    await stamp(owner, est.id, a.cardId);
    let v = await rpc<any>(owner.client, "owner_wallet_messages", { p_est: est.id });
    expect(v.promos[0]).toMatchObject({ recipients: 2, returned: 1, window_done: false, audience: "all" });
    // Message automatique vieux de 10 jours, client revenu 2 jours après (registre antidaté dans une transaction de test).
    await sql(`insert into public.wallet_messages (establishment_id, card_id, kind, body, recipients, created_at)
               values ($1, $2, 'relance', 'Revenez !', 1, now() - interval '10 days')`, [est.id, b.cardId]);
    await stamp(owner, est.id, b.cardId);
    await sql(`begin; alter table public.loyalty_events disable trigger loyalty_events_immutable;
               update public.loyalty_events set created_at = now() - interval '8 days' where card_id = '${b.cardId}';
               alter table public.loyalty_events enable trigger loyalty_events_immutable; commit;`);
    v = await rpc<any>(owner.client, "owner_wallet_messages", { p_est: est.id });
    expect(v.impact_auto).toEqual({ sent: 1, returned: 1 });
  });

  it("avis Google : lien Google seulement, visible sur la carte et le pass, retiré si vide", async () => {
    const est = await newEstablishment(owner.client, { threshold: 5, cooldown: 0 });
    const c = await cardWithPass(est, owner);
    expect(await rpcError(owner.client, "owner_set_review_url", { p_est: est.id, p_url: "https://evil.example/review" })).toMatch(/invalid_input/);
    expect(await rpcError(owner.client, "owner_set_review_url", { p_est: est.id, p_url: "javascript:alert(1)" })).toMatch(/invalid_input/);
    expect(await rpcError(other.client, "owner_set_review_url", { p_est: est.id, p_url: "https://g.page/r/abc/review" })).toMatch(/forbidden/);
    await sql("update public.wallet_passes set sync_pending=false where establishment_id=$1", [est.id]);
    await rpc(owner.client, "owner_set_review_url", { p_est: est.id, p_url: " https://g.page/r/CQx_ABC123/review " });
    expect((await rpc<any>(admin, "wallet_pass_data", { p_serial: c.serial })).establishment.review_url).toBe("https://g.page/r/CQx_ABC123/review");
    expect((await rpc<any>(anon(), "public_establishment", { p_slug: est.slug })).review_url).toBe("https://g.page/r/CQx_ABC123/review");
    expect(await sql("select 1 from public.wallet_passes where card_id=$1 and sync_pending", [c.cardId])).toHaveLength(1);
    await rpc(owner.client, "owner_set_review_url", { p_est: est.id, p_url: "" });
    expect((await rpc<any>(anon(), "public_establishment", { p_slug: est.slug })).review_url).toBeNull();
  });

  it("profil client : facultatif, validé, illisible par le commerçant, supprimable", async () => {
    const est = await newEstablishment(owner.client, { threshold: 5, cooldown: 0 });
    const c = await newCard(est.slug);
    expect(await rpc(anon(), "card_profile_get", { p_access_secret: c.access_secret })).toBeNull();
    for (const bad of [
      { p_first_name: null, p_day: null, p_month: null },
      { p_first_name: "Léa", p_day: 31, p_month: 4 },
      { p_first_name: "Léa", p_day: 12, p_month: null },
      { p_first_name: "<script>", p_day: null, p_month: null },
    ]) expect(await rpcError(anon(), "card_profile_set", { p_access_secret: c.access_secret, ...bad })).toMatch(/invalid_input/);
    expect(await rpcError(anon(), "card_profile_set", { p_access_secret: "x".repeat(43), p_first_name: "Léa", p_day: null, p_month: null })).toMatch(/card_not_found/);
    await rpc(anon(), "card_profile_set", { p_access_secret: c.access_secret, p_first_name: " Léa  Marie ", p_day: 29, p_month: 2 });
    expect(await rpc(anon(), "card_profile_get", { p_access_secret: c.access_secret })).toEqual({ first_name: "Léa Marie", birth_day: 29, birth_month: 2, email: null, phone: null, optin: false });
    for (const client of [anon(), owner.client]) {
      const { data, error } = await client.from("card_profiles").select("*").limit(1);
      expect(error !== null || (data ?? []).length === 0).toBe(true);
    }
    expect((await rpc<any>(owner.client, "owner_wallet_messages", { p_est: est.id })).birthdays_known).toBe(1);
    await rpc(anon(), "card_profile_delete", { p_access_secret: c.access_secret });
    expect(await rpc(anon(), "card_profile_get", { p_access_secret: c.access_secret })).toBeNull();
  });

  it("email et téléphone : facultatifs, vérifiés, visibles et exportables par le seul gérant, accord séparé", async () => {
    const est = await newEstablishment(owner.client, { threshold: 5, cooldown: 0 });
    const c = await newCard(est.slug);
    const poser = (x: Record<string, unknown>) => ({ p_access_secret: c.access_secret, p_first_name: null, p_day: null, p_month: null, p_share: true, ...x });
    for (const x of [{ p_email: "pas-un-email" }, { p_phone: "12" }, { p_phone: "<script>" }]) expect(await rpcError(anon(), "card_profile_set", poser(x))).toMatch(/invalid_input/);
    for (const [saisi, garde] of [["06 12.34-56 78", "0612345678"], ["+33 (0)6 12 34 56 78", "0612345678"], ["0033612345678", "0612345678"], ["+32 470 12 34 56", "+32470123456"]])
      expect((await rpc<any>(anon(), "card_profile_set", poser({ p_phone: saisi }))).phone).toBe(garde);
    await rpc(anon(), "card_profile_set", poser({ p_email: " Lea@Mail.FR ", p_phone: "0612345678" }));
    const carte = (await rpc<any>(owner.client, "owner_clients", { p_est: est.id })).rows[0].card_id;
    const vue = async () => (await rpc<any>(owner.client, "owner_client_detail", { p_est: est.id, p_card: carte })).contact;
    expect(await vue()).toEqual({ email: "lea@mail.fr", phone: "0612345678", optin: false });
    await rpc(anon(), "card_profile_set", poser({ p_email: "lea@mail.fr", p_optin: true }));
    expect(await rpc(owner.client, "owner_export_contacts", { p_est: est.id })).toEqual({ [carte]: { first_name: null, email: "lea@mail.fr", phone: null, optin: true } });
    const intrus = await newUser("contact-intrus");
    expect(await rpcError(intrus.client, "owner_export_contacts", { p_est: est.id })).toMatch(/forbidden/);
    expect((await owner.client.from("card_profiles").select("email")).error).not.toBeNull();
    await rpc(anon(), "card_profile_delete", { p_access_secret: c.access_secret });
    expect(await vue()).toBeNull();
  });

  it("prénom : visible du gérant seulement si le client l'a partagé, anniversaire jamais", async () => {
    const est = await newEstablishment(owner.client, { threshold: 5, cooldown: 0 });
    const c = await newCard(est.slug);
    const seen = async () => {
      const { rows } = await rpc<any>(owner.client, "owner_clients", { p_est: est.id });
      const d = await rpc<any>(owner.client, "owner_client_detail", { p_est: est.id, p_card: rows[0].card_id });
      expect(JSON.stringify([rows, d])).not.toContain("birth");
      expect(d.first_name).toBe(rows[0].first_name);
      return rows[0].first_name;
    };
    expect(await seen()).toBeNull();
    // Ancien appel à 4 paramètres (prénom donné pour le seul message d'anniversaire) : caché.
    await rpc(anon(), "card_profile_set", { p_access_secret: c.access_secret, p_first_name: "Léa", p_day: 14, p_month: 3 });
    expect(await seen()).toBeNull();
    await rpc(anon(), "card_profile_set", { p_access_secret: c.access_secret, p_first_name: "Léa", p_day: null, p_month: null, p_share: true });
    expect(await seen()).toBe("Léa");
    expect(await rpcError(other.client, "owner_clients", { p_est: est.id })).toMatch(/forbidden/);
    await rpc(anon(), "card_profile_delete", { p_access_secret: c.access_secret });
    expect(await seen()).toBeNull();
  });

  it("anniversaire : seulement si activé, le jour J, une fois par an, prénom inséré", async () => {
    const est = await newEstablishment(owner.client, { threshold: 5, cooldown: 0 });
    const c = await cardWithPass(est, owner);
    const d = new Date(new Date().toLocaleString("en-US", { timeZone: "Europe/Paris" }));
    await rpc(anon(), "card_profile_set", { p_access_secret: c.access_secret, p_first_name: "Léa", p_day: d.getDate(), p_month: d.getMonth() + 1 });
    const noName = await cardWithPass(est, owner);
    await rpc(anon(), "card_profile_set", { p_access_secret: noName.access_secret, p_first_name: null, p_day: d.getDate(), p_month: d.getMonth() + 1 });
    await settings(owner, est.id, { p_welcome_enabled: false });
    await rpc(admin, "wallet_run_automations", {});
    expect(await messages(c.cardId)).toHaveLength(0);
    await settings(owner, est.id, { p_welcome_enabled: false, p_birthday_enabled: true, p_birthday_gift: "un croissant offert" });
    // Un message récent ne bloque pas l'anniversaire.
    await sql(`insert into public.wallet_messages (establishment_id, card_id, kind, body, recipients) values ($1, $2, 'relance', 'Coucou', 1)`, [est.id, c.cardId]);
    const r = await rpc<any>(admin, "wallet_run_automations", {});
    expect(r.anniversaire).toBe(2);
    expect((await messages(c.cardId)).at(-1)).toEqual({ kind: "anniversaire", body: "Joyeux anniversaire Léa ! Pour l'occasion : un croissant offert. Montrez ce message en caisse." });
    expect((await messages(noName.cardId)).at(-1).body).toBe("Joyeux anniversaire ! Pour l'occasion : un croissant offert. Montrez ce message en caisse.");
    await rpc(admin, "wallet_run_automations", {});
    expect((await messages(c.cardId)).filter((m: any) => m.kind === "anniversaire")).toHaveLength(1);
  });

  it("proximité : position du commerce dans le pass, texte par défaut, retirée si vide, gérant seulement", async () => {
    const est = await newEstablishment(owner.client, { threshold: 5, cooldown: 0 });
    const c = await cardWithPass(est, owner, "apple");
    expect(await rpcError(other.client, "owner_set_location", { p_est: est.id, p_address: "1 rue X", p_lat: 43.6, p_lng: 1.44, p_text: null })).toMatch(/forbidden/);
    expect(await rpcError(owner.client, "owner_set_location", { p_est: est.id, p_address: "1 rue X", p_lat: 123, p_lng: 1.44, p_text: null })).toMatch(/invalid_input/);
    await sql("update public.wallet_passes set sync_pending=false where establishment_id=$1", [est.id]);
    await rpc(owner.client, "owner_set_location", { p_est: est.id, p_address: "12 Rue des Lois 31000 Toulouse", p_lat: 43.6047, p_lng: 1.4442, p_text: null });
    const d = await rpc<any>(admin, "wallet_pass_data", { p_serial: c.serial });
    expect(d.establishment.location).toEqual({ latitude: 43.6047, longitude: 1.4442, text: "Vous passez près de Café Test ? Votre carte est prête." });
    expect(await sql("select 1 from public.wallet_passes where card_id=$1 and sync_pending", [c.cardId])).toHaveLength(1);
    await rpc(owner.client, "owner_set_location", { p_est: est.id, p_address: "12 Rue des Lois 31000 Toulouse", p_lat: 43.6047, p_lng: 1.4442, p_text: "  Un café ?  On est là. " });
    expect((await rpc<any>(admin, "wallet_pass_data", { p_serial: c.serial })).establishment.location.text).toBe("Un café ? On est là.");
    await rpc(owner.client, "owner_set_location", { p_est: est.id, p_address: "", p_lat: null, p_lng: null, p_text: null });
    expect((await rpc<any>(admin, "wallet_pass_data", { p_serial: c.serial })).establishment.location).toBeNull();
  });
});
