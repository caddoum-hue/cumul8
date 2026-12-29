import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Pass } from "@/components/Pass";
import { Ico } from "@/components/vitrine/Icones";
import { Notif, Telephone } from "@/components/vitrine/Notif";
import { carteExemple, designExemple } from "@/lib/vitrine/cartes";
import { PRICES } from "@/lib/pricing";
import { NOUVEAUTES as N } from "@/lib/vitrine/offre";

const DESCRIPTION = "Carte de fidélité à vos couleurs, Apple Wallet et Google Wallet, scanner au comptoir, cadeaux, messages et relances automatiques, statistiques et exports : toutes les fonctionnalités de Cumul8.";

export const metadata: Metadata = {
  title: "Fonctionnalités de la carte de fidélité digitale",
  description: DESCRIPTION,
  alternates: { canonical: "/fonctionnalites" },
  openGraph: { type: "website", locale: "fr_FR", siteName: "Cumul8", url: "/fonctionnalites", title: "Cumul8 · Créer, récompenser, faire revenir, suivre", description: DESCRIPTION },
};

function Capture({ src, alt, w, h, large }: { src: string; alt: string; w: number; h: number; large?: boolean }) {
  return (
    <figure style={{ margin: 0, width: "100%", display: "grid", justifyItems: "center" }}>
      <div className={`v-capture${large ? " large" : ""}${h / w > 1.4 ? " coupe" : ""}`}><Image src={src} alt={alt} width={w} height={h} sizes="(max-width: 860px) 90vw, 300px" /></div>
      <figcaption className="v-capture-leg">Écran réel de Cumul8 (compte de test)</figcaption>
    </figure>
  );
}

const Liste = ({ items }: { items: string[] }) => (
  <ul>{items.map((t) => <li key={t}><Ico n="check" size={16} />{t}</li>)}</ul>
);

const PILIERS = [
  { id: "creer", n: "01", titre: "Créer", sous: "Une carte qui vous ressemble, prête en quelques minutes." },
  { id: "recompenser", n: "02", titre: "Récompenser", sous: "Un scan au comptoir, un tampon, un cadeau mérité." },
  { id: "faire-revenir", n: "03", titre: "Faire revenir", sous: "Le bon message, sur le téléphone de vos habitués." },
  { id: "suivre", n: "04", titre: "Suivre", sous: "Ce qui se passe vraiment, en chiffres simples." },
];

