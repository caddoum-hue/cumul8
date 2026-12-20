import type { CardState, PublicEstablishment } from "@/lib/types";
import { resolveDesign } from "@/lib/carte/design";

// Contenu d'un pass, identique sur Apple et Google, construit uniquement depuis la base.
// Aucune donnée personnelle : le porteur n'est jamais nommé.

export type WalletMessage = { id: string; kind: "promo" | "cadeau" | "relance" | "bienvenue" | "presque" | "anniversaire"; body: string; created_at: string };

export type WalletPassData = CardState & {
  serial: string;
  /** Dernier message du commerçant pour cette carte (promo, rappel cadeau, relance), ou null. */
  message?: WalletMessage | null;
  platform: "apple" | "google";
  voided: boolean;
  updated_at: string;
  establishment: PublicEstablishment;
};

/** Couleur de texte lisible (blanc ou espresso) selon la luminance du fond. */
export function readableOn(hex: string) {
  const n = parseInt(hex.replace("#", ""), 16);
  const lin = (c: number) => { const s = c / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
  const l = 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255);
  return l > 0.4 ? "#1C1512" : "#FFFFFF";
}

const rgb = (hex: string) => {
  const n = parseInt(hex.replace("#", ""), 16);
  return `rgb(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255})`;
};

export function summary(d: WalletPassData) {
  const gifts = d.rewards_available.length;
  return {
    stamps: `${d.stamp_balance} / ${d.threshold}`,
    gifts,
    giftsText: gifts === 0 ? "Aucun pour l’instant" : gifts === 1 ? `1 disponible : ${d.reward_label}` : `${gifts} disponibles : ${d.reward_label}`,
    rule: `Après ${d.threshold} × ${d.eligible_purchase} : ${d.reward_label}`,
    remaining: d.threshold - d.stamp_balance,
  };
}

/** Message affiché par la notification Apple quand le solde change (%@ = nouvelle valeur). */
const CHANGE_STAMPS = "Nouveau tampon : %@";
const CHANGE_GIFTS = "Cadeaux : %@";
/** Message du commerçant : la notification affiche le texte tel quel. */
const CHANGE_MESSAGE = "%@";

/**
 * Champ « message » du pass Apple. Toujours présent (avec un texte d'attente au départ) : Apple ne
 * notifie que lorsqu'un champ existant change de valeur, jamais à son apparition.
 */
export function appleMessageField(d: WalletPassData) {
  return {
    key: "message",
    label: `Message de ${d.establishment.name}`,
    value: d.message?.body ?? `Les nouvelles de ${d.establishment.name} s’afficheront ici.`,
    changeMessage: CHANGE_MESSAGE,
  };
}

/** Message Google Wallet (affiché 14 jours sur la carte). */
export function googleMessage(d: WalletPassData, notify: boolean) {
  const m = d.message;
  if (!m) return null;
  const start = new Date(m.created_at);
  const end = new Date(start.getTime() + 14 * 86_400_000);
  return {
    id: `m_${m.id.replace(/-/g, "")}`,
    header: d.establishment.name,
    body: m.body,
    messageType: notify ? "TEXT_AND_NOTIFY" : "TEXT",
    displayInterval: { start: { date: start.toISOString() }, end: { date: end.toISOString() } },
  };
}

