import { test, expect, devices, type Page } from "@playwright/test";
import path from "node:path";
import { key, newCard, newEstablishment, newUser, rpc } from "../db/helpers";

// « Personnaliser ma carte » : logo, photo, couleurs, tampons, cadeau ; répercussion sur la carte web
// et sur les images Wallet. Captures à la demande : CAPTURES=1 CAPTURES_DIR=… npx playwright test carte-design
const out = process.env.CAPTURES_DIR;
const shot = async (p: Page, name: string, full = true) => { if (out) await p.screenshot({ path: `${out}/${name}.png`, fullPage: full }); };

test("le gérant personnalise sa carte et le client la voit", async ({ browser, request }) => {
  const owner = await newUser("design");
  const est = await newEstablishment(owner.client, { threshold: 8, cooldown: 0 });
  const card = await newCard(est.slug);
  const looked = await rpc<any>(owner.client, "staff_lookup", { p_est: est.id, p_scan_token: card.scan });
  for (let i = 0; i < 3; i++) await rpc(owner.client, "staff_add_stamp", { p_est: est.id, p_card_id: looked.card_id, p_idempotency_key: key() });

  const ctx = await browser.newContext({ ...devices["iPhone 13"] });
  const p = await ctx.newPage();
  await p.goto("/connexion");
  await p.getByLabel("Email").fill(owner.email);
  await p.getByLabel("Mot de passe").fill(owner.password);
  await p.getByRole("button", { name: "Se connecter" }).click();
  await expect(p).toHaveURL(/\/manager(\/[0-9a-f-]{36}(\/scan)?)?$/);
  await p.goto(`/manager/${est.id}`);
  await p.getByTestId("personnaliser").click();
  await expect(p.getByRole("heading", { name: "Ma carte", exact: true })).toBeVisible();
  await shot(p, "c1-editeur-avant");

  await p.getByTestId("upload-logo").setInputFiles(path.join(__dirname, "fixtures/logo-test.png"));
  await expect(p.getByText("Logo enregistré.")).toBeVisible();
  await p.getByTestId("upload-banniere").setInputFiles(path.join(__dirname, "fixtures/photo-test.jpg"));
  await expect(p.getByText("Photo enregistrée.")).toBeVisible();

  await p.getByRole("button", { name: "Ambiance Espresso" }).click();
  await p.getByRole("radio", { name: "Café" }).click();
  await p.getByLabel("Nom sur la carte").fill("Café Moka");
  await p.getByLabel("Afficher le nom à côté du logo").uncheck();
  // Nombre de tampons modifiable avec une carte en cours (3 tampons) : l'effet est annoncé avant d'enregistrer.
  const seuil = p.getByLabel("Nombre de tampons pour le cadeau");
  await seuil.fill("3");
  await expect(p.getByTestId("effet-seuil")).toContainText("1 cadeau se débloque");
  await expect(p.getByLabel("D’accord, débloquer ce cadeau")).not.toBeChecked();
  await p.getByTestId("effet-seuil").evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
  await shot(p, "c1b-effet-baisse", false);
  await seuil.fill("10");
  await expect(p.getByTestId("effet-seuil")).toContainText("il leur en faudra 10 au lieu de 8");
  await shot(p, "c1c-effet-hausse", false);
  await p.getByLabel("Cadeau", { exact: true }).fill("Un cappuccino offert");
  await p.getByRole("button", { name: "Enregistrer ma carte" }).click();
  await expect(p.getByText(/Carte enregistrée.*réimprimez-la/)).toBeVisible();
  await p.evaluate(() => window.scrollTo(0, 0));
  await shot(p, "c2-editeur-iphone", false);
  await p.getByRole("tab", { name: "Android" }).click();
  await p.getByTestId("apercu").screenshot(out ? { path: `${out}/c3-apercu-android.png` } : {});
  await p.getByRole("tab", { name: "Carte web" }).click();
  await p.getByTestId("apercu").screenshot(out ? { path: `${out}/c4-apercu-web.png` } : {});
  await p.getByRole("tab", { name: "iPhone" }).click();
  await p.getByTestId("apercu").screenshot(out ? { path: `${out}/c5-apercu-iphone.png` } : {});

  // Pas de débordement horizontal sur mobile.
  const deborde = await p.evaluate(() => [...document.querySelectorAll("body *")]
    .filter((el) => el.getBoundingClientRect().right > window.innerWidth + 1).map((el) => `${el.tagName}.${el.className}`).slice(0, 5));
  expect(deborde).toEqual([]);

  // La base reflète les changements.
  const d = await rpc<any>(owner.client, "card_design_get", { p_est: est.id });
  expect(d).toMatchObject({ name: "Café Moka", brand_color: "#3B2418", stamp_icon: "cafe", show_name: false });
  expect(d.program.reward_label).toBe("Un cappuccino offert");
  expect(d.logo_v).toBeTruthy();
  expect(d.banner_v).toBeTruthy();

  // Carte du client : logo et photo affichés.
  const client = await browser.newContext({ ...devices["iPhone 13"] });
  const c = await client.newPage();
  await c.goto(`/carte#k=${card.access_secret}`);
  await expect(c.getByTestId("progress")).toContainText("3 / 10");
  await expect(c.locator(".p-logo")).toBeVisible();
  await expect(c.locator(".p-grid.photo")).toBeVisible();
  await shot(c, "c6-carte-client");

  // Images Wallet servies : logo brut, logo rond (Google), bandeau des tampons (Google).
  for (const url of [`/api/carte/${est.id}/image/logo?v=${d.logo_v}`, `/api/carte/${est.id}/image/banniere?v=${d.banner_v}`,
    `/api/carte/${est.id}/logo-rond`, `/api/carte/${est.id}/tampons?n=3&t=8&v=${d.design_version}`]) {
    const r = await request.get(url);
    expect(r.status(), url).toBe(200);
    expect(r.headers()["content-type"]).toMatch(/^image\//);
    if (out && url.includes("tampons")) (await import("node:fs")).writeFileSync(`${out}/c7-google-bandeau.png`, await r.body());
  }
  expect((await request.get(`/api/carte/${est.id}/tampons?n=9&t=8`)).status()).toBe(404);

  // Retirer le logo.
  const retirer = p.getByRole("button", { name: "Retirer" }).first();
  await retirer.evaluate((el) => el.scrollIntoView({ block: "center" }));
  await retirer.click();
  await expect(p.getByText("Logo retiré.")).toBeVisible();
  expect((await rpc<any>(owner.client, "card_design_get", { p_est: est.id })).logo_v).toBeNull();
});

test("un employé ne peut pas modifier la carte", async ({ browser }) => {
  const owner = await newUser("design-own");
  const est = await newEstablishment(owner.client);
  const intruder = await newUser("design-intrus");
  const ctx = await browser.newContext();
  const p = await ctx.newPage();
  await p.goto("/connexion");
  await p.getByLabel("Email").fill(intruder.email);
  await p.getByLabel("Mot de passe").fill(intruder.password);
  await p.getByRole("button", { name: "Se connecter" }).click();
  await expect(p).toHaveURL(/manager/);
  const r = await p.goto(`/manager/${est.id}/carte`);
  expect(r?.status()).toBe(404);
});
