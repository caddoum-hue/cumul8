import { test, expect, devices, type Page } from "@playwright/test";
import { newEstablishment, newUser, sql } from "../db/helpers";

// Prénom obligatoire à la création de la carte, visible par le gérant.
// Captures à la demande : CAPTURES_DIR=… npx playwright test prenom
const out = process.env.CAPTURES_DIR;
const shot = async (p: Page, name: string) => { if (out) await p.screenshot({ path: `${out}/${name}.png` }); };
const noOverflow = (p: Page) => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

test("le client donne son prénom (obligatoire), le gérant voit le prénom", async ({ browser }) => {
  const owner = await newUser("prenom");
  const est = await newEstablishment(owner.client, { threshold: 6, cooldown: 0 });
  const client = async () => {
    const p = await (await browser.newContext({ ...devices["iPhone 13"] })).newPage();
    await p.goto(`/e/${est.slug}`);
    await p.getByRole("button", { name: "Créer ma carte" }).click();
    await expect(p.getByTestId("etape-prenom")).toBeVisible();
    return p;
  };

  // Sans prénom : bouton inactif, aucune carte créée en quittant la page.
  const a = await client();
  await expect(a.getByRole("button", { name: "Passer" })).toHaveCount(0);
  await expect(a.getByRole("button", { name: "Valider et créer ma carte" })).toBeDisabled();
  await a.reload();
  await expect(a.getByRole("button", { name: "Créer ma carte" })).toBeVisible();
  expect(await sql("select id from public.cards where establishment_id=$1", [est.id])).toHaveLength(0);
  await a.context().close();

  // Prénom refusé puis accepté.
  const b = await client();
  await b.getByTestId("etape-prenom").scrollIntoViewIfNeeded();
  await b.getByLabel("Votre prénom").fill("123");
  await b.getByRole("button", { name: "Valider et créer ma carte" }).click();
  await expect(b.getByText(/lettres uniquement/)).toBeVisible();
  await b.getByLabel("Votre prénom").fill("Aïcha");
  await expect(b.getByRole("checkbox")).toHaveCount(0);
  await b.getByLabel("Email (facultatif)").fill("aicha@mail.fr");
  await b.getByLabel("Téléphone (facultatif)", { exact: true }).fill("06 12 34 56 78");
  await expect(b.getByRole("checkbox")).not.toBeChecked();
  await shot(b, "1-etape-coordonnees");
  expect(await noOverflow(b)).toBe(true);
  await expect(b.getByRole("button", { name: "Valider et créer ma carte" })).toBeEnabled();
  await b.getByRole("button", { name: "Valider et créer ma carte" }).click();
  await expect(b.getByText("Merci Aïcha, votre carte est prête.")).toBeVisible();
  await expect(b.getByTestId("recovery-code")).toBeVisible();
  expect(await sql("select id from public.cards where establishment_id=$1", [est.id])).toHaveLength(1);
  await shot(b, "2-merci-et-code");
  await b.getByRole("button", { name: /voir ma carte/ }).click();
  await expect(b.getByTestId("profil")).toContainText("Aïcha");

  // Ajouter l'anniversaire ensuite garde le prénom.
  const profil = b.getByTestId("profil");
  await profil.getByRole("button", { name: "Modifier" }).click();
  await expect(profil.getByLabel("Prénom", { exact: true })).toHaveValue("Aïcha");
  await profil.getByLabel("Jour").selectOption("14");
  await profil.getByLabel("Mois").selectOption("3");
  await expect(profil.getByLabel("Email (facultatif)")).toHaveValue("aicha@mail.fr");
  await profil.getByRole("checkbox", { name: /voie mon prénom/ }).check();
  await profil.getByRole("button", { name: "Enregistrer" }).click();
  await expect(profil).toContainText("Aïcha, aicha@mail.fr, 06 12 34 56 78, anniversaire le 14 mars");

  if (out) {
    const c = await client();
    await c.getByLabel("Votre prénom").fill("Aïcha");
    await c.getByTestId("etape-prenom").scrollIntoViewIfNeeded();
    await shot(c, "1-etape-prenom");
    await c.context().close();
  }

  const m = await (await browser.newContext({ ...devices["iPhone 13"] })).newPage();
  await m.goto("/connexion");
  await m.getByLabel("Email").fill(owner.email);
  await m.getByLabel("Mot de passe").fill(owner.password);
  await m.getByRole("button", { name: "Se connecter" }).click();
  await expect(m).toHaveURL(/\/manager/);
  await m.goto(`/manager/${est.id}/clients`);
  await expect(m.getByTestId("cl-liste").getByText("Aïcha")).toHaveCount(1);
  expect(await noOverflow(m)).toBe(true);
  await shot(m, "3-mes-clients");
  await m.getByRole("link", { name: /Aïcha/ }).click();
  await expect(m.getByRole("heading", { name: "Aïcha" })).toBeVisible();
  await expect(m.getByTestId("cl-coordonnees")).toContainText("06 12 34 56 78");
  await expect(m.getByTestId("cl-coordonnees")).toContainText("n’a pas accepté");
  expect(await noOverflow(m)).toBe(true);
  await shot(m, "4-fiche-client");
  const csv = await (await m.request.get(`/manager/${est.id}/export?type=cartes`)).text();
  expect(csv).toContain("prenom;email;telephone;accepte_les_offres");
  expect(csv).toContain("Aïcha;aicha@mail.fr;06 12 34 56 78;non");
});
