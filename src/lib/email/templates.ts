import { SITE_URL } from "@/lib/env";
import { PRICES, euros } from "@/lib/pricing";
import { TITRES_ETAPES } from "@/lib/demarrage";
import type { Email } from "./send";

// Modèles d'emails, même mise en page que les emails d'inscription (supabase/templates).
// Toute donnée saisie par un visiteur passe par esc() : elle ne peut pas injecter de HTML.
export const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

function layout(o: { title: string; preheader: string; mascotte?: "salut" | "fete" | "dodo"; body: string; button?: { label: string; url: string }; footnote?: string }) {
  const img = o.mascotte
    ? `<tr><td align="center" style="padding:8px 32px 0;"><img src="${SITE_URL}/marque/email/mascotte-${o.mascotte}.png" width="110" alt="" style="display:block;border:0;width:110px;height:auto;"></td></tr>`
    : "";
  const btn = o.button
    ? `<tr><td align="center" style="padding:0 32px 24px;"><a href="${esc(o.button.url)}" style="display:inline-block;background:#034BDB;color:#FFFFFF;text-decoration:none;font-weight:600;font-size:16px;padding:14px 28px;border-radius:999px;">${esc(o.button.label)}</a></td></tr>`
    : "";
  const foot = o.footnote
    ? `<tr><td style="padding:20px 32px 28px;border-top:1px solid #E6E9F2;"><p style="margin:0;font-size:13px;line-height:1.5;color:#6B7590;">${o.footnote}</p></td></tr>`
    : "";
  return `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="color-scheme" content="light"><title>${esc(o.title)}</title></head>
<body style="margin:0;padding:0;background:#F4F6FB;"><div style="display:none;max-height:0;overflow:hidden;">${esc(o.preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#F4F6FB;"><tr><td align="center" style="padding:32px 16px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:520px;background:#FFFFFF;border-radius:16px;font-family:${FONT};color:#0B1840;">
<tr><td align="center" style="padding:32px 32px 8px;"><img src="${SITE_URL}/marque/email/logo.png" width="160" alt="cumul8" style="display:block;border:0;width:160px;height:auto;"></td></tr>
${img}
<tr><td style="padding:16px 32px 8px;"><h1 style="margin:0 0 12px;font-size:22px;line-height:1.3;color:#0B1840;text-align:center;">${esc(o.title)}</h1>
<div style="font-size:16px;line-height:1.55;color:#33405F;">${o.body.replace(/« /g, "«&nbsp;").replace(/ »/g, "&nbsp;»")}</div></td></tr>
${btn}${foot}
</table>
<p style="margin:16px 0 0;font-family:${FONT};font-size:12px;color:#8A93AB;">Cumul8, la carte de fidélité des commerces indépendants · Équipe basée à Toulouse · <a href="${SITE_URL}" style="color:#8A93AB;">getcumul8.com</a></p>
</td></tr></table></body></html>`;
}

const p = (s: string) => `<p style="margin:0 0 14px;">${s}</p>`;
const dateFr = (d: Date) => d.toLocaleDateString("fr-FR", { timeZone: "Europe/Paris", weekday: "long", day: "numeric", month: "long" });

// --- Demandes de démo / aperçu -----------------------------------------------
export type DemoRequestMail = {
  kind: "demo" | "apercu"; business: string; name: string; contact: string; sector: string; city: string; link: string; logoOk: boolean;
};

export function demoAlert(r: DemoRequestMail, to: string): Email {
  const what = r.kind === "apercu" ? "Aperçu gratuit" : "Démo en visio";
  const rows: [string, string][] = [
    ["Demande", what], ["Commerce", r.business], ["Contact", `${r.name} · ${r.contact}`],
    ["Activité", r.sector || "non précisée"], ["Ville", r.city || "non précisée"], ["Instagram ou site", r.link || "non précisé"],
  ];
  if (r.kind === "apercu") rows.push(["Logo", r.logoOk ? "utilisation autorisée" : "non autorisé (aperçu sans logo)"]);
  const table = `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="width:100%;font-size:15px;margin:0 0 14px;">${rows
    .map(([k, v]) => `<tr><td style="padding:6px 8px 6px 0;color:#6B7590;vertical-align:top;white-space:nowrap;">${esc(k)}</td><td style="padding:6px 0;font-weight:600;">${esc(v)}</td></tr>`)
    .join("")}</table>`;
  return {
    to, tag: "alerte-demande",
    replyTo: r.contact.includes("@") ? r.contact : undefined,
    subject: `Nouvelle demande : ${what.toLowerCase()} · ${r.business}`.slice(0, 140),
    html: layout({
      title: `${what} demandé`, preheader: `${r.business} · ${r.contact}`,
      body: table + p("Elle est dans l’espace Admin, à attribuer à un commercial (elle arrive alors dans le CRM)." + (r.kind === "apercu" ? " Promis sous 48 h ouvrées." : "")),
      button: { label: "Ouvrir l’espace Admin", url: `${SITE_URL}/admin` },
      footnote: r.contact.includes("@") ? "Répondre à cet email écrit directement au commerçant." : "Le commerçant a laissé un numéro de téléphone.",
    }),
    text: `${what} demandé\n\n${rows.map(([k, v]) => `${k} : ${v}`).join("\n")}\n\nÀ attribuer dans ${SITE_URL}/admin`,
  };
}

