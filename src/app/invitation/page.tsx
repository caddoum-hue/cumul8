import type { Metadata } from "next";
import { AuthShell } from "@/components/AuthShell";
import { AcceptInvitation } from "./AcceptInvitation";
import { currentUser } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Invitation", robots: { index: false, follow: false } };

export default async function Page() {
  const { user } = await currentUser();
  return (
    <AuthShell panneau={false} etape="Invitation d’équipe" titre="Rejoindre une équipe"
      sousTitre="Votre gérant vous invite à scanner les cartes et remettre les cadeaux au comptoir.">
      <AcceptInvitation loggedIn={Boolean(user)} email={user?.email ?? null} />
    </AuthShell>
  );
}
