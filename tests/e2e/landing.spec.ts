import { test, expect } from "@playwright/test";
import { key, newCard, newEstablishment, newUser, rpc, sql } from "../db/helpers";

test("landing : démo interactive, calculateur, demande de démo, SEO", async ({ page, request }) => {
  await page.goto("/?v=a");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("La carte de fidélité qui fait revenir vos habitués.");
  await expect(page.getByText("Sans carte bancaire · 19,90 €/mois après l’essai si vous continuez")).toBeVisible();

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
  // Parcours client animé dans le premier écran, liens réseaux, vidéos.
  await expect(page.getByTestId("parcours-anime")).toBeVisible();
  await expect(page.getByRole("link", { name: /Demander une démo/ }).first()).toHaveAttribute("href", "#rendez-vous");
  await expect(page.getByRole("link", { name: /sur Instagram/ })).toHaveAttribute("href", "https://www.instagram.com/getcumul8/");
  await expect(page.getByRole("link", { name: /sur TikTok/ })).toHaveAttribute("href", "https://www.tiktok.com/@getcumul8");
  await expect(page.locator("#videos video")).toHaveCount(3);
  await expect(page.getByText("Zéro triche")).toHaveCount(0);
  await expect(page.getByText("Aucun nom ni téléphone requis pour créer sa carte")).toBeVisible();
  for (const src of await page.locator("#videos video").evaluateAll((v) => v.map((e) => (e as HTMLVideoElement).getAttribute("src")))) {
    expect((await request.get(src!)).status()).toBe(200);
  }

  // Simulateur : coffee shop par défaut (120 clients/jour, 50 % d'habitués, 26 jours, 30 % d'adoption, ticket 6 €,
  // marge 4 €, 10 tampons, cadeau à 1,50 € utilisé une fois sur deux) : 468 passages de porteurs de carte par mois.
  const calc = page.getByTestId("calculator");
  await expect(calc.getByRole("button", { name: /Coffee shop/ })).toHaveAttribute("aria-pressed", "true");
  await expect(calc.getByTestId("calc-exemple")).toContainText("pas une moyenne du secteur");
  await expect(calc.getByTestId("calc-resultat-0")).toContainText("−55 €");
  await expect(calc.getByTestId("calc-resultat-0")).toContainText("perte");
  await expect(calc.getByTestId("calc-ca-3")).toHaveText("84 €");
  await expect(calc.getByTestId("calc-marge-3")).toHaveText("+56 €");
  await expect(calc.getByTestId("calc-resultat-5")).toContainText("+37 €");
  await expect(calc.getByTestId("calc-ca-5")).toHaveText("140 €");
  await expect(calc.getByTestId("calc-seuil")).toContainText("3 % de passages en plus");
  await expect(calc.getByRole("link", { name: /Tester avec mes vrais clients/ })).toHaveAttribute("href", "/inscription");
  // Le taux d'adoption est modifiable : personne ne prend la carte → seul l'abonnement reste.
  await calc.getByLabel(/Habitués qui prennent la carte/).fill("0");
  await expect(calc.getByTestId("calc-resultat-5")).toContainText("−20 €");
  await expect(calc.getByTestId("calc-seuil")).toContainText("coûte autant ou plus");
  await calc.getByLabel(/Habitués qui prennent la carte/).fill("30");
  // Changer de métier remet des valeurs d'exemple et un vocabulaire adaptés.
  await calc.getByRole("button", { name: /Barbier/ }).click();
  await expect(calc.getByLabel("Clients par jour")).toHaveValue("20");
  await expect(calc).toContainText("taille de barbe offerte");
  await calc.getByText("Ajuster les autres hypothèses").click();
  await calc.getByLabel(/Tampons pour obtenir/).fill("0");
  await expect(calc).toContainText("Corrigez les champs signalés");

  // Demande de démo enregistrée (non attribuée).
  const formDemo = page.getByTestId("form-demo");
  const business = `Snack test ${Date.now()}`;
  await formDemo.getByLabel("Nom du commerce").fill(business);
  await formDemo.getByLabel("Votre nom").fill("Test");
  await formDemo.getByLabel(/Email ou téléphone/).fill("contact@exemple.fr");
  await formDemo.getByRole("button", { name: /Demander une démo/ }).click();
  await expect(page.getByText(/demande est enregistrée/)).toBeVisible();
  const rows = await sql("select status, sector, message from public.demo_requests where business_name=$1", [business]);
  expect(rows).toEqual([{ status: "new", sector: null, message: null }]);

  // Aperçu personnalisé gratuit : formulaire court (4 champs), précisions facultatives repliées.
  const ap = page.getByTestId("form-apercu");
  const boutique = `Barber test ${Date.now()}`;
  await ap.getByLabel("Nom du commerce").fill(boutique);
  await ap.getByLabel(/Email ou téléphone/).fill("contact@exemple.fr");
  await ap.getByRole("button", { name: /aperçu gratuit/ }).click();
  await expect(ap.getByLabel("Instagram ou site internet")).toHaveJSProperty("validity.valueMissing", true);
  await ap.getByLabel("Instagram ou site internet").fill("@barbertest");
  await ap.getByLabel(/J’autorise Cumul8/).check();
  await ap.getByText("Ajouter des précisions").click();
  await ap.getByLabel("Ville").fill("Toulouse");
  await ap.getByRole("button", { name: /aperçu gratuit/ }).click();
  await expect(page.getByText(/On prépare l’aperçu/)).toBeVisible();
  const ar = await sql("select contact_name, sector, message from public.demo_requests where business_name=$1", [boutique]);
  expect(ar[0].contact_name).toBe("Non précisé");
  expect(ar[0].sector).toBe("Aperçu · à préciser");
  expect(ar[0].message).toContain("Instagram ou site : @barbertest");
  expect(ar[0].message).toContain("Ville : Toulouse");
  expect(ar[0].message).toContain("utilisation autorisée");

  // SEO : robots exclut les pages privées et les cartes ; en-têtes privés sur les cartes.
  const robots = await (await request.get("/robots.txt")).text();
  expect(robots).toContain("Disallow: /manager");
  expect(robots).toContain("Disallow: /e/");
  const carte = await request.get("/carte");
  expect(carte.headers()["x-robots-tag"]).toContain("noindex");
  expect(carte.headers()["cache-control"]).toContain("no-store");
});

