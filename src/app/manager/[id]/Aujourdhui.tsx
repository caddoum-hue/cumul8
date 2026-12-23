import Link from "next/link";
import { supabaseServer } from "@/lib/supabase/server";

type Today = {
  date: string; stamps: number; usual_so_far: number | null; usual_day: number | null; weeks: number;
  new_cards: number; rewards_earned: number; rewards_redeemed: number;
  actions: { proches_wallet: number; absents_wallet: number; cadeaux_oublies: number; wallet_total: number; cards_total: number; anniversaires: number };
};

const n1 = (x: number) => x.toLocaleString("fr-FR", { maximumFractionDigits: 1 });
const s = (n: number, mot: string, pluriel = mot + "s") => `${n} ${n > 1 ? pluriel : mot}`;

/** La journée en un coup d'œil : passages comparés à un jour habituel, et ce qu'il y a à faire. */
export async function Aujourdhui({ estId }: { estId: string }) {
  const sb = await supabaseServer();
  const { data, error } = await sb.rpc("owner_today", { p_est: estId });
  if (error || !data) return null;
  const d = data as Today;
  const jour = new Date(`${d.date}T12:00:00`).toLocaleDateString("fr-FR", { weekday: "long" });
  const comparaison = d.usual_so_far === null
    ? "Comparaison disponible après une semaine d’activité."
    : d.stamps > d.usual_so_far + 0.5
      ? `Plus que d’habitude à cette heure (${n1(d.usual_so_far)} un ${jour} habituel).`
      : d.stamps < d.usual_so_far - 0.5
        ? `Moins que d’habitude à cette heure (${n1(d.usual_so_far)} un ${jour} habituel).`
        : `Comme d’habitude à cette heure (${n1(d.usual_so_far)} un ${jour} habituel).`;
  const a = d.actions;
  const actions: { texte: string; lien: string; libelle: string }[] = [];
  if (a.proches_wallet > 0) actions.push({ texte: `${s(a.proches_wallet, "client")} à 1 ou 2 tampons du cadeau.`, lien: `/manager/${estId}/campagnes?groupe=proches`, libelle: "Leur envoyer un message" });
  if (a.cadeaux_oublies > 0) actions.push({ texte: `${s(a.cadeaux_oublies, "cadeau gagné", "cadeaux gagnés")} il y a plus de 7 jours, pas encore récupéré${a.cadeaux_oublies > 1 ? "s" : ""}.`, lien: `/manager/${estId}/recompenses`, libelle: "Voir qui" });
  if (a.absents_wallet > 0) actions.push({ texte: `${s(a.absents_wallet, "client")} pas revenu${a.absents_wallet > 1 ? "s" : ""} depuis plus de 30 jours.`, lien: `/manager/${estId}/campagnes?groupe=absents`, libelle: "Les relancer" });
  if (a.anniversaires > 0) actions.push({ texte: `${s(a.anniversaires, "client fête son", "clients fêtent leur")} anniversaire aujourd’hui.`, lien: `/manager/${estId}/campagnes?onglet=automatiques`, libelle: "Message d’anniversaire" });
  if (a.cards_total > 0 && a.wallet_total / a.cards_total < 0.5) actions.push({ texte: `Seulement ${a.wallet_total} carte${a.wallet_total > 1 ? "s" : ""} sur ${a.cards_total} dans un Wallet : ce sont les seules qui reçoivent vos messages.`, lien: `/manager/${estId}/affiche`, libelle: "Visuels pour l’expliquer" });
  return (
    <section className="card aujourdhui" data-testid="aujourdhui">
      <h2>Aujourd’hui</h2>
      <div className="g-auj">
        <div className="g-auj-n"><b data-testid="auj-tampons">{d.stamps}</b><span>passage{d.stamps > 1 ? "s" : ""}</span></div>
        <div>
          <p>{comparaison}</p>
          <p className="g-auj-detail">
            <span>{s(d.new_cards, "nouveau client", "nouveaux clients")}</span>
            <span>{s(d.rewards_earned, "récompense gagnée", "récompenses gagnées")}</span>
            <span>{s(d.rewards_redeemed, "récompense remise", "récompenses remises")}</span>
          </p>
        </div>
      </div>
      {actions.length > 0 && (
        <ul className="auj-actions" aria-label="À faire">
          {actions.slice(0, 3).map((x) => (
            <li key={x.texte}><span>{x.texte}</span><Link className="btn secondaire compact" href={x.lien}>{x.libelle}</Link></li>
          ))}
        </ul>
      )}
    </section>
  );
}
