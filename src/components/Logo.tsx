// Logo Cumul8 : un « 8 » formé de deux tampons empilés. Version vectorielle (public/marque/cumul8-symbole.svg).
export function LogoMark({ title }: { title?: string }) {
  return (
    <svg viewBox="0 0 40 40" role={title ? "img" : undefined} aria-hidden={title ? undefined : true} aria-label={title}>
      <rect width="40" height="40" rx="11" fill="#1C1512" />
      <circle cx="20" cy="13.4" r="6.1" fill="none" stroke="#FF5B2E" strokeWidth="4" />
      <circle cx="20" cy="26.6" r="6.6" fill="#FF5B2E" />
      <path d="M16.9 26.7l2.2 2.2 4.2-4.4" fill="none" stroke="#1C1512" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Logo({ size }: { size?: "sm" }) {
  return (
    <span className={`logo${size ? ` ${size}` : ""}`} aria-label="Cumul8">
      <LogoMark />
      <span aria-hidden="true">cumul<span className="huit">8</span></span>
    </span>
  );
}
