import { test, expect, devices, type Page } from "@playwright/test";
import { mkdirSync, writeFileSync, appendFileSync } from "node:fs";
import path from "node:path";
import { anon, newAdmin, newCard, newEstablishment, newUser, rpc, rpcError, sql, key } from "../db/helpers";

// Audit avant commercialisation (18/12/2026). Lancer : AUDIT_DIR=/chemin npx playwright test audit-commercialisation
// Chaque test consigne son verdict dans AUDIT_DIR/resultats.jsonl et ses captures dans AUDIT_DIR/captures/.
const OUT = process.env.AUDIT_DIR ?? "";
test.skip(!OUT, "audit uniquement à la demande");
const CAP = path.join(OUT, "captures");
if (OUT) mkdirSync(CAP, { recursive: true });
const MAILPIT = "http://127.0.0.1:54324";
const iphone = devices["iPhone 13"];
const note = (id: string, verdict: string, detail: string) =>
  appendFileSync(path.join(OUT, "resultats.jsonl"), JSON.stringify({ id, verdict, detail, at: new Date().toISOString() }) + "\n");
const shot = (p: Page, name: string, full = false) => p.screenshot({ path: path.join(CAP, `${name}.png`), fullPage: full });

async function overflow(p: Page) {
  return p.evaluate(() => {
    if (document.documentElement.scrollWidth <= document.documentElement.clientWidth) return [];
    const w = document.documentElement.clientWidth;
    return [...document.querySelectorAll("body *")].filter((e) => {
      const r = e.getBoundingClientRect();
      return r.width > 0 && r.right > w + 1 && getComputedStyle(e).position !== "fixed";
    }).filter((e) => !e.closest("[class*=defile], [class*=carrousel], [class*=videos]")).slice(0, 5).map((e) => `${e.tagName}.${(e as HTMLElement).className}`.slice(0, 80));
  });
}

