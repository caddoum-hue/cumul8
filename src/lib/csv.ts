// CSV protégé contre l'interprétation de formules (Excel, LibreOffice, Sheets).
const DANGEROUS = /^[=+\-@\t\r]/;

export function csvCell(value: unknown): string {
  let s = value === null || value === undefined ? "" : String(value);
  if (DANGEROUS.test(s)) s = `'${s}`;
  if (/[";\n\r,]/.test(s)) s = `"${s.replaceAll('"', '""')}"`;
  return s;
}

/** Séparateur « ; » et BOM UTF-8 pour une ouverture correcte dans Excel en français. */
export function toCsv(header: string[], rows: unknown[][]): string {
  return "﻿" + [header, ...rows].map((r) => r.map(csvCell).join(";")).join("\r\n") + "\r\n";
}
