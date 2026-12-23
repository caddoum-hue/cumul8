import { test, expect } from "@playwright/test";
import { newUser } from "../db/helpers";

// Emails de compte sur l'instance locale uniquement : Supabase local les dépose dans Mailpit, rien ne part sur Internet.
const MAILPIT = "http://127.0.0.1:54324";

async function dernierMail(email: string, sujet: RegExp): Promise<{ Subject: string; HTML: string }> {
  for (let i = 0; i < 30; i++) {
    const list = (await (await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:"${email}"`)}`)).json()) as { messages: { ID: string; Subject: string }[] };
    const m = list.messages?.find((x) => sujet.test(x.Subject));
    if (m) return (await (await fetch(`${MAILPIT}/api/v1/message/${m.ID}`)).json()) as { Subject: string; HTML: string };
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`email « ${sujet} » introuvable pour ${email}`);
}

test("mot de passe oublié : email reçu, lien valide, nouveau mot de passe accepté", async ({ page }) => {
  const u = await newUser("oubli");
  await page.goto("/mot-de-passe-oublie");
  await page.getByLabel("Email").fill(u.email);
  await page.getByRole("button", { name: "Recevoir un lien" }).click();
  await expect(page.getByText(/lien de réinitialisation vient d'être envoyé/)).toBeVisible();

  const mail = await dernierMail(u.email, /.*/);
  const lien = mail.HTML.match(/href="([^"]+auth\/confirm[^"]+)"/)?.[1].replaceAll("&amp;", "&");
  expect(lien, "lien de réinitialisation dans l'email").toBeTruthy();
  expect(lien).toContain("suite=/compte/mot-de-passe");

  await page.goto(lien!);
  await expect(page).toHaveURL(/compte\/mot-de-passe/);
  const nouveau = `Nouveau-${Date.now()}`;
  await page.getByLabel(/Nouveau mot de passe/).fill(nouveau);
  await page.getByRole("button", { name: "Enregistrer" }).click();
  await expect(page.locator(".alert.err")).toHaveCount(0);

  const ctx = await page.context().browser()!.newContext();
  const p2 = await ctx.newPage();
  await p2.goto("/connexion");
  await p2.getByLabel("Email").fill(u.email);
  await p2.getByLabel("Mot de passe").fill(nouveau);
  await p2.getByRole("button", { name: "Se connecter" }).click();
  await expect(p2).toHaveURL(/\/manager(\/[0-9a-f-]{36}(\/scan)?)?$/);
});

test("un email inconnu reçoit la même réponse (pas de fuite de comptes)", async ({ page }) => {
  await page.goto("/mot-de-passe-oublie");
  await page.getByLabel("Email").fill(`inconnu-${Date.now()}@test.cumul8.local`);
  await page.getByRole("button", { name: "Recevoir un lien" }).click();
  await expect(page.getByText(/Si un compte existe pour cette adresse/)).toBeVisible();
});
