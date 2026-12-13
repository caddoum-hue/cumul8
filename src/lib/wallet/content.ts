import type { CardState, PublicEstablishment } from "@/lib/types";

// Contenu d'un pass, identique sur Apple et Google, construit uniquement depuis la base.
// Aucune donnée personnelle : le porteur n'est jamais nommé.

export type WalletPassData = CardState & {
  serial: string;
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

export function applePassJson(
  d: WalletPassData,
  o: { passTypeId: string; teamId: string; webServiceURL: string; authToken: string; barcode: string; siteUrl: string },
) {
  const s = summary(d);
  const e = d.establishment;
  return {
    formatVersion: 1,
    passTypeIdentifier: o.passTypeId,
    teamIdentifier: o.teamId,
    serialNumber: d.serial,
    organizationName: e.name,
    description: `Carte de fidélité ${e.name}`,
    logoText: e.name,
    backgroundColor: rgb(e.brand_color),
    foregroundColor: rgb(readableOn(e.brand_color)),
    labelColor: rgb(readableOn(e.brand_color)),
    webServiceURL: o.webServiceURL,
    authenticationToken: o.authToken,
    sharingProhibited: true,
    voided: d.voided || undefined,
    barcodes: [{ format: "PKBarcodeFormatQR", message: o.barcode, messageEncoding: "iso-8859-1", altText: `Carte ${d.card_ref}` }],
    storeCard: {
      headerFields: [{ key: "stamps", label: "TAMPONS", value: s.stamps, changeMessage: CHANGE_STAMPS }],
      primaryFields: [{
        key: "progress",
        label: s.gifts > 0 ? "CADEAU À RÉCUPÉRER" : "PROCHAIN CADEAU",
        value: s.gifts > 0 ? d.reward_label : `Encore ${s.remaining}`,
      }],
      secondaryFields: [
        { key: "reward", label: "CADEAU", value: d.reward_label },
        { key: "gifts", label: "CADEAUX", value: s.gifts, changeMessage: CHANGE_GIFTS },
      ],
      auxiliaryFields: [{ key: "rule", label: "RÈGLE", value: `${d.threshold} × ${d.eligible_purchase}` }],
      backFields: [
        { key: "how", label: "Comment ça marche", value: "Présentez ce QR code en caisse à chaque achat éligible. Le personnel ajoute votre tampon." },
        { key: "rule_back", label: "Programme", value: s.rule },
        ...(d.conditions ? [{ key: "conditions", label: "Conditions", value: d.conditions }] : []),
        { key: "gifts_back", label: "Cadeaux disponibles", value: s.giftsText },
        { key: "ref", label: "Référence de carte", value: d.card_ref },
        { key: "site", label: "Établissement", value: `${o.siteUrl}/e/${e.slug}`, dataDetectorTypes: ["PKDataDetectorTypeLink"] },
        { key: "privacy", label: "Données", value: "Cette carte ne contient aucune donnée personnelle. Service Cumul8." },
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
    programLogo: { sourceUri: { uri: `${o.siteUrl}/wallet/logo-google.png` }, contentDescription: { defaultValue: { language: "fr-FR", value: e.name } } },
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
    loyaltyPoints: { label: "Tampons", balance: { string: s.stamps } },
    secondaryLoyaltyPoints: { label: "Cadeaux", balance: { int: s.gifts } },
    barcode: { type: "QR_CODE", value: o.barcode, alternateText: `Carte ${d.card_ref}` },
    textModulesData: [
      { id: "programme", header: "Programme", body: s.rule },
      { id: "cadeaux", header: "Cadeaux disponibles", body: s.giftsText },
      ...(d.conditions ? [{ id: "conditions", header: "Conditions", body: d.conditions }] : []),
    ],
    linksModuleData: { uris: [{ id: "etablissement", uri: `${o.siteUrl}/e/${e.slug}`, description: e.name }] },
  };
}
