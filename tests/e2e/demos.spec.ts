import { test, expect, devices, type Page } from "@playwright/test";
import path from "node:path";
import { newUser, sql } from "../db/helpers";

// Générateur de démonstrations commerciales : le commercial crée une démo, le prospect l'ouvre sans compte,
// fait avancer la carte jusqu'au cadeau ; visuel PNG, affiche A5, révocation.
// Captures à la demande : CAPTURES_DIR=… npx playwright test demos
const out = process.env.CAPTURES_DIR;
const shot = async (p: Page, name: string, full = true) => { if (out) await p.screenshot({ path: `${out}/${name}.png`, fullPage: full }); };

test("un commercial crée une démo personnalisée et le prospect la parcourt", async ({ browser, request }) => {
  const sales = await newUser("e2e-demo-sales");
  await sql("insert into public.platform_roles (user_id, role, granted_by) values ($1, 'sales', $1)", [sales.id]);

  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const p = await ctx.newPage();
  await p.goto("/connexion?suite=/sales/demos");
  await p.getByLabel("Email").fill(sales.email);
  await p.getByLabel("Mot de passe").fill(sales.password);
  await p.getByRole("button", { name: "Se connecter" }).click();
  await p.waitForURL((u) => !u.pathname.startsWith("/connexion"));
  await p.goto("/sales/demos");
  await expect(p.getByRole("heading", { name: "Démonstrations" })).toBeVisible();
  await p.getByTestId("nouvelle-demo").click();

  await p.getByRole("radio", { name: "Barbershop" }).click();
  await expect(p.getByLabel("Récompense")).toHaveValue("une coupe offerte");
  await p.getByLabel("Nom du commerce").fill("Barber Saint-Cyprien");
  await p.getByLabel("Ville").fill("Toulouse");
  await p.getByTestId("demo-logo").setInputFiles(path.join(__dirname, "fixtures/logo-test.png"));
  await expect(p.getByTestId("demo-logo-ok")).toBeVisible();
  await shot(p, "d1-generateur-bureau", false);
  // Sans l'accord du commerce pour le logo, le formulaire ne part pas.
  await p.getByRole("button", { name: "Créer la démo et son lien privé" }).click();
  await expect(p).toHaveURL(/nouvelle/);
  await p.getByTestId("demo-logo-ok").check();
  await p.getByRole("button", { name: "Créer la démo et son lien privé" }).click();
  await expect(p).toHaveURL(/sales\/demos\?ok=/);
  await expect(p.getByText("Démo prête.")).toBeVisible();
  const url = (await p.getByTestId("demo-lien").first().textContent())!.trim();
  expect(url).toMatch(/\/demo\/[A-Za-z0-9_-]{24}$/);
  await shot(p, "d2-liste-demos");
  const token = url.split("/demo/")[1];

  // Le prospect, sans compte, sur son téléphone.
  const m = await (await browser.newContext({ ...devices["iPhone 13"] })).newPage();
  const res = await m.goto(`/demo/${token}`);
  expect(res!.headers()["x-robots-tag"]).toContain("noindex");
  await expect(m.getByTestId("demo-fictive")).toContainText("APERÇU · DÉMO FICTIVE");
  await expect(m.getByRole("heading", { level: 1 })).toContainText("Barber Saint-Cyprien");
  await expect(m.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  await shot(m, "d3-demo-mobile-haut", false);
  await shot(m, "d4-demo-mobile-complete");
  // Seuil 8, la démo commence à 5 : trois passages jusqu'au cadeau.
  for (let i = 0; i < 3; i++) {
    await m.getByTestId("demo-scanner").click();
    await m.getByTestId("demo-valider").click();
  }
  await expect(m.getByTestId("demo-cadeau")).toContainText("une coupe offerte");
  await expect(m.getByTestId("demo-notif")).toContainText("cadeau");
  await m.getByTestId("demo-vendeur").scrollIntoViewIfNeeded();
  await shot(m, "d5-demo-cadeau-debloque", false);
  await m.getByTestId("demo-remettre").click();
  await expect(m.getByText("Cadeaux remis dans cette démo : 1")).toBeVisible();
  await expect(m.getByTestId("demo-essai")).toHaveAttribute("href", "/inscription?depuis=demo");

  const [row] = await sql<{ views: number }>("select views from public.sales_demos where token = $1", [token]);
  expect(row.views).toBe(1);
  // Rien n'a été créé en production pour ce commerce.
  expect(await sql("select 1 from public.establishments where name = 'Barber Saint-Cyprien'")).toHaveLength(0);

  const img = await request.get(`/demo/${token}/visuel.png`);
  expect(img.status()).toBe(200);
  expect(img.headers()["content-type"]).toBe("image/png");
  const size = (b: Buffer) => [b.readUInt32BE(16), b.readUInt32BE(20)];
  expect(size(await img.body())).toEqual([1080, 1350]);
  if (out) (await import("node:fs")).writeFileSync(`${out}/d6-visuel-a-partager.png`, await img.body());
  const story = await request.get(`/demo/${token}/visuel.png?format=story`);
  expect(story.status()).toBe(200);
  expect(size(await story.body())).toEqual([1080, 1920]);
  if (out) (await import("node:fs")).writeFileSync(`${out}/d8-visuel-story.png`, await story.body());

  // Partage depuis Sales : WhatsApp et email préremplis avec le lien privé, présenté comme un aperçu.
  const wa = decodeURIComponent((await p.getByTestId("demo-whatsapp").first().getAttribute("href"))!);
  expect(wa).toContain(url);
  expect(wa).toContain("aperçu");
  expect(await p.getByTestId("demo-email").first().getAttribute("href")).toMatch(/^mailto:\?subject=/);
  expect(await p.getByTestId("demo-png-story").first().getAttribute("href")).toBe(`/demo/${token}/visuel.png?format=story`);

  const a = await (await browser.newContext()).newPage();
  await a.goto(`/demo/${token}/affiche`);
  await expect(a.getByTestId("demo-affiche")).toContainText("EXEMPLE");
  if (out) await a.getByTestId("demo-affiche").screenshot({ path: `${out}/d7-affiche-a5-demo.png` });

  // Révocation : le lien ne marche plus.
  await p.getByText("Révoquer").first().click();
  await p.getByRole("button", { name: "Confirmer" }).click();
  await expect(p.getByText("Révoquée")).toBeVisible();
  await m.goto(`/demo/${token}`);
  await expect(m.getByRole("heading", { name: "Cette démo n’est plus disponible" })).toBeVisible();
  expect((await request.get(`/demo/${token}/visuel.png`)).status()).toBe(404);
});

test("un utilisateur sans rôle commercial n'accède pas au générateur", async ({ page }) => {
  const u = await newUser("e2e-demo-nobody");
  await page.goto("/connexion");
  await page.getByLabel("Email").fill(u.email);
  await page.getByLabel("Mot de passe").fill(u.password);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await page.waitForURL(/manager/);
  expect((await page.goto("/sales/demos"))!.status()).toBe(404);
  expect((await page.goto("/sales/demos/nouvelle"))!.status()).toBe(404);
});
