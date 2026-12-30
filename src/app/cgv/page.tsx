import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, V } from "@/components/Legal";
import { EDITEUR, TVA_MENTION } from "@/lib/legal";
import { PRICES, euros } from "@/lib/pricing";

export const metadata: Metadata = {
  title: "Conditions générales de vente",
  description: "Conditions générales de vente du service Cumul8, carte de fidélité digitale pour les commerces indépendants.",
  alternates: { canonical: "/cgv" },
};

const mensuel = euros(PRICES.monthlyCents);
const annuel = euros(PRICES.yearlyCents);

export default function Page() {
  return (
    <LegalPage titre="Conditions générales de vente">
      <p>Les présentes conditions générales de vente (les « CGV ») encadrent l’accès au service Cumul8 et son utilisation. Elles sont conclues entre :</p>
      <ul>
        <li><strong><V k="nom" /></strong>, {EDITEUR.statut.toLowerCase()}, exerçant sous le nom commercial Cumul8, SIRET <V k="siret" />, dont l’adresse est <V k="adresse" />, joignable à {EDITEUR.email} (« Cumul8 », « nous ») ;</li>
        <li>et toute personne physique ou morale agissant à des fins professionnelles qui crée un compte gérant ou souscrit un abonnement (le « Client », « vous »).</li>
      </ul>

      <h2>1. Objet et champ d’application</h2>
      <p>Cumul8 est un logiciel en ligne (SaaS) qui permet à un commerce de proposer à ses clients une carte de fidélité à tampons sur téléphone, accessible par QR code, sans application à installer, avec un espace de gestion pour le gérant et son équipe. Lorsque le client final ajoute sa carte à Apple Wallet ou Google Wallet, le Service permet aussi au gérant de lui envoyer des messages (promotion, rappel automatique du cadeau, relance facultative des clients absents), dans les limites suivantes : une promotion par jour et trois par semaine par établissement, un seul rappel par cadeau, une seule relance par période d’absence, et aucun message automatique à une carte qui en a reçu un depuis moins de trois jours. Une carte restée dans le navigateur ne reçoit pas de notification (l’ensemble, le « Service »).</p>
      <p>Le Service est réservé aux professionnels. Les CGV s’appliquent à toute création de compte, à tout essai et à tout abonnement, à l’exclusion de tout autre document du Client, sauf accord écrit contraire. Elles sont accessibles à tout moment en bas de chaque page du site {EDITEUR.site}.</p>

      <h2>2. Création du compte et acceptation</h2>
      <p>La création d’un compte gérant vaut acceptation pleine et entière des CGV en vigueur à cette date. Le Client garantit l’exactitude des informations fournies, la confidentialité de ses identifiants et la conformité de l’usage du Service par les membres de son équipe qu’il invite. Toute action réalisée depuis son compte est réputée faite par lui.</p>

      <h2>3. Essai gratuit</h2>
      <p>Chaque nouvel établissement bénéficie d’un essai gratuit de {PRICES.trialDays} jours à compter de l’activation de son programme de fidélité. L’essai ne demande aucune carte bancaire et ne se transforme jamais automatiquement en abonnement payant : à son terme, le Client choisit librement de souscrire ou non.</p>
      <p>Le Client peut souscrire avant la fin de son essai. Il enregistre alors son moyen de paiement et conserve ses jours gratuits restants : l’abonnement et le premier prélèvement prennent effet à la fin de l’essai ou, si la souscription a lieu dans les deux derniers jours de l’essai, 48 heures environ après celle-ci. La date et le montant du premier prélèvement sont affichés avant la souscription.</p>
      <p>Sans souscription à la fin de l’essai, l’ajout de nouveaux tampons est suspendu. Les cadeaux déjà gagnés par les clients finaux restent utilisables et le Client conserve l’accès à ses données et à leur export, dans les conditions de l’article 11.</p>

      <h2>4. Offres et prix</h2>
      <div className="tableau">
        <table>
          <thead><tr><th>Formule</th><th>Prix</th><th>Durée et paiement</th></tr></thead>
          <tbody>
            <tr><td>Mensuelle</td><td data-label="Prix">{mensuel} par mois et par établissement</td><td data-label="Durée et paiement">Sans engagement de durée, payée d’avance chaque mois</td></tr>
            <tr><td>Annuelle</td><td data-label="Prix">{annuel} par an et par établissement</td><td data-label="Durée et paiement">Engagement de 12 mois, payée d’avance en une fois</td></tr>
          </tbody>
        </table>
      </div>
      <p>Les prix sont exprimés en euros. Cumul8 relève du régime de la franchise en base de TVA : <strong>{TVA_MENTION}</strong>. Les montants indiqués sont donc les montants nets à payer. Si Cumul8 devenait redevable de la TVA, elle serait ajoutée aux prix au taux en vigueur, après information du Client.</p>
      <p>L’installation est incluse. Aucun frais de mise en service n’est facturé. Les prix applicables sont ceux affichés au jour de la souscription. Cumul8 peut les modifier pour l’avenir : le Client en est informé par email au moins 30 jours avant leur application à son prochain renouvellement, et peut résilier avant cette date sans frais.</p>

      <h2>5. Commande et paiement</h2>
      <p>La souscription s’effectue en ligne depuis l’espace gérant. Le paiement est réalisé par carte bancaire, ou par tout autre moyen proposé au moment de la commande, via le prestataire de paiement sécurisé Stripe. Cumul8 n’a jamais accès aux numéros complets de carte bancaire.</p>
      <p>En souscrivant, le Client autorise le prélèvement du prix de la formule choisie à chaque échéance. L’abonnement n’est activé qu’après confirmation par Stripe du paiement ou, en cas de souscription pendant l’essai, de l’enregistrement du moyen de paiement. Une facture est émise pour chaque paiement et mise à disposition du Client sous forme électronique.</p>
      <p>Aucun escompte n’est accordé en cas de paiement anticipé. En cas de retard ou d’échec de paiement, des pénalités de retard sont exigibles de plein droit, sans rappel, au taux égal à trois fois le taux d’intérêt légal en vigueur, ainsi qu’une indemnité forfaitaire pour frais de recouvrement de 40 €, conformément à l’article L. 441-10 du Code de commerce. Après une relance par email restée sans effet pendant 15 jours, Cumul8 peut suspendre l’ajout de nouveaux tampons jusqu’au paiement.</p>

      <h2>6. Durée, renouvellement et résiliation</h2>
      <h3>Formule mensuelle</h3>
      <p>Elle se renouvelle chaque mois par tacite reconduction. Le Client peut la résilier à tout moment depuis son espace gérant ou par email ; la résiliation prend effet à la fin du mois en cours, déjà payé. Aucun remboursement au prorata n’est dû pour le mois entamé.</p>
      <h3>Formule annuelle</h3>
      <p>Elle est conclue pour 12 mois et se renouvelle par tacite reconduction pour une nouvelle période de 12 mois, sauf résiliation par le Client avant la date d’échéance, depuis son espace gérant ou par email. Cumul8 rappelle la date d’échéance par email au moins 30 jours avant le renouvellement. La période en cours, payée d’avance, n’est pas remboursable, sauf manquement grave de Cumul8.</p>
      <h3>Souscription pendant l’essai</h3>
      <p>La première période de la formule choisie, mensuelle ou annuelle, commence à la date du premier prélèvement définie à l’article 3. Le Client peut résilier avant cette date, depuis son espace gérant ou par email : aucune somme n’est alors due.</p>
      <h3>Résiliation pour manquement</h3>
      <p>En cas de manquement grave de l’une des parties à ses obligations, non réparé 15 jours après une mise en demeure envoyée par email, l’autre partie peut résilier l’abonnement de plein droit. Cumul8 peut suspendre sans délai un compte utilisé de manière frauduleuse ou illicite, ou qui menace la sécurité du Service.</p>

      <h2>7. Absence de droit de rétractation</h2>
      <p>Le Service étant destiné aux professionnels pour les besoins de leur activité, le droit de rétractation prévu par le Code de la consommation ne s’applique pas. L’essai gratuit de {PRICES.trialDays} jours permet au Client de tester le Service avant tout engagement.</p>

      <h2>8. Obligations de Cumul8</h2>
      <p>Cumul8 s’engage à fournir le Service avec soin, conformément à sa description, dans le cadre d’une obligation de moyens. Cumul8 met en œuvre des moyens raisonnables pour assurer la disponibilité et la sécurité du Service, sans garantir un fonctionnement ininterrompu. Des interruptions peuvent avoir lieu pour maintenance, mise à jour ou en cas d’incident chez un prestataire technique ; Cumul8 s’efforce de les limiter et d’en prévenir le Client lorsqu’elles sont programmées.</p>
      <p>Le Service évolue : Cumul8 peut le faire évoluer et l’améliorer, sans réduire de manière substantielle les fonctions essentielles souscrites pendant la période payée. Le support est assuré par email à {EDITEUR.email}, en jours ouvrés.</p>

      <h2>9. Obligations du Client</h2>
      <ul>
        <li>Le Client fixe seul les règles de son programme de fidélité (achat qui donne un tampon, nombre de tampons, cadeau, conditions) et honore les cadeaux gagnés par ses clients. Il en est seul responsable vis-à-vis d’eux, y compris après la fin de son abonnement, pour les cadeaux déjà acquis.</li>
        <li>Il dispose d’un appareil compatible (smartphone ou tablette avec appareil photo) et d’une connexion internet au comptoir.</li>
        <li>Il utilise le Service de manière loyale, conformément à la loi et sans tenter d’en compromettre la sécurité, de le copier ou de le revendre.</li>
        <li>Il informe ses clients finaux de l’existence du programme et de ses conditions, notamment par l’affiche fournie.</li>
      </ul>

      <h2>10. Responsabilité</h2>
      <p>Chaque partie répond des dommages directs et prévisibles causés par sa faute. Cumul8 n’est pas responsable des dommages indirects, notamment perte de chiffre d’affaires, de clientèle ou de bénéfice, ni des conséquences d’une mauvaise utilisation du Service, d’une panne du matériel ou de la connexion du Client, ou d’un cas de force majeure au sens de l’article 1218 du Code civil.</p>
      <p>Sauf faute lourde ou intentionnelle, la responsabilité totale de Cumul8 au titre du contrat est limitée aux sommes effectivement payées par le Client au cours des 12 mois précédant le fait générateur. Les exemples et chiffres présentés sur le site à titre d’illustration ne constituent pas une promesse de résultat.</p>

      <h2>11. Données</h2>
      <p>Le Client reste propriétaire des données de son établissement. Il peut les exporter à tout moment depuis son espace gérant, y compris pendant les 90 jours qui suivent la fin de son essai ou de son abonnement. Passé ce délai, Cumul8 peut supprimer le compte et les données de l’établissement, sous réserve des données à conserver en application de la loi, notamment comptables.</p>
      <p>Seul un prénom est demandé au client final pour créer sa carte. Il peut, s’il le souhaite, ajouter son email et son téléphone, à la création de sa carte ou depuis celle-ci ; ces informations sont visibles et exportables par le Client. Il peut aussi indiquer le jour et le mois de son anniversaire, pour recevoir un message ce jour-là ; il peut les supprimer à tout moment. Le Client n’adresse de promotion par email ou téléphone qu’aux clients finaux qui l’ont accepté, accord indiqué dans son espace et dans l’export, et retire de ses propres fichiers ceux qui le demandent. Pour les données traitées pour le compte du Client (historique des cartes et des tampons, prénom ; email, téléphone et anniversaire facultatifs ; comptes de son équipe), Cumul8 agit en qualité de sous-traitant au sens de l’article 28 du RGPD : il ne les traite que pour fournir le Service et selon les instructions du Client, en assure la confidentialité et la sécurité, recourt uniquement aux sous-traitants listés dans la <Link href="/confidentialite">politique de confidentialité</Link>, notifie au Client toute violation de données dans les meilleurs délais, l’assiste pour répondre aux demandes des personnes concernées et supprime ou restitue les données à la fin du contrat. Les données sont hébergées dans l’Union européenne.</p>

      <h2>12. Propriété intellectuelle</h2>
      <p>Le Service, son code, sa marque, son logo, sa mascotte et ses contenus restent la propriété exclusive de Cumul8. Le Client bénéficie, pendant la durée de son essai ou de son abonnement, d’un droit d’utilisation personnel, non exclusif et non cessible du Service pour les besoins de son établissement. Le Client conserve ses propres marques et logos ; il autorise Cumul8 à les afficher sur ses cartes et ses affiches pour fournir le Service.</p>

      <h2>13. Référence commerciale</h2>
      <p>Sauf refus du Client exprimé par email à tout moment, Cumul8 peut mentionner le nom et le logo de son établissement comme référence client, sans révéler aucune donnée chiffrée le concernant.</p>

      <h2>14. Modification des CGV</h2>
      <p>Cumul8 peut modifier les CGV. Le Client est informé par email au moins 30 jours avant l’entrée en vigueur d’une modification substantielle. S’il la refuse, il peut résilier son abonnement avant cette date sans frais ; à défaut, les nouvelles CGV s’appliquent à compter de leur entrée en vigueur.</p>

      <h2>15. Droit applicable et litiges</h2>
      <p>Les CGV sont soumises au droit français. En cas de difficulté, les parties recherchent d’abord une solution amiable, en écrivant à {EDITEUR.email}. À défaut d’accord dans un délai de 30 jours, tout litige relatif à leur formation, leur exécution ou leur interprétation est soumis aux tribunaux compétents du ressort du domicile professionnel de Cumul8, y compris en cas de pluralité de défendeurs ou d’appel en garantie.</p>

      <h2>16. Contact</h2>
      <p><V k="nom" />, Cumul8, <V k="adresse" />. Email : <a href={`mailto:${EDITEUR.email}`}>{EDITEUR.email}</a>.</p>
    </LegalPage>
  );
}
