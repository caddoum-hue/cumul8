import "server-only";
import { cookies } from "next/headers";
import { IS_PROD } from "@/lib/env";

// Le secret de consultation vit dans un cookie httpOnly propre à l'établissement.
// Il n'apparaît jamais dans une URL envoyée au serveur (le lien privé utilise le fragment #).
const name = (slug: string) => `c8c_${slug.replace(/[^a-z0-9-]/g, "")}`;

export async function getCardSecret(slug: string) {
  return (await cookies()).get(name(slug))?.value ?? null;
}

export async function setCardSecret(slug: string, secret: string) {
  (await cookies()).set(name(slug), secret, {
    httpOnly: true, secure: IS_PROD, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 400,
  });
}

export async function clearCardSecret(slug: string) {
  (await cookies()).delete(name(slug));
}
