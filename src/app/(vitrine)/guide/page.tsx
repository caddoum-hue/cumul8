import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Ico } from "@/components/vitrine/Icones";
import { Notif, Telephone } from "@/components/vitrine/Notif";
import { carteExemple } from "@/lib/vitrine/cartes";
import { PRICES } from "@/lib/pricing";
import { NOUVEAUTES as N } from "@/lib/vitrine/offre";

const DESCRIPTION = "Le guide pas à pas pour lancer votre carte de fidélité Cumul8 seul : compte, carte, affiche, premier client, premier tampon, cadeau, messages et statistiques.";

export const metadata: Metadata = {
  title: "Guide de démarrage : votre carte de fidélité en 12 étapes",
  description: DESCRIPTION,
  alternates: { canonical: "/guide" },
  openGraph: { type: "article", locale: "fr_FR", siteName: "Cumul8", url: "/guide", title: "Cumul8 · Le guide de démarrage", description: DESCRIPTION },
};

type Pas = { id: string; titre: string; texte: React.ReactNode; points?: string[]; astuce?: string; img?: [string, number, number, string]; visuel?: React.ReactNode };

const cafe = carteExemple("coffee");

// Chaque étape suit l'application telle qu'elle fonctionne aujourd'hui (libellés des boutons compris).
const GROUPES: { titre: string; pas: Pas[] }[] = [
  { titre: "Mettre en place", pas: [
    { id: "compte", titre: "Créez votre compte", texte: <>Touchez « Créer ma carte » sur ce site. Sur <Link href="/inscription">la page d’inscription</Link>, indiquez votre prénom, votre email professionnel et un mot de passe de 10 caractères minimum.</>,
      points: ["Aucune carte bancaire demandée", `L’essai de ${PRICES.trialDays} jours démarre seulement à l’activation de votre programme`], img: ["/vitrine/inscription.webp", 600, 800, "Formulaire de création de compte"] },
    { id: "email", titre: "Confirmez votre adresse email", texte: "Ouvrez l’email « Confirmez votre adresse email » et touchez « Confirmer mon adresse ». Vous arrivez dans votre espace.",
      astuce: "Rien reçu après quelques minutes ? Regardez dans les courriers indésirables.", img: ["/vitrine/email.webp", 580, 395, "Email de confirmation de Cumul8"] },
    { id: "programme", titre: "Créez votre établissement et vos récompenses", texte: "À votre première connexion, un formulaire vous attend. Une idée de récompense est déjà remplie selon votre métier, et votre carte s’affiche en direct :",
      points: ["Nom de l’établissement, activité et ville", "Achat qui donne un tampon (par exemple : café acheté)", "Nombre de tampons pour le cadeau, et le cadeau", "Conditions du cadeau, si vous en avez"],
      astuce: "Le nombre de tampons ne change plus après le premier tampon donné : choisissez-le bien. Le cadeau, lui, peut évoluer.", img: ["/vitrine/etablissement.webp", 600, 1022, "Formulaire de création d’établissement"] },
    { id: "personnaliser", titre: "Personnalisez votre carte", texte: "Dans votre espace, ouvrez « Ma carte » : logo, photo du bandeau, couleurs et pictogramme des tampons. L’aperçu iPhone, Android et navigateur se met à jour en direct. Touchez « Enregistrer ma carte ».",
      img: ["/vitrine/personnaliser.webp", 600, 1022, "Écran Ma carte"] },
  ] },
  { titre: "Installer au comptoir", pas: [
    { id: "qr", titre: "Récupérez votre QR code", texte: `Dans votre espace, touchez « Activer et démarrer l’essai de 30 jours », puis ouvrez « Affiches et QR code ». L’affiche contient votre QR code, votre nom et votre règle de fidélité.`,
      ...(N.kitDiffusion ? { points: ["Formats A5, A4, A6 et chevalet en papier à plier", "Visuels story et publication pour vos réseaux, avec le même QR code"] } : {}),
      img: ["/vitrine/affiche.webp", 600, 577, "Affiche A5 générée par Cumul8, QR code flouté"] },
    { id: "impression", titre: "Imprimez l’affiche", texte: N.kitDiffusion ? "Choisissez votre format, touchez « Imprimer » et gardez une échelle de 100 %, sans mise à l’échelle, pour que le QR code reste bien lisible." : "Touchez « Imprimer l’affiche ». Choisissez le format A5 portrait et une échelle de 100 %, sans mise à l’échelle, pour que le QR code reste bien lisible.",
      astuce: N.kitDiffusion ? "Le chevalet s’imprime sur une feuille A4 en paysage, à plier en deux au milieu." : "Pas d’imprimante A5 ? Imprimez en A4 à 100 % et découpez." },
    { id: "comptoir", titre: "Installez-la près de la caisse", texte: "Posez l’affiche là où vos clients attendent : à côté de la caisse, sur le comptoir ou en vitrine. Puis ouvrez Cumul8 sur le téléphone ou la tablette de la boutique, connectez-vous et gardez le bouton « Scanner » à portée de main.",
      points: ["L’affiche sert seulement à créer sa carte", "Scanner l’affiche n’ajoute jamais de tampon", ...(N.modeComptoir ? ["Une tablette partagée ? Activez le « Mode comptoir » : chaque employé tamponne avec son code à 4 chiffres, sans accès à votre espace gérant"] : [])] },
  ] },
  { titre: "Avec vos clients", pas: [
    { id: "premiere-carte", titre: "Créez la première carte client", texte: "Votre client scanne l’affiche avec l’appareil photo de son téléphone, puis touche « Créer ma carte ». Il peut donner son prénom, son email et son téléphone, ou passer cette étape. Sa carte s’ouvre ensuite, avec son QR code personnel.",
      points: ["Pas d’appli, pas de compte, pas de mot de passe", "Il peut l’ajouter à Apple Wallet ou Google Wallet", "Il garde son code de récupération en cas de changement de téléphone"], img: ["/vitrine/carte-client.webp", 600, 1026, "Carte du client dans le navigateur"] },
    { id: "premier-tampon", titre: "Donnez le premier tampon", texte: "Le client montre sa carte. Touchez « Scanner », visez son QR code, vérifiez l’achat puis touchez « Achat confirmé : ajouter 1 tampon ». Le message vert confirme, touchez « Client suivant ».",
      astuce: "Le scan ne marche pas ? Le client touche « Afficher un code » sur sa carte et vous donne 6 chiffres, à saisir dans le scanner.", img: ["/vitrine/tampon.webp", 600, 677, "Scanner : tampon ajouté"] },
    { id: "cadeau", titre: "Remettez un cadeau", texte: "Quand la carte est pleine, le cadeau apparaît chez le client et sur votre scanner. Au moment de le donner, touchez « Remettre le cadeau » et confirmez. Les tampons en trop sont gardés.",
      img: ["/vitrine/cadeau.webp", 600, 1022, "Scanner : cadeau débloqué"] },
  ] },
  { titre: "Faire vivre votre carte", pas: [
    { id: "notifications", titre: "Utilisez les notifications", texte: `Ouvrez « Campagnes et relances » (« Messages » sur téléphone) : écrivez un message (140 caractères), vérifiez l’aperçu et ${N.messagesProgrammes ? "envoyez-le tout de suite ou choisissez un jour pour le programmer" : "touchez « Envoyer à mes clients »"}. Dans « Automatiques », réglez les messages qui partent tout seuls : ${N.bienvenue ? "bienvenue, " : ""}${N.plusQuUnTampon ? "« plus qu’un tampon », " : ""}rappel du cadeau à récupérer et relance des clients absents.`,
      points: ["Pour les cartes ajoutées à Apple Wallet ou Google Wallet", ...(N.groupes ? ["Choisissez à qui l’envoyer : tous vos clients ou un groupe (nouveaux, réguliers, absents…)"] : []), "Une offre par jour et trois par semaine au maximum", "Messages automatiques envoyés chaque jour vers 10 h", ...(N.messagesProgrammes ? ["Message programmé : jusqu’à 30 jours à l’avance, envoyé le matin du jour choisi vers 10 h"] : []), ...(N.anniversaire ? ["Activez le message d’anniversaire pour les clients qui ont donné leur date"] : [])],
      visuel: <Telephone heure="10:00" label="Exemple de notification d’un commerce fictif"><Notif carte={cafe} texte="Votre café offert vous attend toujours !" /></Telephone> },
    { id: "statistiques", titre: "Consultez vos statistiques", texte: `Votre tableau de bord compare vos passages du jour aux semaines précédentes et propose des actions. La page « Statistiques » affiche, sur la période choisie : cartes créées, premières validations, cartes revenues un autre jour, tampons donnés, cadeaux gagnés et utilisés, et le taux de deuxième visite à 30 jours.`,
      points: ["Choisissez une période : 7 jours, 30 jours, ce mois-ci ou vos propres dates", ...(N.espaceClients ? ["Menu « Mes clients » : vos cartes par groupe et la fiche de chacune, avec le prénom si le client l’a donné"] : []), ...(N.suiviRetours ? ["Après chaque message, voyez combien de clients sont revenus dans les 7 jours"] : []), "Exportez vos cartes et vos mouvements en CSV"], img: ["/vitrine/statistiques.webp", 600, 1022, "Tableau de bord de Cumul8"] },
  ] },
];

