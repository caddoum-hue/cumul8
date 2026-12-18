import "server-only";
import { cache } from "react";
import { supabasePublic } from "@/lib/supabase/server";
import type { DemoData } from "./modeles";

/** Démo active par son jeton (null si inconnue, révoquée ou expirée). `countView` compte une ouverture par le prospect. */
export const loadDemo = cache(async (token: string, countView = false): Promise<DemoData | null> => {
  if (!/^[A-Za-z0-9_-]{16,64}$/.test(token)) return null;
  const { data, error } = await supabasePublic().rpc("demo_public", { p_token: token, p_count_view: countView });
  if (error) throw new Error(`demo_public: ${error.message}`);
  return (data as DemoData | null) ?? null;
});
