// Pictogrammes de tampons (traits 24×24, couleur héritée). Le gérant choisit le sien dans « Personnaliser ma carte ».
// Utilisés aussi pour dessiner les tampons des cartes Apple et Google Wallet (next/og) : SVG simples uniquement.
const PATHS: Record<string, React.ReactNode> = {
  cafe: (<><path d="M4 9h12v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V9Z" /><path d="M16 10h1.5a2.5 2.5 0 0 1 0 5H16" /><path d="M8 3.5c-.6.8-.6 1.7 0 2.5M12 3.5c-.6.8-.6 1.7 0 2.5" /></>),
  the: (<><path d="M5 10h11v4a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5v-4Z" /><path d="M16 11h1a2.5 2.5 0 0 1 0 5h-1" /><path d="M10 10V6.5M10 6.5l-2 1.2v2" /><path d="M4 21h14" /></>),
  snack: (<><path d="M4 11a8 6 0 0 1 16 0H4Z" /><path d="M3.5 14h17" /><path d="M5 17h14a1 1 0 0 1-1 2H6a1 1 0 0 1-1-2Z" /></>),
  pizza: (<><path d="M12 21 3.5 6.5a15 15 0 0 1 17 0L12 21Z" /><path d="M5.2 9.3a12 12 0 0 1 13.6 0" /><circle cx="10" cy="12" r="1.1" /><circle cx="14" cy="11.5" r="1.1" /><circle cx="12" cy="15.5" r="1.1" /></>),
  boulangerie: (<><path d="M5 16c-1.5-1-2-3-1-5 1.5-3 5-5 8-5s6.5 2 8 5c1 2 .5 4-1 5" /><path d="M5 16c2 1.5 4.5 2 7 2s5-.5 7-2" /><path d="M9 7.5l1.5 9M15 7.5l-1.5 9" /></>),
  cupcake: (<><path d="M6 12h12l-1.5 8h-9L6 12Z" /><path d="M5 12a3 3 0 0 1 1.5-5.5 5.5 5.5 0 0 1 11 0A3 3 0 0 1 19 12" /><path d="M10 12l.5 8M14 12l-.5 8" /></>),
  glace: (<><path d="M7.5 11 12 21l4.5-10" /><path d="M7 11a5 5 0 1 1 10 0Z" /><path d="M9.5 15h5" /></>),
  restaurant: (<><path d="M7 3v8M4.5 3v5a2.5 2.5 0 0 0 5 0V3M7 11v10" /><path d="M17 21V3c-2 1.5-3 4-3 7v3h3" /></>),
  barber: (<><circle cx="6" cy="17" r="3" /><circle cx="18" cy="17" r="3" /><path d="M8.2 15 17 4M15.8 15 7 4" /></>),
  fleur: (<><path d="M7 4.5c0 4 2 6.5 5 6.5s5-2.5 5-6.5l-2.5 2L12 3.5 9.5 6.5 7 4.5Z" /><path d="M12 11v10M12 18c-2.5-2.5-5-2.5-6-2 1 2.5 3.5 3 6 2ZM12 16c2.5-2.5 5-2.5 6-2-1 2.5-3.5 3-6 2Z" /></>),
  coeur: (<path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.4 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10Z" />),
  couronne: (<><path d="M4 17 3 7.5l5 4 4-6.5 4 6.5 5-4-1 9.5H4Z" /><path d="M4 20h16" /></>),
  patte: (<><circle cx="7" cy="10" r="1.8" /><circle cx="10.5" cy="6.5" r="1.8" /><circle cx="14.5" cy="6.5" r="1.8" /><circle cx="18" cy="10" r="1.8" /><path d="M12 12c-3 0-5.5 3.5-5.5 5.5 0 1.5 1.5 2 3 1.6 1-.3 1.6-.6 2.5-.6s1.5.3 2.5.6c1.5.4 3-.1 3-1.6 0-2-2.5-5.5-5.5-5.5Z" /></>),
  autre: (<path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.9L12 3.5Z" />),
  // Pictogrammes des cartes d'exemple du site vitrine (pas proposés dans « Personnaliser ma carte »).
  vernis: (<><rect x="7.5" y="11" width="9" height="10" rx="2" /><path d="M9.5 11V8h5v3" /><path d="M10.5 8V3.5h3V8" /></>),
  goutte: (<><path d="M12 3.5s-6 6.6-6 10.9a6 6 0 0 0 12 0C18 10.1 12 3.5 12 3.5Z" /><path d="M9.2 14.5a2.9 2.9 0 0 0 2.8 2.8" /></>),
  oeuf: (<><circle cx="12" cy="12" r="8.5" /><circle cx="12" cy="12" r="3.2" /></>),
  cadeau: (<><rect x="3.5" y="9" width="17" height="11" rx="1.5" /><path d="M2.5 6.5h19V9h-19zM12 6.5V20" /><path d="M12 6.5C10 3 6.5 3.5 7.5 5.5c.5 1 2.5 1 4.5 1ZM12 6.5c2-3.5 5.5-3 4.5-1-.5 1-2.5 1-4.5 1Z" /></>),
};

/** Pictogrammes proposés au gérant, dans l'ordre d'affichage. */
export const STAMP_ICONS: { id: string; label: string }[] = [
  { id: "cafe", label: "Café" }, { id: "the", label: "Thé" }, { id: "snack", label: "Burger" }, { id: "pizza", label: "Pizza" },
  { id: "boulangerie", label: "Viennoiserie" }, { id: "cupcake", label: "Pâtisserie" }, { id: "glace", label: "Glace" },
  { id: "restaurant", label: "Couverts" }, { id: "barber", label: "Ciseaux" }, { id: "fleur", label: "Fleur" },
  { id: "coeur", label: "Cœur" }, { id: "couronne", label: "Couronne" }, { id: "patte", label: "Patte" }, { id: "autre", label: "Étoile" },
];

export function StampIcon({ kind, size = 22, color = "currentColor", strokeWidth = 1.8 }: { kind: string; size?: number; color?: string; strokeWidth?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth}
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {PATHS[kind] ?? PATHS.autre}
    </svg>
  );
}
