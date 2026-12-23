import { test, expect } from "@playwright/test";
import { newEstablishment, newUser } from "../db/helpers";

test("lien des emails de fin d'essai : connexion demandée, puis arrivée directe sur l'abonnement", async ({ page }) => {
  const u = await newUser("abonnement");
  const { id } = await newEstablishment(u.client);
  await page.goto(`/manager/${id}/abonnement`);
  await expect(page).toHaveURL(/\/connexion\?/);
  await page.getByLabel("Email").fill(u.email);
  await page.getByLabel("Mot de passe").fill(u.password);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await expect(page).toHaveURL(`/manager/${id}/abonnement`);
  await expect(page.getByRole("heading", { name: "Abonnement", exact: true })).toBeVisible();
  await page.goto(`/manager/${id}`);
  await expect(page.getByTestId("etapes")).toContainText("3 sur 7");
});
