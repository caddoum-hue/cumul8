import { test, expect, devices, type Page } from "@playwright/test";
import { anon, key, newCard, newEstablishment, newUser, rpc, admin } from "../db/helpers";
import { sha256Hex, walletScanToken, newSerial } from "@/lib/wallet/tokens";

// Lot P1 : tableau « Aujourd'hui », espace Clients, message programmé, kit de diffusion, mode comptoir.
// Captures à la demande : CAPTURES_DIR=… npx playwright test lot-p1
const out = process.env.CAPTURES_DIR;
const shot = async (p: Page, name: string, full = true) => { if (out) await p.screenshot({ path: `${out}/${name}.png`, fullPage: full }); };
const noOverflow = (p: Page) => p.evaluate(() => [...document.querySelectorAll("body *")]
  .filter((el) => !el.closest(".table-defile table") && !el.closest(".feuille") && el.getBoundingClientRect().right > window.innerWidth + 1)
  .map((el) => `${el.tagName}.${el.className}`).slice(0, 5));

async function login(p: Page, u: { email: string; password: string }) {
  await p.goto("/connexion");
  await p.getByLabel("Email").fill(u.email);
  await p.getByLabel("Mot de passe").fill(u.password);
  await p.getByRole("button", { name: "Se connecter" }).click();
  await expect(p).toHaveURL(/\/manager(\/[0-9a-f-]{36}(\/scan)?)?$/);
}

test("aujourd'hui, clients, message programmé, kit de diffusion", async ({ browser }) => {
  const owner = await newUser("lotp1");
  const est = await newEstablishment(owner.client, { threshold: 6, cooldown: 0 });
  const ids: string[] = [];
  for (let i = 0; i < 2; i++) {
    const c = await newCard(est.slug);
    const serial = newSerial();
    await rpc(admin, "wallet_ensure_pass", { p_access_secret: c.access_secret, p_platform: "google", p_serial: serial,
      p_scan_hash: sha256Hex(walletScanToken("w".repeat(48), serial)) });
    ids.push((await rpc<any>(owner.client, "staff_lookup", { p_est: est.id, p_scan_token: c.scan })).card_id);
  }
  for (let i = 0; i < 5; i++) await rpc(owner.client, "staff_add_stamp", { p_est: est.id, p_card_id: ids[0], p_idempotency_key: key() });

  const ctx = await browser.newContext({ ...devices["iPhone 13"] });
  const p = await ctx.newPage();
  await login(p, owner);
  await p.goto(`/manager/${est.id}`);
  await expect(p.getByTestId("auj-tampons")).toHaveText("5");
  await p.getByTestId("aujourdhui").screenshot(out ? { path: `${out}/p1-aujourdhui.png` } : {});
  expect(await noOverflow(p)).toEqual([]);

  await p.goto(`/manager/${est.id}/clients`);
  await expect(p.getByTestId("cl-groupe-all")).toHaveText("2");
  await shot(p, "p2-clients-liste");
  expect(await noOverflow(p)).toEqual([]);
  await p.getByTestId("cl-liste").getByRole("link").first().click();
  await expect(p.getByTestId("cl-historique")).toContainText("Tampon");
  await shot(p, "p3-client-fiche");

  // Message programmé dans 3 jours, puis annulé.
  await p.goto(`/manager/${est.id}#messages`);
  await p.locator(".groupe-nom", { hasText: "Un autre jour" }).click();
  const d = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(new Date(Date.now() + 3 * 86_400_000));
  await p.getByLabel("Jour d’envoi (le matin, vers 10 h)").fill(d);
  await p.getByLabel("Votre message").fill("Ce samedi, double tampon toute la journée !");
  await p.getByRole("button", { name: "Programmer ce message" }).click();
  await p.getByRole("button", { name: /Oui, programmer pour/ }).click();
  await expect(p.getByText(/Message programmé pour le/)).toBeVisible();
  await p.reload();
  await expect(p.getByText("Ce samedi, double tampon toute la journée !").first()).toBeVisible();
  await p.locator("#messages").screenshot(out ? { path: `${out}/p4-message-programme.png` } : {});

  // Kit de diffusion : formats d'affiche et visuels PNG.
  await p.goto(`/manager/${est.id}/affiche`);
  await expect(p.getByTestId("poster").locator("svg")).toBeVisible();
  await shot(p, "p5-kit-a5");
  expect(await noOverflow(p)).toEqual([]);
  await p.getByTestId("kit-chevalet").click();
  await expect(p.getByTestId("poster")).toHaveCount(2);
  await p.getByTestId("kit-a4").click();
  await expect(p).toHaveURL(/format=a4/);
  for (const f of ["story", "post"]) {
    const r = await p.request.get(`/manager/${est.id}/affiche/visuel.png?format=${f}`);
    expect(r.status()).toBe(200);
    expect(r.headers()["content-type"]).toBe("image/png");
    if (out) (await import("node:fs")).writeFileSync(`${out}/p6-visuel-${f}.png`, await r.body());
  }
  // Un autre gérant n'y a pas accès.
  const intrus = await newUser("lotp1-intrus");
  const ip = await (await browser.newContext()).newPage();
  await login(ip, intrus);
  expect((await ip.request.get(`/manager/${est.id}/affiche/visuel.png`)).status()).toBe(404);
  await ctx.close();
});

