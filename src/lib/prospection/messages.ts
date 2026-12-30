// Modèles de messages : courts, humains, adaptés au métier et à ce qui est réellement vérifié. Aucun envoi automatique, aucune IA payante.
import { activityOf, leadActivity, type Lead } from ".";
import { ANGLES, ANGLE_KEYS, SOLUTION, anglesFor, painOf, type Angle } from "./galeres";

export const SITE = "https://getcumul8.com/";
/** Lien d'essai des relances, compté à part dans la mesure d'acquisition. Jamais dans un premier DM. */
export const ESSAI = `${SITE}?utm_source=instagram&utm_medium=dm&utm_campaign=prospection`;
export const CONTACT = "contact@getcumul8.com";
const SIGNATURE = `L'équipe Cumul8\n${SITE}\n${CONTACT}`;

export type MessageKey =
  | "dm_a" | "dm_b" | "dm_c" | "email_a" | "email_b" | "email_c" | "email_objet" | "facebook"
  | `dm_${Angle}` | `email_${Angle}`
  | "relance_4" | "relance_10" | "rep_papier" | "rep_aucun" | "rep_digital" | "rep_donnees" | "rep_stop";

export const DM_KEYS = ["dm_a", "dm_b", "dm_c"] as const;
export const EMAIL_KEYS = ["email_a", "email_b", "email_c"] as const;
const perAngle = <P extends string>(prefix: P, f: (a: Angle) => string) => Object.fromEntries(ANGLE_KEYS.map((a) => [`${prefix}_${a}`, f(a)])) as Record<`${P}_${Angle}`, string>;
export const MESSAGE_LABELS: Record<MessageKey, string> = {
  ...perAngle("dm", (a) => `Galère · ${ANGLES[a]}`), ...perAngle("email", (a) => `Galère · ${ANGLES[a]}`),
  dm_a: "A · Question courte", dm_b: "B · Approche directe", dm_c: "C · Essai gratuit",
  email_a: "A · Question courte", email_b: "B · Approche directe", email_c: "C · Essai gratuit",
  email_objet: "Objet de l'email", facebook: "Message Facebook",
  relance_4: "Relance J+4", relance_10: "Dernière relance J+10",
  rep_papier: "S'il a une carte papier", rep_aucun: "S'il n'a aucun système", rep_digital: "S'il a déjà une solution digitale",
  rep_donnees: "S'il demande d'où vient le contact", rep_stop: "S'il ne veut plus être contacté",
};

type Input = Pick<Lead, "business_name" | "activity" | "sector" | "event_type" | "opening_verified" | "opening_on" | "event_on" | "data_source" | "email" | "website" | "messages">;

const VISIT: Record<string, string> = {
  coffee_shop: "prendre leur café", matcha: "prendre leur matcha", bubble_tea: "prendre leur bubble tea", salon_the: "prendre leur thé",
  boulangerie: "chercher leur pain", patisserie_cookies: "se faire plaisir", sandwicherie: "déjeuner", pizzeria: "prendre leur pizza",
  kebab: "manger un kebab", tacos: "manger un tacos", smash_burger: "manger un burger", sushi: "prendre leurs sushis", brunch: "bruncher",
  barbershop: "se faire coiffer", coiffeur: "se faire coiffer", onglerie: "refaire leurs ongles", institut: "prendre soin d'eux", lavage: "laver leur voiture", padel: "jouer",
};
const REWARD: Record<string, string> = {
  coffee_shop: "le 10e café offert", matcha: "le 10e matcha offert", bubble_tea: "le 10e bubble tea offert", salon_the: "une pâtisserie offerte après 8 visites",
  boulangerie: "une viennoiserie offerte après 10 passages", patisserie_cookies: "un cookie offert après 8 achats", sandwicherie: "un menu offert après 10 passages",
  pizzeria: "la 10e pizza offerte", kebab: "le 10e kebab offert", tacos: "le 10e tacos offert", smash_burger: "le 10e burger offert", sushi: "un plateau offert après 10 commandes",
  brunch: "un brunch offert après 8 visites", restaurant: "un dessert offert après 5 repas", bar: "une planche offerte après 8 visites",
  barbershop: "la 10e coupe offerte", coiffeur: "un soin offert après 8 visites", onglerie: "une pose offerte après 8 rendez-vous", institut: "un soin offert après 8 visites",
  lavage: "le 10e lavage offert", padel: "une partie offerte après 10 réservations",
};
/** « le 10e café offert », exemple de récompense adapté au métier. */
export const rewardExample = (l: Pick<Input, "activity" | "sector">) => REWARD[leadActivity(l)] ?? "une récompense offerte après 10 passages";

