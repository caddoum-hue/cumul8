import { test, expect, type Page } from "@playwright/test";
import { newAdmin, newEstablishment, newUser, sql } from "../db/helpers";

async function connecter(p: Page, u: { email: string; password: string }) {
  await p.goto("/connexion");
  await p.getByLabel("Email").fill(u.email);
  await p.getByLabel("Mot de passe").fill(u.password);
  await p.getByRole("button", { name: "Se connecter" }).click();
  await expect(p).not.toHaveURL(/connexion/);
}

test("tarif réservé : visible du seul commerce concerné, avant et après l'abonnement", async ({ browser }) => {
  const [titulaire, voisin, a] = [await newUser("reserve"), await newUser("voisin"), await newAdmin()];
  const [lui, autre] = [await newEstablishment(titulaire.client), await newEstablishment(voisin.client)];
  expect((await a.client.rpc("admin_set_billing_offer", { p_est: lui.id, p_yearly_cents: 11988 })).error).toBeNull();

  const p = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  await connecter(p, titulaire);
  await p.goto(`/manager/${lui.id}/abonnement`);
  const bloc = p.getByTestId("tarif-reserve");
  await expect(bloc).toContainText("9,99");
  await expect(bloc).toContainText("119,88");
  await expect(p.locator("main")).not.toContainText("19,90");
  expect(await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  if (process.env.CAPTURE) await p.screenshot({ path: process.env.CAPTURE, fullPage: true });

  const q = await (await browser.newContext()).newPage();
  await connecter(q, voisin);
  await q.goto(`/manager/${autre.id}/abonnement`);
  await expect(q.locator("main")).toContainText("199");
  await expect(q.locator("main")).not.toContainText("9,99");
  await expect(q.getByTestId("tarif-reserve")).toHaveCount(0);

  await sql(`insert into public.billing_subscriptions (establishment_id, stripe_customer_id, stripe_subscription_id, plan, stripe_status, current_period_end, last_event_created)
    values ($1, 'cus_r', $2, 'yearly', 'trialing', now() + interval '20 days', now())`, [lui.id, `sub_${lui.id}`]);
  await p.reload();
  await expect(p.getByTestId("abonnement-etat")).toContainText("Premier prélèvement de 119,88");
  await expect(p.getByTestId("abonnement-etat")).not.toContainText("changement de formule");
});
