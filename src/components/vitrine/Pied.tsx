import Link from "next/link";
import Image from "next/image";
import { EDITEUR } from "@/lib/legal";
import { RESEAUX } from "@/lib/reseaux";
import { LIENS_METIER } from "@/lib/pages-metier";

export function Pied() {
  return (
    <footer className="v-pied">
      <div className="v-wrap">
        <div className="v-pied-grille">
          <div>
            <Image className="logo" src="/marque/logo-clair.png" alt="Cumul8" width={140} height={30} />
            <p>La carte de fidélité digitale des commerces indépendants. Conçue à Toulouse, pour toute la France.</p>
          </div>
          <div>
            <h4>Produit</h4>
            <ul>
              <li><Link href="/fonctionnalites">Fonctionnalités</Link></li>
              <li><Link href="/guide">Guide</Link></li>
              <li><Link href="/tarifs">Tarifs</Link></li>
              <li><Link href="/conseils">Conseils</Link></li>
              <li><Link href="/demo">Démonstration</Link></li>
            </ul>
          </div>
          <div>
            <h4>Par commerce</h4>
            <ul>
              {LIENS_METIER.map((l) => <li key={l.href}><Link href={l.href}>{l.nom}</Link></li>)}
              <li><Link href="/toulouse">Toulouse</Link></li>
            </ul>
          </div>
          <div>
            <h4>Nous suivre</h4>
            <ul>
              <li><Link href="/contact">Contact</Link></li>
              {RESEAUX.map((r) => <li key={r.nom}><a href={r.url} target="_blank" rel="noopener noreferrer">{r.nom}</a></li>)}
              <li><a href={`mailto:${EDITEUR.email}`}>{EDITEUR.email}</a></li>
            </ul>
          </div>
          <div>
            <h4>Légal</h4>
            <ul>
              <li><Link href="/mentions-legales">Mentions légales</Link></li>
              <li><Link href="/cgv">CGV</Link></li>
              <li><Link href="/confidentialite">Confidentialité</Link></li>
            </ul>
          </div>
        </div>
        <div className="v-pied-bas">
          <span>© {new Date().getFullYear()} Cumul8</span>
          <span>Les commerces présentés sur ce site sont des exemples fictifs.</span>
        </div>
      </div>
    </footer>
  );
}