export function demoAck(r: DemoRequestMail): Email {
  const apercu = r.kind === "apercu";
  const title = apercu ? "On prépare l’aperçu de votre carte" : "Votre demande de démo est bien reçue";
  const body = apercu
    ? p(`Bonjour ${esc(r.name)},`) + p(`Merci pour votre demande. On prépare un aperçu de la carte de fidélité de <strong>${esc(r.business)}</strong>, à vos couleurs, et on vous l’envoie sous 48 h ouvrées.`)
      + p("C’est une maquette : aucun compte n’est créé et rien n’est publié sans votre accord.")
    : p(`Bonjour ${esc(r.name)},`) + p(`Merci pour votre demande de démo pour <strong>${esc(r.business)}</strong>. On vous recontacte très vite pour fixer un créneau de 20 minutes en visio.`);
  return {
    to: r.contact, tag: apercu ? "accuse-apercu" : "accuse-demo", subject: `${title} · Cumul8`,
    html: layout({
      title, preheader: apercu ? "Réponse sous 48 h ouvrées." : "On vous recontacte très vite.", mascotte: "salut",
      body: body + p("Une question d’ici là ? Répondez simplement à cet email."),
      footnote: "Vous recevez cet email parce que vous avez rempli un formulaire sur getcumul8.com. Aucune prospection automatique : nous ne vous écrirons que pour répondre à votre demande.",
    }),
    text: `${title}\n\nBonjour ${r.name},\n\n${apercu ? `On prépare un aperçu de la carte de ${r.business} et on vous l'envoie sous 48 h ouvrées. Aucun compte n'est créé sans votre accord.` : `On vous recontacte très vite pour fixer une démo de 20 minutes pour ${r.business}.`}\n\nUne question ? Répondez à cet email.\n\nCumul8 · getcumul8.com`,
  };
}

// --- Bienvenue (juste après la confirmation de l'adresse) ------------------------------
export const GUIDE_PDF = { filename: "Guide-de-demarrage-Cumul8.pdf", path: `${SITE_URL}/guide-de-demarrage-cumul8.pdf` };
const GUIDE_URL = `${SITE_URL}/guide`;

// Mêmes étapes et mêmes libellés de boutons que l'application et que le guide PDF.
const ETAPES: [string, string][] = [
  [TITRES_ETAPES.etablissement, "Son nom, l’achat qui donne un tampon, le nombre de tampons et le cadeau."],
  [TITRES_ETAPES.carte, "Menu « Ma carte » : logo, photo, couleurs. L’aperçu change en direct."],
  [TITRES_ETAPES.activation, `Bouton « Activer et démarrer l’essai de ${PRICES.trialDays} jours », en haut de votre tableau de bord.`],
  [TITRES_ETAPES.affiche, "Menu « Affiches et QR code ». Posez-la près de la caisse : vos clients la scannent pour créer leur carte."],
  [TITRES_ETAPES.tampon, "Bouton « Scanner », sur le téléphone du comptoir. Entraînez-vous d’abord avec votre propre téléphone."],
];

