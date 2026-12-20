// Pictogrammes au trait du site vitrine (24×24, couleur héritée). Aucun emoji utilisé comme icône.
const P: Record<string, React.ReactNode> = {
  check: <path d="M20 6 9 17l-5-5" />,
  fleche: <><path d="M5 12h14" /><path d="m13 6 6 6-6 6" /></>,
  gauche: <path d="m15 18-6-6 6-6" />,
  droite: <path d="m9 18 6-6-6-6" />,
  menu: <><path d="M4 7h16" /><path d="M4 12h16" /><path d="M4 17h16" /></>,
  fermer: <><path d="M6 6l12 12" /><path d="M18 6 6 18" /></>,
  info: <><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8h.01" /></>,
  cadeau: <><rect x="3.5" y="9" width="17" height="11" rx="1.5" /><path d="M2.5 6.5h19V9h-19zM12 6.5V20" /><path d="M12 6.5C10 3 6.5 3.5 7.5 5.5c.5 1 2.5 1 4.5 1ZM12 6.5c2-3.5 5.5-3 4.5-1-.5 1-2.5 1-4.5 1Z" /></>,
};

export function Ico({ n, size = 18, stroke = 2 }: { n: keyof typeof P | string; size?: number; stroke?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {P[n] ?? P.check}
    </svg>
  );
}
