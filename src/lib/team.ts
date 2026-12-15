import type { SupabaseClient } from "@supabase/supabase-js";

export type TeamMember = { user_id: string; role: string; created_at: string; revoked_at: string | null; name: string | null };

/**
 * Liste de l'équipe d'un établissement, avec le prénom de chaque membre.
 *
 * Deux requêtes au lieu d'une jointure PostgREST : memberships.user_id pointe vers
 * auth.users, pas vers public.profiles, donc `profiles(display_name)` échoue (PGRST200)
 * et la liste revenait vide. La politique profiles_team_read laisse le gérant lire les
 * profils de son équipe.
 */
export async function loadTeam(sb: SupabaseClient, estId: string): Promise<{ members: TeamMember[]; error: string | null }> {
  const { data: rows, error } = await sb.from("memberships")
    .select("user_id, role, created_at, revoked_at")
    .eq("establishment_id", estId)
    .order("created_at");
  if (error) return { members: [], error: error.message };
  const list = rows ?? [];
  const ids = list.map((m) => m.user_id as string);
  const names = new Map<string, string | null>();
  if (ids.length) {
    const { data: profiles } = await sb.from("profiles").select("id, display_name").in("id", ids);
    for (const p of profiles ?? []) names.set(p.id as string, (p.display_name as string | null) ?? null);
  }
  return {
    members: list.map((m) => ({
      user_id: m.user_id as string, role: m.role as string, created_at: m.created_at as string,
      revoked_at: (m.revoked_at as string | null) ?? null, name: names.get(m.user_id as string) ?? null,
    })),
    error: null,
  };
}
