import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { supabasePublic } from "@/lib/supabase/server";
import { getCardSecret } from "@/lib/card-cookie";
import type { PublicEstablishment } from "@/lib/types";
import { CreateCardButton } from "./CreateCardButton";
import { Logo } from "@/components/Logo";
import { brandVars } from "@/lib/couleur";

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
      <main className="wrap" style={{ maxWidth: 480, paddingTop: 24 }}>
        <section className="pass">
          <div className="pass-tete" style={{ paddingBlock: "28px 26px" }}>
            <p className="sur">Carte de fidélité</p>
            <h1>{e.name}</h1>
            <div className="stamps" style={{ gridTemplateColumns: `repeat(${Math.min(e.program.threshold, 8)}, 1fr)`, gap: 6, margin: "20px 0 0", color: "var(--sur-marque)" }} aria-hidden="true">
              {Array.from({ length: Math.min(e.program.threshold, 8) }, (_, i) => (
                <div key={i} className={`stamp ${i === 0 ? "on" : ""}`} style={i === 0 ? { color: "var(--sur-marque)" } : undefined}>
                  <span style={i === 0 ? { color: "var(--marque)" } : undefined}>{i === 0 ? "✓" : ""}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="pass-corps">
            <p style={{ fontSize: "1.15rem", lineHeight: 1.45 }}>
              Un tampon par <strong>{e.program.eligible_purchase}</strong>. Après <strong>{e.program.threshold}</strong>,{" "}
              <strong style={{ color: "var(--tomate-fonce)" }}>{e.program.reward_label}</strong>.
            </p>
            {e.program.conditions && <p className="small muted">Conditions : {e.program.conditions}</p>}
            {e.accepting || hasCard ? (
              <CreateCardButton slug={slug} color={e.brand_color} hasCard={hasCard} />
            ) : (
              <p className="alert info">Le programme de fidélité n’est pas encore ouvert. Revenez bientôt.</p>
            )}
            <ul className="liste-ok small" style={{ color: "var(--gris)" }}>
              <li>Pas d’application, pas de mot de passe.</li>
              <li>Votre carte reste sur ce téléphone.</li>
              <li>Le tampon est ajouté par l’équipe au moment de l’achat.</li>
            </ul>
            <p className="small" style={{ margin: "14px 0 0" }}><Link href={`/e/${slug}/recuperer`}>J’ai déjà une carte et un code de récupération</Link></p>
          </div>
        </section>
        <div className="propulse"><span className="row" style={{ gap: 6 }}>Propulsé par <Logo size="sm" /></span></div>
      </main>
    </div>
  );
}
