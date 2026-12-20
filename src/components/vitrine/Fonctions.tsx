import Link from "next/link";
import { Pass } from "@/components/Pass";
import { StampIcon } from "@/components/StampIcon";
import { carteExemple, designExemple } from "@/lib/vitrine/cartes";
import { Ico } from "./Icones";
import { NOUVEAUTES } from "@/lib/vitrine/offre";

const mini = carteExemple("matcha");

// Les 8 fonctionnalités réellement disponibles dans Cumul8, chacune avec un petit visuel du produit.
export const FONCTIONS: { id: string; cat: string; titre: string; txt: string; ancre: string; vis: React.ReactNode }[] = [
  { id: "carte", cat: "Créer", titre: "Votre carte, à votre image", txt: "Logo, photo, couleurs, pictogramme des tampons.", ancre: "creer",
    vis: <div style={{ width: 210, transform: "translateY(26px)" }}><Pass name={mini.nom} color={mini.bg} sector={mini.icon} count={5} threshold={8} reward={mini.cadeau} animate={false} design={designExemple(mini)} /></div> },
  { id: "recompenses", cat: "Récompenser", titre: "Des récompenses qui motivent", txt: "Vous choisissez le nombre de tampons et le cadeau.", ancre: "recompenser",
    vis: <div className="mv-progres"><div className="l"><span>6 / 8 tampons</span><span>Cadeau</span></div><div className="barre"><i /></div></div> },
  { id: "wallet", cat: "Créer", titre: "Apple Wallet et Google Wallet", txt: "La carte se range dans le téléphone, sans appli.", ancre: "creer",
    vis: <div className="mv-pile"><span className="mv-pill">Ajouter à Apple Wallet</span><span className="mv-pill g">Ajouter à Google Wallet</span></div> },
  { id: "notifications", cat: "Faire revenir", titre: "Messages à vos clients", txt: NOUVEAUTES.groupes ? "À tous, ou à un groupe : nouveaux, réguliers, absents…" : "Une offre, une nouveauté, un horaire : sur leur écran.", ancre: "faire-revenir",
    vis: <div className="mv-bulle"><i /><span><b>Grain d’Or</b><br />Aujourd’hui, un cookie offert avec votre latte.</span></div> },
  { id: "relances", cat: "Faire revenir", titre: "Relances automatiques", txt: NOUVEAUTES.bienvenue ? "Bienvenue, cadeau oublié, client absent : ça part tout seul." : "Cadeau oublié, client absent : le rappel part tout seul.", ancre: "faire-revenir",
    vis: <div className="mv-bascule">{NOUVEAUTES.bienvenue && <div>Bienvenue<em /></div>}<div>Rappel du cadeau<em /></div><div>Relance après 30 jours<em /></div></div> },
  { id: "affiche", cat: "Créer", titre: NOUVEAUTES.kitDiffusion ? "QR code et kit à imprimer" : "QR code et affiche", txt: NOUVEAUTES.kitDiffusion ? "Affiches A5, A4, A6, chevalet et visuels pour vos réseaux." : "Une affiche A5 prête à imprimer pour le comptoir.", ancre: "creer",
    vis: <div className="v-mini-affiche" style={{ width: 104, padding: "10px 9px" }}><small>Carte de fidélité</small><b style={{ fontSize: ".78rem" }}>Midori</b><div style={{ display: "grid", placeItems: "center", height: 70, borderRadius: 8, background: "#EEF2FA", color: "#0B1B3F" }}><StampIcon kind="the" size={30} /></div><p>Scannez, c’est votre carte.</p></div> },
  { id: "scanner", cat: "Récompenser", titre: "Scanner au comptoir", txt: NOUVEAUTES.modeComptoir ? "Un téléphone ou une tablette partagée, un code par employé." : "Le téléphone de votre équipe suffit. Un scan, un tampon.", ancre: "recompenser",
    vis: <div className="mv-viseur"><span style={{ color: "#60A5FA" }}><StampIcon kind="cafe" size={40} /></span><span className="mv-toast">+1 tampon</span></div> },
  { id: "tableau", cat: "Suivre", titre: "Tableau de bord", txt: NOUVEAUTES.aujourdhui ? "Votre journée, vos groupes de clients, l’effet de vos messages." : NOUVEAUTES.suiviRetours ? "Retours, cadeaux, effet de vos messages : l’essentiel, sans jargon." : "Cartes créées, retours, cadeaux : l’essentiel, sans jargon.", ancre: "suivre",
    vis: <div className="mv-barres" aria-hidden="true">{[34, 52, 40, 66, 58, 80].map((h, i) => <i key={i} style={{ height: `${h}%` }} />)}</div> },
];

export function GrilleFonctions() {
  return (
    <div className="v-fonctions">
      {FONCTIONS.map((f) => (
        <Link key={f.id} href={`/fonctionnalites#${f.ancre}`} className="v-fonction">
          <div className="vis" aria-hidden="true">{f.vis}</div>
          <div className="txt">
            <span>{f.cat}</span>
            <h3>{f.titre}</h3>
            <p>{f.txt}</p>
          </div>
          <span className="plus" aria-hidden="true"><Ico n="fleche" size={16} /></span>
        </Link>
      ))}
    </div>
  );
}