/** On ne félicite que pour une ouverture au public prouvée et récente (jamais sur une simple reprise ou immatriculation). */
export function canCongratulate(l: Pick<Input, "opening_verified" | "opening_on" | "event_on">, now = new Date()): boolean {
  if (!l.opening_verified) return false;
  const d = l.opening_on ?? l.event_on;
  if (!d) return false;
  const age = (now.getTime() - new Date(d).getTime()) / 86_400_000;
  return age >= 0 && age <= 120;
}

function question(l: Input, now: Date): string {
  if (canCongratulate(l, now)) return "Félicitations pour votre ouverture ! Vous avez déjà prévu quelque chose pour fidéliser vos premiers clients et les faire revenir après leur première visite ?";
  const { family } = activityOf(leadActivity(l));
  if (family === "cafe") return `Vous utilisez déjà une carte de fidélité pour les clients qui viennent régulièrement ${VISIT[leadActivity(l)] ?? "chez vous"} ?`;
  if (l.event_type === "reprise") return "Vous avez déjà prévu un système de fidélité pour vos habitués ?";
  if (family === "rapide") return "Petite question, vous proposez déjà une carte de fidélité à vos clients réguliers ?";
  return "Vous avez déjà mis en place un système de fidélité pour vos habitués ?";
}

/** Provenance dite simplement, seulement ce qui est vrai pour la fiche. */
export function origin(l: Pick<Input, "data_source" | "website">): string {
  const registry = /sirene|bodacc|pistia/i.test(l.data_source ?? "");
  if (registry && l.website) return "les registres publics des entreprises et votre site internet";
  if (registry) return "les registres publics des entreprises et vos pages professionnelles publiques";
  return "vos pages professionnelles publiques";
}

export function buildMessages(l: Input, now = new Date()): Record<MessageKey, string> {
  const act = activityOf(leadActivity(l));
  const hello = act.family === "cafe" && !canCongratulate(l, now) ? "Hello l'équipe 😊" : "Bonjour 😊";
  const q = question(l, now);
  const reward = rewardExample(l);
  const congrats = canCongratulate(l, now) ? "Félicitations pour votre ouverture ! " : "";
  const out = "Si ce n'est pas pour vous, dites-le-nous et nous ne vous écrirons plus.";
  const footer = `Pourquoi ce message : nous avons trouvé votre contact professionnel via ${origin(l)}. Pour ne plus rien recevoir de notre part, répondez simplement « stop ».`;
  const mail = (body: string) => `Bonjour,\n\n${body}\n\n${SIGNATURE}\n\n${footer}`;
  const short = q.replace(/^Petite question, v/, "V").replace(/^Félicitations pour votre ouverture ! /, "");
  const pain = (a: Angle) => painOf(leadActivity(l), a);
  return {
    // DM : une galère, une seule question, qui nous sommes, comment refuser. Aucun lien.
    ...perAngle("dm", (a) => `${hello} ${congrats}${pain(a).join(" ")}\n\nNous sommes Cumul8, la carte de fidélité qui reste dans le téléphone de vos clients, sans application. ${out}`),
    ...perAngle("email", (a) => mail(`${congrats}${pain(a)[0]}\n\n${SOLUTION[a](reward)}\n\nL'essai dure 30 jours, gratuit et sans carte bancaire. Est-ce que ça pourrait vous être utile ?`)),
    dm_a: `${hello} ${q}`,
    dm_b: `${hello} ${congrats}Nous sommes Cumul8, une carte de fidélité qui se range dans le téléphone de vos clients, sans application à télécharger. Est-ce que ça pourrait vous intéresser ? ${out}`,
    dm_c: `${hello} ${congrats}Avec Cumul8, vos clients ont une raison de revenir : ils cumulent leurs passages sur leur téléphone, avec la récompense de votre choix (par exemple ${reward}). L'essai dure 30 jours, gratuit et sans carte bancaire. Est-ce que ça pourrait vous être utile ? ${out}`,
    email_objet: canCongratulate(l, now) ? "Vos premiers clients, et leur deuxième visite" : "Une question sur vos clients réguliers",
    email_a: mail(`${congrats}${short}\n\nNous avons créé Cumul8, une carte de fidélité directement sur le téléphone de vos clients, sans application à télécharger. Si le sujet vous parle, répondez à cet email et nous vous expliquons en deux minutes.`),
    email_b: mail(`${congrats}Cumul8 remplace la carte de fidélité en papier par une carte sur le téléphone de vos clients :\n\n- elle s'ajoute à Apple Wallet ou Google Wallet, sans application à télécharger ;\n- vous choisissez la récompense, par exemple ${reward} ;\n- des relances automatiques rappellent leur carte aux clients qui l'ont ajoutée.\n\nEst-ce que ça pourrait vous être utile ?`),
    email_c: mail(`${congrats}Vous pouvez créer vous-même la carte de fidélité de votre commerce en quelques minutes et la tester gratuitement pendant 30 jours, sans carte bancaire.\n\nVos clients la gardent dans leur téléphone, sans application, et vous choisissez la récompense (par exemple ${reward}).\n\nEst-ce que ça pourrait vous aider à faire revenir vos clients plus souvent ?`),
    facebook: `${hello} ${q}\n\nL'équipe Cumul8, la carte de fidélité sur téléphone. ${out}`,
    relance_4: `Bonjour, je me permets de revenir vers vous. Avec Cumul8, vos clients cumulent leurs passages sur leur téléphone, sans application, et vous pouvez envoyer un petit message à ceux qui ont ajouté la carte à leur Wallet pour les faire revenir. C'est gratuit 30 jours, sans carte bancaire : ${ESSAI}\n\n${out}`,
    relance_10: "Bonjour, dernier petit message de notre part. Si la fidélité de vos clients devient un sujet, l'essai de Cumul8 est gratuit pendant 30 jours, sans carte bancaire. Nous ne vous relancerons plus. Belle continuation à toute l'équipe !",
    rep_papier: `Merci pour votre retour ! La carte papier marche bien, son défaut c'est surtout qu'elle s'oublie ou se perd. Avec Cumul8, c'est le même principe de tampons, mais dans le téléphone du client, sans application. Voulez-vous essayer gratuitement pendant 30 jours, à côté de votre carte actuelle ?`,
    rep_aucun: `Merci pour votre réponse ! Cumul8 est une carte à tampons sur le téléphone de vos clients : vous choisissez la récompense (par exemple ${reward}), ils la gardent sans application. La création prend quelques minutes et l'essai est gratuit 30 jours, sans carte bancaire : ${SITE}`,
    rep_digital: "Merci pour votre retour, c'est super que ce soit déjà en place ! Par curiosité, qu'est-ce qui vous plaît le plus dans votre solution, et qu'est-ce qui vous manque ? Si un jour vous voulez comparer, l'essai de Cumul8 est gratuit 30 jours, sans carte bancaire.",
    rep_donnees: `Bien sûr : nous avons trouvé votre contact professionnel via ${origin(l)}, pour vous présenter Cumul8, notre carte de fidélité sur téléphone. Si vous préférez, nous supprimons vos coordonnées et ne vous écrivons plus. Pour toute question : ${CONTACT}`,
    rep_stop: "C'est noté, nous ne vous contacterons plus. Merci de nous l'avoir dit et belle continuation !",
  };
}

