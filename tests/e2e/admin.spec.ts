import { test, expect } from "@playwright/test";
import { newEstablishment, newUser, sql, totp } from "../db/helpers";

async function login(page: import("@playwright/test").Page, email: string, password: string) {
  await page.goto("/connexion");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Mot de passe").fill(password);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await expect(page).toHaveURL(/\/manager(\/[0-9a-f-]{36}(\/scan)?)?$/);
}

test("Admin : invisible sans drapeau, MFA obligatoire, puis attribution d'un commercial", async ({ browser }) => {
  const nobody = await newUser("e2e-nobody");
  const p0 = await (await browser.newContext()).newPage();
  await login(p0, nobody.email, nobody.password);
  expect((await p0.goto("/admin"))!.status()).toBe(404);
  for (const u of ["/sales", "/controle", "/controle/commerciaux", "/controle/acquisition"]) expect((await p0.goto(u))!.status()).toBe(404);

  const admin = await newUser("e2e-admin");
  await sql("update public.profiles set is_platform_admin = true where id=$1", [admin.id]);
  const page = await (await browser.newContext()).newPage();
  await login(page, admin.email, admin.password);
  await page.getByRole("link", { name: "Centre de contrôle" }).click();
  await expect(page.getByRole("heading", { name: "Vérification en deux étapes" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Centre de contrôle" })).toHaveCount(0);
  await page.goto("/sales/prospection"); // sans vérification, on y est ramené au lieu d'une page introuvable
  await expect(page).toHaveURL(/\/controle$/);
  await page.getByRole("button", { name: "Configurer" }).click();
  const secret = (await page.locator("p.code").textContent())!.trim();
  await page.getByLabel("Code à 6 chiffres").fill("000000");
  await page.getByRole("button", { name: "Valider" }).click();
  await expect(page.getByText("Code incorrect ou expiré.")).toBeVisible();
  await page.getByLabel("Code à 6 chiffres").fill(totp(secret));
  await page.getByRole("button", { name: "Valider" }).click();
  await expect(page.getByRole("heading", { name: "À traiter" })).toBeVisible();
  const menu = page.getByRole("navigation", { name: "Centre de contrôle" });
  for (const [nom, titre] of [["Prospection", "Prospection"], ["Suivi des prospects", "Pipeline"], ["Commerciaux", "Commerciaux"], ["Acquisition", "Acquisition"], ["Admin", "Admin"]]) {
    await menu.getByRole("link", { name: nom, exact: true }).click();
    await expect(page.getByRole("heading", { level: 1, name: titre, exact: true })).toBeVisible();
    await expect(menu.locator('[aria-current="page"]')).toHaveText(nom);
  }
  await expect(page.getByText("Pilotes en essai")).toBeVisible();

  // L'administrateur, non membre, peut modifier la carte d'un commerçant ; les autres pages du gérant lui restent fermées.
  const commerce = await newEstablishment((await newUser("e2e-commerce")).client);
  await page.goto(`/manager/${commerce.id}/carte`);
  await expect(page.getByRole("heading", { name: "Personnaliser la carte" })).toBeVisible();
  await page.goto(`/manager/${commerce.id}/statistiques`);
  await expect(page.getByRole("heading", { name: "Statistiques" })).toHaveCount(0);
  await page.goto("/controle/commerciaux");

  const sales = await newUser("e2e-sales");
  await page.getByLabel("Email d’un compte existant").fill(sales.email);
  await page.getByRole("button", { name: "Donner le rôle commercial" }).click();
  await expect(page.getByText("Rôle commercial attribué.")).toBeVisible();

  const sp = await (await browser.newContext()).newPage();
  await login(sp, sales.email, sales.password);
  await sp.getByRole("link", { name: "Espace Sales" }).click();
  await expect(sp).toHaveURL(/sales$/);
  await sp.getByRole("link", { name: "Nouveau prospect" }).click();
  await sp.getByLabel("Nom du commerce *").fill(`Snack Terrain ${Date.now()}`);
  await sp.getByRole("button", { name: "Créer le prospect" }).click();
  await expect(sp).toHaveURL(/sales\/prospect\/[0-9a-f-]{36}$/);
  expect((await sp.goto("/controle"))!.status()).toBe(404);
  await sp.goto("/sales");
  await expect(sp.getByText(/Snack Terrain/)).toBeVisible();

  // Le commercial apparaît avec ses chiffres, et on peut lui retirer son rôle après confirmation.
  await page.reload();
  const fiche = page.getByRole("region", { name: sales.email });
  await expect(fiche.getByText("Actif", { exact: true })).toBeVisible();
  await expect(fiche.locator("dl div").first()).toHaveText(/1/);
  await fiche.getByRole("button", { name: "Révoquer" }).click();
  await page.getByRole("button", { name: "Retirer le rôle" }).click();
  await expect(fiche.getByText("Révoqué", { exact: true })).toBeVisible();
  expect((await sp.goto("/sales"))!.status()).toBe(404);
});

test("Centre de contrôle : chiffres réels, liens « À traiter », téléphone", async ({ browser }) => {
  const admin = await newUser("e2e-controle");
  await sql("update public.profiles set is_platform_admin = true where id=$1", [admin.id]);
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  const erreurs: string[] = [];
  page.on("pageerror", (e) => erreurs.push(e.message));
  await login(page, admin.email, admin.password);
  await page.goto("/controle");
  await page.getByRole("button", { name: "Configurer" }).click();
  await page.getByLabel("Code à 6 chiffres").fill(totp((await page.locator("p.code").textContent())!.trim()));
  await page.getByRole("button", { name: "Valider" }).click();
  await expect(page.getByRole("heading", { name: "À traiter" })).toBeVisible();

  // Fiches fictives attribuées à l'administrateur : une réponse, un intéressé, un DM à relancer, un prêt à contacter.
  const tag = Date.now().toString().slice(-6);
  for (const [nom, statut, contacts] of [["Répondu", "a_repondu", 1], ["Intéressé", "interesse", 1], ["Relance", "a_relancer", 1], ["Prêt", "a_contacter", 0]] as const) {
    const [{ id }] = await sql<{ id: string }>("insert into public.prospects (business_name, city, instagram, assigned_to, created_by) values ($1, 'Toulouse', $2, $3, $3) returning id", [`${nom} ${tag}`, `test_${tag}`, admin.id]);
    await sql("update public.prospect_leads set status = $2, contact_count = $3 where prospect_id = $1", [id, statut, contacts]);
  }
  await page.reload();
  const tuile = page.getByTestId("menu-prospection");
  await expect(tuile.locator("dl div", { hasText: "Commerces" }).locator("dd")).toHaveText("4");
  await expect(tuile.locator("dl div", { hasText: "Contactés" }).locator("dd")).toHaveText("3");
  await expect(tuile.locator("dl div", { hasText: "Réponses" }).locator("dd")).toHaveText("2");
  if (process.env.CAPTURES_DIR) await page.screenshot({ path: `${process.env.CAPTURES_DIR}/controle-ordinateur.png`, fullPage: true });

  for (const [lien, nom] of [["Commerces qui ont répondu", "Répondu"], ["Commerces intéressés", "Intéressé"], ["Relances du jour", "Relance"]]) {
    await page.goto("/controle");
    await page.getByRole("link", { name: new RegExp(lien) }).click();
    const lignes = page.locator(".prosp-table tbody tr");
    await expect(lignes).toHaveCount(1);
    await expect(lignes).toContainText(`${nom} ${tag}`);
  }

  const chemins = ["/controle", "/controle/commerciaux", "/controle/acquisition", "/admin", "/sales", "/sales/prospection"];
  if (process.env.CAPTURES_DIR) for (const c of chemins.slice(1)) { await page.goto(c); await page.screenshot({ path: `${process.env.CAPTURES_DIR}/bureau${c.replaceAll("/", "-")}.png` }); }
  await page.setViewportSize({ width: 390, height: 844 });
  for (const c of chemins) {
    await page.goto(c);
    await expect(page.getByRole("navigation", { name: "Navigation principale" })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), c).toBeLessThanOrEqual(0);
    if (process.env.CAPTURES_DIR) await page.screenshot({ path: `${process.env.CAPTURES_DIR}/tel${c.replaceAll("/", "-")}.png`, fullPage: c === "/controle" });
  }
  await page.goto("/controle");
  await page.getByRole("button", { name: "Plus" }).click();
  await page.getByRole("dialog").getByRole("link", { name: "Suivi des prospects" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Pipeline" })).toBeVisible();
  expect(erreurs).toEqual([]);
});
