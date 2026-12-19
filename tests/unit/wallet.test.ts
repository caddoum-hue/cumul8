import { describe, it, expect, beforeAll } from "vitest";
import { execFileSync } from "node:child_process";
import { createHash, createVerify, generateKeyPairSync } from "node:crypto";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { buildPkpass } from "@/lib/wallet/pkpass";
import { appleMessageField, applePassJson, googleMessage, googleObject, readableOn, type WalletPassData } from "@/lib/wallet/content";
import { addObjectMessage, saveUrl, signJwt, upsert } from "@/lib/wallet/google";
import { appleAuthToken, walletScanToken } from "@/lib/wallet/tokens";
import { SCAN_TOKEN_RE } from "@/lib/validation";

// Chaîne de certificats de test (autorité « WWDR » factice + certificat de pass) générée par openssl.
// Elle prouve que la signature est une CMS détachée valide ; seule une vraie installation sur iPhone
// avec les certificats Apple prouvera l'acceptation par Wallet.
const dir = mkdtempSync(path.join(tmpdir(), "c8-wallet-"));
const f = (n: string) => path.join(dir, n);
const ossl = (...args: string[]) => execFileSync("openssl", args, { stdio: "pipe" });

const data: WalletPassData = {
  serial: "AbCdEfGhIjKlMnOpQrStUvWx", platform: "apple", voided: false, updated_at: "2026-12-13T15:00:00.123456+00:00",
  card_ref: "A1B2C3", stamp_balance: 5, threshold: 8, reward_label: "un café offert", eligible_purchase: "café acheté",
  conditions: "Hors boissons froides.", last_stamp_at: null, rewards_available: [], rewards_redeemed_count: 0,
  establishment: {
    id: "11111111-2222-3333-4444-555555555555", slug: "cafe-test", name: "Café Test", sector: "cafe", city: "Toulouse",
    brand_color: "#034BDB", accent_color: "#FF6542", accepting: true,
    program: { eligible_purchase: "café acheté", threshold: 8, reward_label: "un café offert", conditions: "" },
  },
};

describe("Pass Apple (.pkpass)", () => {
  beforeAll(() => {
    ossl("req", "-x509", "-newkey", "rsa:2048", "-nodes", "-keyout", f("ca.key"), "-out", f("ca.pem"), "-days", "2", "-subj", "/CN=Test WWDR");
    ossl("req", "-newkey", "rsa:2048", "-nodes", "-keyout", f("pass.key"), "-out", f("pass.csr"), "-subj", "/UID=pass.com.test/CN=Pass Type ID: pass.com.test");
    ossl("x509", "-req", "-in", f("pass.csr"), "-CA", f("ca.pem"), "-CAkey", f("ca.key"), "-CAcreateserial", "-out", f("pass.pem"), "-days", "2");
  });

  it("contient pass.json, manifest SHA-1 et une signature CMS détachée vérifiable", () => {
    const json = applePassJson(data, {
      passTypeId: "pass.com.test", teamId: "ABCDE12345", webServiceURL: "https://getcumul8.com/api/wallet/apple",
      authToken: appleAuthToken("x".repeat(40), data.serial), barcode: walletScanToken("x".repeat(40), data.serial), siteUrl: "https://getcumul8.com",
    });
    const pkpass = buildPkpass(json, { "icon.png": Buffer.from("icone") }, {
      cert: readFileSync(f("pass.pem"), "utf8"), key: readFileSync(f("pass.key"), "utf8"), wwdr: readFileSync(f("ca.pem"), "utf8"),
    });
    writeFileSync(f("carte.pkpass"), pkpass);
    const out = path.join(dir, "x");
    execFileSync("unzip", ["-q", f("carte.pkpass"), "-d", out]);
    const manifest = JSON.parse(readFileSync(path.join(out, "manifest.json"), "utf8"));
    for (const name of ["pass.json", "icon.png"]) {
      expect(manifest[name]).toBe(createHash("sha1").update(readFileSync(path.join(out, name))).digest("hex"));
    }
    const pass = JSON.parse(readFileSync(path.join(out, "pass.json"), "utf8"));
    expect(pass.serialNumber).toBe(data.serial);
    expect(pass.storeCard.headerFields[0].value).toBe("5 / 8");
    expect(SCAN_TOKEN_RE.test(pass.barcodes[0].message)).toBe(true);
    expect(JSON.stringify(pass)).not.toMatch(/\w@\w/); // aucune adresse ni donnée personnelle
    // openssl vérifie la signature sur manifest.json et la chaîne jusqu'à l'autorité de test.
    const verified = ossl("cms", "-verify", "-binary", "-inform", "DER", "-in", path.join(out, "signature"),
      "-content", path.join(out, "manifest.json"), "-CAfile", f("ca.pem"), "-purpose", "any", "-out", "/dev/null");
    expect(verified).toBeDefined();
    const certs = ossl("pkcs7", "-inform", "DER", "-in", path.join(out, "signature"), "-print_certs").toString();
    expect(certs).toContain("Test WWDR");
    expect(certs).toContain("pass.com.test");
  });

  it("refuse une clé qui ne correspond pas au certificat", () => {
    const other = generateKeyPairSync("rsa", { modulusLength: 2048 }).privateKey.export({ type: "pkcs8", format: "pem" }).toString();
    expect(() => buildPkpass({}, {}, { cert: readFileSync(f("pass.pem"), "utf8"), key: other, wwdr: readFileSync(f("ca.pem"), "utf8") }))
      .toThrow(/ne correspond pas/);
  });

  it("un pass annulé est marqué voided", () => {
    const json = applePassJson({ ...data, voided: true }, { passTypeId: "p", teamId: "t", webServiceURL: "w", authToken: "a", barcode: "b", siteUrl: "s" });
    expect(json.voided).toBe(true);
  });
});