/** Message affiché : version modifiée à la main si elle existe, sinon modèle. */
export function messageFor(l: Input, key: MessageKey, now = new Date()): string {
  return l.messages?.[key] ?? buildMessages(l, now)[key];
}

/** Lien mailto : ouvre le logiciel de messagerie, rien n'est envoyé. */
export const mailtoHref = (to: string, subject: string, body: string) =>
  `mailto:${encodeURIComponent(to).replace(/%40/g, "@")}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body.replace(/\r?\n/g, "\r\n"))}`;

/** Variantes proposées pour un commerce : ses galères de métier d'abord, puis les modèles généraux. */
export const variantsFor = (l: Pick<Input, "activity" | "sector">, channel: "dm" | "email" | "facebook"): MessageKey[] => {
  const pains = anglesFor(leadActivity(l)).map((a): MessageKey => `${channel === "email" ? "email" : "dm"}_${a}`);
  return [...pains, ...(channel === "email" ? EMAIL_KEYS : channel === "facebook" ? (["facebook"] as const) : DM_KEYS), "relance_4", "relance_10"];
};

/** Message adapté au moment : premier contact (ouverture prouvée, sinon une galère du métier qui varie d'un commerce à l'autre), relances. */
export function suggestedKey(l: Input & Pick<Lead, "contact_count">, channel: "dm" | "email" | "facebook", now = new Date()): MessageKey {
  const contactCount = l.contact_count;
  if (contactCount >= 2) return "relance_10";
  if (contactCount === 1) return "relance_4";
  if (canCongratulate(l, now)) return channel === "email" ? "email_a" : channel === "facebook" ? "facebook" : "dm_a";
  const pains = anglesFor(leadActivity(l));
  const n = [...l.business_name].reduce((s, c) => s + c.codePointAt(0)!, 0);
  return `${channel === "email" ? "email" : "dm"}_${pains[n % pains.length]}`;
}
/** Relance proposée après un envoi : J+4 après le premier, J+10 depuis le premier (donc 6 jours après la relance), puis plus rien. */
export function followUpDays(contactCountBefore: number): number | null {
  return contactCountBefore === 0 ? 4 : contactCountBefore === 1 ? 6 : null;
}