export function welcome(o: { to: string; firstName?: string | null }): Email {
  const title = "Votre carte de fidélité en 5 étapes";
  const prenom = o.firstName?.trim();
  const steps = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 6px;">${ETAPES
    .map(([t, d], i) => `<tr><td width="40" style="vertical-align:top;padding:0 0 14px;"><div style="width:28px;height:28px;border-radius:14px;background:#034BDB;color:#FFFFFF;font-weight:700;font-size:14px;line-height:28px;text-align:center;">${i + 1}</div></td><td style="vertical-align:top;padding:2px 0 14px;"><strong style="color:#0B1840;">${t}</strong><br><span style="font-size:15px;">${d}</span></td></tr>`)
    .join("")}</table>`;
  const url = `${SITE_URL}/manager`;
  return {
    to: o.to, tag: "bienvenue", subject: "Bienvenue sur Cumul8 : vos 5 étapes pour démarrer", attachments: [GUIDE_PDF],
    html: layout({
      title, preheader: "Comptez 20 minutes. Le guide complet est en pièce jointe.", mascotte: "salut",
      body: p(`Bonjour${prenom ? ` ${esc(prenom)}` : ""},`) + p("Votre compte est prêt. Voici quoi faire, dans l’ordre. Comptez une vingtaine de minutes.") + steps
        + p(`<strong>Le guide complet est joint à cet email</strong> en PDF, avec les écrans. Il est aussi <a href="${GUIDE_URL}" style="color:#034BDB;">sur notre site</a>, étape par étape.`)
        + p(`Vos ${PRICES.trialDays} jours gratuits démarrent quand vous activez votre programme, pas avant. Aucune carte bancaire à donner : on vous écrit 7 jours avant la fin, et c’est vous qui décidez de continuer.`),
      button: { label: "Créer ma carte de fidélité", url },
      footnote: "Bloqué quelque part ? Répondez simplement à cet email, c’est l’équipe Cumul8 qui vous lit.",
    }),
    text: `${title}\n\nBonjour${prenom ? ` ${prenom}` : ""},\n\nVotre compte est prêt. Voici quoi faire, dans l’ordre (une vingtaine de minutes) :\n\n${ETAPES.map(([t, d], i) => `${i + 1}. ${t}\n   ${d}`).join("\n")}\n\nCommencer : ${url}\nLe guide pas à pas : ${GUIDE_URL}\nLe guide en PDF : ${GUIDE_PDF.path}\n\nVos ${PRICES.trialDays} jours gratuits démarrent quand vous activez votre programme. Aucune carte bancaire à donner : on vous écrit 7 jours avant la fin, et c’est vous qui décidez de continuer.\n\nBloqué quelque part ? Répondez à cet email.\n\nCumul8 · getcumul8.com`,
  };
}

// --- Relance de démarrage (2 jours après l'inscription, une seule fois) --------------------
export type OnboardingKind = "creer" | "activer" | "tampon";

export function onboardingReminder(o: { kind: OnboardingKind; to: string; firstName?: string | null; business?: string | null; estId?: string | null }): Email {
  const prenom = o.firstName?.trim();
  const nom = o.business ?? "votre commerce";
  const espace = o.estId ? `${SITE_URL}/manager/${o.estId}` : `${SITE_URL}/manager`;
  const c = {
    creer: {
      subject: "Votre carte de fidélité vous attend", title: "Il ne manque que votre carte",
      body: p("Votre compte Cumul8 est ouvert, mais votre carte de fidélité n’est pas encore créée.")
        + p("Pour commencer, il suffit de quatre choses : le nom de votre commerce, l’achat qui donne un tampon, le nombre de tampons et le cadeau. Vous réglez le logo et les couleurs ensuite."),
      label: "Créer ma carte", url: espace,
    },
    activer: {
      subject: `Plus qu’un bouton pour ouvrir votre carte · ${nom}`, title: "Votre carte est prête, ouvrez-la",
      body: p(`La carte de <strong>${esc(nom)}</strong> est créée, mais vos clients ne peuvent pas encore l’avoir.`)
        + p(`En haut de votre tableau de bord, touchez « Activer et démarrer l’essai de ${PRICES.trialDays} jours ». Imprimez ensuite votre affiche et posez-la près de la caisse. Aucune carte bancaire n’est demandée.`),
      label: "Activer ma carte", url: espace,
    },
    tampon: {
      subject: `Donnez votre premier tampon · ${nom}`, title: "Et si vous donniez votre premier tampon ?",
      body: p(`La carte de <strong>${esc(nom)}</strong> est ouverte, mais aucun tampon n’a encore été donné. Faites l’essai avec votre propre téléphone, en deux minutes :`)
        + p("<strong>1.</strong> Scannez votre affiche avec l’appareil photo et touchez « Créer ma carte ».<br><strong>2.</strong> Sur le téléphone du comptoir, touchez « Scanner » et visez le QR code de la carte.<br><strong>3.</strong> Touchez « Achat confirmé : ajouter 1 tampon ».")
        + p("Ensuite, proposez la carte à chaque client au moment de payer : « Vous voulez la carte de fidélité ? Scannez juste ici. »"),
      label: "Ouvrir mon scanner", url: `${espace}/scan`,
    },
  }[o.kind];
  const body = p(`Bonjour${prenom ? ` ${esc(prenom)}` : ""},`) + c.body;
  return {
    to: o.to, tag: `demarrage-${o.kind}`, subject: c.subject,
    html: layout({
      title: c.title, preheader: "Quelques minutes suffisent.", mascotte: "salut",
      body: body + p(`Besoin de voir les écrans ? Tout est dans <a href="${GUIDE_URL}" style="color:#034BDB;">le guide pas à pas</a>.`),
      button: { label: c.label, url: c.url },
      footnote: "C’est notre seule relance de démarrage. Une question ? Répondez simplement à cet email.",
    }),
    text: `${c.title}\n\n${body.replace(/<br>|<\/p>/g, "\n").replace(/<[^>]+>/g, "").replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&")}\n${c.label} : ${c.url}\nLe guide pas à pas : ${GUIDE_URL}\n\nCumul8 · getcumul8.com`,
  };
}

