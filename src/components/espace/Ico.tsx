// Pictogrammes au trait de l'espace commerçant (24 × 24, couleur héritée). Une seule famille, aucun emoji.
const P = {
  accueil: <><path d="M4 11.2 12 4l8 7.2" /><path d="M6 9.8V19a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1V9.8" /><path d="M10 20v-5.5h4V20" /></>,
  scanner: <><path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2" /><path d="M7.5 12h9" /></>,
  carte: <><rect x="3" y="5.5" width="18" height="13" rx="2.5" /><circle cx="8" cy="12" r="1.4" /><circle cx="12" cy="12" r="1.4" /><path d="M16.2 10.6h.01M16.2 13.4h.01" /><path d="M15 12h2.6" /></>,
  clients: <><circle cx="9" cy="8.5" r="3.5" /><path d="M3 19.5c.5-3.4 3-5.2 6-5.2s5.5 1.8 6 5.2" /><path d="M15.5 5.3a3.5 3.5 0 0 1 0 6.4M17.8 14.7c1.8.7 2.9 2.3 3.2 4.8" /></>,
  cadeau: <><rect x="4" y="11" width="16" height="9" rx="1.5" /><path d="M3 7.5h18V11H3zM12 7.5V20" /><path d="M12 7.5C10.5 4 6.5 3.6 7 6c.3 1.4 2.6 1.5 5 1.5ZM12 7.5C13.5 4 17.5 3.6 17 6c-.3 1.4-2.6 1.5-5 1.5Z" /></>,
  campagnes: <><path d="M4 10v4a1 1 0 0 0 1 1h2.5L15 19V5L7.5 9H5a1 1 0 0 0-1 1Z" /><path d="M18 9.5a4 4 0 0 1 0 5" /><path d="M8 15l1 4.5h2" /></>,
  stats: <><path d="M4 4v15a1 1 0 0 0 1 1h15" /><path d="M8.5 16v-4M13 16V8M17.5 16v-6" /></>,
  affiche: <><rect x="4" y="4" width="6" height="6" rx="1" /><rect x="14" y="4" width="6" height="6" rx="1" /><rect x="4" y="14" width="6" height="6" rx="1" /><path d="M14 14h2.5v2.5M20 14v.01M20 17.5V20h-3M14 19.5v.5" /></>,
  equipe: <><circle cx="12" cy="8" r="3.5" /><path d="M5.5 20c.5-3.8 3.2-5.8 6.5-5.8s6 2 6.5 5.8" /></>,
  abonnement: <><path d="M7 4h10l4 5.5L12 20 3 9.5 7 4Z" /><path d="M3 9.5h18M9.5 9.5 12 20l2.5-10.5L12 4 9.5 9.5Z" /></>,
  reglages: <><path d="M4 7h9M17 7h3M4 17h3M11 17h9" /><circle cx="15" cy="7" r="2" /><circle cx="9" cy="17" r="2" /></>,
  aide: <><circle cx="12" cy="12" r="8.5" /><path d="M9.7 9.5a2.4 2.4 0 0 1 4.7.7c0 1.6-2.4 1.9-2.4 3.6M12 16.7v.01" /></>,
  plus: <><path d="M5 7h14M5 12h14M5 17h14" /></>,
  fermer: <path d="M6 6l12 12M18 6 6 18" />,
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  fleche: <path d="M5 12h14M13 6l6 6-6 6" />,
  chevron: <path d="m9 6 6 6-6 6" />,
  externe: <><path d="M14 5h5v5M19 5l-8 8" /><path d="M17 14v4a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1h4" /></>,
  retour: <><path d="M4.5 11a7.5 7.5 0 1 1 1.7 5.5" /><path d="M4 5.5V11h5.5" /></>,
  tampon: <><circle cx="12" cy="12" r="8.5" /><path d="m8.5 12.3 2.5 2.5 4.7-5" /></>,
  sortie: <><path d="M10 5H6a1 1 0 0 0-1 1v12a1 1 0 0 0 1 1h4" /><path d="M10 12h10M16 8l4 4-4 4" /></>,
  boutique: <><path d="M5 10v9a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-9" /><path d="M4.5 4.5h15L21 9a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0l1.5-4.5Z" /></>,
  bouclier: <><path d="M12 3.5 5 6v5.5c0 4.3 2.9 7.3 7 9 4.1-1.7 7-4.7 7-9V6l-7-2.5Z" /><path d="m9 12 2.2 2.2L15.2 10" /></>,
  calendrier: <><rect x="4" y="5.5" width="16" height="14.5" rx="2" /><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4" /></>,
  telecharger: <><path d="M12 4v11M7.5 11l4.5 4.5L16.5 11" /><path d="M5 19.5h14" /></>,
  imprimer: <><path d="M7 9V4h10v5" /><path d="M7 17H5a1 1 0 0 1-1-1v-6a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1h-2" /><path d="M7 14h10v6H7z" /></>,
  lieu: <><path d="M12 20.5s6.5-5.6 6.5-10.5a6.5 6.5 0 0 0-13 0c0 4.9 6.5 10.5 6.5 10.5Z" /><circle cx="12" cy="10" r="2.3" /></>,
  etoile: <path d="m12 4 2.4 5 5.6.7-4.1 3.8 1.1 5.5-5-2.7L7 19l1.1-5.5L4 9.7 9.6 9 12 4Z" />,
  eclair: <path d="M13 3.5 5.5 13.5H11L10 20.5l8-10.5h-5.5l.5-6.5Z" />,
  crayon: <><path d="M5 19l.8-3.8L15.5 5.5a1.8 1.8 0 0 1 2.6 0l.4.4a1.8 1.8 0 0 1 0 2.6L8.8 18.2 5 19Z" /><path d="m14 7 3 3" /></>,
  tablette: <><rect x="5" y="3.5" width="14" height="17" rx="2" /><path d="M11 17.5h2" /></>,
  email: <><rect x="3.5" y="5.5" width="17" height="13" rx="2" /><path d="m4.5 7.5 7.5 5.5 7.5-5.5" /></>,
} as const;
export type NomIco = keyof typeof P;

export function Ico({ n, size = 20, stroke = 1.75 }: { n: NomIco; size?: number; stroke?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {P[n]}
    </svg>
  );
}
