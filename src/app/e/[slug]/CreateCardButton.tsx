"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { FirstNameStep, type Created } from "./FirstNameStep";
import { SaveCard } from "@/components/SaveCard";
import { textOn } from "@/lib/couleur";

export function CreateCardButton({ slug, name, color, hasCard }: { slug: string; name: string; color: string; hasCard: boolean }) {
  const [form, setForm] = useState(false);
  const [done, setDone] = useState<{ card: Created; firstName: string } | null>(null);
  const router = useRouter();

  if (done) {
    return (
      <div style={{ color: "var(--texte)" }}>
        <p className="alert ok">Merci {done.firstName}, votre carte est prête.</p>
        <SaveCard recoveryCode={done.card.recovery_code} accessSecret={done.card.access_secret} />
        <button className="btn large" style={{ background: color, color: textOn(color), marginTop: 12 }} onClick={() => router.push(`/e/${slug}/carte`)}>
          J’ai noté mon code, voir ma carte
        </button>
      </div>
    );
  }
  if (form) return <FirstNameStep slug={slug} name={name} color={color} onDone={(card, firstName) => setDone({ card, firstName })} />;
  return hasCard
    ? <button className="btn large" style={{ background: color, color: textOn(color) }} onClick={() => router.push(`/e/${slug}/carte`)}>Ouvrir ma carte</button>
    : <button className="btn large" style={{ background: color, color: textOn(color) }} onClick={() => setForm(true)}>Créer ma carte</button>;
}
