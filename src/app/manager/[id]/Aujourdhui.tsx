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
  if (a.proches_wallet > 0) actions.push({ texte: `${s(a.proches_wallet, "client")} à 1 ou 2 tampons du cadeau.`, lien: `/manager/${estId}#messages`, libelle: "Leur envoyer un message" });
  if (a.cadeaux_oublies > 0) actions.push({ texte: `${s(a.cadeaux_oublies, "cadeau gagné", "cadeaux gagnés")} il y a plus de 7 jours, pas encore récupéré${a.cadeaux_oublies > 1 ? "s" : ""}.`, lien: `/manager/${estId}/clients?groupe=cadeau`, libelle: "Voir qui" });
  if (a.absents_wallet > 0) actions.push({ texte: `${s(a.absents_wallet, "client")} pas revenu${a.absents_wallet > 1 ? "s" : ""} depuis plus de 30 jours.`, lien: `/manager/${estId}#messages`, libelle: "Les relancer" });
  if (a.anniversaires > 0) actions.push({ texte: `${s(a.anniversaires, "client fête", "clients fêtent")} son anniversaire aujourd’hui.`, lien: `/manager/${estId}#messages`, libelle: "Message d’anniversaire" });
  if (a.cards_total > 0 && a.wallet_total / a.cards_total < 0.5) actions.push({ texte: `Seulement ${a.wallet_total} carte${a.wallet_total > 1 ? "s" : ""} sur ${a.cards_total} dans un Wallet : ce sont les seules qui reçoivent vos messages.`, lien: `/manager/${estId}/affiche`, libelle: "Visuels pour l’expliquer" });
  return (
    <section className="card aujourdhui" data-testid="aujourdhui">
      <div className="row" style={{ justifyContent: "space-between", alignItems: "baseline" }}>
        <h2 style={{ margin: 0 }}>Aujourd’hui</h2>
        <span className="small muted" style={{ textTransform: "capitalize" }}>{new Date(`${d.date}T12:00:00`).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" })}</span>
      </div>
      <div className="auj-grille">
        <div className="auj-principal">
          <div className="small" style={{ fontWeight: 650 }}>Passages</div>
          <div className="auj-chiffre" data-testid="auj-tampons">{d.stamps}</div>
          <div className="small muted">{comparaison}</div>
        </div>
        <div className="kpi"><div className="small" style={{ fontWeight: 650 }}>Nouvelles cartes</div><div className="val">{d.new_cards}</div></div>
        <div className="kpi"><div className="small" style={{ fontWeight: 650 }}>Cadeaux gagnés</div><div className="val">{d.rewards_earned}</div></div>
        <div className="kpi"><div className="small" style={{ fontWeight: 650 }}>Cadeaux remis</div><div className="val">{d.rewards_redeemed}</div></div>
      </div>
      {actions.length > 0 && (
        <>
          <h3 style={{ margin: "18px 0 6px" }}>À faire</h3>
          <ul className="auj-actions">
            {actions.slice(0, 4).map((x) => (
              <li key={x.texte}><span>{x.texte}</span><Link className="btn secondaire compact" href={x.lien}>{x.libelle}</Link></li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
