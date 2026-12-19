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

  // Audit mobile : chaque écran sur iPhone, sans défilement horizontal.
  const phone = await browser.newContext({ ...devices["iPhone 13"], storageState: await desk.storageState() });
  const p = await phone.newPage();
  const pages: [string, string][] = [
    ["/", "m1-accueil"], [`/e/${est.slug}`, "m2-etablissement"], ["/connexion", "m3-connexion"],
    ["/manager", "m4-manager-liste"], [`/manager/${est.id}`, "m5-manager-tableau"], [`/manager/${est.id}/affiche`, "m6-affiche"],
    [`/manager/${est.id}/scan`, "m7-scanner"],
  ];
  for (const [url, nom] of pages) {
    await p.goto(url);
    await p.waitForTimeout(600);
    const deborde = await p.evaluate(() => [...document.querySelectorAll("body *")]
      .filter((el) => !el.closest(".metiers, .hero-sombre, .videos-grille, .simu-table-wrap") && el.getBoundingClientRect().right > window.innerWidth + 1)
      .map((el) => `${el.tagName}.${el.className}`).slice(0, 5));
    expect(deborde, `débordement horizontal sur ${url}`).toEqual([]);
    await p.screenshot({ path: `${out}/${nom}.png`, fullPage: true });
  }
  await p.goto("/?v=a");
  const simu = p.getByTestId("calculator");
  await simu.getByRole("button", { name: /Barbier/ }).click();
  await simu.scrollIntoViewIfNeeded();
  await simu.screenshot({ path: `${out}/m8-simulateur-barbier.png` });
});
