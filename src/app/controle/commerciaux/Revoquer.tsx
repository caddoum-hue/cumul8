"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useConfirmer } from "@/components/espace/Confirmer";
import { revokeSales } from "@/app/admin/actions";

export function Revoquer({ id, email }: { id: string; email: string }) {
  const [boite, confirmer] = useConfirmer();
  const [pending, start] = useTransition();
  const [erreur, setErreur] = useState<string | null>(null);
  const router = useRouter();
  return (
    <>
      {boite}
      <button type="button" className="btn danger compact" disabled={pending} onClick={async () => {
        const ok = await confirmer({ titre: "Retirer le rôle commercial ?", texte: `${email} n’aura plus accès à la prospection. Ses prospects restent enregistrés.`, oui: "Retirer le rôle", danger: true });
        if (ok === null) return;
        start(async () => { const r = await revokeSales(id); setErreur(r.ok ? null : r.error); router.refresh(); });
      }}>Révoquer</button>
      {erreur && <span className="small" role="alert">{erreur}</span>}
    </>
  );
}
