import { describe, it, expect, beforeAll } from "vitest";
import { newAdmin, newUser, rpc, rpcError, sql, uid } from "./helpers";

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
    expect(await rpcError(s1.client, "sales_log_interaction", { p_prospect: id, p_kind: "appel", p_summary: "", p_stage: "" })).toMatch(/prospect_opposed/);
    await rpc(s1.client, "sales_log_interaction", { p_prospect: id, p_kind: "reponse", p_summary: "A redemandé à ne pas être contacté", p_stage: "" });
  });

  it("interactions, relances, tableau de bord et entonnoir par canal", async () => {
    const id = (await sql<any>("select id from public.prospects where business_name=$1", [`Pizzeria ${tag}`]))[0].id;
    await rpc(s1.client, "sales_log_interaction", { p_prospect: id, p_kind: "visite", p_summary: "Gérant intéressé", p_stage: "demo_envoyee" });
    expect(await rpcError(s1.client, "sales_log_interaction", { p_prospect: id, p_kind: "visite", p_summary: "", p_stage: "abonnement_payant" })).toMatch(/invalid_input/);
    expect(await rpcError(s2.client, "sales_log_interaction", { p_prospect: id, p_kind: "visite", p_summary: "", p_stage: "" })).toMatch(/not_found/);
    const p = (await sql<any>("select stage, furthest_rank, last_interaction_at from public.prospects where id=$1", [id]))[0];
    expect(p.stage).toBe("demo_envoyee");
    expect(p.furthest_rank).toBe(5);
    expect(p.last_interaction_at).not.toBeNull();
    // Retour en arrière : l'entonnoir garde l'étape la plus avancée.
    await rpc(s1.client, "sales_save_prospect", { p_id: id, p_data: { business_name: `Pizzeria ${tag}`, source: "terrain", stage: "perdu", postal_code: "31000" } });
    expect((await sql<any>("select furthest_rank from public.prospects where id=$1", [id]))[0].furthest_rank).toBe(5);

    const t = await rpc<string>(s1.client, "sales_add_task", { p_prospect: id, p_kind: "relance", p_title: "Relancer après la démo", p_due_on: "2020-01-01" });
    const { data: seenBy2 } = await s2.client.from("prospect_tasks").select("id").eq("id", t);
    expect(seenBy2).toHaveLength(0);
    expect(await rpcError(s2.client, "sales_set_task_done", { p_task: t, p_done: true })).toMatch(/not_found/);

    const d1 = await rpc<any>(s1.client, "sales_dashboard", { p_user: null });
    expect(d1.tasks_overdue).toBe(1);
    expect(d1.by_sales).toBeNull();
    const terrain = d1.by_channel.find((c: any) => c.channel === "terrain");
    expect(terrain).toMatchObject({ total: 3, demo_sent: 1, lost: 1, opted_out: 1 });
    await rpc(s1.client, "sales_set_task_done", { p_task: t, p_done: true });
    expect((await rpc<any>(s1.client, "sales_dashboard", { p_user: null })).tasks_overdue).toBe(0);
    // Un commercial ne peut pas lire le tableau d'un autre : sa portée reste la sienne.
    const d2 = await rpc<any>(s2.client, "sales_dashboard", { p_user: s1.id });
    expect(d2.by_channel.find((c: any) => c.channel === "terrain")).toBeUndefined();
    const da = await rpc<any>(admin.client, "sales_dashboard", { p_user: null });
    expect(da.by_sales.some((s: any) => s.user_id === s1.id && s.total === 3)).toBe(true);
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

  it("les clés de dédoublonnage ne sont pas lisibles par les commerciaux", async () => {
    const r = await s1.client.schema("private" as any).from("prospect_keys").select("*");
    expect(r.data ?? []).toHaveLength(0);
  });
});
