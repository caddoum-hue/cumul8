import { describe, it, expect, beforeAll } from "vitest";
import { admin, anon, key, newCard, newEstablishment, newUser, rpc, rpcError, sql } from "./helpers";
import { sha256Hex, walletScanToken, newSerial } from "@/lib/wallet/tokens";

const SECRET = "s".repeat(48);

async function addPass(access: string, platform: "apple" | "google") {
  const serial = newSerial();
  const out = await rpc<{ serial: string; created: boolean }>(admin, "wallet_ensure_pass", {
    p_access_secret: access, p_platform: platform, p_serial: serial, p_scan_hash: sha256Hex(walletScanToken(SECRET, serial)),
  });
  return { ...out, token: walletScanToken(SECRET, out.serial) };
}

describe("Wallet : pass, QR fixe, mises à jour", () => {
  let owner: Awaited<ReturnType<typeof newUser>>;
  let other: Awaited<ReturnType<typeof newUser>>;
  let est: { id: string; slug: string };
  let estB: { id: string; slug: string };

  beforeAll(async () => {
    owner = await newUser("w-owner");
    other = await newUser("w-other");
    est = await newEstablishment(owner.client, { threshold: 3, cooldown: 0 });
    estB = await newEstablishment(other.client, { threshold: 3, cooldown: 0 });
  });

  it("les fonctions et tables Wallet sont fermées aux visiteurs et aux comptes connectés", async () => {
    const card = await newCard(est.slug);
    for (const client of [anon(), owner.client]) {
      const r = await client.rpc("wallet_ensure_pass", { p_access_secret: card.access_secret, p_platform: "apple", p_serial: newSerial(), p_scan_hash: "0".repeat(64) });
      expect(r.error).not.toBeNull();
      expect((await client.rpc("wallet_pending", {})).error).not.toBeNull();
      for (const t of ["wallet_passes", "wallet_apple_registrations"]) {
        const { data, error } = await client.from(t).select("*").limit(1);
        expect(error !== null || (data ?? []).length === 0, t).toBe(true);
      }
    }
  });

  it("un seul pass actif par carte et par plateforme ; secret de carte requis", async () => {
    const card = await newCard(est.slug);
    const a = await addPass(card.access_secret, "apple");
    expect(a.created).toBe(true);
    const again = await addPass(card.access_secret, "apple");
    expect(again).toMatchObject({ serial: a.serial, created: false });
    const g = await addPass(card.access_secret, "google");
    expect(g.serial).not.toBe(a.serial);
    expect(await rpcError(admin, "wallet_ensure_pass", { p_access_secret: "faux-secret-de-carte-xxxxxxxxxxxxxxxx", p_platform: "apple", p_serial: newSerial(), p_scan_hash: "0".repeat(64) }))
      .toMatch(/card_not_found/);
  });

  it("le QR du pass fonctionne au comptoir du bon commerce seulement, et ne donne jamais de tampon seul", async () => {
    const card = await newCard(est.slug);
    const p = await addPass(card.access_secret, "google");
    const found = await rpc<any>(owner.client, "staff_lookup", { p_est: est.id, p_scan_token: p.token });
    expect(found.stamp_balance).toBe(0);
    expect(await rpcError(other.client, "staff_lookup", { p_est: estB.id, p_scan_token: p.token })).toMatch(/card_not_found/);
    expect((await anon().rpc("staff_lookup", { p_est: est.id, p_scan_token: p.token })).error).not.toBeNull();
  });

  it("un tampon marque le pass à mettre à jour ; la reprise ne perd pas un changement concurrent", async () => {
    const card = await newCard(est.slug);
    const p = await addPass(card.access_secret, "google");
    const found = await rpc<any>(owner.client, "staff_lookup", { p_est: est.id, p_scan_token: p.token });
    const before = (await rpc<any>(admin, "wallet_pass_data", { p_serial: p.serial })).updated_at;
    await rpc(owner.client, "staff_add_stamp", { p_est: est.id, p_card_id: found.card_id, p_idempotency_key: key() });
    const pending = await rpc<any[]>(admin, "wallet_pending", { p_card: found.card_id });
    expect(pending.map((x) => x.serial)).toEqual([p.serial]);
    const data = await rpc<any>(admin, "wallet_pass_data", { p_serial: p.serial });
    expect(data.stamp_balance).toBe(1);
    expect(new Date(data.updated_at) > new Date(before)).toBe(true);

    // Changement survenu pendant la propagation : le drapeau reste levé.
    const seen = pending[0].updated_at;
    await rpc(owner.client, "staff_add_stamp", { p_est: est.id, p_card_id: found.card_id, p_idempotency_key: key() });
    await rpc(admin, "wallet_sync_result", { p_serial: p.serial, p_seen: seen, p_ok: true, p_error: null });
    expect((await rpc<any[]>(admin, "wallet_pending", { p_card: found.card_id })).length).toBe(1);

    // Échec : compté et consigné.
    const latest = (await rpc<any[]>(admin, "wallet_pending", { p_card: found.card_id }))[0].updated_at;
    await rpc(admin, "wallet_sync_result", { p_serial: p.serial, p_seen: latest, p_ok: false, p_error: "google_500" });
    const [row] = await sql<any>("select sync_pending, sync_attempts, last_sync_error from public.wallet_passes where serial=$1", [p.serial]);
    expect(row).toMatchObject({ sync_pending: true, sync_attempts: 1, last_sync_error: "google_500" });

    // Succès : drapeau levé. Le 3e tampon crée un cadeau, visible sur le pass.
    await rpc(admin, "wallet_sync_result", { p_serial: p.serial, p_seen: latest, p_ok: true, p_error: null });
    expect((await rpc<any[]>(admin, "wallet_pending", { p_card: found.card_id })).length).toBe(0);
    await rpc(owner.client, "staff_add_stamp", { p_est: est.id, p_card_id: found.card_id, p_idempotency_key: key() });
    const after = await rpc<any>(admin, "wallet_pass_data", { p_serial: p.serial });
    expect(after.rewards_available).toHaveLength(1);
    expect(after.stamp_balance).toBe(0);
  });

  it("inscription Apple, liste des pass modifiés et désinscription", async () => {
    const card = await newCard(est.slug);
    const p = await addPass(card.access_secret, "apple");
    const dev = `device-${key()}`;
    expect(await rpc(admin, "wallet_apple_register", { p_device: dev, p_serial: p.serial, p_push_token: "ab".repeat(32) })).toBe("created");
    expect(await rpc(admin, "wallet_apple_register", { p_device: dev, p_serial: p.serial, p_push_token: "cd".repeat(32) })).toBe("exists");
    const all = await rpc<any>(admin, "wallet_apple_updated", { p_device: dev, p_since: null });
    expect(all.serials).toEqual([p.serial]);
    const none = await rpc<any>(admin, "wallet_apple_updated", { p_device: dev, p_since: all.last_updated });
    expect(none.serials).toEqual([]);
    const found = await rpc<any>(owner.client, "staff_lookup", { p_est: est.id, p_scan_token: p.token });
    await rpc(owner.client, "staff_add_stamp", { p_est: est.id, p_card_id: found.card_id, p_idempotency_key: key() });
    expect((await rpc<any>(admin, "wallet_apple_updated", { p_device: dev, p_since: all.last_updated })).serials).toEqual([p.serial]);
    expect((await rpc<any[]>(admin, "wallet_pending", { p_card: found.card_id }))[0].push_tokens).toEqual(["cd".repeat(32)]);
    await rpc(admin, "wallet_apple_unregister", { p_device: dev, p_serial: p.serial });
    expect((await rpc<any>(admin, "wallet_apple_updated", { p_device: dev, p_since: null })).serials).toEqual([]);
    expect(await rpcError(admin, "wallet_apple_register", { p_device: dev, p_serial: "inconnu-inconnu-inconnu", p_push_token: "ab" })).toMatch(/not_found/);
  });

  it("récupération de carte : l'ancien pass est annulé et son QR ne marche plus", async () => {
    const card = await newCard(est.slug);
    const p = await addPass(card.access_secret, "apple");
    await rpc(card.visitor, "recover_card", { p_slug: est.slug, p_recovery_code: card.recovery_code });
    const data = await rpc<any>(admin, "wallet_pass_data", { p_serial: p.serial });
    expect(data.voided).toBe(true);
    expect(await rpcError(owner.client, "staff_lookup", { p_est: est.id, p_scan_token: p.token })).toMatch(/card_not_found/);
    expect((await sql<any>("select sync_pending from public.wallet_passes where serial=$1", [p.serial]))[0].sync_pending).toBe(true);
  });

  it("statistiques Wallet réservées au gérant", async () => {
    const s = await rpc<any>(owner.client, "owner_wallet_stats", { p_est: est.id });
    expect(s.apple + s.google).toBeGreaterThan(0);
    expect(await rpcError(other.client, "owner_wallet_stats", { p_est: est.id })).toMatch(/forbidden|not_authenticated/);
  });
});
