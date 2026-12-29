import { Entete } from "@/components/espace/ui";
import { AcquisitionSection, PERIODES, VariantesSection } from "@/app/admin/Acquisition";
import { exigerAdmin } from "../acces";

export default async function Page({ searchParams }: { searchParams: Promise<{ jours?: string }> }) {
  const { sb, porte } = await exigerAdmin("/controle/acquisition");
  if (porte) return porte;
  const demande = Number((await searchParams).jours);
  const jours = (PERIODES as readonly number[]).includes(demande) ? demande : 30;
  const [acq, ab] = await Promise.all([sb.rpc("admin_acquisition", { p_days: jours }), sb.rpc("admin_variantes", { p_days: jours })]);
  return (
    <>
      <Entete titre="Acquisition" sous="D’où viennent les visiteurs du site et les comptes créés." />
      <AcquisitionSection data={acq.data ?? null} jours={jours} erreur={!!acq.error} />
      <VariantesSection rows={ab.data ?? null} erreur={!!ab.error} />
    </>
  );
}
