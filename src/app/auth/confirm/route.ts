import { after, NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { supabaseServer } from "@/lib/supabase/server";
import { sendWelcome } from "@/lib/email/bienvenue";

// Lien reçu par email (confirmation d'inscription ou réinitialisation).
// Deux formes : token_hash (nos modèles d'email, actifs avec un SMTP personnalisé)
// ou code PKCE (modèles Supabase par défaut, tant que le SMTP n'est pas branché).
export async function GET(request: NextRequest) {
  const url = request.nextUrl;
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type") as EmailOtpType | null;
  const suite = url.searchParams.get("suite") ?? "/manager";
  const dest = /^\/[a-zA-Z0-9/_-]*$/.test(suite) ? suite : "/manager";
  if (tokenHash && type && ["email", "recovery", "signup"].includes(type)) {
    const sb = await supabaseServer();
    const { data, error } = await sb.auth.verifyOtp({ type, token_hash: tokenHash });
    // Le lien ne sert qu'une fois : l'email de bienvenue ne peut donc partir qu'une fois par compte.
    if (!error && type !== "recovery" && data.user) {
      const user = data.user;
      after(() => sendWelcome(user));
    }
    if (!error) return NextResponse.redirect(new URL(type === "recovery" ? "/compte/mot-de-passe" : dest, url.origin));
  }
  const code = url.searchParams.get("code");
  if (code) {
    const sb = await supabaseServer();
    const { error } = await sb.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(dest, url.origin));
  }
  return NextResponse.redirect(new URL("/connexion?erreur=lien", url.origin));
}
