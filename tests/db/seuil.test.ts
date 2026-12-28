import { beforeEach, describe, expect, it } from "vitest";
import { key, newCard, newEstablishment, newUser, rpc, sql } from "./helpers";

// Changer le nombre de tampons avec des cartes en cours : personne ne perd de tampon ni de cadeau.
describe("nombre de tampons modifiable", () => {
  let owner: Awaited<ReturnType<typeof newUser>>;
  beforeEach(async () => { owner = await newUser("seuil"); });

  const regle = (est: string, seuil: number, cadeau = "un café offert") => rpc(owner.client, "update_program", {
    p_est: est, p_eligible_purchase: "café acheté", p_threshold: seuil, p_reward_label: cadeau, p_conditions: "" });
  const carte = async (est: { id: string; slug: string }, tampons: number) => {
    const c = await newCard(est.slug);
    const { card_id } = await rpc<any>(owner.client, "staff_lookup", { p_est: est.id, p_scan_token: c.scan });
    let last: any;
    for (let i = 0; i < tampons; i++) last = await rpc<any>(owner.client, "staff_add_stamp", { p_est: est.id, p_card_id: card_id, p_idempotency_key: key() });
    return { id: card_id as string, event: last?.event_id as number, voir: () => rpc<any>(c.visitor, "card_view", { p_access_secret: c.access_secret }) };
  };
  const annuler = (est: string, event: number) => rpc<any>(owner.client, "owner_reverse_stamp", { p_est: est, p_event_id: event, p_reason: "erreur", p_idempotency_key: key() });

  it("à la hausse : tampons et cadeau gagné conservés, annulation juste", async () => {
    const est = await newEstablishment(owner.client, { threshold: 3, cooldown: 0 });
    const a = await carte(est, 2), b = await carte(est, 3);
    await regle(est.id, 6);
    expect(await a.voir()).toMatchObject({ stamp_balance: 2, threshold: 6 });
    let v = await b.voir();
    expect(v).toMatchObject({ stamp_balance: 0, threshold: 6 });
    expect(v.rewards_available).toHaveLength(1);
    // Le cadeau avait coûté 3 tampons : l'annuler en rend 2, pas 5.
    await annuler(est.id, b.event);
    v = await b.voir();
    expect(v).toMatchObject({ stamp_balance: 2, threshold: 6 });
    expect(v.rewards_available).toHaveLength(0);
  });

  it("à la baisse : cadeaux débloqués, surplus gardé, une seule fois, scan suivant normal", async () => {
    const est = await newEstablishment(owner.client, { threshold: 10, cooldown: 0 });
    const a = await carte(est, 9), b = await carte(est, 4), c = await carte(est, 1);
    const autre = await newEstablishment(owner.client, { threshold: 10, cooldown: 0 });
    const d = await carte(autre, 5);
    expect((await rpc<any>(owner.client, "card_design_get", { p_est: est.id })).balances).toEqual({ "9": 1, "4": 1, "1": 1 });
    await regle(est.id, 4);
    await regle(est.id, 4);
    await regle(est.id, 4, "un thé offert");
    let v = await a.voir();
    expect(v).toMatchObject({ stamp_balance: 1, threshold: 4 });
    expect(v.rewards_available.map((r: any) => r.label)).toEqual(["un café offert", "un café offert"]);
    v = await b.voir();
    expect(v.stamp_balance).toBe(0);
    expect(v.rewards_available).toHaveLength(1);
    expect(await c.voir()).toMatchObject({ stamp_balance: 1, threshold: 4 });
    expect(await d.voir()).toMatchObject({ stamp_balance: 5, threshold: 10 });
    // Annuler un tampon reprend le dernier cadeau ; un cadeau débloqué se remet normalement.
    await annuler(est.id, b.event);
    expect(await b.voir()).toMatchObject({ stamp_balance: 3 });
    const reward = (await sql<{ id: string }>("select id from public.rewards where card_id=$1 limit 1", [a.id]))[0].id;
    await rpc(owner.client, "staff_redeem_reward", { p_est: est.id, p_reward_id: reward, p_idempotency_key: key() });
    expect((await a.voir()).rewards_available).toHaveLength(1);
    const r = await rpc<any>(owner.client, "staff_add_stamp", { p_est: est.id, p_card_id: b.id, p_idempotency_key: key() });
    expect(r).toMatchObject({ reward_earned: true, stamp_balance: 0 });
  });

  it("cadeau gagné à 10, règle passée à 4 : l'annulation rend 9 tampons, soit 2 cadeaux et 1 tampon", async () => {
    const est = await newEstablishment(owner.client, { threshold: 10, cooldown: 0 });
    const a = await carte(est, 10);
    await regle(est.id, 4);
    await annuler(est.id, a.event);
    const v = await a.voir();
    expect(v.stamp_balance).toBe(1);
    expect(v.rewards_available).toHaveLength(2);
  });

  it("la phrase d'affiche automatique suit la règle, pas une phrase personnalisée", async () => {
    const est = await newEstablishment(owner.client, { threshold: 8 });
    const phrase = async () => (await sql<{ poster_phrase: string }>("select poster_phrase from public.establishments where id=$1", [est.id]))[0].poster_phrase;
    await regle(est.id, 5);
    expect(await phrase()).toBe("Un tampon par café acheté. Après 5, un café offert.");
    await sql("update public.establishments set poster_phrase='Venez !' where id=$1", [est.id]);
    await regle(est.id, 6);
    expect(await phrase()).toBe("Venez !");
  });
});
