import { describe, it, expect, beforeAll } from "vitest";
import { key, newAdmin, newCard, newEstablishment, newUser, rpc, rpcError, sql, uid } from "./helpers";

describe("CRM de prospection", () => {
  let admin: Awaited<ReturnType<typeof newAdmin>>;
  let s1: Awaited<ReturnType<typeof newUser>>;
  let s2: Awaited<ReturnType<typeof newUser>>;
  const tag = uid();
  const digits = () => String(Math.floor(10000000 + Math.random() * 89999999));
  const tel = `05${digits()}`;
  const telOpp = `05${digits()}`;

  beforeAll(async () => {
    admin = await newAdmin();
    s1 = await newUser("crm1");
    s2 = await newUser("crm2");
    await rpc(admin.client, "admin_grant_sales", { p_email: s1.email });
    await rpc(admin.client, "admin_grant_sales", { p_email: s2.email });
  });

  const row = (over: Record<string, unknown> = {}) => ({
    business_name: `Pizzeria ${tag}`, sector: "pizzeria", city: "Toulouse", district: "Carmes", postal_code: "31000",
    phone: tel, email: `pizza-${tag}@exemple.fr`, website: `https://pizza-${tag}.fr`, instagram: `pizza_${tag}`,
    source: "terrain", stage: "a_qualifier", potential: "A", route: "T1", ...over,
  });

  it("import : simulation sans écriture, puis import ; doublons base, fichier et autre commercial détectés", async () => {
    const rows = [
      { ...row(), line: 2 },
      { ...row({ business_name: `PIZZÉRIA  ${tag} !`, phone: "", email: "", website: "", instagram: "" }), line: 3 }, // même nom normalisé + CP
      { ...row({ business_name: `Barber ${tag}`, sector: "barbershop", phone: `+33 ${tel.slice(1)}`, email: "", website: "", instagram: "" }), line: 4 }, // même tél.
      { ...row({ business_name: `Snack ${tag}`, sector: "fast_food", phone: "", email: "", website: "", instagram: "", postal_code: "31500" }), line: 5 },
      { ...row({ business_name: `Opposé ${tag}`, phone: telOpp, email: "", website: "", instagram: "", do_not_contact: true }), line: 6 },
      { ...row({ business_name: `Payant ${tag}`, phone: "", email: "", website: "", instagram: "", stage: "abonnement_payant" }), line: 7 },
      { ...row({ business_name: `Mauvais CP ${tag}`, phone: "", email: "", website: "", instagram: "", postal_code: "3100" }), line: 8 },
    ];
    const dry = await rpc<any>(s1.client, "sales_import_prospects", { p_rows: rows, p_dry_run: true });
    expect(dry.inserted).toBe(0);
    expect((await sql<any>("select count(*)::int n from public.prospects where business_name like $1", [`%${tag}%`]))[0].n).toBe(0);
    const status = (r: any) => r.results.map((x: any) => `${x.line}:${x.status}${x.reason ? ":" + x.reason : ""}`);
    expect(status(dry)).toEqual(["2:ok", "3:duplicate:file", "4:duplicate:file", "5:ok", "6:ok", "7:error:stage", "8:error:invalid"]);

    const done = await rpc<any>(s1.client, "sales_import_prospects", { p_rows: rows, p_dry_run: false });
    expect(done.inserted).toBe(3);
    const opp = (await sql<any>("select stage, phone, opposed_at from public.prospects where business_name=$1", [`Opposé ${tag}`]))[0];
    expect(opp.stage).toBe("ne_plus_contacter");
    expect(opp.phone).toBeNull();
    expect(opp.opposed_at).not.toBeNull();

    // Ré-import par un autre commercial : tout est doublon, sans révéler le propriétaire.
    const again = await rpc<any>(s2.client, "sales_import_prospects", { p_rows: rows.slice(0, 1), p_dry_run: false });
    expect(again.results[0]).toMatchObject({ status: "duplicate", owner: "other" });
    // Le commerce opposé reste bloqué même si son téléphone a été effacé de la fiche.
    const opposedAgain = await rpc<any>(s2.client, "sales_import_prospects", {
      p_rows: [{ business_name: `Autre nom ${tag}`, phone: telOpp, source: "terrain", stage: "a_qualifier", line: 2 }], p_dry_run: false });
    expect(opposedAgain.results[0]).toMatchObject({ status: "duplicate", reason: "opposition" });
    // Création manuelle d'un doublon refusée.
    expect(await rpcError(s2.client, "sales_save_prospect", { p_id: null, p_data: { business_name: "Nouveau", instagram: `PIZZA_${tag}`, source: "terrain" } })).toMatch(/prospect_duplicate/);
  });

  it("opposition : non levable par le commercial, bloque relances et interactions sortantes", async () => {
    const id = (await sql<any>("select id from public.prospects where business_name=$1", [`Opposé ${tag}`]))[0].id;
    await rpc(s1.client, "sales_save_prospect", { p_id: id, p_data: { business_name: `Opposé ${tag}`, source: "terrain", stage: "a_contacter", do_not_contact: false, phone: telOpp } });
    const p = (await sql<any>("select stage, phone, do_not_contact from public.prospects where id=$1", [id]))[0];
    expect(p).toEqual({ stage: "ne_plus_contacter", phone: null, do_not_contact: true });
    expect(await rpcError(s1.client, "sales_add_task", { p_prospect: id, p_kind: "appel", p_title: "Rappeler", p_due_on: "2026-12-20" })).toMatch(/prospect_opposed/);
    expect(await rpcError(s1.client, "sales_log_interaction", { p_prospect: id, p_kind: "appel", p_summary: "", p_stage: "", p_variant: "" })).toMatch(/prospect_opposed/);
    await rpc(s1.client, "sales_log_interaction", { p_prospect: id, p_kind: "reponse", p_summary: "A redemandé à ne pas être contacté", p_stage: "", p_variant: "" });
  });

  it("interactions, relances, tableau de bord et entonnoir par canal", async () => {
    const id = (await sql<any>("select id from public.prospects where business_name=$1", [`Pizzeria ${tag}`]))[0].id;
    await rpc(s1.client, "sales_log_interaction", { p_prospect: id, p_kind: "visite", p_summary: "Gérant intéressé", p_stage: "demo_envoyee", p_variant: "" });
    expect(await rpcError(s1.client, "sales_log_interaction", { p_prospect: id, p_kind: "visite", p_summary: "", p_stage: "abonnement_payant", p_variant: "" })).toMatch(/invalid_input/);
    expect(await rpcError(s2.client, "sales_log_interaction", { p_prospect: id, p_kind: "visite", p_summary: "", p_stage: "", p_variant: "" })).toMatch(/not_found/);
    const p = (await sql<any>("select stage, furthest_rank, last_interaction_at from public.prospects where id=$1", [id]))[0];
    expect(p.stage).toBe("demo_envoyee");
    expect(p.furthest_rank).toBe(6);
    expect(p.last_interaction_at).not.toBeNull();
    // Retour en arrière : l'entonnoir garde l'étape la plus avancée.
    await rpc(s1.client, "sales_save_prospect", { p_id: id, p_data: { business_name: `Pizzeria ${tag}`, source: "terrain", stage: "perdu", postal_code: "31000" } });
    expect((await sql<any>("select furthest_rank from public.prospects where id=$1", [id]))[0].furthest_rank).toBe(6);

    const t = await rpc<string>(s1.client, "sales_add_task", { p_prospect: id, p_kind: "relance", p_title: "Relancer après la démo", p_due_on: "2020-01-01" });
    const { data: seenBy2 } = await s2.client.from("prospect_tasks").select("id").eq("id", t);
    expect(seenBy2).toHaveLength(0);
    expect(await rpcError(s2.client, "sales_set_task_done", { p_task: t, p_done: true })).toMatch(/not_found/);

    const d1 = await rpc<any>(s1.client, "sales_dashboard", { p_user: null, p_include_tests: false });
    expect(d1.tasks_overdue).toBe(1);
    expect(d1.by_sales).toBeNull();
    const terrain = d1.by_channel.find((c: any) => c.key === "terrain");
    expect(terrain).toMatchObject({ total: 3, mockup_sent: 1, lost: 1, opted_out: 1 });
    await rpc(s1.client, "sales_set_task_done", { p_task: t, p_done: true });
    expect((await rpc<any>(s1.client, "sales_dashboard", { p_user: null, p_include_tests: false })).tasks_overdue).toBe(0);
    // Un commercial ne peut pas lire le tableau d'un autre : sa portée reste la sienne.
    const d2 = await rpc<any>(s2.client, "sales_dashboard", { p_user: s1.id, p_include_tests: false });
    expect(d2.by_channel.find((c: any) => c.key === "terrain")).toBeUndefined();
    const da = await rpc<any>(admin.client, "sales_dashboard", { p_user: null, p_include_tests: false });
    expect(da.by_sales.some((s: any) => s.key === s1.id && s.total === 3)).toBe(true);
  });

  it("commissions : aucune sans règle validée ; règle validée appliquée au passage en abonnement payant (Admin)", async () => {
    const id = (await sql<any>("select id from public.prospects where business_name=$1", [`Snack ${tag}`]))[0].id;
    expect(await rpcError(s1.client, "admin_save_commission_rule", { p_id: null, p_data: { label: "x", kind: "fixe", amount_cents: 1 } })).toMatch(/forbidden/);
    expect(await rpcError(admin.client, "admin_save_commission_rule", { p_id: null, p_data: { label: "Sans montant", kind: "fixe" } })).toMatch(/invalid_input/);
    const rule = await rpc<string>(admin.client, "admin_save_commission_rule", {
      p_id: null, p_data: { label: `Test ${tag}`, kind: "pourcentage", percent: "50", base_cents: "1990", months: "2", channel: "terrain", valid_from: "2026-01-01" } });
    const { data: hidden } = await s1.client.from("commission_rules").select("id").eq("id", rule);
    expect(hidden).toHaveLength(0); // brouillon invisible des commerciaux
    expect(await rpcError(s1.client, "sales_save_prospect", { p_id: id, p_data: { business_name: `Snack ${tag}`, source: "terrain", stage: "abonnement_payant", postal_code: "31500" } })).toMatch(/forbidden/);
    await rpc(admin.client, "sales_save_prospect", { p_id: id, p_data: { business_name: `Snack ${tag}`, source: "terrain", stage: "abonnement_payant", postal_code: "31500" } });
    expect((await rpc<any[]>(s1.client, "sales_commissions", { p_user: null })).filter((c) => c.rule_id === rule)).toHaveLength(0);
    await rpc(admin.client, "admin_set_commission_rule_state", { p_id: rule, p_state: "validate" });
    expect(await rpcError(admin.client, "admin_save_commission_rule", { p_id: rule, p_data: { label: "modif", kind: "fixe", amount_cents: 1 } })).toMatch(/rule_validated/);
    const mine = (await rpc<any[]>(s1.client, "sales_commissions", { p_user: null })).filter((c) => c.rule_id === rule);
    expect(mine).toEqual([expect.objectContaining({ prospect_id: id, amount_cents: 1990 })]);
    expect(await rpcError(s2.client, "sales_commissions", { p_user: s1.id })).toMatch(/forbidden/);
    await rpc(admin.client, "admin_set_commission_rule_state", { p_id: rule, p_state: "archive" });
    expect((await rpc<any[]>(s1.client, "sales_commissions", { p_user: null })).filter((c) => c.rule_id === rule)).toHaveLength(0);
  });

  it("v2 : variante, motif de refus, tests séparés, compte lié qui fait avancer les étapes mesurées et le MRR réel", async () => {
    const t2 = uid();
    const mk = (name: string, extra: Record<string, unknown> = {}) => rpc<string>(s1.client, "sales_save_prospect", { p_id: null, p_data: { business_name: name, sector: "barbershop", source: "dm_instagram", stage: "a_contacter", ...extra } });
    const real = await mk(`Barber réel ${t2}`);
    const test = await mk(`Barber test ${t2}`, { is_test: true });
    const lost = await mk(`Barber perdu ${t2}`);
    await rpc(s1.client, "sales_log_interaction", { p_prospect: real, p_kind: "dm", p_summary: "", p_stage: "contacte", p_variant: "BAR-07" });
    await rpc(s1.client, "sales_log_interaction", { p_prospect: real, p_kind: "dm", p_summary: "", p_stage: "", p_variant: "BAR-09" });
    expect((await sql<any>("select message_variant from public.prospects where id=$1", [real]))[0].message_variant).toBe("BAR-07");
    await rpc(s1.client, "sales_log_interaction", { p_prospect: test, p_kind: "dm", p_summary: "", p_stage: "reponse_recue", p_variant: "BAR-07" });
    await rpc(s1.client, "sales_save_prospect", { p_id: lost, p_data: { business_name: `Barber perdu ${t2}`, sector: "barbershop", source: "dm_instagram", stage: "perdu", lost_reason: "prix", message_variant: "BAR-09" } });
    expect(await rpcError(s1.client, "sales_save_prospect", { p_id: lost, p_data: { business_name: `Barber perdu ${t2}`, source: "dm_instagram", stage: "perdu", lost_reason: "inconnu" } })).toMatch(/invalid_input/);

    const d = await rpc<any>(s1.client, "sales_dashboard", { p_user: null, p_include_tests: false });
    const dWith = await rpc<any>(s1.client, "sales_dashboard", { p_user: null, p_include_tests: true });
    const dm = (x: any) => x.by_channel.find((c: any) => c.key === "dm_instagram");
    expect(dm(d)).toMatchObject({ total: 2, contacted: 1, replied: 0, lost: 1 });
    expect(dm(dWith)).toMatchObject({ total: 3, replied: 1 });
    expect(d.tests).toBe(1);
    expect(d.by_variant.find((v: any) => v.key === "BAR-07")).toMatchObject({ total: 1, contacted: 1 });
    expect(d.lost_reasons.prix).toBe(1);
    expect(d.by_sector.find((v: any) => v.key === "barbershop")).toMatchObject({ total: 2 });

    // Lien vers un compte commerçant : Admin seulement ; étapes mesurées.
    const owner = await newUser("crm-owner");
    const est = await newEstablishment(owner.client);
    expect(await rpcError(s1.client, "admin_link_establishment", { p_prospect: real, p_est: est.id })).toMatch(/forbidden/);
    const unlinked = await rpc<any[]>(admin.client, "admin_unlinked_establishments");
    expect(unlinked.some((e) => e.id === est.id)).toBe(true);
    await rpc(admin.client, "admin_link_establishment", { p_prospect: real, p_est: est.id });
    expect(await rpcError(admin.client, "admin_link_establishment", { p_prospect: lost, p_est: est.id })).toMatch(/already_linked/);
    expect(await rpc<number>(s1.client, "sales_sync_linked")).toBe(1);
    expect((await sql<any>("select stage from public.prospects where id=$1", [real]))[0].stage).toBe("essai_active");

    const card = await newCard(est.slug);
    const looked = await rpc<any>(owner.client, "staff_lookup", { p_est: est.id, p_scan_token: card.scan });
    await rpc(owner.client, "staff_add_stamp", { p_est: est.id, p_card_id: looked.card_id, p_idempotency_key: key() });
    await rpc(s1.client, "sales_sync_linked");
    expect((await sql<any>("select stage from public.prospects where id=$1", [real]))[0].stage).toBe("premier_client");
    // Actif à J+7 : un tampon réel 7 jours après le début de l'essai.
    await sql("update public.establishments set trial_started_at = now() - interval '8 days', trial_ends_at = now() + interval '22 days' where id=$1", [est.id]);
    await rpc(s1.client, "sales_sync_linked");
    expect((await sql<any>("select stage from public.prospects where id=$1", [real]))[0].stage).toBe("actif");
    await sql(`insert into public.billing_subscriptions (establishment_id, stripe_customer_id, stripe_subscription_id, plan, stripe_status, current_period_end, last_event_created)
      values ($1, 'cus_test_' || $2, 'sub_test_' || $2, 'monthly', 'trialing', now() + interval '22 days', now())`, [est.id, t2]);
    await sql("update public.establishments set subscription_status='active' where id=$1", [est.id]);
    // Souscrit pendant l'essai : rien n'est encaissé, donc ni client payant, ni MRR, ni commission.
    await rpc(s1.client, "sales_sync_linked");
    expect((await sql<any>("select stage from public.prospects where id=$1", [real]))[0].stage).toBe("actif");
    expect((await rpc<any>(s1.client, "sales_dashboard", { p_user: null, p_include_tests: false })).mrr_cents).toBe(0);
    // Premier prélèvement passé : client payant + MRR réel.
    await sql("update public.billing_subscriptions set stripe_status='active' where establishment_id=$1", [est.id]);
    await rpc(s1.client, "sales_sync_linked");
    const after = (await sql<any>("select stage, furthest_rank from public.prospects where id=$1", [real]))[0];
    expect(after).toEqual({ stage: "abonnement_payant", furthest_rank: 11 });
    const d3 = await rpc<any>(s1.client, "sales_dashboard", { p_user: null, p_include_tests: false });
    expect(d3.mrr_cents).toBe(1990);
    expect(d3.linked).toBe(1);
    expect(d3.funnel.paid).toBeGreaterThanOrEqual(1);
    const hist = await sql<any>("select details from public.prospect_history where prospect_id=$1 and action='stage' order by id", [real]);
    expect(hist.filter((h) => h.details.measured).map((h) => h.details.to)).toEqual(["essai_active", "premier_client", "actif", "abonnement_payant"]);
    // Nettoyage : l'abonnement actif fausserait le MRR des autres fichiers de test.
    await sql("delete from public.billing_subscriptions where establishment_id=$1", [est.id]);
    await sql("update public.establishments set subscription_status='none' where id=$1", [est.id]);
  });

  it("les clés de dédoublonnage ne sont pas lisibles par les commerciaux", async () => {
    const r = await s1.client.schema("private" as any).from("prospect_keys").select("*");
    expect(r.data ?? []).toHaveLength(0);
  });
});
