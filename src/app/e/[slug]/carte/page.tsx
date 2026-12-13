import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { supabasePublic } from "@/lib/supabase/server";
import { getCardSecret } from "@/lib/card-cookie";
import { qrSvg } from "@/lib/qr";
import type { CardView } from "@/lib/types";
import { CardScreen } from "./CardScreen";
import { WalletButtons } from "./WalletButtons";

export const metadata: Metadata = { title: "Ma carte", robots: { index: false, follow: false } };

export default async function Page({ params, searchParams }: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ wallet?: string }>;
}) {
  const { slug } = await params;
  const { wallet } = await searchParams;
  const secret = await getCardSecret(slug);
  if (!secret) redirect(`/e/${slug}`);
  const { data, error } = await supabasePublic().rpc("card_view", { p_access_secret: secret, p_new_scan: true });
  if (error || !data) {
    return (
      <main className="wrap">
        <p className="alert err">Cette carte n’est plus valide sur ce navigateur (récupérée ailleurs ou supprimée).</p>
        <p><Link href={`/e/${slug}/recuperer`}>Récupérer ma carte avec mon code</Link> · <Link href={`/e/${slug}`}>Retour</Link></p>
      </main>
    );
  }
  const card = data as CardView;
  const svg = card.scan_token ? await qrSvg(card.scan_token) : "";
  return (
    <>
      <CardScreen slug={slug} initial={card} qr={svg} accessSecret={secret} />
      <WalletButtons slug={slug} status={wallet} />
    </>
  );
}
