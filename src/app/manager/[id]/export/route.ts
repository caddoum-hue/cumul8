import { NextResponse, type NextRequest } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";
import { toCsv } from "@/lib/csv";
import { telExport } from "@/lib/telephone";

type Contact = { first_name: string | null; email: string | null; phone: string | null; optin: boolean };

const paris = (d: string | null) => (d ? new Date(d).toLocaleString("fr-FR", { timeZone: "Europe/Paris" }) : "");

// Export des données du seul établissement du gérant (RLS : lecture réservée au gérant).
export async function GET(request: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const sb = await supabaseServer();
  const { data: user } = await sb.auth.getUser();
  if (!user.user) return new NextResponse("Non connecté", { status: 401 });
  const { data: me } = await sb.from("memberships").select("role").eq("establishment_id", id).eq("user_id", user.user.id).is("revoked_at", null).maybeSingle();
  if (me?.role !== "owner") return new NextResponse("Accès refusé", { status: 403 });
  const kind = request.nextUrl.searchParams.get("type") === "mouvements" ? "mouvements" : "cartes";

  let csv: string;
  if (kind === "cartes") {
    const { data: cards } = await sb.from("cards").select("id, created_at, stamp_balance, last_stamp_at").eq("establishment_id", id).order("created_at");
    const { data: rewards } = await sb.from("rewards").select("card_id, status").eq("establishment_id", id);
    const { data: partage, error } = await sb.rpc("owner_export_contacts", { p_est: id });
    if (error) return new NextResponse("Export indisponible, réessayez dans un instant.", { status: 503 });
    const contacts = partage as Record<string, Contact>;
    const count = (cid: string, st: string) => (rewards ?? []).filter((r) => r.card_id === cid && r.status === st).length;
    csv = toCsv(
      ["carte", "creee_le", "tampons_cycle_en_cours", "cadeaux_disponibles", "cadeaux_utilises", "dernier_tampon", "prenom", "email", "telephone", "accepte_les_offres"],
      (cards ?? []).map((c) => { const k = contacts[c.id]; return [c.id.replace(/-/g, "").slice(0, 6).toUpperCase(), paris(c.created_at), c.stamp_balance,
        count(c.id, "available"), count(c.id, "redeemed"), paris(c.last_stamp_at),
        k?.first_name, k?.email, k?.phone && telExport(k.phone), k?.email || k?.phone ? (k.optin ? "oui" : "non") : ""]; }),
    );
  } else {
    const { data: events } = await sb.from("loyalty_events").select("id, card_id, kind, created_at, reason, cooldown_override, reverses_event_id").eq("establishment_id", id).order("id");
    csv = toCsv(
      ["mouvement", "date", "carte", "type", "annule_le_mouvement", "derogation_delai", "motif"],
      (events ?? []).map((e) => [e.id, paris(e.created_at), e.card_id.replace(/-/g, "").slice(0, 6).toUpperCase(), e.kind,
        e.reverses_event_id ?? "", e.cooldown_override ? "oui" : "non", e.reason ?? ""]),
    );
  }
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="cumul8-${kind}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
