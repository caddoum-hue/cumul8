"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

export type Onglet = { href: string; label: string; exact?: boolean; aussi?: string[] };

/** Onglets de navigation d'un espace, avec l'onglet de la page courante mis en avant. */
export function Onglets({ items, label }: { items: Onglet[]; label: string }) {
  const path = usePathname() ?? "";
  const actif = (o: Onglet) =>
    o.exact ? path === o.href || (o.aussi ?? []).some((a) => path.startsWith(a)) : path === o.href || path.startsWith(o.href + "/");
  return (
    <nav className="espace-onglets" aria-label={label}>
      {items.map((o) => (
        <Link key={o.href} href={o.href} aria-current={actif(o) ? "page" : undefined}>{o.label}</Link>
      ))}
    </nav>
  );
}

/** Onglets d'un établissement (vue d'ensemble, carte, affiche, scanner), visibles sous /manager/[id]. */
export function OngletsEtablissement() {
  const path = usePathname() ?? "";
  const m = path.match(/^\/manager\/([0-9a-f-]{36})/);
  if (!m) return null;
  const base = `/manager/${m[1]}`;
  return (
    <Onglets label="Mon établissement" items={[
      { href: base, label: "Accueil", exact: true },
      { href: `${base}/clients`, label: "Clients" },
      { href: `${base}/carte`, label: "Ma carte" },
      { href: `${base}/affiche`, label: "Affiches" },
      { href: `${base}/scan`, label: "Scanner" },
    ]} />
  );
}
