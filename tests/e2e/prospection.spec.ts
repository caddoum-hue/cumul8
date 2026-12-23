import { test, expect, devices, type Page } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";
import { newAdmin, newUser, rpc } from "../db/helpers";

const CAPTURES = process.env.CAPTURES === "1";
const tag = Date.now().toString().slice(-6);
// Commerces fictifs.
const base = { city: "Toulouse", postal_code: "31000", data_source: "Sirene et BODACC", registry_url: "https://annuaire-entreprises.data.gouv.fr/entreprise/111111111" };
const prospects = [
  { ...base, business_name: `Café Ouvert ${tag}`, activity: "coffee_shop", address: "1 rue des Tests", latitude: "43.6000", longitude: "1.4400", instagram: `cafe_${tag}`, instagram_confidence: "confirme", email: `cafe-${tag}@exemple.fr`, facebook: "https://www.facebook.com/cafe-exemple", event_type: "ouverture", event_on: "2026-12-10", opening_verified: true, opening_on: new Date(Date.now() - 6 * 864e5).toISOString().slice(0, 10), independent: true, rne_opposition: false },
  { ...base, business_name: `Snack Reprise ${tag}`, activity: "fast_food", address: "2 rue des Tests", latitude: "43.6003", longitude: "1.4401", instagram: `snack_${tag}`, instagram_confidence: "probable", event_type: "reprise", event_on: "2026-12-01", independent: true, rne_opposition: false },
  { ...base, business_name: `Bar Registre ${tag}`, activity: "bar", address: "3 rue des Tests", latitude: "43.6004", longitude: "1.4402", instagram: `bar_${tag}`, instagram_confidence: "confirme", rne_opposition: true },
  { ...base, business_name: `Pizza Terrain ${tag}`, activity: "pizzeria", postal_code: "31300", address: "4 avenue Lointaine", latitude: "43.6400", longitude: "1.3900", instagram_confidence: "introuvable", rne_opposition: false },
];

async function login(page: Page, email: string, password: string) {
  await page.goto("/connexion");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Mot de passe").fill(password);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await expect(page).toHaveURL(/manager$/);
}
const shot = (page: Page, name: string) => (CAPTURES ? page.screenshot({ path: `test-results/prosp-${name}.png`, fullPage: true }) : Promise.resolve());

test("Prospection : accès réservé", async ({ browser }) => {
  const merchant = await newUser("e2e-commercant");
  const page = await (await browser.newContext()).newPage();
  await page.goto("/sales/prospection");
  await expect(page).toHaveURL(/connexion/);
  await login(page, merchant.email, merchant.password);
  for (const p of ["", "/session", "/terrain", "/import"]) expect((await page.goto(`/sales/prospection${p}`))!.status()).toBe(404);
});

