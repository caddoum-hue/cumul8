import type { Metadata } from "next";
import { LegalPage, V } from "@/components/Legal";
import { EDITEUR } from "@/lib/legal";

export const metadata: Metadata = {
  title: "Politique de confidentialité",
  description: "Quelles données Cumul8 collecte, pourquoi, combien de temps, et vos droits.",
  alternates: { canonical: "/confidentialite" },
};

const COLS_T = ["Pour quoi", "Données", "Base légale", "Durée de conservation"];
const COLS_P = ["Prestataire", "Rôle", "Localisation"];

const TRAITEMENTS: [string, string, string, string][] = [
  ["Compte gérant et équipe", "Prénom, email professionnel, mot de passe (chiffré, jamais lisible), établissement et réglages du programme, journaux de connexion", "Exécution du contrat", "Durée du compte, puis 90 jours ; factures conservées 10 ans (obligation comptable)"],
  ["Origine de votre inscription", "Votre réponse facultative à « Comment avez-vous connu Cumul8 ? », le code du commercial ou du partenaire s’il y en a un, et la campagne du lien suivi", "Intérêt légitime : savoir quels canaux nous font connaître et rémunérer nos commerciaux et partenaires", "Durée du compte, puis 90 jours"],
  ["Mesure d’audience du site", "Compteurs quotidiens anonymes : nombre de visites de la page d’accueil, d’utilisations de la démo, de débuts d’inscription et de demandes de démo, par canal d’arrivée (par exemple Instagram, TikTok, email, moteur de recherche). Aucune adresse IP, aucun identifiant, aucune page d’origine précise. Pour comparer deux versions de la page d’accueil, les mêmes compteurs sont aussi tenus par version affichée (A ou B)", "Intérêt légitime : mesurer l’audience du site, sans suivi individuel", "Compteurs conservés 25 mois au plus"],
  ["Demande de démo", "Nom du commerce, votre nom, email ou téléphone professionnel, activité", "Intérêt légitime : vous recontacter à votre demande", "3 ans après le dernier échange"],
  ["Carte de fidélité des clients finaux", "Identifiant aléatoire de la carte, tampons et cadeaux avec leur date. Aucune information personnelle n’est obligatoire pour créer la carte ; un prénom, un email et un téléphone facultatifs sont proposés (lignes suivantes)", "Exécution du contrat, pour le compte du commerçant", "Durée de l’abonnement du commerçant, puis 90 jours"],
  ["Prénom et date d’anniversaire (facultatifs, si le client les donne à la création de sa carte ou depuis celle-ci)", "Prénom et/ou jour et mois de naissance (jamais l’année), date du consentement. Le prénom est visible par le gérant du commerce. L’anniversaire ne l’est jamais : le gérant ne voit que le nombre de clients concernés. Un prénom donné avant l’ajout de cette possibilité reste caché au gérant, sauf nouvel accord du client", "Consentement du client, qui choisit de remplir ces champs ou de passer ; finalités : permettre au commerce de le reconnaître (prénom) et lui souhaiter son anniversaire par un message sur sa carte Wallet", "Jusqu’à leur suppression par le client depuis sa carte (bouton « Supprimer »), ou la suppression de la carte, et au plus tard 90 jours après la fin de l’abonnement du commerçant"],
  ["Email et téléphone (facultatifs, si le client les donne à la création de sa carte ou depuis celle-ci)", "Email, numéro de téléphone, et date de l’accord éventuel pour recevoir les offres du commerce. Visibles et exportables par le gérant du commerce. Cumul8 ne s’en sert pas pour écrire au client", "Consentement du client, qui choisit de remplir ces champs ou de passer ; finalités : permettre au commerce de le reconnaître et de le joindre et, seulement s’il coche la case prévue, de lui envoyer ses offres", "Jusqu’à leur suppression par le client depuis sa carte (bouton « Supprimer »), ou la suppression de la carte, et au plus tard 90 jours après la fin de l’abonnement du commerçant. Le commerçant est responsable des copies qu’il a exportées"],
  ["Carte ajoutée à Apple Wallet ou Google Wallet (si le client le choisit)", "Identifiant technique de l’appareil et jeton de notification fournis par Apple, identifiant de l’objet carte chez Google, messages envoyés à la carte (promo, bienvenue, « plus qu’un tampon », rappel du cadeau, relance, anniversaire) et leur date. Aucun nom ni téléphone. La carte peut contenir l’adresse du commerce : c’est le téléphone du client qui décide de l’afficher près du commerce, sa position n’est jamais transmise à Cumul8 ni au commerçant", "Exécution du contrat, pour le compte du commerçant", "Tant que la carte reste dans le Wallet, puis au plus tard 90 jours après la fin de l’abonnement du commerçant"],
  ["Abonnement et paiement", "Formule, échéances, factures, statut du paiement. Les données de carte bancaire sont traitées par Stripe, jamais par Cumul8", "Exécution du contrat et obligation légale", "10 ans pour les pièces comptables"],
  ["Sécurité du service", "Adresse IP et données techniques de connexion", "Intérêt légitime : prévenir la fraude et les abus", "12 mois au plus"],
];

