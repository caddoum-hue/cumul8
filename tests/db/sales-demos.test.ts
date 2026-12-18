import { describe, it, expect, beforeAll } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { anon, newAdmin, newUser, rpc, rpcError, sql } from "./helpers";

const LOGO = readFileSync(path.join(__dirname, "../e2e/fixtures/logo-test.png")).toString("base64");
const demo = (o: Record<string, unknown> = {}) => ({
  p_id: null, p_business: "Snack du Canal", p_template: "snack", p_city: "Toulouse", p_brand_color: "#111111",
  p_text_color: "#ffffff", p_stamp_color: "#FF6542", p_stamp_icon: "snack", p_show_name: true,
  p_eligible: "menu acheté", p_threshold: 10, p_reward: "un menu offert", p_conditions: "Hors livraison.",
  p_prospect: null, p_logo: null, p_logo_width: null, p_logo_height: null, p_logo_authorized: false, ...o,
});

describe("Démonstrations commerciales", () => {
  let sales1: Awaited<ReturnType<typeof newUser>>;
  let sales2: Awaited<ReturnType<typeof newUser>>;
  let admin: Awaited<ReturnType<typeof newAdmin>>;

  beforeAll(async () => {
    admin = await newAdmin();
    sales1 = await newUser("demo-sales1");
    sales2 = await newUser("demo-sales2");
    await rpc(admin.client, "admin_grant_sales", { p_email: sales1.email });
    await rpc(admin.client, "admin_grant_sales", { p_email: sales2.email });
  });

  it("un commercial crée une démo : lien privé lisible sans compte, rien en production", async () => {
    const before = await sql<{ n: string }>("select (select count(*) from public.establishments) + (select count(*) from public.cards) as n");
    const d = await rpc<{ id: string; token: string }>(sales1.client, "sales_demo_save", demo());
    expect(d.token).toMatch(/^[A-Za-z0-9_-]{24}$/);
    const after = await sql<{ n: string }>("select (select count(*) from public.establishments) + (select count(*) from public.cards) as n");
    expect(after[0].n).toBe(before[0].n);

    const pub = await rpc<any>(anon(), "demo_public", { p_token: d.token, p_count_view: true });
    expect(pub).toMatchObject({ business_name: "Snack du Canal", text_color: "#FFFFFF", threshold: 10, reward_label: "un menu offert" });
    expect(pub).not.toHaveProperty("created_by");
    expect(pub).not.toHaveProperty("views");
    const [row] = await sql<{ views: number; created_by: string }>("select views, created_by from public.sales_demos where id = $1", [d.id]);
    expect(row).toMatchObject({ views: 1, created_by: sales1.id });
    expect(await rpc(anon(), "demo_public", { p_token: "inconnu-inconnu-inconnu" })).toBeNull();
  });

  it("chaque commercial ne voit et ne modifie que ses démos ; un utilisateur ordinaire ne peut rien créer", async () => {
    const d = await rpc<{ id: string }>(sales1.client, "sales_demo_save", demo({ p_business: "Pizza Roma" }));
    const mine = await sales1.client.from("sales_demos").select("id").eq("id", d.id);
    expect(mine.data).toHaveLength(1);
    const theirs = await sales2.client.from("sales_demos").select("id").eq("id", d.id);
    expect(theirs.data ?? []).toHaveLength(0);
    expect(await rpcError(sales2.client, "sales_demo_save", demo({ p_id: d.id }))).toMatch(/not_found/);
    expect(await rpcError(sales2.client, "sales_demo_set_status", { p_id: d.id, p_action: "revoke" })).toMatch(/not_found/);
    const u = await newUser("demo-ordinaire");
    expect(await rpcError(u.client, "sales_demo_save", demo())).toMatch(/forbidden/);
    expect(await rpcError(anon(), "sales_demo_save", demo())).toMatch(/permission|not_authenticated/);
    const direct = await sales1.client.from("sales_demos").update({ business_name: "Piraté" }).eq("id", d.id).select();
    expect(direct.data ?? []).toHaveLength(0);
  });

  it("logo : seulement avec l'accord du commerce ; formats et valeurs contrôlés", async () => {
    expect(await rpcError(sales1.client, "sales_demo_save", demo({ p_logo: LOGO, p_logo_width: 600, p_logo_height: 600 }))).toMatch(/invalid_input/);
    const d = await rpc<{ id: string; token: string }>(sales1.client, "sales_demo_save",
      demo({ p_logo: LOGO, p_logo_width: 600, p_logo_height: 600, p_logo_authorized: true }));
    expect((await rpc<any>(anon(), "demo_public", { p_token: d.token })).logo_base64).toBe(LOGO);
    // null = inchangé ; '' = retiré
    await rpc(sales1.client, "sales_demo_save", demo({ p_id: d.id, p_business: "Renommé" }));
    expect((await rpc<any>(anon(), "demo_public", { p_token: d.token })).logo_base64).toBe(LOGO);
    await rpc(sales1.client, "sales_demo_save", demo({ p_id: d.id, p_logo: "" }));
    expect((await rpc<any>(anon(), "demo_public", { p_token: d.token })).logo_base64).toBeNull();
    expect(await rpcError(sales1.client, "sales_demo_save", demo({ p_logo: "PHN2Zz4=".repeat(20), p_logo_authorized: true, p_logo_width: 20, p_logo_height: 20 }))).toMatch(/invalid_input/);
    expect(await rpcError(sales1.client, "sales_demo_save", demo({ p_threshold: 40 }))).toMatch(/invalid_input/);
    expect(await rpcError(sales1.client, "sales_demo_save", demo({ p_template: "casino" }))).toMatch(/invalid_input/);
    expect(await rpcError(sales1.client, "sales_demo_save", demo({ p_brand_color: "rouge" }))).toMatch(/invalid_input/);
  });

  it("prospect rattaché : uniquement un prospect du commercial", async () => {
    const pid = await rpc<string>(sales1.client, "sales_upsert_prospect", { p_id: null, p_business: "Barber 31", p_sector: "barbier", p_city: "Toulouse", p_contact_name: "", p_contact: "", p_source: "terrain", p_do_not_contact: false, p_stage: "a_contacter", p_notes: "", p_next_action: "", p_next_action_on: null });
    const d = await rpc<{ id: string }>(sales1.client, "sales_demo_save", demo({ p_prospect: pid }));
    expect((await sql("select prospect_id from public.sales_demos where id = $1", [d.id]))[0]).toMatchObject({ prospect_id: pid });
    expect(await rpcError(sales2.client, "sales_demo_save", demo({ p_prospect: pid }))).toMatch(/not_found/);
  });

  it("révocation et expiration coupent le lien ; prolongation possible tant que non révoquée", async () => {
    const d = await rpc<{ id: string; token: string }>(sales1.client, "sales_demo_save", demo());
    await sql("update public.sales_demos set expires_at = now() - interval '1 minute' where id = $1", [d.id]);
    expect(await rpc(anon(), "demo_public", { p_token: d.token })).toBeNull();
    await rpc(sales1.client, "sales_demo_set_status", { p_id: d.id, p_action: "extend" });
    expect(await rpc(anon(), "demo_public", { p_token: d.token })).not.toBeNull();
    await rpc(sales1.client, "sales_demo_set_status", { p_id: d.id, p_action: "revoke" });
    expect(await rpc(anon(), "demo_public", { p_token: d.token })).toBeNull();
    expect(await rpcError(sales1.client, "sales_demo_set_status", { p_id: d.id, p_action: "extend" })).toMatch(/invalid_input/);
    // L'administrateur peut révoquer la démo d'un commercial.
    const d2 = await rpc<{ id: string; token: string }>(sales2.client, "sales_demo_save", demo());
    await rpc(admin.client, "sales_demo_set_status", { p_id: d2.id, p_action: "revoke" });
    expect(await rpc(anon(), "demo_public", { p_token: d2.token })).toBeNull();
  });

  it("un commercial dont le rôle est retiré ne peut plus créer de démo", async () => {
    const s = await newUser("demo-ex-sales");
    await rpc(admin.client, "admin_grant_sales", { p_email: s.email });
    await rpc(s.client, "sales_demo_save", demo());
    await rpc(admin.client, "admin_revoke_sales", { p_user: s.id });
    expect(await rpcError(s.client, "sales_demo_save", demo())).toMatch(/forbidden/);
    const seen = await s.client.from("sales_demos").select("id");
    expect(seen.data ?? []).toHaveLength(0);
  });
});
