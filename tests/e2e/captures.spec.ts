import { test, expect, devices } from "@playwright/test";
import { key, newCard, newEstablishment, newUser, rpc } from "../db/helpers";

// Captures d'écran (émulation mobile et bureau). Lancer avec CAPTURES=1 npx playwright test captures
test.skip(!process.env.CAPTURES, "captures uniquement à la demande");

test("captures", async ({ browser }) => {
  const out = process.env.CAPTURES_DIR ?? "captures";
  const owner = await newUser("capture");
  const est = await newEstablishment(owner.client, { threshold: 8, cooldown: 0 });
  const card = await newCard(est.slug);
  const looked = await rpc<any>(owner.client, "staff_lookup", { p_est: est.id, p_scan_token: card.scan });
  for (let i = 0; i < 5; i++) await rpc(owner.client, "staff_add_stamp", { p_est: est.id, p_card_id: looked.card_id, p_idempotency_key: key() });

  const mobile = await browser.newContext({ ...devices["iPhone 13"] });
  const m = await mobile.newPage();
  await m.goto(`/e/${est.slug}`);
  await m.screenshot({ path: `${out}/1-mobile-page-etablissement.png`, fullPage: true });
  await m.goto(`/carte#k=${card.access_secret}`);
  await expect(m.getByTestId("progress")).toContainText("5 / 8");
  await m.screenshot({ path: `${out}/2-mobile-carte-5-sur-8.png`, fullPage: true });

  const desk = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const d = await desk.newPage();
  await d.goto("/connexion");
  await d.getByLabel("Email").fill(owner.email);
  await d.getByLabel("Mot de passe").fill(owner.password);
  await d.getByRole("button", { name: "Se connecter" }).click();
  await expect(d).toHaveURL(/manager$/);
  await d.goto(`/manager/${est.id}`);
  await d.screenshot({ path: `${out}/4-bureau-manager.png`, fullPage: true });
  await d.goto(`/manager/${est.id}/affiche`);
  await d.getByTestId("poster").screenshot({ path: `${out}/5-affiche-a5.png` });
  await d.pdf?.({ path: `${out}/affiche-a5.pdf`, format: "A5", printBackground: true }).catch(() => undefined);

  const staff = await browser.newContext({ ...devices["Pixel 7"], storageState: await desk.storageState() });
  const s = await staff.newPage();
  await s.goto(`/manager/${est.id}/scan`);
  const { code } = await rpc<any>(card.visitor, "card_issue_short_code", { p_access_secret: card.access_secret });
  await s.getByLabel(/code à 6 chiffres/).fill(code);
  await s.getByRole("button", { name: "Valider" }).click();
  await expect(s.getByTestId("staff-card")).toBeVisible();
  await s.screenshot({ path: `${out}/3-mobile-vendeur-carte-scannee.png`, fullPage: true });
});
