"use client";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Ico } from "./Icones";

const LIENS = [
  { href: "/fonctionnalites", label: "Fonctionnalités" },
  { href: "/guide", label: "Guide" },
  { href: "/tarifs", label: "Tarifs" },
];

export function Entete() {
  const chemin = usePathname();
  const [ouvert, setOuvert] = useState(false);
  useEffect(() => { setOuvert(false); }, [chemin]);
  useEffect(() => {
    if (!ouvert) return;
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOuvert(false); };
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [ouvert]);
  const courant = (href: string) => (chemin === href ? "page" : undefined);
  return (
    <header className="v-entete">
      <div className="v-wrap">
        <div className="v-entete-in">
          <Link href="/" aria-label="Cumul8, accueil" style={{ display: "inline-flex" }}>
            <Image className="logo" src="/marque/logo-clair.png" alt="Cumul8" width={149} height={32} priority />
          </Link>
          <nav className="v-nav" aria-label="Navigation principale">
            {LIENS.map((l) => <Link key={l.href} href={l.href} aria-current={courant(l.href)}>{l.label}</Link>)}
          </nav>
          <div className="v-entete-actions">
            <Link className="connexion" href="/connexion">Se connecter</Link>
            <Link className="v-btn principal petit" href="/inscription" data-mesure="cta_essai">Créer ma carte</Link>
            <button type="button" className="v-burger" aria-expanded={ouvert} aria-controls="menu-mobile" aria-label={ouvert ? "Fermer le menu" : "Ouvrir le menu"}
              onClick={() => setOuvert((o) => !o)}>
              <Ico n={ouvert ? "fermer" : "menu"} size={22} />
            </button>
          </div>
        </div>
        <nav id="menu-mobile" className="v-menu-mobile" hidden={!ouvert} aria-label="Menu">
          <Link href="/" aria-current={courant("/")}>Accueil</Link>
          {LIENS.map((l) => <Link key={l.href} href={l.href} aria-current={courant(l.href)}>{l.label}</Link>)}
          <Link href="/demo" aria-current={courant("/demo")}>Démo</Link>
          <Link href="/contact" aria-current={courant("/contact")}>Contact</Link>
          <Link href="/connexion">Se connecter</Link>
          <Link className="v-btn principal" href="/inscription" data-mesure="cta_essai">Créer ma carte gratuitement</Link>
        </nav>
      </div>
    </header>
  );
}
