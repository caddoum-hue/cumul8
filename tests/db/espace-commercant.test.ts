import { describe, it, expect, beforeAll } from "vitest";
import type { Accueil } from "@/lib/demarrage";
import { anon, key, newCard, newEstablishment, newUser, rpc, rpcError } from "./helpers";

describe("tableau de bord du commerçant (owner_home)", () => {
  let owner: Awaited<ReturnType<typeof newUser>>;
  let est: { id: string; slug: string };
  const lire = () => rpc<Accueil>(owner.client, "owner_home", { p_est: est.id });
  const carte = async () => {
    const c = await newCard(est.slug);
    return (await rpc<{ card_id: string }>(owner.client, "staff_lookup", { p_est: est.id, p_scan_token: c.scan })).card_id;
  };
  const tampon = (c: string) => rpc(owner.client, "staff_add_stamp", { p_est: est.id, p_card_id: c, p_idempotency_key: key() });

  beforeAll(async () => {
    owner = await newUser("accueil");
    est = await newEstablishment(owner.client, { threshold: 2, cooldown: 0 });
  });

  it("commence à zéro, sans chiffre inventé", async () => {
    const a = await lire();
    expect(a).toMatchObject({ clients: 0, passages: 0, revenus: 0, cadeaux_remis: 0, cadeaux_attente: 0, kit_at: null });
    expect(a.jalons).toMatchObject({ premier_retour: null, premier_cadeau: null });
    expect(a.serie).toHaveLength(30);
    expect(a.serie.every((j) => j.passages === 0)).toBe(true);
  });

  it("compte clients, passages et récompenses, sans les tampons annulés", async () => {
    const c1 = await carte(), c2 = await carte();
    await tampon(c1); await tampon(c1); await tampon(c2);
    let a = await lire();
    expect(a).toMatchObject({ clients: 2, clients_7j: 2, passages: 3, passages_7j: 3, passages_7j_avant: 0, revenus: 0, cadeaux_remis: 0, cadeaux_attente: 1 });
    expect(a.jalons.clients["1"]).toBeTruthy();
    expect(a.serie.at(-1)).toMatchObject({ passages: 3, clients: 2 });

    const { data } = await owner.client.from("loyalty_events").select("id").eq("card_id", c2).eq("kind", "stamp").single();
    await rpc(owner.client, "owner_reverse_stamp", { p_est: est.id, p_event_id: data!.id, p_reason: "erreur de carte", p_idempotency_key: key() });
    a = await lire();
    expect(a.passages).toBe(2);
    expect(a.serie.at(-1)!.passages).toBe(2);
  });

  it("retient une seule fois la date du kit", async () => {
    await rpc(owner.client, "owner_mark_kit", { p_est: est.id });
    const premier = (await lire()).kit_at;
    expect(premier).toBeTruthy();
    await rpc(owner.client, "owner_mark_kit", { p_est: est.id });
    expect((await lire()).kit_at).toBe(premier);
  });

  it("reste fermé à l'employé, aux autres gérants et aux visiteurs", async () => {
    const staff = await newUser("accueil-employe"), autre = await newUser("accueil-autre");
    await rpc(staff.client, "accept_invitation", { p_token: await rpc<string>(owner.client, "create_invitation", { p_est: est.id, p_email: staff.email }) });
    for (const c of [staff.client, autre.client, anon()]) for (const f of ["owner_home", "owner_mark_kit"]) expect(await rpcError(c, f, { p_est: est.id })).toBeTruthy();
  });
});
