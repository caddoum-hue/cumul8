import { NextResponse } from "next/server";
import { toCsv } from "@/lib/csv";
import { EXPORT_HEADER } from "@/lib/crm";

// Modèle d'import : en-tête + une ligne d'exemple fictive à supprimer.
export function GET() {
  const example: Record<string, string> = {
    nom_commerce: "Exemple Café (fictif)", secteur: "coffee_shop", ville: "Toulouse", quartier: "Carmes", adresse: "1 rue Exemple",
    code_postal: "31000", source_nom: "Site officiel", source_url: "https://exemple.invalid", date_verification: "2026-12-16",
    potentiel: "B", justification_potentiel: "Clientèle d'habitués, carte papier visible", tournee: "T01", canal_acquisition: "terrain",
    statut: "a_qualifier", notes: "Ligne d'exemple à supprimer", opposition_prospection: "non",
  };
  return new NextResponse(toCsv(EXPORT_HEADER, [EXPORT_HEADER.map((h) => example[h] ?? "")]), {
    headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": 'attachment; filename="modele-import-cumul8.csv"' },
  });
}
