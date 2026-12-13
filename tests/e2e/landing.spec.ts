import { test, expect } from "@playwright/test";
import { key, newCard, newEstablishment, newUser, rpc, sql } from "../db/helpers";

test("landing : démo interactive, calculateur, demande de démo, SEO", async ({ page, request }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("La carte de fidélité qui fait revenir vos habitués.");
  await expect(page.getByText("Sans carte bancaire · 19,90 € HT/mois après l’essai si vous continuez")).toBeVisible();

  // Carte de démo : 6/8 → deux achats → cadeau → utilisation → recommencer.
  const demo = page.getByTestId("demo-card");
  await expect(demo.getByTestId("demo-progress")).toHaveText("6 / 8");
  await demo.getByRole("button", { name: "Simuler un achat" }).click();
  await demo.getByRole("button", { name: "Simuler un achat" }).click();
  await expect(demo).toContainText("Cadeau débloqué");
  await expect(demo.getByTestId("demo-progress")).toHaveText("0 / 8");
  await demo.getByRole("button", { name: "Utiliser le cadeau" }).click();
  await expect(demo.getByRole("button", { name: "Utiliser le cadeau" })).toHaveCount(0);
  await demo.getByRole("button", { name: "Recommencer" }).click();
  await expect(demo.getByTestId("demo-progress")).toHaveText("6 / 8");
  await demo.getByRole("button", { name: "Barbier" }).click();
  await expect(demo).toContainText("Barbier Exemple");
  // Simulateur par métier : coffee shop par défaut (120 clients/jour, 50 % d'habitués, 26 jours, ticket 6 €,
  // marge 4 €, 10 tampons, cadeau à 1,50 € utilisé une fois sur deux), hypothèse prudente de Cumul8 (+5 % de passages).
  const calc = page.getByTestId("calculator");
  await expect(calc.getByRole("button", { name: /Coffee shop/ })).toHaveAttribute("aria-pressed", "true");
  await expect(calc.getByTestId("calc-ca")).toHaveText("468,00 €");
  await expect(calc.getByTestId("calc-cadeaux")).toHaveText("122,85 €");
  await expect(calc.getByTestId("calc-gain")).toHaveText("169,25 €");
  await expect(calc.getByTestId("calc-seuil")).toHaveText("2");
  await expect(calc).toContainText("Cumul8 est payé dès 2 cafés de plus par jour");
  await expect(calc.getByTestId("calc-habitue")).toContainText("Un habitué qui part, c’est 900 €");
  await expect(calc.getByRole("link", { name: /Lancer ma carte de fidélité/ })).toHaveAttribute("href", "/inscription");
  await expect(calc.getByTestId("calc-projection")).toContainText("1 fois de plus toutes les 20 visites");
  await expect(calc.getByTestId("calc-rassure")).toContainText("sans carte bancaire");
  await expect(calc.getByRole("button", { name: /souvent/ })).toHaveCount(0); // plus de pari demandé au commerçant
  await calc.getByLabel("Clients par jour").fill("0");
  await expect(calc.getByTestId("calc-gain")).toHaveText("-19,90 €");
  await expect(calc).toContainText("Perte estimée");
  // Changer de métier remet des valeurs et un vocabulaire adaptés ; les hypothèses restent ajustables.
  await calc.getByRole("button", { name: /Barbier/ }).click();
  await expect(calc.getByLabel("Clients par jour")).toHaveValue("20");
  await expect(calc.getByTestId("calc-gain")).toHaveText("109,60 €");
  await expect(calc).toContainText("taille de barbe offerte");
  await calc.getByText("Ajuster nos hypothèses").click();
  await calc.getByLabel(/Passages en plus des habitués/).fill("10");
  await expect(calc.getByTestId("calc-gain")).toHaveText("407,10 €");
  await calc.getByLabel(/Tampons pour obtenir/).fill("0");
  await expect(calc).toContainText("Corrigez les champs signalés");

  // Demande de démo enregistrée (non attribuée).
  const business = `Snack test ${Date.now()}`;
  await page.getByLabel("Nom du commerce").fill(business);
  await page.getByLabel("Votre nom").fill("Test");
  await page.getByLabel(/Email ou téléphone/).fill("contact@exemple.fr");
  await page.getByRole("button", { name: /Demander une démo/ }).click();
  await expect(page.getByText(/demande est enregistrée/)).toBeVisible();
  const rows = await sql("select status from public.demo_requests where business_name=$1", [business]);
  expect(rows).toEqual([{ status: "new" }]);

  // SEO : robots exclut les pages privées et les cartes ; en-têtes privés sur les cartes.
  const robots = await (await request.get("/robots.txt")).text();
  expect(robots).toContain("Disallow: /manager");
  expect(robots).toContain("Disallow: /e/");
  const carte = await request.get("/carte");
  expect(carte.headers()["x-robots-tag"]).toContain("noindex");
  expect(carte.headers()["cache-control"]).toContain("no-store");
});

test("export CSV : gérant uniquement, formules neutralisées", async ({ browser }) => {
  const owner = await newUser("export");
  const est = await newEstablishment(owner.client, { cooldown: 0 });
  const card = await newCard(est.slug);
  const l = await rpc<any>(owner.client, "staff_lookup", { p_est: est.id, p_scan_token: card.scan });
  await rpc(owner.client, "staff_add_stamp", { p_est: est.id, p_card_id: l.card_id, p_idempotency_key: key() });

  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await page.goto("/connexion");
  await page.getByLabel("Email").fill(owner.email);
  await page.getByLabel("Mot de passe").fill(owner.password);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await expect(page).toHaveURL(/manager$/);
  await page.goto(`/manager/${est.id}`);
  await expect(page.getByText("Taux de deuxième visite à 30 jours")).toBeVisible();
  await expect(page.getByText("Recul insuffisant")).toBeVisible();
  const csv = await (await ctx.request.get(`/manager/${est.id}/export?type=cartes`)).text();
  expect(csv).toContain("carte;creee_le;tampons_cycle_en_cours");
  expect(csv).toMatch(/;1;0;0;/);

  // Un autre gérant n'exporte pas ces données.
  const intruder = await newUser("export-intrus");
  const ctx2 = await browser.newContext();
  const p2 = await ctx2.newPage();
  await p2.goto("/connexion");
  await p2.getByLabel("Email").fill(intruder.email);
  await p2.getByLabel("Mot de passe").fill(intruder.password);
  await p2.getByRole("button", { name: "Se connecter" }).click();
  await expect(p2).toHaveURL(/manager$/);
  expect((await ctx2.request.get(`/manager/${est.id}/export?type=cartes`)).status()).toBe(403);
});
