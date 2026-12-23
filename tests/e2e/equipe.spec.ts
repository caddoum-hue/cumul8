import { test, expect, devices } from "@playwright/test";
import { newEstablishment, newUser, rpc, sql } from "../db/helpers";

const iphone = devices["iPhone 13"];

test("équipe : le gérant voit ses employés sur mobile et peut en révoquer un", async ({ browser }) => {
  const owner = await newUser("equipe-gerant");
  const staff = await newUser("equipe-employe");
  await sql("update public.profiles set display_name=$1 where id=$2", ["Kader", owner.id]);
  await sql("update public.profiles set display_name=$1 where id=$2", ["Sofia", staff.id]);
  const est = await newEstablishment(owner.client);
  const token = await rpc<string>(owner.client, "create_invitation", { p_est: est.id, p_email: staff.email });
  await rpc(staff.client, "accept_invitation", { p_token: token });

  const ctx = await browser.newContext({ ...iphone });
  const page = await ctx.newPage();
  await page.goto("/connexion");
  await page.getByLabel("Email").fill(owner.email);
  await page.getByLabel("Mot de passe").fill(owner.password);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await expect(page).toHaveURL(/\/manager(\/[0-9a-f-]{36}(\/scan)?)?$/);
  await page.goto(`/manager/${est.id}/equipe`);

  const equipe = page.locator("section", { has: page.getByRole("heading", { name: "Équipe" }) });
  const ligneGerant = equipe.getByRole("listitem").filter({ hasText: "Kader (vous)" });
  const ligneEmploye = equipe.getByRole("listitem").filter({ hasText: "Sofia" });
  await expect(ligneGerant).toContainText("Gérant");
  await expect(ligneGerant.getByRole("button", { name: "Révoquer" })).toHaveCount(0);
  await expect(ligneEmploye).toContainText("Employé");

  // Le bouton est bien visible et cliquable sur un écran de téléphone.
  const bouton = ligneEmploye.getByRole("button", { name: "Révoquer" });
  await bouton.scrollIntoViewIfNeeded();
  await expect(bouton).toBeInViewport();
  if (process.env.CAPTURES) await equipe.screenshot({ path: "test-results/equipe-mobile-avant.png" });
  await bouton.click();
  await page.getByRole("dialog").getByRole("button", { name: "Retirer l’accès" }).click();

  await expect(ligneEmploye).toContainText("Révoqué");
  await expect(ligneEmploye.getByRole("button", { name: "Révoquer" })).toHaveCount(0);
  if (process.env.CAPTURES) await equipe.screenshot({ path: "test-results/equipe-mobile-apres.png" });
  const [row] = await sql<{ revoked_at: Date | null }>(
    "select revoked_at from public.memberships where establishment_id=$1 and user_id=$2", [est.id, staff.id]);
  expect(row.revoked_at).not.toBeNull();
});
