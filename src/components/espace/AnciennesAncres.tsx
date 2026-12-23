"use client";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

// L'ancien accueil regroupait tout sur une page. Les liens déjà envoyés par email (#abonnement, #messages…) mènent à la bonne rubrique.
const VERS: Record<string, string> = { "#abonnement": "/abonnement", "#messages": "/campagnes", "#proximite": "/campagnes?onglet=proximite", "#avis": "/campagnes?onglet=avis" };

export function AnciennesAncres({ base }: { base: string }) {
  const router = useRouter();
  useEffect(() => {
    const suivre = () => { const v = VERS[window.location.hash]; if (v) router.replace(base + v); };
    suivre();
    window.addEventListener("hashchange", suivre);
    return () => window.removeEventListener("hashchange", suivre);
  }, [base, router]);
  return null;
}
