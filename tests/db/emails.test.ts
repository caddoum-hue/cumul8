import { describe, it, expect } from "vitest";
import { admin, anon, newAdmin, newEstablishment, newUser, rpc, sql, uid } from "./helpers";

describe("emails : demandes de démo et rappels de fin d'essai", () => {
  it("la demande d'aperçu garde Instagram, ville et accord logo, et arrive dans le CRM en « Maquette demandée »", async () => {
    const t = uid();
    const id = await rpc<string>(anon(), "submit_demo_request_v2", {
      p_business: `Café Lune ${t}`, p_name: "Inès", p_contact: `ines-${t}@cafe-lune.fr`, p_sector: "coffee shop", p_message: null,
      p_kind: "apercu", p_city: "Toulouse", p_link: `@cafe_lune_${t}`, p_logo_ok: true,
    });
    const [r] = await sql<{ kind: string; city: string; link: string; logo_ok: boolean }>("select kind, city, link, logo_ok from public.demo_requests where id=$1", [id]);
    expect(r).toEqual({ kind: "apercu", city: "Toulouse", link: `@cafe_lune_${t}`, logo_ok: true });

    const adm = await newAdmin();
    const sales = await newUser("sales-mail");
    await rpc(adm.client, "admin_grant_sales", { p_email: sales.email });
    const pid = await rpc<string>(adm.client, "admin_assign_demo_request", { p_request: id, p_sales: sales.id });
    const [p] = await sql<Record<string, unknown>>(
      "select stage, source, instagram, email, city, notes, furthest_rank, assigned_to, sector from public.prospects where id=$1", [pid]);
    expect(p).toMatchObject({ stage: "demo_demandee", source: "site", instagram: `cafe_lune_${t}`, email: `ines-${t}@cafe-lune.fr`,
      city: "Toulouse", furthest_rank: 4, assigned_to: sales.id, sector: "coffee shop" });
    expect(String(p.notes)).toContain("Logo : utilisation autorisée");
  });

  it("un commerce déjà dans le CRM est complété au lieu d'être créé en double", async () => {
    const t = uid();
    const adm = await newAdmin();
    const s1 = await newUser("sales-a");
    const s2 = await newUser("sales-b");
    await rpc(adm.client, "admin_grant_sales", { p_email: s1.email });
    await rpc(adm.client, "admin_grant_sales", { p_email: s2.email });
    const [{ id: existing }] = await sql<{ id: string }>(
      `insert into public.prospects (business_name, source, stage, assigned_to, created_by, website, city)
       values ($1, 'terrain', 'contacte', $2, $2, $3, 'Toulouse') returning id`, [`Barber Nord ${t}`, s1.id, `https://barber-nord-${t}.fr`]);
    const req = await rpc<string>(anon(), "submit_demo_request_v2", {
      p_business: `Barber Nord ${t}`, p_name: "Sam", p_contact: `06 ${String(Math.random()).slice(2, 10)}`, p_sector: "barbier", p_message: null,
      p_kind: "apercu", p_city: "Toulouse", p_link: `barber-nord-${t}.fr`, p_logo_ok: false,
    });
    const pid = await rpc<string>(adm.client, "admin_assign_demo_request", { p_request: req, p_sales: s2.id });
    expect(pid).toBe(existing);
    const [p] = await sql<Record<string, unknown>>("select stage, assigned_to, phone, notes from public.prospects where id=$1", [pid]);
    expect(p).toMatchObject({ stage: "demo_demandee", assigned_to: s1.id, });
    expect(String(p.notes)).toContain("aperçu sans logo");
    const [n] = await sql<{ n: number }>("select count(*)::int n from public.prospects where business_name=$1", [`Barber Nord ${t}`]);
    expect(n.n).toBe(1);
  });

  it("rappels de fin d'essai : J-7, J-1 et J0 une seule fois, jamais pour un abonné, réservés au service", async () => {
    const owner = await newUser("essai");
    const est = await newEstablishment(owner.client);
    const due = async () => ((await admin.rpc("service_trial_emails_due")).data as { establishment_id: string; kind: string; owner_email: string }[])
      .filter((d) => d.establishment_id === est.id);
    const setEnd = (days: number) => sql("update public.establishments set trial_ends_at = now() + make_interval(days => $1) where id=$2", [days, est.id]);

    await setEnd(7);
    expect(await due()).toMatchObject([{ kind: "j7", owner_email: owner.email }]);
    expect((await admin.rpc("service_trial_email_claim", { p_est: est.id, p_kind: "j7" })).data).toBe(true);
    expect((await admin.rpc("service_trial_email_claim", { p_est: est.id, p_kind: "j7" })).data).toBe(false);
    expect(await due()).toEqual([]);

    await setEnd(1);
    expect((await due()).map((d) => d.kind)).toEqual(["j1"]);
    await setEnd(-1);
    expect((await due()).map((d) => d.kind)).toEqual(["j0"]);
    // Échec d'envoi : la réservation est libérée et le rappel revient.
    await admin.rpc("service_trial_email_claim", { p_est: est.id, p_kind: "j0" });
    await admin.rpc("service_trial_email_release", { p_est: est.id, p_kind: "j0" });
    expect((await due()).map((d) => d.kind)).toEqual(["j0"]);

    await sql("update public.establishments set subscription_status='active' where id=$1", [est.id]);
    expect(await due()).toEqual([]);

    expect((await owner.client.rpc("service_trial_emails_due")).error).not.toBeNull();
    expect((await anon().rpc("service_trial_email_claim", { p_est: est.id, p_kind: "j1" })).error).not.toBeNull();
  });
});
