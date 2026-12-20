import type { Metadata } from "next";
import { supabasePublic } from "@/lib/supabase/server";
import { getCounterToken } from "@/lib/comptoir";
import { errorCode, frenchError } from "@/lib/errors";
import { PairForm, Tablette } from "./Tablette";

export const metadata: Metadata = { title: "Comptoir · Cumul8", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

// Tablette en mode comptoir : reliée au commerce par un jeton d'appareil, chaque action exige un code employé.
export default async function Page() {
  const token = await getCounterToken();
  if (!token) return <main className="tablette"><PairForm /></main>;
  const { data, error } = await supabasePublic().rpc("counter_session", { p_token: token });
  if (error || !data) {
    return <main className="tablette"><PairForm notice={frenchError(errorCode(error?.message))} /></main>;
  }
  const s = data as { est_id: string; est_name: string; device_label: string; staff_count: number };
  return (
    <main className="tablette">
      <Tablette estId={s.est_id} estName={s.est_name} deviceLabel={s.device_label} staffCount={s.staff_count} />
    </main>
  );
}
