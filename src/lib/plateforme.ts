import "server-only";
import { cache } from "react";
import { currentUser } from "@/lib/supabase/server";

export type Acces = { admin_flag: boolean; admin: boolean; sales: boolean };

/** Droits internes de la personne connectée, lus une seule fois par affichage. `admin` exige la vérification en deux étapes. */
export const accesPlateforme = cache(async () => {
  const { sb, user } = await currentUser();
  const { data } = user ? await sb.rpc("my_platform_access") : { data: null };
  return { sb, user, acces: (data ?? { admin_flag: false, admin: false, sales: false }) as Acces };
});
