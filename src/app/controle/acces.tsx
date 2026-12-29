import "server-only";
import { notFound, redirect } from "next/navigation";
import { Entete } from "@/components/espace/ui";
import { MfaGate } from "@/app/admin/MfaGate";
import { accesPlateforme } from "@/lib/plateforme";

/** Réservé à l'administrateur : 404 pour les autres, et `porte` (vérification en deux étapes) tant que la session n'est pas validée. */
export async function exigerAdmin(chemin: string) {
  const { sb, user, acces } = await accesPlateforme();
  if (!user) redirect(`/connexion?suite=${encodeURIComponent(chemin)}`);
  if (!acces.admin_flag) notFound();
  if (acces.admin) return { sb, user, porte: null };
  const { data: factors } = await sb.auth.mfa.listFactors();
  return {
    sb, user,
    porte: <><Entete titre="Centre de contrôle" /><MfaGate hasFactor={(factors?.totp ?? []).some((f) => f.status === "verified")} /></>,
  };
}
