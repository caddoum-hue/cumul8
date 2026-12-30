import { test, expect } from "@playwright/test";
import { key, newCard, newEstablishment, newUser, rpc, sql } from "../db/helpers";

test("site vitrine : accueil, carrousel, tarif, démo, sans simulateur, SEO", async ({ page, request }) => {
  await page.goto("/?v=a");
  await expect(page.locator(".v-accroche:visible")).toHaveText("Transformez chaque visite en envie de revenir.");
  await expect(page.locator("h1")).toHaveText(["La carte de fidélité digitale des commerces indépendants"]);
  expect(JSON.parse((await page.locator('script[type="application/ld+json"]').textContent())!)["@graph"]).toHaveLength(2);
  await expect(page.getByText("Ensuite 19,90 € par mois, sans engagement, si vous continuez.")).toBeVisible();
  await expect(page.getByRole("link", { name: /Créer ma carte gratuitement/ }).first()).toHaveAttribute("href", "/inscription");
  // Plus de simulateur ni de projection financière sur le site public.
  await expect(page.getByTestId("calculator")).toHaveCount(0);
  await expect(page.getByText(/simulateur/i)).toHaveCount(0);
  await expect(page.locator("#simulateur")).toHaveCount(0);

  // Carrousel de cartes d'exemple : flèches et clavier.
  const info = page.locator(".v-carrousel-info b");
  const avant = await info.textContent();
  await page.getByRole("button", { name: "Carte suivante" }).click();
  await expect(info).not.toHaveText(avant!);
  await expect(page.getByText("Commerces fictifs, cartes réalisées avec l’éditeur de Cumul8.")).toBeVisible();

  // Tarif : une seule source de vérité (src/lib/pricing.ts).
  const tarif = page.locator("#tarifs");
  await expect(tarif.locator(".v-montant b")).toHaveText("19,90 €");
  await tarif.getByRole("button", { name: /Annuel/ }).click();
  await expect(tarif.locator(".v-montant b")).toHaveText("199,00 €");
  await expect(tarif.locator(".detail")).toContainText("16,58 €");
  await expect(tarif.locator(".detail")).toContainText("39,80 €");

  // Démo : 2/5 → trois passages → cadeau → utilisation → recommencer.
  const demo = page.getByTestId("demo-card");
  await expect(demo.getByTestId("demo-progress")).toHaveText("2 / 5");
  for (let i = 0; i < 3; i++) await demo.getByRole("button", { name: "Simuler un passage" }).click();
  await expect(demo).toContainText("Cadeau disponible");
  await expect(demo.getByTestId("demo-progress")).toHaveText("0 / 5");
  await demo.getByRole("button", { name: "Utiliser le cadeau" }).click();
  await expect(demo.getByRole("button", { name: "Utiliser le cadeau" })).toBeDisabled();
  await demo.getByRole("button", { name: "Recommencer" }).click();
  await expect(demo.getByTestId("demo-progress")).toHaveText("2 / 5");
  await demo.getByRole("button", { name: "Barber" }).click();
  await expect(demo).toContainText("Maison Lame");

  // Réseaux sociaux dans le pied de page.
  await expect(page.locator("footer").getByRole("link", { name: "Instagram" })).toHaveAttribute("href", "https://www.instagram.com/getcumul8/");
  await expect(page.locator("footer").getByRole("link", { name: "TikTok" })).toHaveAttribute("href", "https://www.tiktok.com/@getcumul8");

  // Anciens liens partagés : #apercu mène au formulaire d'aperçu, en gardant les UTM.
  await page.goto("/?utm_source=instagram&utm_medium=dm#apercu");
  await expect(page).toHaveURL(/\/contact\?utm_source=instagram&utm_medium=dm#apercu$/);
  for (const [de, vers] of [["/simulateur", "/"], ["/guides", "/guide"], ["/prix", "/tarifs"]]) {
    const r = await request.get(de, { maxRedirects: 0 });
    expect(r.status()).toBe(308);
    expect(r.headers().location).toBe(vers);
  }

  // Pages vitrine et vidéos.
  for (const url of ["/fonctionnalites", "/guide", "/tarifs", "/demo", "/contact"]) expect((await request.get(url)).status()).toBe(200);
  await page.goto("/demo");
  await expect(page.locator("#videos video")).toHaveCount(3);
  for (const src of await page.locator("#videos video").evaluateAll((v) => v.map((e) => (e as HTMLVideoElement).getAttribute("src")))) {
    expect((await request.get(src!)).status()).toBe(200);
  }

  // SEO : robots exclut les pages privées et les cartes ; en-têtes privés sur les cartes et les démos commerciales.
  const robots = await (await request.get("/robots.txt")).text();
  expect(robots).toContain("Disallow: /manager");
  expect(robots).toContain("Disallow: /e/");
  const carte = await request.get("/carte");
  expect(carte.headers()["x-robots-tag"]).toContain("noindex");
  expect(carte.headers()["cache-control"]).toContain("no-store");
  expect((await request.get("/demo/inconnu")).headers()["x-robots-tag"]).toContain("noindex");
  expect((await request.get("/demo")).headers()["x-robots-tag"]).toBeUndefined();
  const sitemap = await (await request.get("/sitemap.xml")).text();
  for (const p of ["/fonctionnalites", "/guide", "/tarifs", "/coffee-shop", "/barbier", "/restaurant", "/boulangerie", "/coiffeur", "/institut-de-beaute", "/pizzeria", "/burger", "/toulouse"]) expect(sitemap).toContain(p);
});

test("contact : demande de démo et aperçu gratuit enregistrés", async ({ page }) => {
  await page.goto("/contact");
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
  const ar = await sql("select contact_name, sector, kind, city, link, logo_ok from public.demo_requests where business_name=$1", [boutique]);
  expect(ar[0]).toEqual({ contact_name: "Non précisé", sector: null, kind: "apercu", city: "Toulouse", link: "@barbertest", logo_ok: true });
});

test("test A/B de l'accroche : variante forcée par le lien, gardée dans l'onglet, sans cookie", async ({ page, context }) => {
  await page.goto("/?v=b");
  await expect(page.locator(".v-accroche:visible")).toHaveText("Faites de vos clients des habitués.");
  await page.goto("/");
  await expect(page.locator(".v-accroche:visible")).toHaveText("Faites de vos clients des habitués.");
  await page.goto("/?v=a");
  await expect(page.locator(".v-accroche:visible")).toHaveText("Transformez chaque visite en envie de revenir.");
  expect(await context.cookies()).toEqual([]);
});

test("pages métier et Toulouse : titre, contenu propre, liens, sans simulateur", async ({ page, request }) => {
  const descriptions = new Set<string>();
  for (const [url, h1, recompense, secteur] of [
    ["/coffee-shop", "des cafés et coffee shops.", "Le 11e café offert", "coffee%20shop"],
    ["/barbier", "des barbiers.", "Taille de barbe offerte", "barbier"],
    ["/restaurant", "des restaurants.", "Un dessert offert", "restaurant"],
    ["/boulangerie", "des boulangeries.", "Une viennoiserie offerte", "boulangerie"],
    ["/coiffeur", "des salons de coiffure.", "Un soin offert", "coiffeur"],
    ["/institut-de-beaute", "des instituts de beauté.", "Un soin visage offert", "institut%20de%20beaut%C3%A9"],
    ["/pizzeria", "des pizzerias.", "La 11e pizza offerte", "pizzeria"],
    ["/burger", "des burgers et snacks.", "Un menu offert", "burger"],
    ["/toulouse", "des commerces toulousains.", "Un matcha latte offert", null],
  ] as const) {
    await page.goto(url);
    await expect(page.locator("h1")).toHaveText([`La carte de fidélité ${url === "/coffee-shop" ? "à tampons" : "digitale"} ${h1}`]);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", new RegExp(`${url}$`));
    await expect(page.locator('meta[name="robots"][content*="noindex"]')).toHaveCount(0);
    descriptions.add((await page.locator('meta[name="description"]').getAttribute("content"))!);
    await expect(page.locator("main")).toContainText(recompense);
    await expect(page.getByTestId("calculator")).toHaveCount(0);
    await expect(page.getByTestId("demo-card")).toBeVisible();
    await expect(page.getByRole("link", { name: "Voir ma carte en aperçu" })).toHaveAttribute("href", secteur ? `/contact?secteur=${secteur}#apercu` : "/contact#apercu");
    await expect(page.locator(".v-faq details")).toHaveCount(url === "/coffee-shop" ? 7 : 5);
    await expect(page.getByRole("navigation", { name: "Pages par métier" }).getByRole("link")).toHaveCount(8);
  }
  expect(descriptions.size).toBe(9);
  expect((await request.get("/metier-inconnu")).status()).toBe(404);
});

test("conseils : liste, articles, plan du site", async ({ page, request }) => {
  await page.goto("/conseils");
  const liens = await page.locator(".v-conseils a").evaluateAll((a) => a.map((e) => e.getAttribute("href")!));
  expect(liens).toHaveLength(4);
  const sitemap = await (await request.get("/sitemap.xml")).text();
  for (const url of liens) {
    expect(sitemap).toContain(`${url}</loc>`);
    await page.goto(url);
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", new RegExp(`${url}$`));
    expect(JSON.parse((await page.locator('script[type="application/ld+json"]').textContent())!)["@type"]).toBe("Article");
    for (const l of await page.locator(".v-article footer li a").evaluateAll((a) => a.map((e) => e.getAttribute("href")!))) expect((await request.get(l)).status()).toBe(200);
  }
  expect((await request.get("/conseils/inconnu")).status()).toBe(404);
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
  await expect(page).toHaveURL(/\/manager(\/[0-9a-f-]{36}(\/scan)?)?$/);
  await page.goto(`/manager/${est.id}/statistiques`);
  await expect(page.getByText("Taux de deuxième visite à 30 jours")).toBeVisible();
  await expect(page.getByText("Bientôt")).toBeVisible();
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
  await expect(p2).toHaveURL(/\/manager(\/[0-9a-f-]{36}(\/scan)?)?$/);
  expect((await ctx2.request.get(`/manager/${est.id}/export?type=cartes`)).status()).toBe(403);
});