export default function Guide() {
  let n = 0;
  const numeros = new Map<string, number>();
  GROUPES.forEach((g) => g.pas.forEach((p) => numeros.set(p.id, ++n)));
  return (
    <>
      <section className="v-page-tete">
        <div className="v-halo" aria-hidden="true" />
        <div className="v-wrap" style={{ position: "relative" }}>
          <span className="v-kicker">Guide de démarrage</span>
          <h1>Créez votre carte de fidélité digitale <span className="accent">en 12 étapes.</span></h1>
          <p>Tout ce qu’il faut pour démarrer seul, avec les vrais écrans de Cumul8. Une étape, une action.</p>
          <div className="ctas"><Link className="v-btn principal" href="/inscription" data-mesure="cta_essai">Créer mon compte <span className="fl"><Ico n="fleche" size={16} /></span></Link></div>
        </div>
      </section>
      <section className="v-wrap" style={{ paddingBottom: 24 }}>
        <div className="v-guide">
          <nav className="v-guide-nav" aria-label="Étapes du guide">
            {GROUPES.flatMap((g) => g.pas).map((p) => <a key={p.id} href={`#${p.id}`}><span>{numeros.get(p.id)}</span>{p.titre}</a>)}
          </nav>
          <div>
            {GROUPES.map((g) => (
              <div key={g.titre} className="v-guide-groupe">
                <h2>{g.titre}</h2>
                {g.pas.map((p) => (
                  <article key={p.id} id={p.id} className="v-pas">
                    <div>
                      <span className="n">{numeros.get(p.id)}</span>
                      <h3>{p.titre}</h3>
                      <p>{p.texte}</p>
                      {p.points && <ul>{p.points.map((x) => <li key={x}>{x}</li>)}</ul>}
                      {p.astuce && <p className="astuce">{p.astuce}</p>}
                    </div>
                    {p.img && (
                      <figure style={{ margin: 0 }}>
                        <div className={`v-capture${p.img[2] / p.img[1] > 1.4 ? " coupe" : ""}`}><Image src={p.img[0]} alt={p.img[3]} width={p.img[1]} height={p.img[2]} sizes="280px" /></div>
                        <figcaption className="v-capture-leg">Écran réel (compte de test)</figcaption>
                      </figure>
                    )}
                    {p.visuel && <div style={{ transform: "scale(.82)", transformOrigin: "top center", height: 520 }}>{p.visuel}</div>}
                  </article>
                ))}
              </div>
            ))}
            <div className="v-bandeau" style={{ marginTop: 40 }}>
              <div><b>Besoin d’un coup de main ?</b><p>On vous montre tout en 20 minutes, en visio.</p></div>
              <Link className="v-btn secondaire" href="/contact#demo-visio">Demander une démo <Ico n="fleche" size={16} /></Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
