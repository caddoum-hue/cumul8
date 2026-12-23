import { describe, it, expect } from "vitest";
import { admin, anon, key, newAdmin, newCard, newEstablishment, newUser, rpc, sql, uid } from "./helpers";

type Due = { user_id: string; kind: string; email: string; establishment_id: string | null };
const due = async (id: string) => ((await admin.rpc("service_onboarding_emails_due")).data as Due[]).filter((d) => d.user_id === id);
const inscritDepuis = (id: string, jours: number) =>
  sql("update auth.users set email_confirmed_at = now() - make_interval(days => $1) where id=$2", [jours, id]);
const creer = (c: Awaited<ReturnType<typeof newUser>>["client"]) => rpc<string>(c, "create_establishment", {
  p_name: "Café Brouillon", p_slug: `brouillon-${uid()}`, p_sector: "cafe", p_city: null,
  p_eligible_purchase: "café acheté", p_threshold: 8, p_reward_label: "un café offert", p_conditions: null,
});

describe("relance de démarrage, 2 jours après l'inscription", () => {
  it("suit l'étape où le gérant s'est arrêté, et s'éteint dès le premier tampon", async () => {
    const u = await newUser("relance");
    expect(await due(u.id)).toEqual([]);
    await inscritDepuis(u.id, 1);
    expect(await due(u.id)).toEqual([]);
    await inscritDepuis(u.id, 2);
    expect(await due(u.id)).toMatchObject([{ kind: "creer", email: u.email, establishment_id: null }]);

    const est = await creer(u.client);
    expect(await due(u.id)).toMatchObject([{ kind: "activer", establishment_id: est }]);
    await rpc(u.client, "activate_establishment", { p_est: est });
    expect(await due(u.id)).toMatchObject([{ kind: "tampon", establishment_id: est }]);

    const [{ slug }] = await sql<{ slug: string }>("select slug from public.establishments where id=$1", [est]);
    const card = await newCard(slug);
    const found = await rpc<{ card_id: string }>(u.client, "staff_lookup", { p_est: est, p_scan_token: card.scan });
    await rpc(u.client, "staff_add_stamp", { p_est: est, p_card_id: found.card_id, p_idempotency_key: key(), p_cooldown_override: false, p_reason: null });
    expect(await due(u.id)).toEqual([]);
  });

  it("une seule relance par compte, libérée en cas d'échec, rien pour les comptes anciens", async () => {
    const u = await newUser("relance-unique");
    await inscritDepuis(u.id, 6);
    expect(await due(u.id)).toEqual([]);
    await inscritDepuis(u.id, 5);
    expect(await due(u.id)).toHaveLength(1);
    const claim = async () => (await admin.rpc("service_onboarding_email_claim", { p_user: u.id, p_kind: "creer" })).data;
    expect(await claim()).toBe(true);
    expect(await claim()).toBe(false);
    expect(await due(u.id)).toEqual([]);
    await admin.rpc("service_onboarding_email_release", { p_user: u.id });
    expect(await due(u.id)).toHaveLength(1);
    // Réservée à « creer », elle ne repart pas pour l'étape suivante.
    await claim();
    await creer(u.client);
    expect(await due(u.id)).toEqual([]);
  });

  it("jamais un employé invité, un admin ou un commerce désactivé, et réservée au service", async () => {
    const owner = await newUser("relance-gerant");
    const est = await newEstablishment(owner.client);
    const staff = await newUser("relance-employe");
    await inscritDepuis(staff.id, 2);
    expect(await due(staff.id)).toHaveLength(1);
    const token = await rpc<string>(owner.client, "create_invitation", { p_est: est.id, p_email: staff.email });
    expect(await due(staff.id)).toEqual([]);
    await rpc(staff.client, "accept_invitation", { p_token: token });
    expect(await due(staff.id)).toEqual([]);

    const adm = await newAdmin();
    await inscritDepuis(adm.id, 2);
    expect(await due(adm.id)).toEqual([]);

    await inscritDepuis(owner.id, 2);
    expect(await due(owner.id)).toHaveLength(1);
    await sql("update public.establishments set status='disabled' where id=$1", [est.id]);
    expect(await due(owner.id)).toEqual([]);

    expect((await owner.client.rpc("service_onboarding_emails_due")).error).not.toBeNull();
    expect((await anon().rpc("service_onboarding_email_claim", { p_user: owner.id, p_kind: "tampon" })).error).not.toBeNull();
  });
});