test("test A/B de l'accroche : variante forcée par le lien, gardée dans l'onglet, sans cookie", async ({ page, context }) => {
  await page.goto("/?v=b");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Vos clients sont déjà venus. Donnez-leur une raison de revenir.");
  await expect(page.getByRole("link", { name: /Voir ma carte gratuitement/ })).toHaveAttribute("href", "#apercu");
  await expect(page.getByRole("link", { name: /Essayer pendant 30 jours/ })).toHaveAttribute("href", "/inscription");
  await expect(page.getByTestId("parcours-anime")).toBeVisible();
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/Vos clients sont déjà venus/);
  await page.goto("/?v=a");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("La carte de fidélité qui fait revenir vos habitués.");
  expect(await context.cookies()).toEqual([]);
});

test("pages métier : coffee shop et barbier", async ({ page }) => {
  for (const [url, titre, recompense, metier] of [
    ["/coffee-shop", /Ils passent tous les matins/, "Le 11e café offert", /Coffee shop/],
    ["/barbier", /Une coupe toutes les 3 semaines/, "Taille de barbe offerte", /Barbier/],
  ] as const) {
    await page.goto(url);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(titre);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
    await expect(page.locator("#recompenses")).toContainText(recompense);
    await expect(page.getByTestId("calculator").getByRole("button", { name: metier })).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByTestId("demo-card")).toBeVisible();
    await expect(page.getByTestId("form-apercu")).toBeVisible();
    await expect(page.locator("#questions details")).toHaveCount(5);
  }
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
