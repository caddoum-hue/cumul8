// Pictogrammes de tampons par métier (traits 24×24, couleur héritée).
const PATHS: Record<string, React.ReactNode> = {
  cafe: (<><path d="M4 9h12v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V9Z" /><path d="M16 10h1.5a2.5 2.5 0 0 1 0 5H16" /><path d="M8 3.5c-.6.8-.6 1.7 0 2.5M12 3.5c-.6.8-.6 1.7 0 2.5" /></>),
  snack: (<><path d="M4 11a8 6 0 0 1 16 0H4Z" /><path d="M3.5 14h17" /><path d="M5 17h14a1 1 0 0 1-1 2H6a1 1 0 0 1-1-2Z" /></>),
  boulangerie: (<><path d="M5 16c-1.5-1-2-3-1-5 1.5-3 5-5 8-5s6.5 2 8 5c1 2 .5 4-1 5" /><path d="M5 16c2 1.5 4.5 2 7 2s5-.5 7-2" /><path d="M9 7.5l1.5 9M15 7.5l-1.5 9" /></>),
  barber: (<><circle cx="6" cy="17" r="3" /><circle cx="18" cy="17" r="3" /><path d="M8.2 15 17 4M15.8 15 7 4" /></>),
  restaurant: (<><path d="M7 3v8M4.5 3v5a2.5 2.5 0 0 0 5 0V3M7 11v10" /><path d="M17 21V3c-2 1.5-3 4-3 7v3h3" /></>),
  autre: (<path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.9L12 3.5Z" />),
  cadeau: (<><rect x="3.5" y="9" width="17" height="11" rx="1.5" /><path d="M2.5 6.5h19V9h-19zM12 6.5V20" /><path d="M12 6.5C10 3 6.5 3.5 7.5 5.5c.5 1 2.5 1 4.5 1ZM12 6.5c2-3.5 5.5-3 4.5-1-.5 1-2.5 1-4.5 1Z" /></>),
};

export function StampIcon({ kind, size = 22 }: { kind: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {PATHS[kind] ?? PATHS.autre}
    </svg>
  );
}
