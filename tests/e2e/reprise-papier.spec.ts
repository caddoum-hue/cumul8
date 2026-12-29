import { test, expect, devices, type Page } from "@playwright/test";
import { newCard, newEstablishment, newUser, rpc } from "../db/helpers";

// Reprise des tampons d'une carte papier au comptoir.
// Captures à la demande : CAPTURES_DIR=… npx playwright test reprise-papier
const out = process.env.CAPTURES_DIR;
const shot = async (p: Page, name: string) => { if (out) await p.screenshot({ path: `${out}/${name}.png` }); };
const noOverflow = (p: Page) => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

test("le commerçant reprend 6 tampons papier, ajoute celui du jour, corrige puis coupe l'option", async ({ browser }) => {
  const owner = await newUser("papier");
  const est = await newEstablishment(owner.client, { threshold: 8, cooldown: 120 });
  const carte = await newCard(est.slug);
  const code = async () => (await rpc<{ code: string }>(carte.visitor, "card_issue_short_code", { p_access_secret: carte.access_secret })).code;

  const m = await (await browser.newContext({ ...devices["iPhone 13"] })).newPage();
  await m.goto("/connexion");
  await m.getByLabel("Email").fill(owner.email);
  await m.getByLabel("Mot de passe").fill(owner.password);
  await m.getByRole("button", { name: "Se connecter" }).click();
  await expect(m).toHaveURL(/\/manager/);

  const ouvrirCarte = async () => {
    await m.goto(`/manager/${est.id}/scan`);
    await m.getByLabel(/code à 6 chiffres/).fill(await code());
    await m.getByRole("button", { name: "Valider" }).click();
    await expect(m.getByTestId("staff-card")).toBeVisible();
  };
  const bouton = m.getByRole("button", { name: "Reprendre sa carte papier" });

  await ouvrirCarte();
  await shot(m, "1-bouton-au-comptoir");
  await bouton.click();
  const panneau = m.getByTestId("reprise-papier");
  await expect(panneau.getByRole("group").getByRole("button")).toHaveCount(7);
  await panneau.getByRole("button", { name: "6", exact: true }).click();
  await expect(panneau).toContainText("Sa carte passera à 6 / 8");
  expect(await noOverflow(m)).toBe(true);
  await panneau.scrollIntoViewIfNeeded();
  await shot(m, "2-choix-du-nombre");
  await panneau.getByRole("button", { name: "Reprendre 6 tampons" }).click();
  await expect(m.getByTestId("scan-done")).toContainText("6 tampons repris : 6 / 8");
  await expect(bouton).toHaveCount(0);
  await shot(m, "3-tampons-repris");
  await m.getByRole("button", { name: /ajouter 1 tampon/ }).click();
  await expect(m.getByTestId("scan-done")).toContainText("Tampon ajouté : 7 / 8");

  await m.goto(`/manager/${est.id}/statistiques`);
  const ligne = m.getByRole("row", { name: /Carte papier reprise \(6 tampons\)/ });
  await ligne.getByRole("button", { name: "Annuler" }).click();
  await m.getByLabel(/Motif de l’annulation/).fill("5 au lieu de 6");
  await m.getByRole("button", { name: "Annuler la reprise" }).click();
  await expect(m.getByText(/Reprise annulée/)).toBeVisible();

  await ouvrirCarte();
  await expect(m.getByTestId("staff-progress")).toContainText("1 / 8");
  await expect(bouton).toBeVisible();

  await m.goto(`/manager/${est.id}/parametres`);
  const option = m.getByLabel("Permettre la reprise des cartes papier au comptoir");
  await expect(option).toBeChecked();
  await option.scrollIntoViewIfNeeded();
  await shot(m, "4-parametres");
  await option.uncheck();
  await m.locator("#carte-papier").getByRole("button", { name: "Enregistrer ce choix" }).click();
  await expect(m.getByText("Désactivé : le bouton n’apparaît plus au comptoir.")).toBeVisible();
  await expect(option).not.toBeChecked();
  await ouvrirCarte();
  await expect(bouton).toHaveCount(0);
});

test("sur la tablette du comptoir, un employé reprend une carte papier", async ({ browser }) => {
  const owner = await newUser("papier-tab");
  const est = await newEstablishment(owner.client, { threshold: 10, cooldown: 0 });
  await rpc(owner.client, "owner_counter_staff_add", { p_est: est.id, p_label: "Léa", p_pin: "2580" });
  const { code } = await rpc<{ code: string }>(owner.client, "owner_counter_pairing", { p_est: est.id });
  const carte = await newCard(est.slug);
  const court = (await rpc<{ code: string }>(carte.visitor, "card_issue_short_code", { p_access_secret: carte.access_secret })).code;
  const t = await (await browser.newContext({ viewport: { width: 768, height: 1024 } })).newPage();
  await t.goto("/comptoir");
  await t.getByLabel("Code d’appairage").fill(code);
  await t.getByRole("button", { name: "Relier la tablette" }).click();
  for (const d of "2580") await t.getByTestId("comptoir-pin").getByRole("button", { name: d, exact: true }).click();
  await t.getByLabel(/code à 6 chiffres/).fill(court);
  await t.getByRole("button", { name: "Valider" }).click();
  await t.getByRole("button", { name: "Reprendre sa carte papier" }).click();
  await t.getByTestId("reprise-papier").getByRole("button", { name: "9", exact: true }).click();
  await t.getByRole("button", { name: "Reprendre 9 tampons" }).click();
  await expect(t.getByTestId("scan-done")).toContainText("9 tampons repris : 9 / 10");
  await t.getByRole("button", { name: /ajouter 1 tampon/ }).click();
  await expect(t.getByTestId("scan-done")).toContainText("Cadeau débloqué");
});