export default function Fonctionnalites() {
  const brunch = carteExemple("brunch");
  const pizza = carteExemple("pizzeria");
  const coffee = carteExemple("coffee");
  const tete = (id: string) => {
    const p = PILIERS.find((x) => x.id === id)!;
    return (
      <div className="v-pilier-tete">
        <span className="n" aria-hidden="true">{p.n}</span>
        <div><h2>{p.titre}</h2><p>{p.sous}</p></div>
      </div>
    );
  };
  return (
    <>
      <section className="v-page-tete">
        <div className="v-halo" aria-hidden="true" />
        <div className="v-wrap" style={{ position: "relative" }}>
          <span className="v-kicker">Fonctionnalités</span>
          <h1>Une carte de fidélité digitale pour faire revenir <span className="accent">vos habitués.</span></h1>
          <p>Quatre gestes, un seul abonnement. Uniquement des fonctionnalités disponibles aujourd’hui.</p>
          <nav className="v-ancres" aria-label="Sections">
            {PILIERS.map((p) => <a key={p.id} href={`#${p.id}`}><b>{p.n}</b>{p.titre}</a>)}
          </nav>
        </div>
      </section>

      <section className="v-section v-pilier" id="creer" style={{ paddingTop: 24 }}>
        <div className="v-wrap">
          {tete("creer")}
          <div className="v-bloc">
            <div>
              <h3>Votre carte, à votre image.</h3>
              <p>Importez votre logo et une photo de votre boutique, choisissez vos couleurs et le pictogramme des tampons. L’aperçu montre la carte telle que vos clients la verront.</p>
              <Liste items={["Aperçu en direct : iPhone, Android et navigateur", "Les changements s’appliquent aussi aux cartes déjà installées", "14 pictogrammes de tampons : café, pizza, ciseaux, fleur…"]} />
            </div>
            <div className="v-bloc-vis"><Capture src="/vitrine/personnaliser.webp" alt="Écran Personnaliser ma carte de Cumul8" w={600} h={1022} /></div>
          </div>
          <div className="v-bloc inverse">
            <div>
              <h3>Vos règles, votre récompense.</h3>
              <p>Vous décidez de l’achat qui donne un tampon, du nombre de tampons et du cadeau. Vos conditions s’affichent sur la carte.</p>
              <Liste items={["Le 11e café offert, une coupe à moitié prix, un dessert…", "Les tampons en trop sont gardés après chaque cadeau", "Le nombre de tampons reste fixe après le premier tampon, par équité"]} />
            </div>
            <div className="v-bloc-vis">
              <div style={{ width: 290, maxWidth: "100%" }}>
                <Pass name={brunch.nom} color={brunch.bg} sector={brunch.icon} count={5} threshold={brunch.seuil} reward={brunch.cadeau} animate={false} design={designExemple(brunch)} />
              </div>
            </div>
          </div>
          <div className="v-bloc">
            <div>
              <h3>Dans le Wallet. Sans appli.</h3>
              <p>Votre client scanne le QR code du comptoir : sa carte s’ouvre dans le navigateur. Il peut l’ajouter à Apple Wallet ou Google Wallet, déjà présents sur son téléphone.</p>
              <Liste items={["Aucun compte, aucun mot de passe pour le client", N.anniversaire ? "Aucun nom ni téléphone obligatoire : prénom et anniversaire restent facultatifs" : "Aucun nom ni téléphone demandé pour créer la carte", "Un code de récupération en cas de changement de téléphone"]} />
            </div>
            <div className="v-bloc-vis"><Capture src="/vitrine/carte-client.webp" alt="Carte client Cumul8 dans le navigateur" w={600} h={1026} /></div>
          </div>
          <div className="v-bloc inverse">
            <div>
              <h3>{N.kitDiffusion ? "Votre kit, prêt à imprimer." : "Votre affiche, prête à imprimer."}</h3>
              <p>{N.kitDiffusion ? "Cumul8 prépare vos supports avec votre QR code, votre nom et votre règle de fidélité. Vous les imprimez vous-même et les posez près de la caisse, sur les tables ou en vitrine." : "Cumul8 génère une affiche A5 avec votre QR code, votre nom et votre règle de fidélité. Vous l’imprimez et la posez près de la caisse."}</p>
              <Liste items={[...(N.kitDiffusion ? ["Affiches A5, A4 et A6, chevalet en papier à plier", "Visuels story et publication avec votre QR code, pour vos réseaux"] : ["Format A5, sur votre imprimante"]), "Le même QR code pour tous vos clients", "Scanner l’affiche ouvre la carte, sans ajouter de tampon"]} />
            </div>
            <div className="v-bloc-vis"><Capture src="/vitrine/affiche.webp" alt="Affiche A5 générée par Cumul8, QR code flouté" w={600} h={577} /></div>
          </div>
        </div>
      </section>

      <section className="v-section v-pilier" id="recompenser">
        <div className="v-wrap">
          {tete("recompenser")}
          <div className="v-bloc">
            <div>
              <h3>Un scan, un tampon.</h3>
              <p>Votre équipe ouvre le scanner sur le téléphone ou la tablette de la boutique et vise la carte du client. Elle confirme l’achat : le tampon s’ajoute en direct sur la carte.</p>
              <Liste items={[N.modeComptoir ? "Mode comptoir : une tablette partagée, un code à 4 chiffres par employé, chaque tampon attribué à son auteur" : "Toute votre équipe au comptoir, chacun avec son accès", ...(N.modeComptoir ? ["La tablette du comptoir n’ouvre jamais votre espace gérant", "N’importe quelle tablette ou téléphone avec caméra (non fourni)"] : []), "Vos clients gardent les tampons de leur ancienne carte papier : vous les reprenez au comptoir en quelques secondes", "Protection contre le double tampon, annulation possible", "Saisie du code si l’appareil photo ne lit pas la carte"]} />
            </div>
            <div className="v-bloc-vis"><Capture src="/vitrine/tampon.webp" alt="Écran du scanner Cumul8 : tampon ajouté" w={600} h={677} /></div>
          </div>
          <div className="v-bloc inverse">
            <div>
              <h3>Le cadeau se débloque tout seul.</h3>
              <p>Quand la carte est pleine, le cadeau apparaît côté client et côté comptoir. Votre équipe le remet en un geste, et la carte repart pour un tour.</p>
              <Liste items={["Cadeau visible sur la carte du client", "Bouton « Remettre le cadeau » au comptoir", "Historique de chaque tampon et de chaque cadeau"]} />
            </div>
            <div className="v-bloc-vis"><Capture src="/vitrine/cadeau.webp" alt="Écran du scanner Cumul8 : cadeau débloqué" w={600} h={1022} /></div>
          </div>
        </div>
      </section>

      <section className="v-section v-pilier" id="faire-revenir">
        <div className="v-wrap">
          {tete("faire-revenir")}
          <div className="v-bloc">
            <div>
              <h3>Une offre, une nouveauté ? Dites-le.</h3>
              <p>Écrivez votre message, vérifiez l’aperçu, envoyez. Il arrive en notification chez les clients qui ont ajouté votre carte à Apple Wallet ou Google Wallet.</p>
              <Liste items={[N.groupes ? "À tous, ou à un groupe : nouveaux, réguliers, absents, proches du cadeau, cadeau à récupérer" : "140 caractères, aperçu avant envoi", "Une offre par jour et trois par semaine au maximum, pour ne pas lasser", ...(N.messagesProgrammes ? ["Programmez un message jusqu’à 30 jours à l’avance : il part le matin du jour choisi, vers 10 h"] : []), "Aucun coût par message"]} />
            </div>
            <div className="v-bloc-vis">
              <Telephone heure="11:30" label="Exemple de notification d’un commerce fictif">
                <Notif carte={pizza} texte="Ce soir seulement : la margherita à 8 €. À tout à l’heure ?" />
              </Telephone>
            </div>
          </div>
          <div className="v-bloc inverse">
            <div>
              <h3>Les rappels partent tout seuls.</h3>
              <p>Un cadeau gagné mais pas récupéré ? Un client qui ne passe plus ? Réglez le délai une fois, Cumul8 envoie le message au bon moment.</p>
              <Liste items={[...(N.bienvenue ? ["Bienvenue : le lendemain matin de l’ajout de la carte au Wallet, une seule fois"] : []), ...(N.plusQuUnTampon ? ["« Plus qu’un tampon » : juste après l’avant-dernier tampon (cartes de 3 tampons ou plus)"] : []), "Rappel du cadeau : activé par défaut, 7 jours après", "Relance des absents : après 30 jours, ou le délai de votre choix", "Un seul rappel par cadeau, une seule relance par absence"]} />
            </div>
            <div className="v-bloc-vis"><Capture src="/vitrine/messages.webp" alt="Réglages des messages automatiques dans Cumul8" w={820} h={362} large /></div>
          </div>
          {N.anniversaire && (
            <div className="v-bloc">
              <div>
                <h3>Pensez à leur anniversaire.</h3>
                <p>Vos clients peuvent indiquer leur prénom et leur date d’anniversaire, s’ils le souhaitent. Activez le message d’anniversaire : il annonce le cadeau que vous avez choisi.</p>
                <Liste items={["Désactivé par défaut : vous l’activez et choisissez le cadeau annoncé", "Prénom et date facultatifs, saisis par le client et supprimables à tout moment", "Jour et mois seulement, jamais l’année", "Ces informations restent privées : même vous ne les voyez pas"]} />
              </div>
              <div className="v-bloc-vis">
                <Telephone heure="10:00" label="Exemple de message d’anniversaire d’un commerce fictif">
                  <Notif carte={brunch} texte="Joyeux anniversaire Léa ! Un jus pressé vous attend chez nous cette semaine." />
                </Telephone>
              </div>
            </div>
          )}
          {N.proximite && (
            <div className="v-bloc">
              <div>
                <h3>Quand ils passent devant chez vous.</h3>
                <p>Indiquez l’adresse de votre établissement : la carte peut s’afficher sur l’écran verrouillé quand votre client passe devant.</p>
                <Liste items={["Une adresse par établissement", "Cumul8 ne connaît jamais la position de vos clients", "Le client doit avoir activé la localisation ; c’est son téléphone qui décide de l’afficher, rien n’est garanti", "Sur Android, Google choisit la distance et le texte affiché"]} />
              </div>
              <div className="v-bloc-vis">
                <Telephone heure="8:12" label="Exemple de carte affichée à proximité, commerce fictif">
                  <Notif carte={coffee} texte="Vous êtes juste à côté : votre café offert vous attend." />
                </Telephone>
              </div>
            </div>
          )}
          {N.avisGoogle && (
            <div className="v-bloc inverse">
              <div>
                <h3>Vos avis Google, à portée de main.</h3>
                <p>Ajoutez le lien de votre fiche Google : un bouton « Laisser un avis Google » apparaît sur la carte de vos clients après leur premier passage, et un lien au dos de leur carte Wallet.</p>
                <Liste items={["Un simple lien, sans jeu ni récompense, comme le demandent les règles de Google", "Tous vos clients le voient, satisfaits ou non"]} />
              </div>
              <div className="v-bloc-vis">
                <div className="v-avis"><span className="etoiles" aria-hidden="true">★★★★★</span><b>Laisser un avis Google</b><small>Sur la carte de fidélité de votre client</small></div>
              </div>
            </div>
          )}
          <p className="v-note" style={{ maxWidth: 760 }}>Les notifications concernent les cartes ajoutées à Apple Wallet ou Google Wallet. Leur affichage dépend des réglages du téléphone de chaque client. Une carte gardée dans le navigateur ne reçoit pas de notification.</p>
        </div>
      </section>

      <section className="v-section v-pilier" id="suivre">
        <div className="v-wrap">
          {tete("suivre")}
          <div className="v-bloc">
            <div>
              <h3>Voyez qui revient.</h3>
              <p>Cartes créées, premières visites, clients revenus un autre jour, tampons, cadeaux gagnés et utilisés, taux de deuxième visite à 30 jours. Sur la période de votre choix.</p>
              <Liste items={["Des chiffres observés, pas des estimations", ...(N.suiviRetours ? ["Après chaque message : combien de clients sont revenus dans les 7 jours"] : []), "Export CSV des cartes et des mouvements", "Gestion de l’équipe : invitations et accès révocables"]} />
            </div>
            <div className="v-bloc-vis"><Capture src="/vitrine/statistiques.webp" alt="Tableau de bord Cumul8" w={600} h={1022} /></div>
          </div>
          {(N.aujourdhui || N.espaceClients) && (
            <div className="v-bloc inverse">
              <div>
                <h3>{N.aujourdhui ? "Chaque jour, l’essentiel." : "Vos clients, par groupe."}</h3>
                <p>{N.aujourdhui ? "Le tableau « Aujourd’hui » compare vos passages du jour au même jour des semaines précédentes, et vous propose quoi faire ensuite." : "Retrouvez vos cartes rangées par groupe pour savoir à qui parler."}</p>
                <Liste items={[...(N.aujourdhui ? ["Actions conseillées : clients proches du cadeau, absents, cadeaux oubliés"] : []), ...(N.espaceClients ? ["Espace Clients : nouveaux, réguliers, absents, proches du cadeau, cadeau à récupérer", "Une fiche par carte : passages, tampons, cadeaux", "Le prénom s’affiche si le client l’a donné, jamais son anniversaire"] : [])]} />
              </div>
              <div className="v-bloc-vis">
                <div className="v-auj" role="img" aria-label="Illustration du tableau Aujourd’hui, chiffres fictifs">
                  <small>Aujourd’hui · exemple</small>
                  <b>23 passages</b>
                  <span className="hausse">+4 par rapport aux mardis précédents</span>
                  <ul>
                    <li><i>6</i> clients à un tampon du cadeau</li>
                    <li><i>12</i> clients absents depuis 30 jours</li>
                    <li><i>3</i> cadeaux pas encore récupérés</li>
                  </ul>
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      <section className="v-wrap">
        <div className="v-final">
          <div style={{ width: 260, margin: "0 auto 26px" }}>
            <Pass name={coffee.nom} color={coffee.bg} sector={coffee.icon} count={coffee.tampons} threshold={coffee.seuil} reward={coffee.cadeau} animate={false} design={designExemple(coffee)} />
          </div>
          <h2>À vous de <span className="accent">créer la vôtre.</span></h2>
          <p>{PRICES.trialDays} jours gratuits. Sans carte bancaire. Tout est inclus.</p>
          <div style={{ display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap" }}>
            <Link className="v-btn principal" href="/inscription" data-mesure="cta_essai">Créer ma carte gratuitement <span className="fl"><Ico n="fleche" size={16} /></span></Link>
            <Link className="v-btn secondaire" href="/tarifs">Voir le tarif</Link>
          </div>
        </div>
      </section>
    </>
  );
}