// --- Fin d'essai -----------------------------------------------------------------
export type TrialKind = "j7" | "j1" | "j0";

export function trialReminder(o: { kind: TrialKind; to: string; firstName?: string | null; business: string; estId: string; endsAt: Date; reservedYearlyCents?: number | null }): Email {
  const hello = p(`Bonjour${o.firstName ? ` ${esc(o.firstName)}` : ""},`);
  const prix = o.reservedYearlyCents ? `votre tarif réservé, ${euros(Math.round(o.reservedYearlyCents / 12))} par mois, facturé ${euros(o.reservedYearlyCents)} une fois par an`
    : `${euros(PRICES.monthlyCents)} par mois ou ${euros(PRICES.yearlyCents)} par an, sans engagement pour le mensuel`;
  const url = `${SITE_URL}/manager/${o.estId}/abonnement`;
  const end = dateFr(o.endsAt);
  const c = {
    j7: {
      subject: `Votre essai Cumul8 se termine dans 7 jours · ${o.business}`,
      title: "Plus que 7 jours d’essai",
      body: hello + p(`L’essai gratuit de <strong>${esc(o.business)}</strong> se termine le <strong>${end}</strong>.`)
        + p(`Pour que vos clients continuent de cumuler leurs tampons, il suffit de choisir une formule : ${prix}.`)
        + p("Rien n’est prélevé automatiquement : sans choix de votre part, la carte passe simplement en pause."),
      mascotte: "salut" as const,
    },
    j1: {
      subject: `Dernier jour d’essai demain · ${o.business}`,
      title: "Votre essai se termine demain",
      body: hello + p(`Demain, le programme de fidélité de <strong>${esc(o.business)}</strong> passe en pause : vos clients gardent leurs tampons, mais votre équipe ne pourra plus en ajouter.`)
        + p(`Pour continuer sans coupure : ${prix}. Deux minutes, par carte bancaire.`),
      mascotte: "salut" as const,
    },
    j0: {
      subject: `Votre carte de fidélité est en pause · ${o.business}`,
      title: "Votre essai est terminé",
      body: hello + p(`L’essai de <strong>${esc(o.business)}</strong> est terminé et la carte est en pause. Rien n’est perdu : les tampons de vos clients et les cadeaux déjà gagnés sont conservés.`)
        + p(`Pour relancer la carte tout de suite : ${prix}.`),
      mascotte: "dodo" as const,
    },
  }[o.kind];
  return {
    to: o.to, tag: `essai-${o.kind}`, subject: c.subject,
    html: layout({
      title: c.title, preheader: c.subject, mascotte: c.mascotte, body: c.body,
      button: { label: o.kind === "j0" ? "Relancer ma carte" : "Choisir ma formule", url },
      footnote: "Une question, un besoin d’aide pour l’installation ? Répondez simplement à cet email, c’est l’équipe Cumul8 qui vous lit.",
    }),
    text: `${c.title}\n\n${c.body.replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ")}\n\nChoisir ma formule : ${url}\n\nCumul8 · getcumul8.com`,
  };
}

// --- Invitation d'un employé -------------------------------------------------------
export function staffInvitation(o: { to: string; business: string; inviter?: string | null; link: string }): Email {
  const title = `Rejoignez l’équipe de ${o.business}`;
  return {
    to: o.to, tag: "invitation", subject: `${title} sur Cumul8`,
    html: layout({
      title, preheader: "Scanner les cartes de fidélité depuis votre téléphone.", mascotte: "salut",
      body: p(`${o.inviter ? esc(o.inviter) : "Le gérant"} vous invite à valider les tampons de fidélité de <strong>${esc(o.business)}</strong> depuis votre téléphone.`)
        + p("Créez votre compte (ou connectez-vous) avec <strong>cette adresse email</strong>, puis acceptez l’invitation. Elle est valable 7 jours et ne sert qu’une fois."),
      button: { label: "Accepter l’invitation", url: o.link },
      footnote: "Vous ne connaissez pas ce commerce ? Ignorez cet email, rien ne se passera.",
    }),
    text: `${title}\n\n${o.inviter ?? "Le gérant"} vous invite à valider les tampons de ${o.business}. Créez votre compte avec cette adresse email puis ouvrez ce lien (7 jours, usage unique) :\n${o.link}\n\nCumul8 · getcumul8.com`,
  };
}
