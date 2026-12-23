import { test, expect } from "@playwright/test";
import { newEstablishment, newUser, rpc, sql, totp } from "../db/helpers";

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
  expect((await p0.goto("/sales"))!.status()).toBe(404);

  const admin = await newUser("e2e-admin");
  await sql("update public.profiles set is_platform_admin = true where id=$1", [admin.id]);
  const page = await (await browser.newContext()).newPage();
  await login(page, admin.email, admin.password);
  await page.getByRole("link", { name: "Espace Admin" }).click();
  await expect(page.getByRole("heading", { name: "Vérification en deux étapes" })).toBeVisible();
  await page.getByRole("button", { name: "Configurer" }).click();
  const secret = (await page.locator("p.code").textContent())!.trim();
  await page.getByLabel("Code à 6 chiffres").fill("000000");
  await page.getByRole("button", { name: "Valider" }).click();
  await expect(page.getByText("Code incorrect ou expiré.")).toBeVisible();
  await page.getByLabel("Code à 6 chiffres").fill(totp(secret));
  await page.getByRole("button", { name: "Valider" }).click();
  await expect(page.getByText("Pilotes en essai")).toBeVisible();

  // L'administrateur, non membre, peut modifier la carte d'un commerçant ; les autres pages du gérant lui restent fermées.
  const commerce = await newEstablishment((await newUser("e2e-commerce")).client);
  await page.goto(`/manager/${commerce.id}/carte`);
  await expect(page.getByRole("heading", { name: "Personnaliser la carte" })).toBeVisible();
  await page.goto(`/manager/${commerce.id}/statistiques`);
  await expect(page.getByRole("heading", { name: "Statistiques" })).toHaveCount(0);
  await page.goto("/admin");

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
  await sp.goto("/sales");
  await expect(sp.getByText(/Snack Terrain/)).toBeVisible();
  void rpc;
});