describe("Google Wallet", () => {
  const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const creds = { clientEmail: "wallet@test.iam.gserviceaccount.com", privateKey: privateKey.export({ type: "pkcs8", format: "pem" }).toString() };

  it("le lien d'ajout est un JWT RS256 savetowallet qui référence l'objet", () => {
    const url = saveUrl(creds, "3388000000012345678.abc", "3388000000012345678.c8e_x", "https://getcumul8.com");
    expect(url.startsWith("https://pay.google.com/gp/v/save/")).toBe(true);
    const [h, p, s] = url.split("/").pop()!.split(".");
    expect(createVerify("RSA-SHA256").update(`${h}.${p}`).verify(publicKey, Buffer.from(s, "base64url"))).toBe(true);
    const claims = JSON.parse(Buffer.from(p, "base64url").toString());
    expect(claims).toMatchObject({ aud: "google", typ: "savetowallet", iss: creds.clientEmail, origins: ["https://getcumul8.com"] });
    expect(claims.payload.loyaltyObjects).toEqual([{ id: "3388000000012345678.abc", classId: "3388000000012345678.c8e_x" }]);
  });

  it("objet : solde, cadeaux, QR et état", () => {
    const o = googleObject({ ...data, rewards_available: [{ id: "r", label: "un café offert", earned_at: "" }] }, { issuerId: "1", barcode: "C8W:abc", siteUrl: "https://s" });
    expect(o.loyaltyPoints.balance.string).toBe("5 / 8");
    expect(o.secondaryLoyaltyPoints.balance.int).toBe(1);
    expect(o.barcode).toMatchObject({ type: "QR_CODE", value: "C8W:abc" });
    expect(o.state).toBe("ACTIVE");
    expect(googleObject({ ...data, voided: true }, { issuerId: "1", barcode: "x", siteUrl: "s" }).state).toBe("INACTIVE");
  });

  it("proximité et avis Google : position et lien écrits dans les pass Apple et Google, absents sinon", () => {
    const est = { ...data.establishment, review_url: "https://g.page/r/abc/review",
      location: { latitude: 43.6045, longitude: 1.444, text: "Vous passez près de nous ? Votre carte est prête." } };
    const d = { ...data, establishment: est };
    const opts = { passTypeId: "p", teamId: "t", webServiceURL: "w", authToken: "a", barcode: "b", siteUrl: "s" };
    const a = applePassJson(d, opts) as any;
    expect(a.locations).toEqual([{ latitude: 43.6045, longitude: 1.444, relevantText: "Vous passez près de nous ? Votre carte est prête." }]);
    expect(a.storeCard.backFields.find((f: any) => f.key === "avis")).toMatchObject({ value: "https://g.page/r/abc/review" });
    const g = googleObject(d, { issuerId: "1", barcode: "x", siteUrl: "https://s" }) as any;
    expect(g.merchantLocations).toEqual([{ latitude: 43.6045, longitude: 1.444 }]);
    expect(g.linksModuleData.uris[0]).toMatchObject({ id: "avis", uri: "https://g.page/r/abc/review" });
    expect((applePassJson(data, opts) as any).locations).toBeUndefined();
    expect((googleObject(data, { issuerId: "1", barcode: "x", siteUrl: "s" }) as any).merchantLocations).toBeUndefined();
  });

  it("upsert : insère, ou met à jour si l'objet existe déjà (409)", async () => {
    const calls: string[] = [];
    const fake = (async (url: string, init?: RequestInit) => {
      calls.push(`${init?.method} ${url.replace(/^https:\/\/[^/]+/, "")}`);
      if (url.includes("oauth2")) return new Response(JSON.stringify({ access_token: "t", expires_in: 3600 }));
      if (init?.method === "POST") return new Response("{}", { status: 409 });
      return new Response("{}", { status: 200 });
    }) as typeof fetch;
    expect(await upsert(creds, "loyaltyObject", { id: "1.abc" }, fake)).toBe("updated");
    expect(calls).toEqual(["POST /token", "POST /walletobjects/v1/loyaltyObject", "PATCH /walletobjects/v1/loyaltyObject/1.abc"]);
  });

  it("JWT générique signé", () => {
    const t = signJwt({ a: 1 }, creds.privateKey).split(".");
    expect(t).toHaveLength(3);
  });
});

