"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { claimCard } from "@/app/e/[slug]/actions";

/** Ouvre une carte depuis un lien privé /carte#k=SECRET. Le fragment n'est jamais envoyé au serveur dans l'URL. */
export function ClaimCard() {
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  useEffect(() => {
    const secret = new URLSearchParams(window.location.hash.slice(1)).get("k");
    history.replaceState(null, "", "/carte");
    const open = async () => {
      if (!secret) throw new Error("Lien incomplet.");
      const r = await claimCard(secret);
      if (!r.ok) throw new Error(r.error);
      router.replace(`/e/${r.data.slug}/carte`);
    };
    open().catch((e: unknown) => setError(e instanceof Error && e.message ? e.message : "Connexion impossible. Réessayez."));
  }, [router]);
  return error ? <p className="alert err">{error}</p> : <p role="status">Ouverture de votre carte…</p>;
}
