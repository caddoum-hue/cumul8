import { test, expect, devices, chromium, type Browser, type Page } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import QRCode from "qrcode";
import { sql } from "../db/helpers";

const MAILPIT = "http://127.0.0.1:54324";
const iphone = devices["iPhone 13"];

async function confirmationLink(email: string): Promise<string> {
  for (let i = 0; i < 30; i++) {
    const res = await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:"${email}"`)}`);
    const list = (await res.json()) as { messages: { ID: string }[] };
    if (list.messages?.length) {
      const msg = (await (await fetch(`${MAILPIT}/api/v1/message/${list.messages[0].ID}`)).json()) as { HTML: string };
      const m = msg.HTML.match(/href="([^"]+auth\/confirm[^"]+)"/);
      if (m) return m[1].replaceAll("&amp;", "&");
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error("email de confirmation introuvable");
}

async function shortCode(customer: Page): Promise<string> {
  await customer.getByRole("button", { name: /Afficher un code/ }).click();
  const code = (await customer.getByTestId("short-code").textContent())!.trim();
  expect(code).toMatch(/^\d{6}$/);
  return code;
}

async function lookupByCode(staff: Page, code: string) {
  await staff.getByLabel(/code à 6 chiffres/).fill(code);
  await staff.getByRole("button", { name: "Valider" }).click();
  await expect(staff.getByTestId("staff-card")).toBeVisible();
}

test("parcours complet : inscription gérant → carte → tampons → cadeau → utilisation → récupération", async ({ browser }) => {
  const email = `gerant-${Date.now()}@test.cumul8.local`;
  const owner = await (await browser.newContext()).newPage();

  // 1. Inscription gérant avec vérification email.
  await owner.goto("/inscription");
  await owner.getByLabel("Votre prénom").fill("Kader");
  await owner.getByLabel("Email professionnel").fill(email);
  await owner.getByLabel(/Mot de passe/).fill("motdepasse-solide-42");
  await owner.getByRole("button", { name: "Créer mon compte" }).click();
  await expect(owner.getByText(/Vérifiez votre boîte mail/)).toBeVisible();
  await owner.goto("/manager");
  await expect(owner).toHaveURL(/connexion/); // pas d'accès sans confirmation
  await owner.goto(await confirmationLink(email));
  await expect(owner).toHaveURL(/\/manager$/);

  // 2. Création et activation de l'établissement.
  await owner.getByLabel("Nom de l’établissement").fill("Café Pilote");
  await owner.getByLabel("Achat qui donne un tampon").fill("café acheté");
  await owner.getByLabel("Nombre de tampons pour le cadeau").fill("3");
  await owner.getByLabel("Cadeau", { exact: true }).fill("un cookie offert");
  await owner.getByRole("button", { name: "Créer l’établissement" }).click();
  await expect(owner).toHaveURL(/\/manager\/[0-9a-f-]{36}$/);
  const estId = owner.url().split("/").pop()!;
  await owner.getByRole("button", { name: /Activer/ }).click();
  await expect(owner.getByTestId("etapes")).toContainText("3 sur 7");
  await owner.goto(`/manager/${estId}/parametres`);
  await owner.getByLabel(/Délai minimal/).fill("0");
  await owner.getByRole("button", { name: "Enregistrer", exact: true }).click();
  await expect(owner.getByText("Enregistré.")).toBeVisible();
  const [{ slug }] = await sql<{ slug: string }>("select slug from public.establishments where id=$1", [estId]);

  // Affiche A5 avec QR public.
  await owner.goto(`/manager/${estId}/affiche`);
  await expect(owner.getByTestId("poster")).toContainText("Café Pilote");
  await expect(owner.getByTestId("poster").locator("svg")).toBeVisible();

  // 3. Client sur mobile : QR public → carte, sans tampon.
  const customerCtx = await browser.newContext({ ...iphone });
  const customer = await customerCtx.newPage();
  await customer.goto(`/e/${slug}`);
  await customer.getByRole("button", { name: "Créer ma carte" }).click();
  await customer.getByLabel("Votre prénom").fill("Léa");
  await customer.getByRole("button", { name: "Valider et créer ma carte" }).click();
  const recovery = (await customer.getByTestId("recovery-code").textContent())!.trim();
  expect(recovery).toMatch(/^[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/);
  await customer.getByRole("button", { name: /voir ma carte/ }).click();
  await expect(customer.getByTestId("progress")).toContainText("0 / 3");
  // Rouvrir la page publique sur le même navigateur retrouve la carte.
  await customer.goto(`/e/${slug}`);
  await customer.getByRole("button", { name: "Ouvrir ma carte" }).click();
  await expect(customer).toHaveURL(new RegExp(`/e/${slug}/carte$`));
  const cookies = await customerCtx.cookies();
  const cardCookie = cookies.find((c) => c.name.startsWith("c8c_"))!;
  expect(cardCookie.httpOnly).toBe(true);

  // 4. Vendeur : code manuel → tampon. Le client voit la progression en direct.
  await owner.goto(`/manager/${estId}/scan`);
  await lookupByCode(owner, await shortCode(customer));
  await owner.getByRole("button", { name: /ajouter 1 tampon/ }).click();
  await expect(owner.getByTestId("scan-done")).toContainText("1 / 3");
  await expect(customer.getByTestId("progress")).toContainText("1 / 3", { timeout: 10_000 });

  // 5. Coupure réseau : échec affiché, rien d'enregistré, nouvelle tentative sûre.
  await owner.getByRole("button", { name: "Client suivant" }).click();
  await lookupByCode(owner, await shortCode(customer));
  await owner.context().setOffline(true);
  await owner.getByRole("button", { name: /ajouter 1 tampon/ }).click();
  await expect(owner.getByTestId("scan-error")).toContainText(/rien n’a été enregistré/);
  await owner.context().setOffline(false);
  await owner.getByRole("button", { name: /Réessayer : ajouter 1 tampon/ }).click();
  await expect(owner.getByTestId("scan-done")).toContainText("2 / 3");

  // 6. Troisième tampon → cadeau débloqué.
  await owner.getByRole("button", { name: "Client suivant" }).click();
  await lookupByCode(owner, await shortCode(customer));
  await owner.getByRole("button", { name: /ajouter 1 tampon/ }).click();
  await expect(owner.getByTestId("scan-done")).toContainText("Cadeau débloqué");
  await expect(customer.getByTestId("rewards")).toContainText("1 cadeau disponible", { timeout: 10_000 });
  await expect(customer.getByTestId("progress")).toContainText("0 / 3");

  // 7. Remise du cadeau, confirmée par le vendeur.
  await owner.getByRole("button", { name: "Client suivant" }).click();
  await lookupByCode(owner, await shortCode(customer));
  await owner.getByRole("button", { name: "Remettre le cadeau" }).click();
  await owner.getByRole("dialog").getByRole("button", { name: "Oui, je la remets" }).click();
  await expect(owner.getByTestId("scan-done")).toContainText("Cadeau remis");
  await expect(customer.getByTestId("rewards")).toHaveCount(0, { timeout: 10_000 });

  const counts = await sql<{ kind: string; n: number }>(
    "select kind, count(*)::int n from public.loyalty_events where establishment_id=$1 group by kind order by kind", [estId]);
  expect(counts).toEqual([{ kind: "reward_redeemed", n: 1 }, { kind: "stamp", n: 3 }]);

  // 8. Récupération sur un autre téléphone : l'ancien accès est révoqué.
  const other = await (await browser.newContext({ ...devices["Pixel 7"] })).newPage();
  await other.goto(`/e/${slug}/recuperer`);
  await other.getByLabel("Code de récupération").fill(recovery.toLowerCase());
  await other.getByRole("button", { name: "Récupérer" }).click();
  await expect(other.getByText(/Carte récupérée/)).toBeVisible();
  await other.getByRole("button", { name: "Voir ma carte" }).click();
  await expect(other.getByTestId("progress")).toContainText("0 / 3");
  await customer.reload();
  await expect(customer.getByText(/n’est plus valide/)).toBeVisible();
});

test("le scanner caméra lit le QR de la carte, et refuse le QR public de l'affiche", async ({ browser }) => {
  // Prépare un gérant, un établissement actif et une carte via la base locale.
  const { newUser, newEstablishment, newCard } = await import("../db/helpers");
  const owner = await newUser("owner-cam");
  const est = await newEstablishment(owner.client, { threshold: 8, cooldown: 0 });
  const card = await newCard(est.slug);

  const dir = mkdtempSync(path.join(tmpdir(), "c8cam-"));
  const video = async (text: string, name: string) => {
    const png = path.join(dir, `${name}.png`);
    writeFileSync(png, await QRCode.toBuffer(text, { width: 480, margin: 4 }));
    const y4m = path.join(dir, `${name}.y4m`);
    execFileSync("ffmpeg", ["-loglevel", "error", "-y", "-loop", "1", "-i", png, "-t", "2", "-r", "10", "-pix_fmt", "yuv420p", y4m]);
    return y4m;
  };

  const scanWith = async (y4m: string) => {
    const b: Browser = await chromium.launch({
      channel: "chrome",
      args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", `--use-file-for-fake-video-capture=${y4m}`],
    });
    const ctx = await b.newContext({ baseURL: "http://localhost:3000", permissions: ["camera"] });
    // Session du gérant injectée via la page de connexion.
    const page = await ctx.newPage();
    await page.goto("/connexion");
    await page.getByLabel("Email").fill(owner.email);
    await page.getByLabel("Mot de passe").fill(owner.password);
    await page.getByRole("button", { name: "Se connecter" }).click();
    await expect(page).toHaveURL(/\/manager(\/[0-9a-f-]{36}(\/scan)?)?$/);
    await page.goto(`/manager/${est.id}/scan`);
    const t0 = Date.now();
    // Caméra déjà autorisée : elle démarre seule. Sinon, un appui suffit.
    await page.getByRole("button", { name: /Scanner la carte/ }).click({ timeout: 1500 }).catch(() => undefined);
    return { b, page, t0 };
  };

  const ok = await scanWith(await video(card.scan, "card"));
  await expect(ok.page.getByTestId("staff-card")).toBeVisible({ timeout: 5000 });
  console.log(`Scan caméra → carte affichée en ${Date.now() - ok.t0} ms (caméra simulée)`);
  await ok.page.getByRole("button", { name: /ajouter 1 tampon/ }).click();
  await expect(ok.page.getByTestId("scan-done")).toContainText("1 / 8");
  await ok.b.close();

  const bad = await scanWith(await video(`http://localhost:3000/e/${est.slug}`, "poster"));
  await expect(bad.page.getByTestId("scan-error")).toContainText(/QR de l’affiche ne donne pas de tampon/, { timeout: 5000 });
  await bad.b.close();
  void browser;
});
