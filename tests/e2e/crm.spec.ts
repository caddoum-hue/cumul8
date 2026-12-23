import { test, expect, devices } from "@playwright/test";
import { writeFileSync, mkdirSync } from "node:fs";
import { newAdmin, newUser, rpc } from "../db/helpers";

const CAPTURES = process.env.CAPTURES === "1";
const tag = Date.now().toString().slice(-6);
const HEADER = "nom_commerce,secteur,ville,quartier,adresse,code_postal,latitude,longitude,site_internet,instagram,telephone_pro,email_pro,source_nom,source_url,date_verification,potentiel,justification_potentiel,tournee,canal_acquisition,statut,commercial,derniere_interaction,prochaine_action,objections,notes,lien_demo,opposition_prospection";
const csv = [HEADER,
  `Pizzeria Test ${tag},pizzeria,Toulouse,Carmes,1 rue des Tests,31000,43.5975,1.4440,,pizza_${tag},05 61 ${tag.slice(0, 2)} ${tag.slice(2, 4)} ${tag.slice(4)},,Site officiel,https://exemple.invalid,2026-12-16,A,Habitués nombreux,T-${tag},terrain,a_qualifier,,,Passer le matin,,,,non`,
  `Barber Test ${tag},barbershop,Toulouse,Carmes,3 rue des Tests,31000,,,,,,,Fiche publique,https://exemple.invalid/b,2026-12-16,B,,T-${tag},terrain,a_contacter,,,,,,,non`,
  `Pizzeria Test ${tag},pizzeria,Toulouse,Carmes,1 rue des Tests,31000,,,,,,,,,,,,,,,,,,,,,`,
  `Sans code postal ${tag},pizzeria,Toulouse,,,310,,,,,,,,,,,,,,,,,,,,,`,
].join("\n");

async function login(page: import("@playwright/test").Page, email: string, password: string) {
  await page.goto("/connexion");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Mot de passe").fill(password);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await expect(page).toHaveURL(/\/manager(\/[0-9a-f-]{36}(\/scan)?)?$/);
}

test("CRM : import CSV avec doublons, pipeline filtré, fiche, journal, relance, terrain mobile, tableau de bord", async ({ browser }) => {
  const admin = await newAdmin();
  const sales = await newUser("e2e-crm");
  await rpc(admin.client, "admin_grant_sales", { p_email: sales.email });
  mkdirSync("test-results", { recursive: true });
  const file = `test-results/import-${tag}.csv`;
  writeFileSync(file, csv);

  const page = await (await browser.newContext()).newPage();
  await login(page, sales.email, sales.password);
  await page.goto("/sales/import");
  await page.getByLabel("Fichier CSV").setInputFiles(file);
  await expect(page.getByText("4 lignes lues, 3 valides, 1 en erreur.")).toBeVisible();
  await expect(page.getByText(/Prêt : 2 prospects à importer/)).toBeVisible();
  await expect(page.getByText("Doublon : doublon d'une ligne précédente du fichier")).toBeVisible();
  await expect(page.getByText(/code postal à 5 chiffres/)).toBeVisible();
  if (CAPTURES) await page.screenshot({ path: "test-results/crm-import.png", fullPage: true });
  await page.getByRole("button", { name: "Importer 2 prospects" }).click();
  await expect(page.getByText("2 prospects importés.")).toBeVisible();

  await page.goto(`/sales?tournee=T-${tag}`);
  await expect(page.getByRole("region", { name: "À qualifier" }).getByText(`Pizzeria Test ${tag}`)).toBeVisible();
  await expect(page.getByRole("region", { name: "À contacter" }).getByText(`Barber Test ${tag}`)).toBeVisible();
  await page.goto(`/sales?tournee=T-${tag}&secteur=barbershop`);
  await expect(page.getByText(`Pizzeria Test ${tag}`)).toHaveCount(0);
  if (CAPTURES) await page.screenshot({ path: "test-results/crm-pipeline.png", fullPage: true });

  await page.getByText(`Barber Test ${tag}`).click();
  await expect(page.getByRole("heading", { name: new RegExp(`Barber Test ${tag}`) })).toBeVisible();
  await page.getByLabel("Résumé").fill("Gérant absent, repasser jeudi");
  await page.getByLabel("Nouveau statut").selectOption("contacte");
  await page.getByRole("button", { name: "Noter" }).click();
  await expect(page.getByText("Noté dans le journal.")).toBeVisible();
  await page.getByLabel("Action", { exact: true }).fill("Repasser avec l'aperçu");
  await page.getByLabel("Pour le").fill("2020-01-01");
  await page.getByRole("button", { name: "Programmer" }).click();
  await expect(page.getByText("Relance programmée.")).toBeVisible();
  await page.reload();
  await expect(page.getByText("Visite : Gérant absent, repasser jeudi")).toBeVisible();
  await expect(page.getByText("Statut : À contacter → Contacté")).toBeVisible();

  await page.goto("/sales/relances");
  await expect(page.getByRole("link", { name: `Barber Test ${tag}` })).toBeVisible();
  await page.getByLabel("Fait : Repasser avec l'aperçu").click();
  await expect(page.getByText("En retard (0)")).toBeVisible();

  await page.goto("/sales/tableau-de-bord");
  await expect(page.getByRole("cell", { name: "Prospection terrain" })).toBeVisible();
  await expect(page.getByText("Aucune commission estimée.")).toBeVisible();
  await expect(page.getByText("Taux de réponse")).toBeVisible();
  await expect(page.getByText("MRR réel (prospects liés)")).toBeVisible();

  // Terrain sur téléphone : pas de débordement horizontal, gros boutons.
  const phone = await browser.newContext({ ...devices["iPhone 13"] });
  const mp = await phone.newPage();
  await login(mp, sales.email, sales.password);
  await mp.goto(`/sales/terrain?tournee=T-${tag}`);
  await expect(mp.getByText("2 commerces")).toBeVisible();
  await expect(mp.getByRole("link", { name: "Itinéraire" }).first()).toBeVisible();
  await expect(mp.getByRole("link", { name: "Appeler" })).toHaveAttribute("href", /^tel:05/);
  expect(await mp.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  if (CAPTURES) await mp.screenshot({ path: "test-results/crm-terrain-mobile.png", fullPage: true });
  await mp.goto(`/sales/prospect/${await page.evaluate(() => "nouveau")}`);
  expect(await mp.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await mp.goto(`/sales?tournee=T-${tag}`);
  expect(await mp.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  if (CAPTURES) await mp.screenshot({ path: "test-results/crm-pipeline-mobile.png", fullPage: true });

  // Export au format d'import.
  const res = await page.request.get(`/sales/export?tournee=T-${tag}`);
  expect(res.status()).toBe(200);
  const body = await res.text();
  expect(body.split("\r\n")[0]).toBe("\uFEFF" + HEADER.replaceAll(",", ";") + ";variante_message;motif_refus;test;contact");
  expect(body).toContain(`Barber Test ${tag}`);
});
