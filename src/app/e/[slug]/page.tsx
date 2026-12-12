import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { supabasePublic } from "@/lib/supabase/server";
import { getCardSecret } from "@/lib/card-cookie";
import type { PublicEstablishment } from "@/lib/types";
import { CreateCardButton } from "./CreateCardButton";
import { Logo } from "@/components/Logo";

type Props = { params: Promise<{ slug: string }> };

async function load(slug: string) {
  const { data } = await supabasePublic().rpc("public_establishment", { p_slug: slug });
  return data as PublicEstablishment | null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const e = await load((await params).slug);
  return { title: e ? `Carte de fidélité ${e.name}` : "Établissement", robots: { index: false, follow: false } };
}

export default async function Page({ params }: Props) {
  const { slug } = await params;
  const e = await load(slug);
  if (!e) notFound();
  // Carte déjà présente sur ce navigateur : on propose de l'ouvrir (pas de redirection automatique,
  // pour ne pas masquer le code de récupération affiché juste après la création).
  const secret = await getCardSecret(slug);
  const hasCard = secret ? !(await supabasePublic().rpc("card_view", { p_access_secret: secret })).error : false;
  return (
    <main className="wrap" style={{ color: e.brand_color }}>
      <section className="card" style={{ borderTop: `8px solid ${e.brand_color}` }}>
        <p className="small muted">Carte de fidélité</p>
        <h1>{e.name}</h1>
        <p style={{ color: "var(--texte)", fontSize: "1.1rem" }}>
          Un tampon par <strong>{e.program.eligible_purchase}</strong>. Après <strong>{e.program.threshold}</strong>,{" "}
          <strong>{e.program.reward_label}</strong>.
        </p>
        {e.program.conditions && <p className="small" style={{ color: "var(--gris)" }}>Conditions : {e.program.conditions}</p>}
        {e.accepting || hasCard ? (
          <CreateCardButton slug={slug} color={e.brand_color} hasCard={hasCard} />
        ) : (
          <p className="alert info">Le programme de fidélité n’est pas encore ouvert. Revenez bientôt.</p>
        )}
        <p className="small" style={{ color: "var(--gris)" }}>
          Pas d’application, pas de mot de passe. Votre carte reste sur ce téléphone. Le tampon est ajouté par l’équipe au
          moment de l’achat.
        </p>
        <p className="small"><Link href={`/e/${slug}/recuperer`}>J’ai déjà une carte et un code de récupération</Link></p>
      </section>
      <p className="small muted" style={{ textAlign: "center" }}>Propulsé par <Logo /></p>
    </main>
  );
}
