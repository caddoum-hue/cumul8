"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createCard } from "./actions";
import { FirstNameStep } from "./FirstNameStep";
import { SaveCard } from "@/components/SaveCard";
import { textOn } from "@/lib/couleur";

export function CreateCardButton({ slug, name, color, hasCard }: { slug: string; name: string; color: string; hasCard: boolean }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<{ recovery_code: string; access_secret: string } | null>(null);
  // Étape facultative entre la création et le code de récupération. "" = passée.
  const [firstName, setFirstName] = useState<string | null>(null);
  const router = useRouter();

  if (created && firstName === null) return <FirstNameStep slug={slug} name={name} color={color} onDone={setFirstName} />;
  if (created) {
    return (
      <div style={{ color: "var(--texte)" }}>
        <p className="alert ok">{firstName ? `Merci ${firstName}, votre carte est prête.` : "Votre carte est créée."}</p>
        <SaveCard recoveryCode={created.recovery_code} accessSecret={created.access_secret} />
        <button className="btn large" style={{ background: color, color: textOn(color), marginTop: 12 }} onClick={() => router.push(`/e/${slug}/carte`)}>
          J’ai noté mon code, voir ma carte
        </button>
      </div>
    );
  }
  if (hasCard) {
    return (
      <button className="btn large" style={{ background: color, color: textOn(color) }} onClick={() => router.push(`/e/${slug}/carte`)}>Ouvrir ma carte</button>
    );
  }
  return (
    <>
      <button className="btn large" style={{ background: color, color: textOn(color) }} disabled={pending}
        onClick={() => start(async () => {
          setError(null);
          try {
            const r = await createCard(slug);
            if (r.ok) setCreated(r.data); else setError(r.error);
          } catch {
            setError("Connexion impossible. Réessayez.");
          }
        })}>
        {pending ? "Création…" : "Créer ma carte"}
      </button>
      <div role="status" aria-live="polite">{error && <p className="alert err">{error}</p>}</div>
    </>
  );
}
