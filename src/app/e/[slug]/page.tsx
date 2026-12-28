import type { Metadata } from "next";
import { resolveDesign } from "@/lib/carte/design";
import Link from "next/link";
import { notFound } from "next/navigation";
import { supabasePublic } from "@/lib/supabase/server";
import { getCardSecret } from "@/lib/card-cookie";
import type { PublicEstablishment } from "@/lib/types";
import { CreateCardButton } from "./CreateCardButton";
import { Logo, Mascotte } from "@/components/Logo";
import { brandVars } from "@/lib/couleur";
import { Pass } from "@/components/Pass";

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
    <div className="ecran-client" style={brandVars(e.brand_color)}>
      <main className="wrap" style={{ maxWidth: 440, paddingTop: 28 }}>
        <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "center", gap: 6, marginBottom: -14, position: "relative", zIndex: 2 }}>
          <Mascotte pose="salut" size={120} />
          <p className="small" style={{ background: "#fff", border: "1px solid var(--bord)", borderRadius: "16px 16px 16px 4px", padding: "8px 12px", margin: "0 0 70px", fontWeight: 550, boxShadow: "var(--ombre)" }}>Bienvenue ! Votre carte est prête en 1 clic.</p>
        </div>
        <Pass name={e.name} nameAs="h1" design={resolveDesign(e)} sector={e.sector} color={e.brand_color} count={0} threshold={e.program.threshold}
          reward={e.program.reward_label} animate={false} />
        <div style={{ textAlign: "center", padding: "22px 4px 0" }}>
          <p style={{ fontSize: "1.2rem", lineHeight: 1.4, fontWeight: 500, letterSpacing: "-0.01em" }}>
            Un tampon par <strong>{e.program.eligible_purchase}</strong>. Après <strong>{e.program.threshold}</strong>,{" "}
            <strong style={{ color: "var(--tomate-fonce)" }}>{e.program.reward_label}</strong>.
          </p>
          {e.program.conditions && <p className="small muted">Conditions : {e.program.conditions}</p>}
        </div>
        {e.accepting || hasCard ? (
          <CreateCardButton slug={slug} name={e.name} color={e.brand_color} hasCard={hasCard} />
        ) : (
          <p className="alert info">La création de cartes est momentanément en pause pour ce commerce. Renseignez-vous au comptoir.</p>
        )}
        <div className="row small muted" style={{ justifyContent: "center", gap: "6px 16px", marginTop: 16 }}>
          <span>✓ Sans application</span><span>✓ Sans mot de passe</span><span>✓ Tampon ajouté au comptoir</span>
        </div>
        <p className="small" style={{ textAlign: "center", margin: "18px 0 0" }}><Link href={`/e/${slug}/recuperer`}>J’ai déjà une carte et un code de récupération</Link></p>
        <div className="propulse"><span className="row" style={{ gap: 6 }}>Propulsé par <Logo size="sm" /></span></div>
      </main>
    </div>
  );
}
