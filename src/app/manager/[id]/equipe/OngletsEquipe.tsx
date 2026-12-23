import { SousOnglets } from "@/components/espace/ui";

export function OngletsEquipe({ id, actif }: { id: string; actif: "equipe" | "comptoir" }) {
  return <SousOnglets label="Mon équipe" items={[
    { href: `/manager/${id}/equipe`, label: "Comptes employés", actif: actif === "equipe" }, { href: `/manager/${id}/comptoir`, label: "Mode comptoir", actif: actif === "comptoir" },
  ]} />;
}