describe("Messages du commerçant sur le pass", () => {
  const creds = { clientEmail: "wallet@test.iam.gserviceaccount.com",
    privateKey: generateKeyPairSync("rsa", { modulusLength: 2048 }).privateKey.export({ type: "pkcs8", format: "pem" }).toString() };
  const msg = { id: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee", kind: "promo" as const, body: "Promo : -20 % aujourd'hui", created_at: "2026-12-15T09:00:00Z" };
  const opts = { passTypeId: "pass.com.test", teamId: "ABCDE12345", webServiceURL: "https://x/api", authToken: "t".repeat(20), barcode: "b", siteUrl: "https://x" };

  it("Apple : champ message toujours présent (texte d'attente), avec changeMessage pour notifier", () => {
    const empty = applePassJson(data, opts).storeCard.backFields[0];
    expect(empty).toMatchObject({ key: "message", changeMessage: "%@" });
    expect(empty.value).toMatch(/s’afficheront ici/);
    const withMsg = applePassJson({ ...data, message: msg }, opts).storeCard.backFields[0];
    expect(withMsg).toMatchObject({ key: "message", value: msg.body, changeMessage: "%@", label: "Message de Café Test" });
    expect(appleMessageField({ ...data, message: null }).value).toBe(empty.value);
  });

  it("Google : message avec notification, identifiant valide et affichage 14 jours", () => {
    expect(googleMessage(data, true)).toBeNull();
    const m = googleMessage({ ...data, message: msg }, true)!;
    expect(m).toMatchObject({ header: "Café Test", body: msg.body, messageType: "TEXT_AND_NOTIFY" });
    expect(m.id).toMatch(/^m_[0-9a-f]{32}$/);
    expect(new Date(m.displayInterval.end.date).getTime() - new Date(m.displayInterval.start.date).getTime()).toBe(14 * 86_400_000);
    expect(googleMessage({ ...data, message: msg }, false)!.messageType).toBe("TEXT");
  });

  it("Google : quota de notifications dépassé, le message est ajouté sans notification", async () => {
    const bodies: string[] = [];
    let n = 0;
    const fake = (async (url: string, init?: RequestInit) => {
      if (url.includes("oauth2")) return new Response(JSON.stringify({ access_token: "t", expires_in: 3600 }));
      bodies.push(`${url.replace(/^https:\/\/[^/]+/, "")} ${JSON.parse(String(init?.body)).message.messageType}`);
      return ++n === 1 ? new Response('{"error":{"message":"QuotaExceededException"}}', { status: 429 }) : new Response("{}");
    }) as typeof fetch;
    const m = googleMessage({ ...data, message: msg }, true)!;
    expect(await addObjectMessage(creds, "1.abc", m, fake)).toBe("added_without_notification");
    expect(bodies).toEqual([
      "/walletobjects/v1/loyaltyObject/1.abc/addMessage TEXT_AND_NOTIFY",
      "/walletobjects/v1/loyaltyObject/1.abc/addMessage TEXT",
    ]);
    const ok = (async (url: string) => url.includes("oauth2")
      ? new Response(JSON.stringify({ access_token: "t", expires_in: 3600 })) : new Response("{}")) as typeof fetch;
    expect(await addObjectMessage(creds, "1.abc", m, ok)).toBe("notified");
    const ko = (async (url: string) => url.includes("oauth2")
      ? new Response(JSON.stringify({ access_token: "t", expires_in: 3600 })) : new Response("boom", { status: 500 })) as typeof fetch;
    await expect(addObjectMessage(creds, "1.abc", m, ko)).rejects.toThrow(/addMessage_500/);
  });
});

describe("Jetons et couleurs", () => {
  it("le QR Wallet et le jeton Apple sont stables, distincts et dépendent du secret", () => {
    const s = "y".repeat(40);
    expect(walletScanToken(s, "serial-1")).toBe(walletScanToken(s, "serial-1"));
    expect(walletScanToken(s, "serial-1")).not.toBe(walletScanToken(s, "serial-2"));
    expect(walletScanToken("z".repeat(40), "serial-1")).not.toBe(walletScanToken(s, "serial-1"));
    expect(appleAuthToken(s, "serial-1").length).toBeGreaterThanOrEqual(16);
  });
  it("texte lisible sur la couleur du commerce", () => {
    expect(readableOn("#034BDB")).toBe("#FFFFFF");
    expect(readableOn("#FAF6F0")).toBe("#1C1512");
  });
});
