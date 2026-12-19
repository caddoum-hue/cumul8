import Link from "next/link";
import { Logo, Mascotte } from "@/components/Logo";
import { Pass } from "@/components/Pass";

/**
 * Mise en page des pages de compte (inscription, connexion, mot de passe) : fond bleu de la marque,
 * carte centrée, et sur grand écran un panneau qui rappelle ce que le gérant obtient.
 */
export function AuthShell({
  etape, titre, sousTitre, encart, children, pied, panneau = true,
}: {
  etape?: string; titre: string; sousTitre?: React.ReactNode; encart?: React.ReactNode;
  children: React.ReactNode; pied?: React.ReactNode; panneau?: boolean;
}) {
  return (
    <div className="auth-fond">
      <header className="auth-tete">
        <Link href="/" aria-label="Cumul8, accueil"><Logo variant="clair" /></Link>
        <Link href="/" className="auth-retour">← Retour au site</Link>
      </header>
      <main className={`auth-grille${panneau ? "" : " seule"}`}>
        {panneau && (
          <aside className="auth-panneau" aria-hidden="true">
            <p className="auth-panneau-titre">La carte de fidélité qui fait revenir vos <em>habitués.</em></p>
            <ul>
              <li>Prête en quelques minutes, à vos couleurs</li>
              <li>Dans le téléphone de vos clients, sans appli</li>
              <li>Chaque tampon validé par votre équipe</li>
              <li>Rappel du cadeau et relance des absents</li>
            </ul>
            <div className="auth-pass">
              <Pass name="Café Moka" sector="cafe" color="#5B3A29" count={7} threshold={10} reward="Le 11e café offert" animate={false} />
              <Mascotte pose="salut" size={110} className="auth-mascotte" />
            </div>
          </aside>
        )}
        <section className="auth-carte">
          {etape && <p className="auth-etape">{etape}</p>}
          <h1>{titre}</h1>
          {sousTitre && <p className="auth-sous">{sousTitre}</p>}
          {encart && <div className="auth-encart">{encart}</div>}
          {children}
          {pied && <div className="auth-pied">{pied}</div>}
        </section>
      </main>
    </div>
  );
}
