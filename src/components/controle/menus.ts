import type { NomIco } from "@/components/espace/Ico";

export type Menu = { cle: string; href: string; label: string; court: string; ico: NomIco; actif: (path: string) => boolean };
const sous = (h: string) => (p: string) => p === h || p.startsWith(`${h}/`);

export const ACCUEIL: Menu = { cle: "accueil", href: "/controle", label: "Vue d’ensemble", court: "Accueil", ico: "accueil", actif: (p) => p === "/controle" };
export const PROSPECTION: Menu = { cle: "prospection", href: "/sales/prospection", label: "Prospection", court: "Prospection", ico: "lieu", actif: sous("/sales/prospection") };
export const SUIVI: Menu = { cle: "suivi", href: "/sales", label: "Suivi des prospects", court: "Suivi", ico: "calendrier", actif: (p) => sous("/sales")(p) && !PROSPECTION.actif(p) };
export const COMMERCIAUX: Menu = { cle: "commerciaux", href: "/controle/commerciaux", label: "Commerciaux", court: "Commerciaux", ico: "clients", actif: sous("/controle/commerciaux") };
export const ACQUISITION: Menu = { cle: "acquisition", href: "/controle/acquisition", label: "Acquisition", court: "Acquisition", ico: "stats", actif: sous("/controle/acquisition") };
export const ADMIN: Menu = { cle: "admin", href: "/admin", label: "Admin", court: "Admin", ico: "bouclier", actif: sous("/admin") };

export const VENDRE = [PROSPECTION, SUIVI, COMMERCIAUX];
export const PILOTER = [ACQUISITION, ADMIN];