export function applePassJson(
  d: WalletPassData,
  o: { passTypeId: string; teamId: string; webServiceURL: string; authToken: string; barcode: string; siteUrl: string },
) {
  const s = summary(d);
  const e = d.establishment;
  const ds = resolveDesign(e);
  return {
    formatVersion: 1,
    passTypeIdentifier: o.passTypeId,
    teamIdentifier: o.teamId,
    serialNumber: d.serial,
    organizationName: e.name,
    description: `Carte de fidélité ${e.name}`,
    // Nom à côté du logo, sauf si le gérant l'a masqué (logo qui contient déjà le nom).
    ...(ds.showName || !e.logo_v ? { logoText: e.name } : {}),
    backgroundColor: rgb(ds.bg),
    foregroundColor: rgb(ds.text),
    labelColor: rgb(ds.text),
    webServiceURL: o.webServiceURL,
    authenticationToken: o.authToken,
    sharingProhibited: true,
    voided: d.voided || undefined,
    // Notification de proximité : iOS affiche la carte sur l'écran verrouillé près du commerce (jamais garanti).
    ...(e.location ? { locations: [{ latitude: e.location.latitude, longitude: e.location.longitude, relevantText: e.location.text }] } : {}),
    barcodes: [{ format: "PKBarcodeFormatQR", message: o.barcode, messageEncoding: "iso-8859-1", altText: `Carte ${d.card_ref}` }],
    storeCard: {
      headerFields: [{ key: "stamps", label: "TAMPONS", value: s.stamps, changeMessage: CHANGE_STAMPS }],
      // Pas de champ principal : il s'afficherait par-dessus le bandeau des tampons.
      primaryFields: [],
      secondaryFields: [
        s.gifts > 0
          ? { key: "progress", label: "CADEAU À RÉCUPÉRER", value: s.gifts > 1 ? `${s.gifts} × ${d.reward_label}` : d.reward_label, changeMessage: CHANGE_GIFTS }
          : { key: "progress", label: "AVANT LE CADEAU", value: s.remaining <= 1 ? "1 tampon" : `${s.remaining} tampons` },
        { key: "reward", label: "RÉCOMPENSE", value: d.reward_label, textAlignment: "PKTextAlignmentRight" },
      ],
      auxiliaryFields: [],
      backFields: [
        appleMessageField(d),
        { key: "how", label: "Comment ça marche", value: "Présentez ce QR code en caisse à chaque achat éligible. Le personnel ajoute votre tampon." },
        { key: "rule_back", label: "Programme", value: s.rule },
        ...(d.conditions ? [{ key: "conditions", label: "Conditions", value: d.conditions }] : []),
        { key: "gifts_back", label: "Cadeaux disponibles", value: s.giftsText },
        { key: "ref", label: "Référence de carte", value: d.card_ref },
        // Lien d'avis Google : proposé à tous, jamais conditionné ni récompensé.
        ...(e.review_url ? [{ key: "avis", label: "Votre avis compte", value: e.review_url,
          attributedValue: `<a href="${e.review_url}">Laisser un avis Google</a>` }] : []),
        { key: "site", label: "Établissement", value: `${o.siteUrl}/e/${e.slug}`, dataDetectorTypes: ["PKDataDetectorTypeLink"] },
        { key: "privacy", label: "Données", value: "Aucun nom ni téléphone sur cette carte. Service Cumul8." },
      ],
    },
  };
}

export const googleClassId = (issuerId: string, establishmentId: string) => `${issuerId}.c8e_${establishmentId.replace(/-/g, "")}`;
export const googleObjectId = (issuerId: string, serial: string) => `${issuerId}.${serial}`;

export function googleClass(e: PublicEstablishment, o: { issuerId: string; siteUrl: string }) {
  return {
    id: googleClassId(o.issuerId, e.id),
    issuerName: e.name.slice(0, 20),
    programName: `Carte de fidélité`,
    programLogo: {
      sourceUri: { uri: e.logo_v ? `${o.siteUrl}/api/carte/${e.id}/logo-rond?v=${e.logo_v}-${e.design_version ?? 1}` : `${o.siteUrl}/wallet/logo-google.png` },
      contentDescription: { defaultValue: { language: "fr-FR", value: e.name } },
    },
    hexBackgroundColor: e.brand_color,
    reviewStatus: "UNDER_REVIEW",
    countryCode: "FR",
    multipleDevicesAndHoldersAllowedStatus: "ONE_USER_ALL_DEVICES",
  };
}

export function googleObject(d: WalletPassData, o: { issuerId: string; barcode: string; siteUrl: string }) {
  const s = summary(d);
  const e = d.establishment;
  return {
    id: googleObjectId(o.issuerId, d.serial),
    classId: googleClassId(o.issuerId, e.id),
    state: d.voided ? "INACTIVE" : "ACTIVE",
    hexBackgroundColor: e.brand_color,
    // Bandeau des tampons dessiné par Cumul8 (l'adresse change à chaque tampon et à chaque changement d'apparence).
    heroImage: {
      sourceUri: { uri: `${o.siteUrl}/api/carte/${e.id}/tampons?n=${d.stamp_balance}&t=${d.threshold}&v=${e.design_version ?? 1}` },
      contentDescription: { defaultValue: { language: "fr-FR", value: `${d.stamp_balance} tampons sur ${d.threshold}` } },
    },
    loyaltyPoints: { label: "Tampons", balance: { string: s.stamps } },
    secondaryLoyaltyPoints: { label: "Cadeaux", balance: { int: s.gifts } },
    barcode: { type: "QR_CODE", value: o.barcode, alternateText: `Carte ${d.card_ref}` },
    // Notification de proximité Google (Google choisit la distance et le texte).
    ...(e.location ? { merchantLocations: [{ latitude: e.location.latitude, longitude: e.location.longitude }] } : {}),
    textModulesData: [
      { id: "programme", header: "Programme", body: s.rule },
      { id: "cadeaux", header: "Cadeaux disponibles", body: s.giftsText },
      ...(d.conditions ? [{ id: "conditions", header: "Conditions", body: d.conditions }] : []),
    ],
    linksModuleData: { uris: [
      ...(e.review_url ? [{ id: "avis", uri: e.review_url, description: "Laisser un avis Google" }] : []),
      { id: "etablissement", uri: `${o.siteUrl}/e/${e.slug}`, description: e.name },
    ] },
  };
}
