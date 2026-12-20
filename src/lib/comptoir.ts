import "server-only";
import { cookies } from "next/headers";
import { IS_PROD } from "@/lib/env";

// Jeton de la tablette en mode comptoir : cookie httpOnly limité à /comptoir.
// Il ne donne accès qu'aux fonctions du comptoir, et seulement avec un code employé valide.
const NAME = "c8_comptoir";
const TOKEN_RE = /^[A-Za-z0-9_-]{40,64}$/;

export async function getCounterToken() {
  const v = (await cookies()).get(NAME)?.value ?? null;
  return v && TOKEN_RE.test(v) ? v : null;
}

export async function setCounterToken(token: string) {
  (await cookies()).set(NAME, token, { httpOnly: true, secure: IS_PROD, sameSite: "strict", path: "/comptoir", maxAge: 60 * 60 * 24 * 400 });
}

export async function clearCounterToken() {
  (await cookies()).set(NAME, "", { httpOnly: true, secure: IS_PROD, sameSite: "strict", path: "/comptoir", maxAge: 0 });
}