async function mailTo(email: string, re: RegExp): Promise<{ html: string; subject: string; link: string }> {
  for (let i = 0; i < 30; i++) {
    const list = (await (await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:"${email}"`)}`)).json()) as { messages: { ID: string }[] };
    for (const m of list.messages ?? []) {
      const msg = (await (await fetch(`${MAILPIT}/api/v1/message/${m.ID}`)).json()) as { HTML: string; Subject: string };
      const l = msg.HTML.match(re);
      if (l) return { html: msg.HTML, subject: msg.Subject, link: l[1].replaceAll("&amp;", "&") };
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error("email introuvable");
}

async function login(p: Page, email: string, password: string) {
  await p.goto("/connexion");
  await p.getByLabel("Email").fill(email);
  await p.getByLabel("Mot de passe").fill(password);
  await p.getByRole("button", { name: "Se connecter" }).click();
  await expect(p).toHaveURL(/\/manager(\/[0-9a-f-]{36}(\/scan)?)?$/);
}

test("A. landing bureau, mobile, navigateurs Instagram et TikTok", async ({ browser }) => {
  const d = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  await d.goto("/");
  await shot(d, "A1-landing-bureau-haut");
  await shot(d, "A2-landing-bureau-complete", true);
  const ovD = await overflow(d);
  const m = await (await browser.newContext({ ...iphone })).newPage();
  await m.goto("/");
  await shot(m, "A3-landing-mobile-haut");
  await shot(m, "A4-landing-mobile-complete", true);
  const ovM = await overflow(m);
  const uas = {
    instagram: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 360.0.0.30.109 (iPhone14,5; iOS 18_1; fr_FR; fr; scale=3.00; 1170x2532)",
    tiktok: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 musical_ly_37.5.0 JsSdk/2.0 NetType/WIFI Channel/App Store ByteLocale/fr Region/FR",
  };
  const ov: Record<string, string[]> = {};
  for (const [k, ua] of Object.entries(uas)) {
    // Les navigateurs intégrés ont une barre en haut et en bas : fenêtre plus courte (≈ 664 px utiles sur iPhone 13).
    const p = await (await browser.newContext({ ...iphone, userAgent: ua, viewport: { width: 390, height: 664 } })).newPage();
    const errors: string[] = [];
    p.on("pageerror", (e) => errors.push(e.message));
    await p.goto("/");
    await shot(p, `A5-landing-${k}-haut`);
    ov[k] = [...(await overflow(p)), ...errors.map((e) => `erreur JS : ${e}`)];
  }
  // Démo interactive : le bouton de la carte de démo doit répondre.
  const demo = m.locator("#essayer");
  await demo.scrollIntoViewIfNeeded();
  await shot(m, "A6-landing-mobile-demo");
  note("landing", ovD.length + ovM.length + ov.instagram.length + ov.tiktok.length === 0 ? "fonctionnel" : "anomalie",
    `débordements bureau=${JSON.stringify(ovD)} mobile=${JSON.stringify(ovM)} instagram=${JSON.stringify(ov.instagram)} tiktok=${JSON.stringify(ov.tiktok)}`);
});

test("B. inscription, email de confirmation, mot de passe oublié", async ({ browser }) => {
  const email = `audit-${Date.now()}@test.cumul8.local`;
  const p = await (await browser.newContext({ ...iphone })).newPage();
  await p.goto("/inscription");
  await shot(p, "B1-inscription-mobile");
  await p.getByLabel("Votre prénom").fill("Audit");
  await p.getByLabel("Email professionnel").fill(email);
  await p.getByLabel(/Mot de passe/).fill("motdepasse-audit-42");
  await p.getByRole("button", { name: "Créer mon compte" }).click();
  await expect(p.getByText(/Vérifiez votre boîte mail/)).toBeVisible();
  await shot(p, "B2-inscription-envoyee");
  const conf = await mailTo(email, /href="([^"]+auth\/confirm[^"]+)"/);
  const mp = await (await browser.newContext({ viewport: { width: 700, height: 900 } })).newPage();
  await mp.setContent(conf.html);
  await shot(mp, "B3-email-confirmation", true);
  await p.goto(conf.link);
  await expect(p).toHaveURL(/\/manager$/);
  await shot(p, "B4-premier-acces-manager");
  note("inscription", "fonctionnel (local)", `objet email : « ${conf.subject} » ; lien → /manager`);

  await p.context().clearCookies();
  await p.goto("/mot-de-passe-oublie");
  await p.getByLabel(/Email/).fill(email);
  await p.getByRole("button").first().click();
  await p.waitForTimeout(800);
  await shot(p, "B5-mot-de-passe-oublie");
  const reset = await mailTo(email, /href="([^"]+(?:recovery|type=recovery|mot-de-passe)[^"]*)"/);
  await mp.setContent(reset.html);
  await shot(mp, "B6-email-mot-de-passe", true);
  note("mot-de-passe-oublie", "fonctionnel (local)", `objet : « ${reset.subject} »`);
});

test("C. programme, personnalisation, QR, affiche, carte, scan, tampon, annulation, cadeau, stats, export", async ({ browser }) => {
  const owner = await newUser("audit-gerant");
  const op = await (await browser.newContext({ ...iphone })).newPage();
  await login(op, owner.email, owner.password);
  await shot(op, "C1-creation-programme");
  await op.getByLabel("Nom de l’établissement").fill("Café Audit");
  await op.getByLabel("Achat qui donne un tampon").fill("café acheté");
  await op.getByLabel("Nombre de tampons pour le cadeau").fill("3");
  await op.getByLabel("Cadeau", { exact: true }).fill("un cookie offert");
  await op.getByRole("button", { name: "Créer l’établissement" }).click();
  await expect(op).toHaveURL(/\/manager\/[0-9a-f-]{36}$/);
  const estId = op.url().split("/").pop()!;
  await op.getByRole("button", { name: /Activer/ }).click();
  await expect(op.getByTestId("etapes")).toContainText("3 sur 7");
  await op.goto(`/manager/${estId}/parametres`);
  await op.getByLabel(/Délai minimal/).fill("0");
  await op.getByRole("button", { name: "Enregistrer", exact: true }).click();
  await expect(op.getByText("Enregistré.")).toBeVisible();
  await shot(op, "C2-espace-gerant", true);
  const [{ slug }] = await sql<{ slug: string }>("select slug from public.establishments where id=$1", [estId]);
  note("programme", "fonctionnel (local)", "création + activation (essai 30 j) + réglages");

  await op.goto(`/manager/${estId}/carte`);
  await shot(op, "C3-personnaliser-carte", true);
  note("personnalisation", (await op.getByText(/Personnaliser|Ambiance|Enregistrer/).count()) > 0 ? "fonctionnel (local)" : "anomalie",
    "page ouverte ; enregistrement couvert par tests/e2e/carte-design.spec.ts");

  await op.goto(`/manager/${estId}/affiche`);
  await expect(op.getByTestId("poster").locator("svg")).toBeVisible();
  await shot(op, "C4-affiche-qr");
  const hasDownload = await op.getByRole("button", { name: /Télécharger|PDF/ }).count();
  note("affiche", hasDownload ? "fonctionnel" : "incomplet", hasDownload ? "bouton de téléchargement" :
    "QR public généré (SVG) ; seulement « Imprimer l’affiche » (window.print) : pas de téléchargement direct PDF/PNG, sur mobile il faut passer par Imprimer → Enregistrer en PDF");

  const cp = await (await browser.newContext({ ...iphone })).newPage();
  await cp.goto(`/e/${slug}`);
  await shot(cp, "C5-page-commerce-client");
  await cp.getByRole("button", { name: "Créer ma carte" }).click();
  await cp.getByLabel("Votre prénom").fill("Léa");
  await cp.getByRole("button", { name: "Valider et créer ma carte" }).click();
  await cp.getByRole("button", { name: /voir ma carte/ }).click();
  await expect(cp.getByTestId("progress")).toContainText("0 / 3");
  await shot(cp, "C6-carte-client-vide", true);
  const walletBtns = await cp.getByText(/Apple Wallet|Google Wallet/).count();
  note("carte-client", "fonctionnel (local)", `carte créée sans compte ; boutons Wallet visibles en local : ${walletBtns} (attendu 0 sans configuration)`);

  const stamp = async () => {
    await op.goto(`/manager/${estId}/scan`);
    await cp.getByRole("button", { name: /Afficher un code/ }).click();
    const code = (await cp.getByTestId("short-code").textContent())!.trim();
    await op.getByLabel(/code à 6 chiffres/).fill(code);
    await op.getByRole("button", { name: "Valider" }).click();
    await expect(op.getByTestId("staff-card")).toBeVisible();
  };
  await stamp();
  await shot(op, "C7-scan-carte-trouvee");
  await op.getByRole("button", { name: /ajouter 1 tampon/ }).click();
  await expect(op.getByTestId("scan-done")).toContainText("1 / 3");
  await shot(op, "C8-tampon-ajoute");
  await expect(cp.getByTestId("progress")).toContainText("1 / 3", { timeout: 10_000 });
  note("scan-tampon", "fonctionnel (local)", "code manuel 6 chiffres → tampon, client mis à jour en direct ; scan caméra couvert par parcours.spec.ts (caméra simulée)");

  // Annulation depuis « Derniers mouvements ».
  await op.goto(`/manager/${estId}/statistiques`);
  const mvts = op.locator("section", { has: op.getByRole("heading", { name: "Derniers mouvements" }) });
  await mvts.getByRole("button", { name: "Annuler" }).first().click();
  await op.getByLabel("Motif de l’annulation").fill("Erreur de saisie audit");
  await op.getByRole("button", { name: "Annuler le tampon" }).click();
  await expect(op.getByText("Tampon annulé et journalisé.")).toBeVisible();
  await mvts.scrollIntoViewIfNeeded();
  await shot(op, "C9-tampon-annule");
  await cp.reload();
  await expect(cp.getByTestId("progress")).toContainText("0 / 3");
  note("annulation-tampon", "fonctionnel (local)", "annulation motivée (fenêtre de confirmation), carte client revenue à 0/3");

  for (let i = 0; i < 3; i++) {
    await stamp();
    await op.getByRole("button", { name: /ajouter 1 tampon/ }).click();
    await expect(op.getByTestId("scan-done")).toBeVisible();
  }
  await expect(op.getByTestId("scan-done")).toContainText("Cadeau débloqué");
  await shot(op, "C10-cadeau-debloque-vendeur");
  await expect(cp.getByTestId("rewards")).toContainText("1 cadeau disponible", { timeout: 10_000 });
  await shot(cp, "C11-cadeau-disponible-client", true);
  await stamp();
  await op.getByRole("button", { name: "Remettre le cadeau" }).click();
  await op.getByRole("button", { name: "Oui, je la remets" }).click();
  await expect(op.getByTestId("scan-done")).toContainText("Cadeau remis");
  await shot(op, "C12-cadeau-remis");
  note("cadeau", "fonctionnel (local)", "déblocage au seuil puis remise confirmée");

  await op.goto(`/manager/${estId}/statistiques`);
  await shot(op, "C13-statistiques", true);
  const stats = await op.locator("body").innerText();
  note("statistiques", /Cartes créées|cartes créées/i.test(stats) ? "fonctionnel (local)" : "anomalie", "tableau de bord gérant affiché après activité");

  const res = await op.request.get(`/manager/${estId}/export?type=mouvements`);
  const res2 = await op.request.get(`/manager/${estId}/export?type=cartes`);
  const csv = await res.text();
  writeFileSync(path.join(OUT, "export-exemple-mouvements.csv"), csv);
  note("export-csv", res.ok() && res2.ok() ? "fonctionnel (local)" : "anomalie", `mouvements ${res.status()} (${csv.split("\n").length} lignes) ; cartes ${res2.status()}`);

  // Statistiques : contrôle des compteurs en base.
  const ev = await sql<{ kind: string; n: number }>("select kind, count(*)::int n from public.loyalty_events where establishment_id=$1 group by kind order by kind", [estId]);
  note("statistiques-base", "info", JSON.stringify(ev));
});

test("D. invitation et retrait d'un vendeur", async ({ browser }) => {
  const owner = await newUser("audit-gerant2");
  const staff = await newUser("audit-vendeur");
  const est = await newEstablishment(owner.client, { threshold: 5 });
  const op = await (await browser.newContext()).newPage();
  await login(op, owner.email, owner.password);
  await op.goto(`/manager/${est.id}/equipe`);
  await op.getByLabel("Email de l’employé").fill(staff.email);
  await op.getByRole("button", { name: "Créer une invitation" }).click();
  const linkEl = op.locator("text=/invitation#t=/").first();
  await expect(linkEl).toBeVisible();
  const link = (await linkEl.textContent())!.match(/https?:\/\/\S+invitation#t=\S+/)?.[0] ?? (await op.locator("input[readonly], code").first().inputValue().catch(() => ""));
  const equipe = op.locator("section", { has: op.getByRole("heading", { name: "Équipe" }) });
  await equipe.scrollIntoViewIfNeeded();
  await shot(op, "D1-invitation-creee");
  const mails = (await (await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:"${staff.email}"`)}`)).json()) as { messages: unknown[] };
  const sp = await (await browser.newContext({ ...iphone })).newPage();
  await login(sp, staff.email, staff.password);
  await sp.goto(link.replace(/^https?:\/\/[^/]+/, ""));
  await sp.getByRole("button", { name: /Rejoindre/ }).click();
  await sp.waitForTimeout(1500);
  await shot(sp, "D2-invitation-acceptee");
  await op.reload();
  const accepted = await sql<{ n: number }>("select count(*)::int n from public.memberships where establishment_id=$1 and user_id=$2 and revoked_at is null", [est.id, staff.id]);
  const row = equipe.getByRole("listitem").filter({ hasText: /Employé/ });
  await row.getByRole("button", { name: "Révoquer" }).click();
  await op.getByRole("button", { name: "Retirer l’accès" }).click();
  await expect(equipe.getByText("Révoqué")).toBeVisible();
  await shot(op, "D3-vendeur-revoque");
  const scanAfter = await sp.goto(`/manager/${est.id}/scan`);
  await shot(sp, "D4-vendeur-revoque-scan");
  note("equipe", accepted[0].n === 1 ? "fonctionnel (local), incomplet" : "anomalie",
    `invitation par lien (${link ? "lien affiché" : "lien introuvable"}), acceptée=${accepted[0].n}, email d'invitation envoyé : ${mails.messages?.length ? "oui" : "non (le gérant doit transmettre le lien lui-même)"} ; après révocation, /scan répond ${scanAfter?.status()}`);
});

test("E. facturation, fin d'essai, Wallet et messages (configuration locale)", async ({ browser }) => {
  const owner = await newUser("audit-gerant3");
  const est = await newEstablishment(owner.client, { threshold: 3, cooldown: 0 });
  const op = await (await browser.newContext()).newPage();
  await login(op, owner.email, owner.password);
  await op.goto(`/manager/${est.id}/abonnement`);
  const abo = op.locator("main");
  await abo.scrollIntoViewIfNeeded();
  await shot(op, "E1-abonnement-sans-stripe");
  note("facturation-ui", "bloqué (configuration externe)", `texte affiché sans clés Stripe : « ${(await abo.innerText()).replace(/\s+/g, " ").slice(0, 200)} »`);

  await op.goto(`/manager/${est.id}/campagnes`);
  const msgs = op.locator("#messages");
  if (await msgs.count()) { await msgs.scrollIntoViewIfNeeded(); await shot(op, "E2-messages-clients"); }
  note("messages-ui", "info", (await msgs.innerText().catch(() => "section absente")).replace(/\s+/g, " ").slice(0, 300));

  // Fin d'essai : on recule la date de fin, puis on tente un tampon et une création de carte.
  const card = await newCard(est.slug);
  await sql("update public.establishments set trial_ends_at = now() - interval '1 day' where id=$1", [est.id]);
  await op.goto(`/manager/${est.id}`);
  await shot(op, "E3-fin-essai-gerant", true);
  const look = await owner.client.rpc("staff_lookup", { p_est: est.id, p_scan_token: card.scan });
  let stampErr = "";
  if (look.data?.card_id ?? look.data?.id) {
    const r = await owner.client.rpc("staff_add_stamp", { p_est: est.id, p_card_id: look.data.card_id ?? look.data.id, p_idempotency_key: key() });
    stampErr = r.error?.message ?? JSON.stringify(r.data).slice(0, 120);
  } else stampErr = look.error?.message ?? JSON.stringify(look.data).slice(0, 120);
  const newCardErr = (await anon().rpc("create_card", { p_slug: est.slug })).error?.message ?? "carte créée";
  const cp = await (await browser.newContext({ ...iphone })).newPage();
  await cp.goto(`/e/${est.slug}`);
  await shot(cp, "E4-fin-essai-page-client");
  note("fin-essai", "info", `après fin d'essai : tampon → ${stampErr} ; nouvelle carte → ${newCardErr}`);
});

test("F. isolation entre commerçants", async ({ browser }) => {
  const a = await newUser("audit-a");
  const b = await newUser("audit-b");
  const ea = await newEstablishment(a.client);
  await newCard(ea.slug);
  const bp = await (await browser.newContext()).newPage();
  await login(bp, b.email, b.password);
  const codes: Record<string, number | undefined> = {};
  for (const p of ["", "/scan", "/carte", "/export?type=cartes", "/export?type=mouvements", "/affiche"]) {
    const r = await bp.request.get(`/manager/${ea.id}${p}`, { maxRedirects: 0 });
    codes[p || "/"] = r.status();
  }
  await bp.goto(`/manager/${ea.id}`);
  await shot(bp, "F1-isolation-autre-commerce");
  const cardsB = await b.client.from("cards").select("id").eq("establishment_id", ea.id);
  const evB = await b.client.from("loyalty_events").select("id").eq("establishment_id", ea.id);
  const upd = await rpcError(b.client, "update_establishment", { p_est: ea.id, p_name: "pirate" }).catch((e) => String(e));
  note("isolation", Object.values(codes).every((c) => c && c >= 300) && !cardsB.data?.length && !evB.data?.length ? "fonctionnel (local)" : "anomalie",
    `B sur les pages de A : ${JSON.stringify(codes)} ; lecture directe cartes=${cardsB.data?.length ?? cardsB.error?.message} mouvements=${evB.data?.length ?? evB.error?.message} ; modification → ${upd.slice(0, 80)}`);
});

test("G. formulaires démo et aperçu → Admin → CRM", async ({ browser }) => {
  const m = await (await browser.newContext({ ...iphone })).newPage();
  const tag = Date.now();
  await m.goto("/");
  const fa = m.getByTestId("form-apercu");
  await fa.scrollIntoViewIfNeeded();
  await shot(m, "G1-formulaire-apercu-mobile");
  const fieldsApercu = await fa.locator("input:not([type=hidden]), textarea, select").count();
  const requiredApercu = await fa.locator("[required]").count();
  await fa.getByLabel("Nom du commerce").fill(`Audit Aperçu ${tag}`);
  await fa.getByLabel("Votre nom").fill("Test Audit");
  await fa.getByLabel(/Email ou téléphone/).fill(`apercu-${tag}@test.cumul8.local`);
  await fa.getByLabel(/Activité/).fill("coffee shop");
  await fa.getByLabel(/Instagram/).fill("@audit_test");
  await fa.getByRole("checkbox").check();
  await fa.getByRole("button").click();
  await expect(m.getByText(/aperçu de votre carte/)).toBeVisible();
  await shot(m, "G2-apercu-envoye");
  const fd = m.getByTestId("form-demo");
  await fd.getByLabel("Nom du commerce").fill(`Audit Démo ${tag}`);
  await fd.getByLabel("Votre nom").fill("Test Audit");
  await fd.getByLabel(/Email ou téléphone/).fill(`demo-${tag}@test.cumul8.local`);
  await fd.getByRole("button").click();
  await expect(m.getByText(/demande est enregistrée/)).toBeVisible();
  const rows = await sql<{ id: string; business_name: string; sector: string; message: string | null; status: string }>(
    "select id, business_name, sector, message, status from public.demo_requests where business_name like $1 order by created_at", [`Audit % ${tag}`]);
  const mails = (await (await fetch(`${MAILPIT}/api/v1/messages?limit=5`)).json()) as { messages: { Subject: string; Created: string }[] };

  // Admin attribue la demande à un commercial → prospect dans le CRM.
  const admin = await newAdmin();
  const sales = await newUser("audit-sales");
  await rpc(admin.client, "admin_grant_sales", { p_email: sales.email });
  let assign = "ok", prospect: Record<string, unknown> | undefined;
  try {
    const pid = await rpc<string>(admin.client, "admin_assign_demo_request", { p_request: rows[0].id, p_sales: sales.id });
    [prospect] = await sql("select business_name, stage, source, sector, contact, instagram, notes, assigned_to is not null as attribue from public.prospects where id=$1", [pid]);
  } catch (e) { assign = String(e); }
  const sp = await (await browser.newContext()).newPage();
  await login(sp, sales.email, sales.password);
  await sp.goto("/sales");
  await shot(sp, "G3-crm-demande-attribuee", true);
  const visible = await sp.getByText(`Audit Aperçu ${tag}`).count();
  note("formulaires", rows.length === 2 ? "fonctionnel (local)" : "anomalie",
    `aperçu : ${fieldsApercu} champs dont ${requiredApercu} obligatoires ; enregistrés=${rows.length} ; message stocké=${JSON.stringify(rows[0]?.message)} ; derniers emails Mailpit=${JSON.stringify(mails.messages?.slice(0, 2).map((x) => x.Subject))}`);
  note("remontee-crm", assign === "ok" && visible ? "fonctionnel avec action manuelle" : "anomalie",
    `attribution Admin → ${assign} ; prospect=${JSON.stringify(prospect)} ; visible dans /sales=${visible}`);
});
