import Link from "next/link";
import { Mascotte } from "@/components/Logo";
import { Ico } from "@/components/espace/Ico";
import { Entete } from "@/components/espace/ui";
import { exigerGerant } from "../espace";

const FAQ = (b: string): [string, React.ReactNode][] => [
  ["Le scan ne marche pas, que faire ?", <>Demandez au client de toucher « Afficher un code » sur sa carte, puis tapez les 6 chiffres dans le <Link href={`${b}/scan`}>scanner</Link>. Si la caméra est refusée, autorisez-la dans les réglages du navigateur.</>],
  ["Mes clients ont déjà une carte papier entamée", <>Rien n’est perdu : après le scan de sa carte Cumul8, touchez « Reprendre sa carte papier » et choisissez le nombre de tampons. C’est possible une fois par client. Quand tout le monde est passé, masquez ce bouton dans <Link href={`${b}/parametres#carte-papier`}>Paramètres</Link>.</>],
  ["J’ai donné un tampon par erreur", <>Ouvrez <Link href={`${b}/statistiques#mouvements`}>Statistiques, « Derniers mouvements »</Link>, puis touchez « Annuler » à côté du tampon.</>],
  ["Comment un client récupère-t-il sa carte sur un nouveau téléphone ?", "Avec le code de récupération affiché sur sa carte : il scanne votre affiche, puis touche « J’ai déjà une carte et un code de récupération ». Ses tampons sont conservés."],
  ["Pourquoi certains clients ne reçoivent-ils pas mes messages ?", "Seules les cartes ajoutées à Apple Wallet ou Google Wallet peuvent recevoir une notification. Proposez-le au client juste après son inscription."],
  ["Puis-je changer la récompense ou le nombre de tampons ?", <>La récompense, oui, à tout moment, dans <Link href={`${b}/carte`}>Ma carte</Link>. Le nombre de tampons est bloqué dès le premier tampon donné, pour ne léser aucun client.</>],
  ["Que se passe-t-il à la fin de l’essai ?", <>Sans abonnement, les nouveaux tampons, les nouvelles inscriptions et les messages sont en pause. Les récompenses déjà gagnées restent valables et vos données sont conservées. Tout est expliqué dans <Link href={`${b}/abonnement`}>Abonnement</Link>.</>],
];

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await exigerGerant(id);
  return (
    <>
      <Entete titre="Aide et guides" sous="Les réponses aux questions les plus fréquentes, et deux guides pas à pas." />
      <div className="g-guides">
        <Link href="/guide" target="_blank" className="card"><span className="g-pic"><Ico n="externe" /></span><b>Le guide en ligne</b><span className="muted small">Toutes les étapes, en images.</span></Link>
        <a href="/guide-de-demarrage-cumul8.pdf" target="_blank" className="card"><span className="g-pic"><Ico n="telecharger" /></span><b>Le guide de démarrage</b><span className="muted small">En PDF, à garder près de la caisse.</span></a>
        <a href="mailto:contact@getcumul8.com" className="card"><span className="g-pic"><Ico n="email" /></span><b>Nous écrire</b><span className="muted small">contact@getcumul8.com</span></a>
      </div>
      <section className="card g-faq">
        <div className="g-titre-l"><h2>Questions fréquentes</h2><Mascotte pose="salut" size={64} /></div>
        {FAQ(`/manager/${id}`).map(([q, r]) => <details key={q}><summary>{q}<Ico n="chevron" size={18} /></summary><div className="muted">{r}</div></details>)}
      </section>
    </>
  );
}
