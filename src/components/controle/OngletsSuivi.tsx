"use client";
import { usePathname } from "next/navigation";
import { Onglets, type Onglet } from "@/components/Onglets";
import { PROSPECTION } from "./menus";

/** La prospection a déjà ses propres onglets : ceux du suivi ne s'y ajoutent pas. */
export function OngletsSuivi({ items }: { items: Onglet[] }) {
  return PROSPECTION.actif(usePathname() ?? "") ? null : <Onglets label="Suivi des prospects" items={items} />;
}