test("mode comptoir : codes employés, appairage, tampon attribué", async ({ browser }) => {
  const owner = await newUser("comptoir");
  const est = await newEstablishment(owner.client, { threshold: 5, cooldown: 0 });
  const ctx = await browser.newContext({ ...devices["iPhone 13"] });
  const p = await ctx.newPage();
  await login(p, owner);
  await p.goto(`/manager/${est.id}/comptoir`);
  await p.getByLabel("Prénom").fill("Léa");
  await p.getByLabel("Code (4 chiffres)").fill("2580");
  await p.getByRole("button", { name: "Ajouter" }).click();
  await expect(p.getByText("Code ajouté pour Léa.")).toBeVisible();
  await expect(p.getByTestId("comptoir-equipe")).toContainText("Léa");
  await p.getByTestId("comptoir-generer").click();
  const code = (await p.getByTestId("comptoir-code").textContent())!.trim();
  expect(code).toMatch(/^[A-Z2-9]{4}-[A-Z2-9]{4}$/);
  await shot(p, "p7-comptoir-gestion");
  expect(await noOverflow(p)).toEqual([]);

  // La tablette (autre appareil, sans compte).
  const tab = await (await browser.newContext({ ...devices["iPad (gen 7)"] })).newPage();
  await tab.goto("/comptoir");
  await tab.getByLabel("Code d’appairage").fill(code);
  await tab.getByRole("button", { name: "Relier la tablette" }).click();
  await expect(tab.getByTestId("comptoir-pin")).toBeVisible();
  // L'espace gérant reste fermé à la tablette.
  await shot(tab, "p8-comptoir-code-employe");
  for (const d of "1111") await tab.getByRole("button", { name: d, exact: true }).click();
  await expect(tab.getByTestId("comptoir-pin-erreur")).toContainText("Code employé inconnu");
  for (const d of "2580") await tab.getByRole("button", { name: d, exact: true }).click();
  await expect(tab.getByTestId("comptoir-employe")).toHaveText("Léa");

  const c = await newCard(est.slug);
  const sc = await rpc<{ code: string }>(anon(), "card_issue_short_code", { p_access_secret: c.access_secret });
  await tab.getByLabel("Ou code à 6 chiffres affiché par le client").fill(sc.code);
  await tab.getByRole("button", { name: "Valider" }).click();
  await tab.getByRole("button", { name: "Achat confirmé : ajouter 1 tampon" }).click();
  await expect(tab.getByTestId("scan-done")).toContainText("Tampon ajouté : 1 / 5");
  await shot(tab, "p9-comptoir-tampon");
  expect(await noOverflow(tab)).toEqual([]);
  const r = await tab.request.get(`/manager/${est.id}`, { maxRedirects: 0 });
  expect(r.status()).toBe(307);

  await p.reload();
  await expect(p.getByTestId("comptoir-equipe")).toContainText("1");
  await expect(p.getByTestId("comptoir-appareils")).toContainText("Tablette du comptoir");
  await ctx.close();
});
