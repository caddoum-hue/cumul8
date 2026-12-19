"use client";
import { useState } from "react";

/** Texte d'envoi au prospect : vouvoiement, aperçu clairement annoncé, aucune promesse de chiffre. */
export function demoMessage(name: string, url: string) {
  return `Bonjour, voici un aperçu de ce que pourrait être la carte de fidélité de ${name} avec Cumul8. C’est une maquette : rien n’est activé, vous pouvez la tester librement.\n${url}`;
}

const slug = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "demo";

/**
 * Partage d'une démo : images 1080 × 1350 et 1080 × 1920, WhatsApp, email,
 * et partage natif du téléphone (Instagram, Messenger…) avec l'image jointe quand c'est possible.
 */
export function ShareDemo({ token, name, url, compact = false }: { token: string; name: string; url: string; compact?: boolean }) {
  const [msg, setMsg] = useState<string | null>(null);
  const text = demoMessage(name, url);
  const file = `apercu-carte-${slug(name)}`;
  const cls = `btn secondaire${compact ? " compact" : ""}`;

  const partager = async () => {
    setMsg(null);
    try {
      const blob = await (await fetch(`/demo/${token}/visuel.png`)).blob();
      const img = new File([blob], `${file}.png`, { type: "image/png" });
      if (navigator.canShare?.({ files: [img] })) {
        await navigator.share({ files: [img], text });
        return;
      }
      if (navigator.share) { await navigator.share({ title: `Aperçu : ${name}`, text, url }); return; }
      await navigator.clipboard.writeText(text);
      setMsg("Message copié. Collez-le dans Instagram avec l’image téléchargée.");
    } catch (e) {
      if ((e as Error)?.name !== "AbortError") setMsg("Partage impossible sur cet appareil : utilisez les boutons de téléchargement.");
    }
  };

  return (
    <div className="dm-partage">
      <div className="row">
        <button type="button" className={cls} onClick={partager} data-testid="demo-partager">Partager (Instagram…)</button>
        <a className={cls} href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer" data-testid="demo-whatsapp">WhatsApp</a>
        <a className={cls} href={`mailto:?subject=${encodeURIComponent(`Aperçu de votre carte de fidélité, ${name}`)}&body=${encodeURIComponent(text)}`} data-testid="demo-email">Email</a>
        <a className={cls} href={`/demo/${token}/visuel.png`} download={`${file}-1080x1350.png`} data-testid="demo-png">Image 1080×1350</a>
        <a className={cls} href={`/demo/${token}/visuel.png?format=story`} download={`${file}-story-1080x1920.png`} data-testid="demo-png-story">Story 1080×1920</a>
      </div>
      {msg && <p className="small muted" role="status" style={{ margin: "6px 0 0" }}>{msg}</p>}
    </div>
  );
}
