import type { Metadata } from "next";
import Link from "next/link";
import { TopBar } from "@/components/TopBar";
import { signOut } from "@/app/(auth)/actions";

export const metadata: Metadata = { title: "Cumul8 Manager", robots: { index: false, follow: false } };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <TopBar right={<>
        <Link href="/manager">Mes établissements</Link>
        <form action={signOut}><button className="btn secondaire" style={{ minHeight: 36, padding: "4px 12px" }}>Déconnexion</button></form>
      </>} />
      <main className="wrap-wide">{children}</main>
    </>
  );
}
