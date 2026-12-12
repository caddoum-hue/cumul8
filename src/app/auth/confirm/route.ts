import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { supabaseServer } from "@/lib/supabase/server";

// Lien reçu par email (confirmation d'inscription ou réinitialisation).
export async function GET(request: NextRequest) {
  const url = request.nextUrl;
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type") as EmailOtpType | null;
  const suite = url.searchParams.get("suite") ?? "/manager";
  const dest = /^\/[a-zA-Z0-9/_-]*$/.test(suite) ? suite : "/manager";
  if (tokenHash && type && ["email", "recovery", "signup"].includes(type)) {
    const sb = await supabaseServer();
    const { error } = await sb.auth.verifyOtp({ type, token_hash: tokenHash });
    if (!error) return NextResponse.redirect(new URL(type === "recovery" ? "/compte/mot-de-passe" : dest, url.origin));
  }
  return NextResponse.redirect(new URL("/connexion?erreur=lien", url.origin));
}
