import { test, expect, devices, type Page } from "@playwright/test";
import { key, newCard, newEstablishment, newUser, rpc, sql, admin } from "../db/helpers";
import { sha256Hex, walletScanToken, newSerial } from "@/lib/wallet/tokens";

// Relances, promo ciblée, avis Google, proximité (gérant) ; prénom/anniversaire et bouton d'avis (client).
// Captures à la demande : CAPTURES_DIR=… npx playwright test relances
const out = process.env.CAPTURES_DIR;
const shot = async (p: Page, name: string, full = true) => { if (out) await p.screenshot({ path: `${out}/${name}.png`, fullPage: full }); };
const noOverflow = (p: Page) => p.evaluate(() => [...document.querySelectorAll("body *")]
  // Les tableaux défilent dans leur cadre (.table-defile) : seul le cadre compte.
  .filter((el) => !el.closest(".table-defile table") && el.getBoundingClientRect().right > window.innerWidth + 1).map((el) => `${el.tagName}.${el.className}`).slice(0, 5));

test("le gérant règle ses relances et le client donne son anniversaire", async ({ browser }) => {
  const owner = await newUser("relances");
  const est = await newEstablishment(owner.client, { threshold: 8, cooldown: 0 });
  // Deux cartes Wallet (Google simulé) pour que les groupes aient des clients.
  const cards = [];
  for (let i = 0; i < 2; i++) {
    const c = await newCard(est.slug);
    const serial = newSerial();
    await rpc(admin, "wallet_ensure_pass", { p_access_secret: c.access_secret, p_platform: "google", p_serial: serial,
      p_scan_hash: sha256Hex(walletScanToken("w".repeat(48), serial)) });
    const l = await rpc<any>(owner.client, "staff_lookup", { p_est: est.id, p_scan_token: c.scan });
    cards.push({ ...c, id: l.card_id as string });
  }
  for (let i = 0; i < 6; i++) await rpc(owner.client, "staff_add_stamp", { p_est: est.id, p_card_id: cards[0].id, p_idempotency_key: key() });

  const ctx = await browser.newContext({ ...devices["iPhone 13"] });
  const p = await ctx.newPage();
  await p.goto("/connexion");
  await p.getByLabel("Email").fill(owner.email);
  await p.getByLabel("Mot de passe").fill(owner.password);
  await p.getByRole("button", { name: "Se connecter" }).click();
  await expect(p).toHaveURL(/\/manager(\/[0-9a-f-]{36}(\/scan)?)?$/);
  await p.goto(`/manager/${est.id}#messages`);
  await expect(p.getByTestId("groupe-proches")).toHaveText("1");
  await expect(p.getByTestId("groupe-all")).toHaveText("2");
  await p.locator("#messages").screenshot(out ? { path: `${out}/r1-messages-gerant.png` } : {});

  // Promo ciblée « Proches du cadeau ».
  await p.getByText("Proches du cadeau").click();
  await p.getByLabel("Votre message").fill("Plus que 2 tampons ? Double tampon ce week-end !");
  await p.getByRole("button", { name: "Envoyer à 1 client" }).click();
  await p.getByRole("button", { name: "Oui, envoyer à 1 client" }).click();
  await expect(p.getByText(/Message envoyé à 1 client/)).toBeVisible();

  // Anniversaire activé, avis Google, proximité (le géocodage public n'est pas joignable ici : position posée en base).
  await p.goto(`/manager/${est.id}/campagnes?onglet=automatiques`);
  await p.getByRole("group", { name: "Anniversaire" }).getByText("Modifier le message").click();
  await p.getByLabel("Cadeau d’anniversaire annoncé").fill("un café offert");
  await p.locator("input[name=birthday_enabled]").check();
  await p.getByRole("button", { name: "Enregistrer les messages automatiques" }).click();
  await expect(p.getByText("Messages automatiques enregistrés.")).toBeVisible();
  await p.goto(`/manager/${est.id}/campagnes?onglet=avis`);
  await p.getByLabel("Lien d’avis de votre fiche Google").fill("https://g.page/r/CQx-test/review");
  await p.getByRole("button", { name: "Enregistrer le lien" }).click();
  await expect(p.getByText(/Lien d’avis enregistré/)).toBeVisible();
  await rpc(owner.client, "owner_set_location", { p_est: est.id, p_address: "12 Rue des Lois 31000 Toulouse", p_lat: 43.6047, p_lng: 1.4442, p_text: null });
  await p.goto(`/manager/${est.id}/campagnes?onglet=proximite`);
  await expect(p.getByTestId("loc-address")).toHaveValue("12 Rue des Lois 31000 Toulouse");
  await shot(p, "r2-gerant-page-complete");
  expect(await noOverflow(p)).toEqual([]);

  // Côté client : bouton d'avis (après un tampon) et anniversaire facultatif.
  const cp = await ctx.newPage();
  await cp.goto(`/carte#k=${cards[0].access_secret}`);
  await expect(cp).toHaveURL(new RegExp(`/e/${est.slug}/carte`));
  await expect(cp.getByTestId("avis-google")).toHaveAttribute("href", "https://g.page/r/CQx-test/review");
  await cp.getByTestId("profil").getByRole("button", { name: "Ajouter" }).click();
  await cp.getByLabel("Prénom", { exact: true }).fill("Léa");
  await cp.getByLabel("Jour").selectOption("14");
  await cp.getByLabel("Mois").selectOption("3");
  await cp.getByTestId("profil").scrollIntoViewIfNeeded();
  await shot(cp, "r3-client-anniversaire-formulaire", false);
  await cp.getByRole("checkbox").check();
  await cp.getByRole("button", { name: "Enregistrer" }).click();
  await expect(cp.getByText("Enregistré :")).toContainText("Léa, anniversaire le 14 mars");
  await shot(cp, "r4-client-carte-complete");
  expect(await noOverflow(cp)).toEqual([]);
  const saved = await sql<any>("select first_name, birth_day, birth_month from public.card_profiles where card_id=$1", [cards[0].id]);
  expect(saved).toEqual([{ first_name: "Léa", birth_day: 14, birth_month: 3 }]);
  await ctx.close();
});
