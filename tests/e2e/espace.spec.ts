import { test, expect, devices, type Page } from "@playwright/test";
import { key, newCard, newEstablishment, newUser, rpc, sql } from "../db/helpers";

// Espace commerçant : menu, étapes de démarrage, bandeau d'essai, abonnement, droits de l'employé.
const PAGES = ["", "/scan", "/carte", "/clients", "/recompenses", "/campagnes", "/statistiques", "/affiche", "/equipe", "/comptoir", "/abonnement", "/parametres", "/aide"];

async function connecter(p: Page, u: { email: string; password: string }) {
  await p.goto("/connexion");
  await p.getByLabel("Email").fill(u.email);
  await p.getByLabel("Mot de passe").fill(u.password);
  await p.getByRole("button", { name: "Se connecter" }).click();
  await expect(p).not.toHaveURL(/connexion/);
}

for (const appareil of ["mobile", "bureau"] as const) {
  test(`le menu mène à chaque rubrique, sans débordement ni erreur (${appareil})`, async ({ browser }) => {
    const owner = await newUser("menu");
    const est = await newEstablishment(owner.client);
    const p = await (await browser.newContext(appareil === "mobile" ? { ...devices["iPhone 13"] } : { viewport: { width: 1280, height: 800 } })).newPage();
    const erreurs: string[] = [];
    p.on("pageerror", (e) => erreurs.push(e.message));
    await connecter(p, owner);
    await expect(p).toHaveURL(`/manager/${est.id}`); // un seul commerce : arrivée directe
    for (const page of PAGES) {
      const r = await p.goto(`/manager/${est.id}${page}`);
      expect(r!.status(), page).toBe(200);
      await expect(p.getByRole("heading", { level: 1 }).first(), page).toBeVisible();
      expect(await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), page).toBeLessThanOrEqual(0);
    }
    if (appareil === "mobile") {
      await p.goto(`/manager/${est.id}`);
      await p.getByRole("button", { name: "Plus" }).click();
      await p.getByRole("dialog").getByRole("link", { name: "Statistiques" }).click();
      await expect(p).toHaveURL(/statistiques$/);
      await expect(p.getByRole("dialog")).toHaveCount(0);
      await p.getByRole("link", { name: "Scanner" }).last().click();
      await expect(p).toHaveURL(/scan$/);
    }
    expect(erreurs).toEqual([]);
  });
}

test("les étapes se cochent seules puis disparaissent, le bandeau suit l'essai", async ({ page }) => {
  const owner = await newUser("etapes");
  const est = await newEstablishment(owner.client, { threshold: 5, cooldown: 0 });
  await connecter(page, owner);
  const etapes = page.getByTestId("etapes"), bandeau = page.getByTestId("bandeau-essai");
  await expect(etapes).toContainText("3 sur 7");
  await expect(bandeau).toHaveAttribute("data-phase", "debut");

  // « QR code seul » vaut affiche en main.
  await page.goto(`/manager/${est.id}/affiche`);
  const [fichier] = await Promise.all([page.waitForEvent("download"), page.getByRole("link", { name: "QR code seul" }).click()]);
  expect(fichier.suggestedFilename()).toMatch(/\.png$/);
  await expect.poll(async () => (await rpc<{ kit_at: string | null }>(owner.client, "owner_home", { p_est: est.id })).kit_at).toBeTruthy();
  await page.goto(`/manager/${est.id}`);
  await expect(etapes).toContainText("4 sur 7");

  const c = await newCard(est.slug);
  const { card_id } = await rpc<{ card_id: string }>(owner.client, "staff_lookup", { p_est: est.id, p_scan_token: c.scan });
  await page.reload();
  await expect(etapes).toContainText("5 sur 7");
  await rpc(owner.client, "staff_add_stamp", { p_est: est.id, p_card_id: card_id, p_idempotency_key: key() });
  await page.reload();
  await expect(etapes).toHaveCount(0);
  await expect(page.getByTestId("kpi-clients")).toHaveText("1");
  await expect(page.getByTestId("bonne-nouvelle")).toContainText("premier client");

  // Deux jours restants : visible partout, sauf sur le scanner et la page Abonnement.
  await sql("update public.establishments set trial_ends_at = now() + interval '40 hours' where id=$1", [est.id]);
  await page.goto(`/manager/${est.id}/clients`);
  await expect(bandeau).toHaveAttribute("data-phase", "j2");
  for (const u of ["/scan", "/abonnement"]) { await page.goto(`/manager/${est.id}${u}`); await expect(page.getByRole("heading", { level: 1 })).toBeVisible(); await expect(bandeau).toHaveCount(0); }

  // Essai terminé : pause annoncée, rien de supprimé.
  await sql("update public.establishments set trial_ends_at = now() - interval '1 day' where id=$1", [est.id]);
  await page.goto(`/manager/${est.id}`);
  await expect(bandeau).toHaveAttribute("data-phase", "termine");
  await expect(bandeau).toContainText("conservés");

  // Abonné : plus de bandeau.
  await sql(`insert into public.billing_subscriptions (establishment_id, stripe_customer_id, stripe_subscription_id, plan, stripe_status, current_period_end, last_event_created)
    values ($1, $2, $3, 'yearly', 'active', now() + interval '1 year', now())`, [est.id, `cus_${est.id}`, `sub_${est.id}`]);
  await sql("update public.establishments set subscription_status='active' where id=$1", [est.id]);
  await page.reload();
  await expect(page.getByTestId("kpi-clients")).toBeVisible();
  await expect(bandeau).toHaveCount(0);
  await sql("delete from public.billing_subscriptions where establishment_id=$1", [est.id]); // ne fausse pas le MRR des tests Admin

  // Accès offert : actif sans abonnement Stripe, donc aucun prix ni bouton de paiement.
  await page.goto(`/manager/${est.id}/abonnement`);
  await expect(page.getByTestId("acces-offert")).toContainText("rien ne sera prélevé");
  await expect(page.getByRole("button", { name: /Choisir/ })).toHaveCount(0);
});

test("l'employé n'a que le scanner", async ({ page }) => {
  const owner = await newUser("droits"), staff = await newUser("droits-employe");
  const est = await newEstablishment(owner.client);
  await rpc(staff.client, "accept_invitation", { p_token: await rpc<string>(owner.client, "create_invitation", { p_est: est.id, p_email: staff.email }) });
  await connecter(page, staff);
  await expect(page).toHaveURL(`/manager/${est.id}/scan`);
  await expect(page.getByRole("link", { name: /Statistiques|Abonnement|Mes clients/ })).toHaveCount(0);
  // L'affiche ne contient que le QR public : elle reste ouverte à toute l'équipe, comme avant.
  for (const u of PAGES.filter((x) => x !== "/scan" && x !== "/affiche")) {
    await page.goto(`/manager/${est.id}${u}`);
    await expect(page, u).toHaveURL(`/manager/${est.id}/scan`);
  }
});
