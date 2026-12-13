/** Couleur de texte lisible (blanc ou espresso) sur une couleur de marque choisie par le commerçant. */
export function textOn(hex: string): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return "#fff";
  const n = parseInt(m[1], 16);
  const lin = (c: number) => { const v = c / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  const L = 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255);
  // Contraste avec le blanc contre contraste avec l'espresso (#1C1512, L ≈ 0,009).
  return (1.05 / (L + 0.05)) >= ((L + 0.05) / 0.059) ? "#fff" : "#1C1512";
}

/** Variables CSS pour teinter un écran aux couleurs de l'établissement. */
export function brandVars(hex: string): React.CSSProperties {
  return { ["--marque" as string]: hex, ["--sur-marque" as string]: textOn(hex) } as React.CSSProperties;
}
