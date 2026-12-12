import { describe, it, expect, beforeAll } from "vitest";
import { key, newCard, newEstablishment, newUser, rpc, rpcError, sql } from "./helpers";

// Insère des tampons datés directement (registre en écriture seule : insertion autorisée au super-utilisateur de test).
async function stampAt(est: string, cardId: string, actor: string, iso: string) {
  const prog = await sql<{ program_id: string }>("select program_id from public.cards where id=$1", [cardId]);
  const rows = await sql<{ id: number }>(
    `insert into public.loyalty_events (establishment_id, card_id, program_id, kind, delta, actor_user_id, idempotency_key, created_at)
     values ($1,$2,$3,'stamp',1,$4,$5,$6) returning id`, [est, cardId, prog[0].program_id, actor, key(), iso]);
  return rows[0].id;
}

describe("tableau de bord gérant", () => {
  let owner: Awaited<ReturnType<typeof newUser>>;
  let est: { id: string; slug: string };

  beforeAll(async () => {
    owner = await newUser("dash");
    est = await newEstablishment(owner.client, { cooldown: 0 });
  });

  it("deuxième visite à 30 jours par cohorte, jours locaux Europe/Paris, changement de mois", async () => {
    const ids: string[] = [];
    for (let i = 0; i < 4; i++) {
      const c = await newCard(est.slug);
      const l = await rpc<any>(owner.client, "staff_lookup", { p_est: est.id, p_scan_token: c.scan });
      ids.push(l.card_id);
    }
    // Carte 0 : 1re visite le 31/10 à 23h30 Paris (22h30 UTC), revient le 01/11 (autre jour local, autre mois).
    await stampAt(est.id, ids[0], owner.id, "2026-10-31T22:30:00Z");
    await stampAt(est.id, ids[0], owner.id, "2026-11-01T08:00:00Z");
    // Carte 1 : deux tampons le même jour local (31/10 10h et 23h50 Paris) : pas une deuxième visite.
    await stampAt(est.id, ids[1], owner.id, "2026-10-31T09:00:00Z");
    await stampAt(est.id, ids[1], owner.id, "2026-10-31T22:50:00Z");
    // Carte 2 : revient après 30 jours : hors fenêtre.
    await stampAt(est.id, ids[2], owner.id, "2026-10-31T12:00:00Z");
    await stampAt(est.id, ids[2], owner.id, "2026-12-05T12:00:00Z");
    // Carte 3 : première visite récente : recul insuffisant, exclue de la cohorte.
    await stampAt(est.id, ids[3], owner.id, new Date().toISOString());

    const oct = await rpc<any>(owner.client, "owner_dashboard", { p_est: est.id, p_from: "2026-10-01", p_to: "2026-10-31" });
    expect(oct.first_validations).toBe(3);
    expect(oct.second_visit_cohort).toBe(3);
    expect(oct.second_visit_returned).toBe(1);
    expect(Number(oct.second_visit_rate)).toBeCloseTo(1 / 3, 3);
    expect(oct.stamps_given).toBe(4); // dont 31/10 23h30 et 23h50 Paris, comptés en octobre
    const nov = await rpc<any>(owner.client, "owner_dashboard", { p_est: est.id, p_from: "2026-11-01", p_to: "2026-11-30" });
    expect(nov.returning_cards).toBe(1);
    expect(nov.stamps_given).toBe(1);
    expect(nov.second_visit_rate).toBeNull(); // aucune première visite en novembre
  });

  it("réservé au gérant de l'établissement", async () => {
    const other = await newUser("dash-other");
    expect(await rpcError(other.client, "owner_dashboard", { p_est: est.id, p_from: "2026-10-01", p_to: "2026-10-31" })).toMatch(/forbidden/);
  });
});
