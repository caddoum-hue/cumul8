#!/usr/bin/env node
// Génère les liens suivis (UTM) et leurs QR codes, par canal d'acquisition.
//   node scripts/liens-suivis.mjs <dossier>                    → tous les liens de base
//   node scripts/liens-suivis.mjs <dossier> commercial JEAN-01 → lien + QR d'un commercial
//   node scripts/liens-suivis.mjs <dossier> partenaire COMPTA31 → lien + QR d'un partenaire
// Les paramètres sont lus par src/lib/mesure.ts (canalDepuis). Aucun raccourcisseur, aucun service tiers.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import QRCode from "qrcode";

const SITE = process.env.SITE ?? "https://getcumul8.com";
const BLEU_NUIT = "#0B1840";

const lien = (params, ancre = "") => `${SITE}/?${new URLSearchParams(params)}${ancre}`;

const SECTEURS = ["snack", "pizzeria", "barber", "coffee", "boulangerie", "onglerie", "lavage-auto", "bubble-tea", "autre"];
const SUPPORTS = [
  ["flyer-a5", "Flyer A5"], ["carte-visite", "Carte de visite"], ["affiche", "Affiche en vitrine"],
  ["plaquette", "Plaquette commerciale"], ["fiche-tarifs", "Fiche tarifaire"], ["demo-terrain", "Démonstration en boutique (téléphone du commercial)"],
];

function liensDeBase() {
  return [
    ["instagram-bio", "Instagram (organique)", "Lien de la bio Instagram (déjà en place, ne pas changer)", lien({ utm_source: "instagram", utm_medium: "organic", utm_campaign: "bio" })],
    ["instagram-story", "Instagram (organique)", "Sticker lien en story (remplacer jNN par le jour du calendrier)", lien({ utm_source: "instagram", utm_medium: "story", utm_campaign: "jNN" })],
    ["instagram-dm", "Message Instagram", "Lien envoyé en message privé de prospection", lien({ utm_source: "instagram", utm_medium: "dm", utm_campaign: "prospection" })],
    ["tiktok-bio", "TikTok (organique)", "Lien de la bio TikTok (l'ancien ?utm_source=tiktok reste compté)", lien({ utm_source: "tiktok", utm_medium: "organic", utm_campaign: "bio" })],
    ...SECTEURS.map((s) => [`email-${s}`, "Email de prospection", `Email de prospection, secteur ${s}`, lien({ utm_source: "email", utm_medium: "cold-email", utm_campaign: s })]),
    ...SUPPORTS.map(([k, nom]) => [`terrain-${k}`, "Prospection terrain", `QR code imprimé : ${nom}`, lien({ utm_source: "terrain", utm_medium: "print", utm_campaign: k })]),
    ["commercial-MODELE", "Commercial indépendant", "Modèle : remplacer CODE par le code du commercial (ou lancer le script avec son code)", lien({ utm_source: "commercial", utm_medium: "referral", ref: "CODE" })],
    ["partenaire-MODELE", "Partenaire apporteur", "Modèle : remplacer CODE par le code du partenaire (ou lancer le script avec son code)", lien({ utm_source: "partenaire", utm_medium: "referral", ref: "CODE" })],
  ];
}

async function qr(dossier, nom, url) {
  const opts = { errorCorrectionLevel: "M", margin: 2, color: { dark: BLEU_NUIT, light: "#FFFFFF" } };
  await QRCode.toFile(join(dossier, `${nom}.png`), url, { ...opts, width: 1200 });
  writeFileSync(join(dossier, `${nom}.svg`), await QRCode.toString(url, { ...opts, type: "svg" }));
}

const [dossier, canal, code] = process.argv.slice(2);
if (!dossier) { console.error("Usage : node scripts/liens-suivis.mjs <dossier> [commercial|partenaire CODE]"); process.exit(1); }
const qrDossier = join(dossier, "qr");
mkdirSync(qrDossier, { recursive: true });

if (canal) {
  const c = (code ?? "").trim().toUpperCase();
  if (!["commercial", "partenaire"].includes(canal) || !/^[A-Z0-9][A-Z0-9-]{1,23}$/.test(c)) {
    console.error("Canal commercial ou partenaire, code de 2 à 24 lettres, chiffres ou tirets."); process.exit(1);
  }
  const url = lien({ utm_source: canal, utm_medium: "referral", ref: c });
  await qr(qrDossier, `${canal}-${c}`, url);
  console.log(url);
} else {
  const lignes = [["fichier_qr", "canal", "usage", "lien"]];
  for (const [nom, canalNom, usage, url] of liensDeBase()) {
    if (!nom.endsWith("MODELE") && !nom.startsWith("instagram-story")) await qr(qrDossier, nom, url);
    lignes.push([nom.endsWith("MODELE") || nom.startsWith("instagram-story") ? "" : `qr/${nom}.png`, canalNom, usage, url]);
  }
  const csv = lignes.map((l) => l.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(";")).join("\n");
  writeFileSync(join(dossier, "LIENS-SUIVIS.csv"), "\uFEFF" + csv + "\n");
  console.log(`${lignes.length - 1} liens écrits dans ${dossier}`);
}
