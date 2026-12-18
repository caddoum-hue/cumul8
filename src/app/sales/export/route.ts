import { NextResponse, type NextRequest } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";
import { toCsv } from "@/lib/csv";
import { EXPORT_HEADER, IMPORT_COLUMNS } from "@/lib/crm";
import { PROSPECT_COLUMNS } from "../access";
import { applyFilters, readFilters } from "../filters";

// Export au format d'import (aller-retour possible). Mêmes droits que l'écran : RLS + filtres.
export async function GET(request: NextRequest) {
  const sb = await supabaseServer();
  const { data: auth } = await sb.auth.getUser();
  if (!auth.user) return new NextResponse("Non connecté", { status: 401 });
  const { data: access } = await sb.rpc("my_platform_access");
  if (!access?.sales && !access?.admin) return new NextResponse("Accès refusé", { status: 403 });
  const f = readFilters(Object.fromEntries(request.nextUrl.searchParams));
  const { data } = await applyFilters(sb.from("prospects").select(PROSPECT_COLUMNS), f, auth.user.id, Boolean(access?.admin)).order("business_name").limit(5000);
  const rows = ((data ?? []) as Record<string, unknown>[]).map((p) => EXPORT_HEADER.map((h) => {
    const field = IMPORT_COLUMNS[h];
    if (h === "opposition_prospection") return p.opposed_at || p.do_not_contact ? "oui" : "non";
    if (h === "test") return p.is_test ? "oui" : "non";
    if (h === "derniere_interaction") return p.last_interaction_at ? String(p.last_interaction_at).slice(0, 10) : "";
    if (h === "commercial") return "";
    return field ? (p[field] ?? "") : "";
  }));
  const day = new Date().toISOString().slice(0, 10);
  return new NextResponse(toCsv(EXPORT_HEADER, rows), {
    headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="prospects-cumul8-${day}.csv"`, "cache-control": "no-store" },
  });
}
