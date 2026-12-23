"use client";
import { markKit } from "@/app/manager/actions";

export function PrintButton({ estId }: { estId?: string }) {
  return <button className="btn" onClick={() => { window.print(); if (estId) void markKit(estId); }}>Imprimer</button>;
}

/** Un téléchargement dans ce bloc valide l'étape « affiche » du démarrage. */
export function MarquerKit({ estId, children }: { estId: string; children: React.ReactNode }) {
  return <div className="row" onClick={(e) => { if ((e.target as Element).closest("a[download]")) void markKit(estId); }}>{children}</div>;
}