const PRESTATAIRES: [string, string, string][] = [
  ["Supabase", "Base de données et authentification", "Union européenne (Paris)"],
  ["Vercel", "Hébergement du site et de l’application", "Serveurs d’application à Paris ; société établie aux États-Unis, transferts encadrés"],
  ["Stripe", "Paiement des abonnements et facturation", "Union européenne (Stripe Payments Europe, Irlande) ; transferts encadrés"],
  ["Apple (Apple Wallet)", "Affichage de la carte et envoi des notifications sur iPhone, pour les clients qui ajoutent la carte à Apple Wallet", "Société établie aux États-Unis ; transferts encadrés"],
  ["Google (Google Wallet)", "Affichage de la carte et envoi des notifications sur Android, pour les clients qui ajoutent la carte à Google Wallet", "Société établie aux États-Unis ; transferts encadrés"],
  ["Resend", "Envoi des emails de service (confirmation de compte, mot de passe)", "Société établie aux États-Unis ; transferts encadrés"],
];

export default function Page() {
  return (
    <LegalPage titre="Politique de confidentialité">
      <p>Cumul8 collecte le minimum de données nécessaire à son service. Cette page explique lesquelles, pourquoi, combien de temps, et comment exercer vos droits, conformément au RGPD et à la loi Informatique et Libertés.</p>

      <h2>Responsable du traitement</h2>
      <p><V k="nom" />, Cumul8, <V k="adresse" />. Contact : <a href={`mailto:${EDITEUR.email}`}>{EDITEUR.email}</a>.</p>
      <p>Pour les données des cartes de fidélité, le responsable du traitement est le commerce qui propose la carte ; Cumul8 agit pour son compte en tant que sous-traitant.</p>

      <h2>Données traitées</h2>
      <div className="tableau">
        <table>
          <thead><tr>{COLS_T.map((c) => <th key={c}>{c}</th>)}</tr></thead>
          <tbody>{TRAITEMENTS.map((t) => <tr key={t[0]}>{t.map((c, i) => <td key={i} data-label={COLS_T[i]}>{c}</td>)}</tr>)}</tbody>
        </table>
      </div>
      <p>Cumul8 ne vend ni ne loue aucune donnée, et n’envoie aucune publicité aux clients finaux.</p>

      <h2>Hébergement et prestataires</h2>
      <p>Les données sont hébergées dans l’Union européenne. Cumul8 fait appel aux prestataires suivants, liés par des engagements de confidentialité et de sécurité :</p>
      <div className="tableau">
        <table>
          <thead><tr>{COLS_P.map((c) => <th key={c}>{c}</th>)}</tr></thead>
          <tbody>{PRESTATAIRES.map((p) => <tr key={p[0]}>{p.map((c, i) => <td key={i} data-label={COLS_P[i]}>{c}</td>)}</tr>)}</tbody>
        </table>
      </div>
      <p>Lorsqu’un prestataire établi hors de l’Union européenne peut accéder à des données, le transfert est encadré par les clauses contractuelles types de la Commission européenne ou par le cadre de protection des données UE–États-Unis.</p>

      <h2>Cookies</h2>
      <p>Le site utilise uniquement des cookies strictement nécessaires à son fonctionnement : le maintien de la connexion à l’espace gérant et, sur le téléphone du client, le lien entre le navigateur et sa carte de fidélité. Ils sont exemptés de consentement. Aucun cookie publicitaire, de suivi ou de mesure d’audience n’est déposé.</p>
      <p>Pour la mesure d’audience décrite plus haut, le navigateur garde seulement, le temps de l’onglet ouvert (stockage de session, effacé à sa fermeture), le canal par lequel vous êtes arrivé, la version de la page d’accueil qui vous a été montrée (A ou B, tirée au hasard) et les étapes déjà comptées, afin de ne pas compter deux fois la même visite. Rien ne permet de vous reconnaître d’une visite à l’autre ni sur d’autres sites. Cette mesure, limitée à des statistiques anonymes du site, est exemptée de consentement selon les lignes directrices de la CNIL.</p>

      <h2>Sécurité</h2>
      <p>Connexions chiffrées (HTTPS), mots de passe chiffrés, accès aux données cloisonnés par établissement, double authentification pour l’administration.</p>

      <h2>Vos droits</h2>
      <p>Vous pouvez accéder à vos données, les faire rectifier ou effacer, en demander la limitation ou la portabilité, et vous opposer à un traitement fondé sur l’intérêt légitime. Écrivez à <a href={`mailto:${EDITEUR.email}`}>{EDITEUR.email}</a> ; nous répondons sous un mois. Si la demande concerne une carte de fidélité, adressez-vous de préférence au commerce concerné : nous l’aiderons à y répondre.</p>
      <p>Vous pouvez aussi introduire une réclamation auprès de la CNIL (cnil.fr).</p>
    </LegalPage>
  );
}