test("Prospection : import, filtres, messages, statuts, session, terrain, opposition", async ({ browser }) => {
  const admin = await newAdmin();
  const sales = await newUser("e2e-prosp");
  await rpc(admin.client, "admin_grant_sales", { p_email: sales.email });
  mkdirSync("test-results", { recursive: true });
  const file = `test-results/prospects-${tag}.json`;
  writeFileSync(file, JSON.stringify({ format: "cumul8-prospection-1", prospects }));
  const context = await browser.newContext({ permissions: ["clipboard-read", "clipboard-write"] });
  // Les réseaux sociaux ne sont jamais réellement ouverts pendant le test.
  await context.route(/instagram\.com|facebook\.com|google\.com/, (r) => r.fulfill({ contentType: "text/html", body: "ok" }));
  const page = await context.newPage();
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  await login(page, sales.email, sales.password);

  // Import : aperçu, écriture, puis second passage sans doublon.
  await page.goto("/sales/prospection/import");
  await page.getByLabel("Fichier JSON").setInputFiles(file);
  await page.getByRole("button", { name: "Importer 4 commerces" }).click();
  await expect(page.getByText("Import terminé")).toBeVisible();
  await page.getByLabel("Fichier JSON").setInputFiles([]);
  await page.getByLabel("Fichier JSON").setInputFiles(file);
  await expect(page.getByText("Aperçu, rien n’est encore enregistré")).toBeVisible();
  await expect(page.getByText("même nom et code postal").first()).toBeAttached();
  await page.getByLabel("Fichier CSV ReplyPro").setInputFiles({ name: "replypro.csv", mimeType: "text/csv", buffer: Buffer.from(`Commerce;Email;Statut\nAncien ${tag};ancien-${tag}@exemple.fr;envoyé`) });
  await page.getByRole("button", { name: "Importer 1 commerce" }).click();
  await expect(page.getByText("Import terminé")).toBeVisible();

  // Tableau : indicateurs, recherche instantanée, filtres.
  await page.goto("/sales/prospection");
  await expect(page.getByTestId("total")).toHaveText("5");
  const rows = page.locator(".prosp-table tbody tr");
  await expect(rows).toHaveCount(5);
  await page.getByLabel("Rechercher", { exact: true }).fill("pizza loin");
  await expect(rows).toHaveCount(1);
  await page.getByRole("button", { name: "Effacer les filtres" }).click();
  for (const [label, value, n] of [["Code postal", "31300", 1], ["Secteur", "bar", 1], ["Ouverture ou reprise", "verifiee", 1], ["Ouverture ou reprise", "reprise", 1], ["Contact disponible", "email", 2],
    ["Contact disponible", "facebook", 1], ["Contact disponible", "aucun", 1], ["Confiance Instagram", "probable", 1], ["Vue", "pret", 2], ["Vue", "a_contacter", 4], ["Vue", "contactes", 1], ["Vue", "terrain", 2], ["Vue", "interesses", 0], ["Statut", "email_envoye", 1]] as const) {
    await page.getByLabel(label, { exact: true }).selectOption(value);
    await expect(rows, `${label} = ${value}`).toHaveCount(n);
    await page.getByRole("button", { name: "Effacer les filtres" }).click();
  }
  await expect(rows.first()).toContainText(`Café Ouvert ${tag}`); // meilleur score en tête
  await expect(rows.filter({ hasText: "Bar Registre" }).getByRole("button", { name: /DM/ })).toHaveCount(0);

  // Fiche : ouvrir Instagram copie le message mais ne change pas le statut.
  await page.getByRole("link", { name: `Café Ouvert ${tag}`, exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: `Café Ouvert ${tag}` })).toBeVisible();
  await expect(page.getByLabel("Texte")).toHaveValue(/Félicitations pour votre ouverture/);
  const [popup] = await Promise.all([context.waitForEvent("page"), page.getByRole("button", { name: "Copier DM et ouvrir Instagram" }).click()]);
  expect(popup.url()).toBe(`https://www.instagram.com/cafe_${tag}/`);
  await popup.close();
  await page.bringToFront();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(/^Bonjour 😊 Félicitations/);
  await page.reload();
  await expect(page.getByTestId("statut")).toHaveText("Nouveau");
  // Message modifié et gardé, email prêt.
  await page.getByLabel("Texte").fill("Ma version du message");
  await page.getByRole("button", { name: "Enregistrer ma version" }).click();
  await expect(page.getByText("Votre version est enregistrée")).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Texte")).toHaveValue("Ma version du message");
  await page.getByRole("button", { name: "Rétablir le modèle" }).click();
  await expect(page.getByLabel("Texte")).toHaveValue(/Félicitations/);
  await page.getByRole("tab", { name: "Email" }).click();
  const mail = await page.getByRole("link", { name: "Préparer l’email" }).getAttribute("href");
  expect(mail).toContain(`mailto:cafe-${tag}@exemple.fr?subject=`);
  expect(decodeURIComponent(mail!)).toContain("L'équipe Cumul8");
  await page.getByRole("tab", { name: "Facebook" }).click();
  await expect(page.getByRole("button", { name: "Copier le message et ouvrir Facebook" })).toBeEnabled();
  // Contact noté, relance, anti double sollicitation.
  await page.getByRole("tab", { name: "Instagram" }).click();
  await page.getByRole("button", { name: "J’ai envoyé ce message" }).click();
  await expect(page.getByTestId("statut")).toHaveText("DM envoyé");
  await expect(page.getByText(/Relance prévue le/).first()).toBeVisible();
  await page.getByRole("button", { name: "J’ai envoyé ce message" }).click();
  await expect(page.getByText("moins de 3 jours")).toBeVisible();
  await page.getByRole("button", { name: "Annuler" }).click();
  await page.getByLabel("Statut").selectOption("interesse");
  await expect(page.getByTestId("statut")).toHaveText("Intéressé");
  await page.getByLabel("Note").fill("Rappeler Marie");
  await page.getByRole("button", { name: "Ajouter la note" }).click();
  await expect(page.getByText("Note : Rappeler Marie")).toBeVisible();
  await page.getByLabel("Note").fill("Numéro faux");
  await page.getByRole("button", { name: "Signaler une erreur" }).click();
  await expect(page.getByText("Erreur signalée : Numéro faux").first()).toBeVisible();
  await page.getByLabel("Relancer le").fill("2030-01-15");
  await page.getByRole("button", { name: "Programmer" }).click();
  await expect(page.getByText("Relance programmée le 15/01/30.")).toBeVisible();
  await page.getByText("Modifier la fiche").click();
  await page.getByLabel("Téléphone", { exact: true }).fill("05 61 00 00 00");
  await page.getByRole("button", { name: "Enregistrer la fiche" }).click();
  await expect(page.getByRole("link", { name: "05 61 00 00 00" })).toBeVisible();
  await shot(page, "fiche");

  // Refus au registre : messages bloqués, pas de déblocage pour un commercial.
  await page.goto("/sales/prospection");
  await page.getByRole("link", { name: `Bar Registre ${tag}`, exact: true }).click();
  await expect(page.getByText("Refus de prospection au registre.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Copier DM et ouvrir Instagram" })).toBeDisabled();
  await expect(page.getByText("Débloquer cette fiche")).toHaveCount(0);

  // Session : file figée, compteur, résultats.
  await page.goto("/sales/prospection/session");
  await page.getByRole("button", { name: /Tous les prospects non contactés/ }).click();
  await expect(page.getByTestId("compteur")).toHaveText("1 sur 3");
  await page.getByRole("heading", { level: 1, name: `Snack Reprise ${tag}` }).waitFor();
  await expect(page.getByLabel("Texte")).not.toHaveValue(/Félicitations/);
  await page.getByRole("button", { name: "J’ai envoyé ce message" }).click();
  await expect(page.getByTestId("compteur")).toHaveText("2 sur 3");
  await expect(page.getByText("1 contacté", { exact: false }).first()).toBeVisible();
  await page.getByRole("button", { name: "Passer", exact: true }).click();
  await expect(page.getByTestId("compteur")).toHaveText("3 sur 3");
  // La fiche bloquée arrive en dernier : un message déjà parti se note sans lever le blocage ni programmer de relance.
  await page.getByRole("heading", { level: 1, name: `Bar Registre ${tag}` }).waitFor();
  await expect(page.getByRole("button", { name: "J’ai envoyé ce message" })).toHaveCount(0);
  await page.getByRole("button", { name: "Message déjà envoyé" }).click();
  await expect(page.getByRole("heading", { name: "Session terminée" })).toBeVisible();
  await page.goto("/sales/prospection");
  await page.getByRole("link", { name: `Bar Registre ${tag}`, exact: true }).click();
  await expect(page.getByTestId("statut")).toHaveText("DM envoyé");
  await expect(page.getByText(/déjà envoyé, noté sur une fiche bloquée/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Copier DM et ouvrir Instagram" })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Message déjà envoyé" })).toHaveCount(0);
  await page.goto("/sales/prospection/session");
  await expect(page.getByRole("button", { name: /Relances du jour/ })).toBeDisabled();
  await page.getByRole("button", { name: /Tous les prospects non contactés/ }).click();
  await expect(page.getByTestId("compteur")).toHaveText("1 sur 1");
  await page.getByRole("button", { name: "Non pertinent" }).click();
  await page.getByLabel("Raison", { exact: true }).fill("Fermé");
  await page.getByRole("button", { name: "Valider" }).click();
  await expect(page.getByRole("heading", { name: "Session terminée" })).toBeVisible();

  await page.goto("/sales/prospection");
  await page.getByLabel("Rechercher", { exact: true }).fill("Pizza Terrain");
  // Écarté par erreur : la fiche se remet dans la liste.
  await page.getByLabel("Vue", { exact: true }).selectOption("ecartes");
  await page.getByRole("link", { name: `Pizza Terrain ${tag}`, exact: true }).click();
  await page.getByRole("button", { name: "Remettre dans la liste" }).click();
  await expect(page.getByText("Remis dans la liste.")).toBeVisible();

  // Terrain sur téléphone : regroupement, tournée, résultat de visite.
  const mobile = await browser.newContext({ ...devices["iPhone 14"], defaultBrowserType: undefined, storageState: await context.storageState() } as object);
  const m = await mobile.newPage();
  await m.goto("/sales/prospection/terrain");
  await m.getByLabel("Commerces").selectOption("tous");
  await m.getByRole("button", { name: "Tout cocher" }).first().click();
  const route = await m.getByRole("link", { name: "Ouvrir l’itinéraire à pied" }).getAttribute("href");
  expect(route).toContain("google.com/maps/dir/");
  await m.getByLabel("Regrouper par").selectOption("rue");
  await expect(m.getByRole("heading", { name: /Rue des Tests/ })).toBeVisible();
  await page.goto("/sales/prospection/terrain");
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  const stop = m.locator(".arret").filter({ hasText: "Pizza Terrain" });
  await stop.getByText("Noter ma visite").click();
  await stop.getByLabel("Note (facultatif)").fill("Patron en vacances");
  await stop.getByRole("button", { name: "Repasser" }).click();
  await expect(stop.getByText(/Visite notée : À relancer/)).toBeVisible();
  expect(await m.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  await shot(m, "terrain-mobile");
  await m.goto("/sales/prospection");
  expect(await m.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  await shot(m, "tableau-mobile");

  // Ne plus contacter : confirmation, coordonnées effacées, réimport refusé.
  await page.goto("/sales/prospection");
  await page.getByRole("link", { name: `Snack Reprise ${tag}`, exact: true }).click();
  await page.getByRole("button", { name: "Ne plus contacter" }).click();
  await page.getByRole("button", { name: "Confirmer" }).click();
  await expect(page.getByText("Ce commerce a demandé à ne plus être contacté.")).toBeVisible();
  await expect(page.getByText(`@snack_${tag}`)).toHaveCount(0);
  await page.goto("/sales/prospection/import");
  await page.getByLabel("Fichier JSON").setInputFiles(file);
  await expect(page.getByText(`Snack Reprise ${tag} : ne plus contacter`)).toBeAttached();
  expect(errors).toEqual([]);
});
