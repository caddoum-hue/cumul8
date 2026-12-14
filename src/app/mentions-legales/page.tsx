import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, V } from "@/components/Legal";
import { EDITEUR, TVA_MENTION } from "@/lib/legal";

export const metadata: Metadata = {
  title: "Mentions légales",
  description: "Éditeur, hébergeur et informations légales du site Cumul8.",
  alternates: { canonical: "/mentions-legales" },
};

export default function Page() {
  return (
    <LegalPage titre="Mentions légales">
      <h2>Éditeur du site</h2>
      <p>Le site {EDITEUR.site} et le service Cumul8 sont édités par :</p>
      <ul>
        <li><strong><V k="nom" /></strong>, {EDITEUR.statut.toLowerCase()}, nom commercial {EDITEUR.enseigne}</li>
        <li>SIREN : <V k="siren" /> · SIRET : <V k="siret" /></li>
        <li><V k="immatriculation" /></li>
        <li>Adresse : <V k="adresse" /></li>
        <li>Téléphone : <V k="telephone" /></li>
        <li>Email : <a href={`mailto:${EDITEUR.email}`}>{EDITEUR.email}</a></li>
        <li>{TVA_MENTION}</li>
      </ul>
      <p>Directeur de la publication : <V k="nom" />.</p>

      <h2>Hébergement</h2>
      <ul>
        <li>Site et application : Vercel Inc., 440 N Barranca Ave #4133, Covina, CA 91723, États-Unis, vercel.com.</li>
        <li>Base de données : Supabase, sur des serveurs situés à Paris (France, région UE), supabase.com.</li>
      </ul>

      <h2>Propriété intellectuelle</h2>
      <p>La marque Cumul8, son logo, sa mascotte, les textes, visuels et le code du site sont protégés. Toute reproduction ou réutilisation sans autorisation écrite est interdite.</p>

      <h2>Données personnelles et cookies</h2>
      <p>Voir la <Link href="/confidentialite">politique de confidentialité</Link>. Le site n’utilise aucun cookie publicitaire ni de mesure d’audience.</p>

      <h2>Conditions de vente</h2>
      <p>Voir les <Link href="/cgv">conditions générales de vente</Link>.</p>
    </LegalPage>
  );
}
