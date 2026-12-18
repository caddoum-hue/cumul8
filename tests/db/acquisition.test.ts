import { beforeAll, describe, expect, it } from "vitest";
import { createClient } from "@supabase/supabase-js";
import { admin as service, anon, ANON_KEY, key, newAdmin, newCard, newEstablishment, newUser, rpc, rpcError, sql, SUPABASE_URL, uid } from "./helpers";

async function gerantAvecCanal(meta: Record<string, unknown>) {
  const email = `acq-${uid()}@test.cumul8.local`;
  const password = `Pw-${uid()}-${uid()}`;
  const { data, error } = await service.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: meta });
  if (error) throw error;
  const client = createClient(SUPABASE_URL, ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
  await client.auth.signInWithPassword({ email, password });
  return { client, id: data.user.id };
}

describe("mesure des sources d'acquisition", () => {
  let adm: Awaited<ReturnType<typeof newAdmin>>;
  beforeAll(async () => { adm = await newAdmin(); });

  it("compteurs anonymes : incrément, valeurs refusées, table illisible", async () => {
    const avant = await sql<{ n: number }>("select coalesce(sum(n),0)::int n from private.site_daily_counts where event='visite' and canal='tiktok'");
    await rpc(anon(), "track_site_event", { p_event: "visite", p_canal: "tiktok" });
    await rpc(anon(), "track_site_event", { p_event: "visite", p_canal: "tiktok" });
    const apres = await sql<{ n: number }>("select coalesce(sum(n),0)::int n from private.site_daily_counts where event='visite' and canal='tiktok'");
    expect(apres[0].n - avant[0].n).toBe(2);
    expect(await rpcError(anon(), "track_site_event", { p_event: "achat", p_canal: "tiktok" })).toMatch(/invalid_input/);
    expect(await rpcError(anon(), "track_site_event", { p_event: "visite", p_canal: "facebook-ads" })).toMatch(/invalid_input/);
    const { error } = await anon().schema("private" as never).from("site_daily_counts").select("*");
    expect(error).not.toBeNull();
  });

  it("le canal déclaré à l'inscription est copié dans le profil, nettoyé, et non modifiable", async () => {
    const g = await gerantAvecCanal({ display_name: "Test", acq_canal: "commercial", acq_code: "jean-01", acq_campagne: "Tournee-Carmes" });
    const [p] = await sql<any>("select acq_canal, acq_code, acq_campagne from public.profiles where id=$1", [g.id]);
    expect(p).toEqual({ acq_canal: "commercial", acq_code: "JEAN-01", acq_campagne: "tournee-carmes" });
    const bad = await gerantAvecCanal({ acq_canal: "pirate", acq_code: "<x>" });
    const [q] = await sql<any>("select acq_canal, acq_code from public.profiles where id=$1", [bad.id]);
    expect(q).toEqual({ acq_canal: null, acq_code: null });
    const { error } = await g.client.from("profiles").update({ acq_canal: "tiktok" }).eq("id", g.id);
    expect(error).not.toBeNull();
  });

  it("tableau Admin : entonnoir par canal jusqu'au cadeau, réservé à l'admin MFA", async () => {
    const g = await gerantAvecCanal({ acq_canal: "partenaire", acq_code: `P${uid().toUpperCase()}` });
    const est = await newEstablishment(g.client, { threshold: 2, cooldown: 0 });
    const card = await newCard(est.slug);
    const looked = await rpc<any>(g.client, "staff_lookup", { p_est: est.id, p_scan_token: card.scan });
    await rpc(g.client, "staff_add_stamp", { p_est: est.id, p_card_id: looked.card_id, p_idempotency_key: key() });
    await rpc(g.client, "staff_add_stamp", { p_est: est.id, p_card_id: looked.card_id, p_idempotency_key: key() });

    const r = await rpc<any>(adm.client, "admin_acquisition", { p_days: 30 });
    const ligne = r.comptes.find((c: any) => c.canal === "partenaire");
    expect(ligne.comptes).toBeGreaterThanOrEqual(1);
    for (const k of ["email_confirme", "programme_active", "premiere_carte", "premier_tampon", "premier_cadeau"]) expect(ligne[k], k).toBeGreaterThanOrEqual(1);
    expect(ligne.payant).toBe(0);
    expect(Object.keys(ligne.codes).length).toBeGreaterThanOrEqual(1);
    expect(r.site.some((s: any) => s.canal === "tiktok" && s.event === "visite")).toBe(true);

    const simple = await newUser("acq-non-admin");
    expect(await rpcError(simple.client, "admin_acquisition", { p_days: 30 })).toMatch(/forbidden/);
    expect(await rpcError(anon(), "admin_acquisition", { p_days: 30 })).toMatch(/not_authenticated|permission/);
  });
});
