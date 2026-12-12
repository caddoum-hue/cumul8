import { describe, it, expect, beforeAll } from "vitest";
import { anon, newAdmin, newCard, newEstablishment, newUser, rpc, rpcError, sql } from "./helpers";

describe("Admin et Sales", () => {
  let admin: Awaited<ReturnType<typeof newAdmin>>;
  let sales1: Awaited<ReturnType<typeof newUser>>;
  let sales2: Awaited<ReturnType<typeof newUser>>;

  beforeAll(async () => {
    admin = await newAdmin();
    sales1 = await newUser("sales1");
    sales2 = await newUser("sales2");
    await rpc(admin.client, "admin_grant_sales", { p_email: sales1.email });
    await rpc(admin.client, "admin_grant_sales", { p_email: sales2.email });
  });

  it("le drapeau admin sans MFA ne donne aucun accès", async () => {
    const half = await newUser("admin-sans-mfa");
    await sql("update public.profiles set is_platform_admin = true where id = $1", [half.id]);
    expect(await rpcError(half.client, "admin_overview")).toMatch(/forbidden/);
    const access = await rpc<any>(half.client, "my_platform_access");
    expect(access).toMatchObject({ admin_flag: true, admin: false });
  });

  it("un utilisateur ordinaire ne peut ni lire ni s'attribuer de rôle", async () => {
    const u = await newUser("ordinaire");
    expect(await rpcError(u.client, "admin_overview")).toMatch(/forbidden/);
    expect(await rpcError(u.client, "admin_grant_sales", { p_email: u.email })).toMatch(/forbidden/);
    const ins = await u.client.from("platform_roles").insert({ user_id: u.id, role: "sales", granted_by: u.id });
    expect(ins.error).not.toBeNull();
    expect(await rpcError(u.client, "sales_upsert_prospect", { p_id: null, p_business: "X", p_sector: "", p_city: "", p_contact_name: "", p_contact: "", p_source: "terrain", p_do_not_contact: false, p_stage: "a_contacter", p_notes: "", p_next_action: "", p_next_action_on: null })).toMatch(/forbidden/);
  });

  it("admin (MFA) : vue d'ensemble, désactivation et réactivation sans effacement, journal", async () => {
    const owner = await newUser("owner-admin");
    const est = await newEstablishment(owner.client);
    await newCard(est.slug);
    const ov = await rpc<any>(admin.client, "admin_overview");
    expect(ov.pilots_in_trial).toBeGreaterThanOrEqual(1);
    expect(ov.mrr_cents).toBe(0);
    const list = await rpc<any[]>(admin.client, "admin_list_establishments");
    const row = list.find((e) => e.id === est.id);
    expect(row.owner_email).toBe(owner.email);
    expect(row.cards).toBe(1);
    expect(await rpcError(admin.client, "admin_set_establishment_status", { p_est: est.id, p_status: "disabled", p_reason: "" })).toMatch(/invalid_input/);
    await rpc(admin.client, "admin_set_establishment_status", { p_est: est.id, p_status: "disabled", p_reason: "impayé" });
    expect(await rpcError(anon(), "create_card", { p_slug: est.slug })).toMatch(/establishment_inactive/);
    await rpc(admin.client, "admin_set_establishment_status", { p_est: est.id, p_status: "active", p_reason: "régularisé" });
    expect((await sql("select count(*)::int n from public.cards where establishment_id=$1", [est.id]))[0].n).toBe(1);
    expect((await sql("select count(*)::int n from public.audit_log where establishment_id=$1 and action='admin.establishment_status'", [est.id]))[0].n).toBe(2);
    // Pas d'accès aux cartes des clients finaux.
    const { data } = await admin.client.from("cards").select("*").eq("establishment_id", est.id);
    expect(data ?? []).toHaveLength(0);
  });

  it("commerciaux : chacun ne voit que ses prospects ; « payant vérifié » réservé à Admin ; attribution verrouillée", async () => {
    const base = { p_sector: "snack", p_city: "Toulouse", p_contact_name: "Gérant", p_contact: "contact@exemple.fr", p_source: "terrain", p_do_not_contact: false, p_notes: "", p_next_action: "Rappeler", p_next_action_on: "2026-12-15" };
    const id = await rpc<string>(sales1.client, "sales_upsert_prospect", { ...base, p_id: null, p_business: "Snack A", p_stage: "a_contacter" });
    const { data: seen2 } = await sales2.client.from("prospects").select("id").eq("id", id);
    expect(seen2).toHaveLength(0);
    expect(await rpcError(sales2.client, "sales_upsert_prospect", { ...base, p_id: id, p_business: "Volé", p_stage: "demo" })).toMatch(/not_found/);
    expect(await rpcError(sales1.client, "sales_upsert_prospect", { ...base, p_id: id, p_business: "Snack A", p_stage: "payant_verifie" })).toMatch(/forbidden/);
    await rpc(sales1.client, "sales_upsert_prospect", { ...base, p_id: id, p_business: "Snack A", p_stage: "pilote" });
    const p = await sql<{ attribution_locked_at: string | null }>("select attribution_locked_at from public.prospects where id=$1", [id]);
    expect(p[0].attribution_locked_at).not.toBeNull();
    expect(await rpcError(sales1.client, "admin_reassign_prospect", { p_prospect: id, p_sales: sales1.id, p_reason: "x" })).toMatch(/forbidden/);
    await rpc(admin.client, "admin_reassign_prospect", { p_prospect: id, p_sales: sales2.id, p_reason: "litige tranché" });
    const hist = await sql("select action from public.prospect_history where prospect_id=$1 order by id", [id]);
    expect(hist.map((h: any) => h.action)).toEqual(["create", "stage", "reassign"]);
    // Refus de contact : les coordonnées sont effacées.
    await rpc(sales2.client, "sales_upsert_prospect", { ...base, p_id: id, p_business: "Snack A", p_stage: "perdu", p_do_not_contact: true });
    expect((await sql<{ contact: string | null }>("select contact from public.prospects where id=$1", [id]))[0].contact).toBeNull();
  });

  it("demande de démo entrante : visible par Admin seulement, distribuée à un commercial", async () => {
    await rpc(anon(), "submit_demo_request", { p_business: "Café entrant", p_name: "Paul", p_contact: "paul@exemple.fr", p_sector: "cafe", p_message: null });
    const { data: bySales } = await sales1.client.from("demo_requests").select("*");
    expect(bySales ?? []).toHaveLength(0);
    const reqs = await rpc<any[]>(admin.client, "admin_list_demo_requests");
    const req = reqs.find((r) => r.business_name === "Café entrant");
    const pid = await rpc<string>(admin.client, "admin_assign_demo_request", { p_request: req.id, p_sales: sales1.id });
    const { data: mine } = await sales1.client.from("prospects").select("business_name, source").eq("id", pid);
    expect(mine).toEqual([{ business_name: "Café entrant", source: "site" }]);
    expect(await rpcError(admin.client, "admin_assign_demo_request", { p_request: req.id, p_sales: sales2.id })).toMatch(/not_found/);
  });

  it("commercial révoqué : plus d'accès", async () => {
    const s = await newUser("sales-revoque");
    await rpc(admin.client, "admin_grant_sales", { p_email: s.email });
    await rpc(admin.client, "admin_revoke_sales", { p_user: s.id });
    expect(await rpcError(s.client, "sales_upsert_prospect", { p_id: null, p_business: "X", p_sector: "", p_city: "", p_contact_name: "", p_contact: "", p_source: "terrain", p_do_not_contact: false, p_stage: "a_contacter", p_notes: "", p_next_action: "", p_next_action_on: null })).toMatch(/forbidden/);
  });
});
