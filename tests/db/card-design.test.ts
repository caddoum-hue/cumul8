import { describe, it, expect, beforeAll } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { admin as service, anon, key, newAdmin, newCard, newEstablishment, newUser, rpc, rpcError, sql } from "./helpers";
import { newSerial, sha256Hex } from "@/lib/wallet/tokens";

const LOGO = readFileSync(path.join(__dirname, "../e2e/fixtures/logo-test.png")).toString("base64");
const PHOTO = readFileSync(path.join(__dirname, "../e2e/fixtures/photo-test.jpg")).toString("base64");
const design = (est: string, o: Record<string, unknown> = {}) => ({
  p_est: est, p_name: "Café Moka", p_brand_color: "#3B2418", p_text_color: "#F6E9DA", p_stamp_color: "#E8B07A",
  p_stamp_icon: "coeur", p_show_name: false, ...o,
});

describe("Personnaliser ma carte", () => {
  let owner: Awaited<ReturnType<typeof newUser>>;
  let est: { id: string; slug: string };

  beforeAll(async () => {
    owner = await newUser("design-owner");
    est = await newEstablishment(owner.client, { threshold: 5, cooldown: 0 });
  });

  it("le gérant change l'apparence ; la carte publique la reflète", async () => {
    await rpc(owner.client, "card_design_update", design(est.id));
    const pub = await rpc<any>(anon(), "public_establishment", { p_slug: est.slug });
    expect(pub).toMatchObject({ name: "Café Moka", brand_color: "#3B2418", text_color: "#F6E9DA", stamp_color: "#E8B07A", stamp_icon: "coeur", show_name: false, logo_v: null });
    // « Automatique » = valeurs vides.
    await rpc(owner.client, "card_design_update", design(est.id, { p_text_color: "", p_stamp_color: "", p_stamp_icon: "" }));
    const pub2 = await rpc<any>(anon(), "public_establishment", { p_slug: est.slug });
    expect(pub2).toMatchObject({ text_color: null, stamp_color: null, stamp_icon: "cafe" });
    expect(await rpcError(owner.client, "card_design_update", design(est.id, { p_brand_color: "rouge" }))).toMatch(/invalid_input/);
    expect(await rpcError(owner.client, "card_design_update", design(est.id, { p_stamp_icon: "fusee" }))).toMatch(/invalid_input/);
  });

  it("logo et photo : enregistrés, servis publiquement, retirables ; formats contrôlés", async () => {
    await rpc(owner.client, "card_image_set", { p_est: est.id, p_kind: "logo", p_data: LOGO, p_mime: "image/png", p_width: 600, p_height: 600 });
    await rpc(owner.client, "card_image_set", { p_est: est.id, p_kind: "banniere", p_data: PHOTO, p_mime: "image/jpeg", p_width: 1125, p_height: 432 });
    const pub = await rpc<any>(anon(), "public_establishment", { p_slug: est.slug });
    expect(pub.logo_v).toBeGreaterThan(0);
    expect(pub.banner_v).toBeGreaterThan(0);
    const img = await rpc<any>(anon(), "card_image", { p_est: est.id, p_kind: "logo" });
    expect(img).toMatchObject({ mime: "image/png", width: 600 });
    expect(await rpcError(owner.client, "card_image_set", { p_est: est.id, p_kind: "logo", p_data: PHOTO, p_mime: "image/png", p_width: 600, p_height: 600 })).toMatch(/invalid_input/);
    expect(await rpcError(owner.client, "card_image_set", { p_est: est.id, p_kind: "fond", p_data: LOGO, p_mime: "image/png", p_width: 600, p_height: 600 })).toMatch(/invalid_input/);
    // Table fermée en direct.
    const direct = await owner.client.from("establishment_images").select("*");
    expect(direct.data ?? []).toHaveLength(0);
    await rpc(owner.client, "card_image_set", { p_est: est.id, p_kind: "banniere", p_data: null, p_mime: "image/jpeg", p_width: 16, p_height: 16 });
    expect((await rpc<any>(anon(), "public_establishment", { p_slug: est.slug })).banner_v).toBeNull();
  });

  it("employé, autre gérant, visiteur : refusés ; admin avec MFA : autorisé", async () => {
    const other = await newUser("design-autre");
    expect(await rpcError(other.client, "card_design_update", design(est.id))).toMatch(/forbidden/);
    expect(await rpcError(other.client, "card_design_get", { p_est: est.id })).toMatch(/forbidden/);
    expect(await rpcError(other.client, "card_image_set", { p_est: est.id, p_kind: "logo", p_data: null, p_mime: "image/png", p_width: 16, p_height: 16 })).toMatch(/forbidden/);
    expect(await rpcError(anon(), "card_design_update", design(est.id))).toMatch(/not_authenticated|permission denied/);
    const half = await newUser("design-admin-sans-mfa");
    await sql("update public.profiles set is_platform_admin = true where id = $1", [half.id]);
    expect(await rpcError(half.client, "card_design_get", { p_est: est.id })).toMatch(/forbidden/);
    const adm = await newAdmin();
    const got = await rpc<any>(adm.client, "card_design_get", { p_est: est.id });
    expect(got).toMatchObject({ is_owner: false, balances: {} });
    await rpc(adm.client, "card_design_update", design(est.id, { p_name: "Moka par l'admin" }));
    await rpc(adm.client, "update_program", { p_est: est.id, p_eligible_purchase: "boisson", p_threshold: 6, p_reward_label: "un muffin", p_conditions: "" });
    expect((await rpc<any>(owner.client, "card_design_get", { p_est: est.id })).program).toMatchObject({ threshold: 6, reward_label: "un muffin" });
  });

  it("après le premier tampon : le cadeau et le nombre de tampons restent modifiables", async () => {
    const e = await newEstablishment(owner.client, { threshold: 4, cooldown: 0 });
    const card = await newCard(e.slug);
    const looked = await rpc<any>(owner.client, "staff_lookup", { p_est: e.id, p_scan_token: card.scan });
    await rpc(owner.client, "staff_add_stamp", { p_est: e.id, p_card_id: looked.card_id, p_idempotency_key: key() });
    expect((await rpc<any>(owner.client, "card_design_get", { p_est: e.id })).balances).toEqual({ "1": 1 });
    await rpc(owner.client, "update_program", { p_est: e.id, p_eligible_purchase: "café acheté", p_threshold: 6, p_reward_label: "un cappuccino", p_conditions: "" });
    const view = await rpc<any>(card.visitor, "card_view", { p_access_secret: card.access_secret, p_new_scan: false });
    expect(view).toMatchObject({ stamp_balance: 1, threshold: 6, reward_label: "un cappuccino" });
  });

  it("un changement d'apparence remet les cartes Wallet à mettre à jour", async () => {
    const e = await newEstablishment(owner.client, { threshold: 3, cooldown: 0 });
    const card = await newCard(e.slug);
    const serial = newSerial();
    await rpc(service, "wallet_ensure_pass", { p_access_secret: card.access_secret, p_platform: "apple", p_serial: serial, p_scan_hash: sha256Hex(`x${serial}`) });
    await sql("update public.wallet_passes set sync_pending = false where serial = $1", [serial]);
    await rpc(owner.client, "card_design_update", design(e.id));
    expect((await sql<any>("select sync_pending from public.wallet_passes where serial=$1", [serial]))[0].sync_pending).toBe(true);
    await sql("update public.wallet_passes set sync_pending = false where serial = $1", [serial]);
    await rpc(owner.client, "card_image_set", { p_est: e.id, p_kind: "logo", p_data: LOGO, p_mime: "image/png", p_width: 600, p_height: 600 });
    expect((await sql<any>("select sync_pending from public.wallet_passes where serial=$1", [serial]))[0].sync_pending).toBe(true);
    // Un nouveau nombre de tampons aussi, et le pass affiche la nouvelle règle.
    await sql("update public.wallet_passes set sync_pending = false where serial = $1", [serial]);
    await rpc(owner.client, "update_program", { p_est: e.id, p_eligible_purchase: "café acheté", p_threshold: 7, p_reward_label: "un café offert", p_conditions: "" });
    expect((await sql<any>("select sync_pending from public.wallet_passes where serial=$1", [serial]))[0].sync_pending).toBe(true);
    const data = await rpc<any>(service, "wallet_pass_data", { p_serial: serial });
    expect(data.threshold ?? data.card?.threshold).toBe(7);
    expect(data.establishment).toMatchObject({ stamp_icon: "coeur", show_name: false });
    expect(data.establishment.logo_v).toBeGreaterThan(0);
  });
});
