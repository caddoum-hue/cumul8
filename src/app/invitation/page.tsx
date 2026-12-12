import type { Metadata } from "next";
import { TopBar } from "@/components/TopBar";
import { AcceptInvitation } from "./AcceptInvitation";
import { currentUser } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Invitation", robots: { index: false, follow: false } };

export default async function Page() {
  const { user } = await currentUser();
  return (
    <>
      <TopBar />
      <main className="wrap"><h1>Rejoindre une équipe</h1><AcceptInvitation loggedIn={Boolean(user)} email={user?.email ?? null} /></main>
    </>
  );
}
