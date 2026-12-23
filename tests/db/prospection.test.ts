import { beforeAll, describe, expect, it } from "vitest";
import { newAdmin, newUser, rpc, rpcError, sql, uid } from "./helpers";

type Report = { inserted: number; completed: number; results: { status: string; id?: string; reason?: string; owner?: string }[] };

describe("Prospection", () => {
  let admin: Awaited<ReturnType<typeof newAdmin>>;
  let s1: Awaited<ReturnType<typeof newUser>>;
  let s2: Awaited<ReturnType<typeof newUser>>;
  let merchant: Awaited<ReturnType<typeof newUser>>;
  const tag = uid();
  const siret = () => String(Math.floor(1e13 + Math.random() * 8.9e13));
  const row = (n: string, o: Record<string, unknown> = {}) => ({ business_name: `${n} ${tag}`, city: "Toulouse", postal_code: "31000", activity: "coffee_shop", sector: "coffee_shop", ...o });
  const add = async (n: string, o: Record<string, unknown> = {}) => (await rpc<Report>(s1.client, "sales_leads_import", { p_rows: [row(n, o)], p_dry_run: false })).results[0].id!;
  const status = (id: string, p_status: string, o: Record<string, unknown> = {}) => ({ p_prospect: id, p_status, p_kind: "", p_note: "", p_variant: "", p_follow_on: null, p_force: false, ...o });
  const lead = async (id: string) => (await sql<any>("select l.*, p.stage, p.instagram, p.email, p.opposed_at, p.source, p.message_variant from public.prospect_leads l join public.prospects p on p.id = l.prospect_id where p.id = $1", [id]))[0];

  beforeAll(async () => {
    admin = await newAdmin();
    [s1, s2, merchant] = await Promise.all([newUser("prosp1"), newUser("prosp2"), newUser("commercant")]);
    await rpc(admin.client, "admin_grant_sales", { p_email: s1.email });
    await rpc(admin.client, "admin_grant_sales", { p_email: s2.email });
  });

  it("aucun accès pour un commerçant, ni pour un autre commercial", async () => {
    const id = await add("Accès", { instagram: `acces_${tag}` });
    expect((await s1.client.from("prospect_leads").select("status").eq("prospect_id", id)).data).toHaveLength(1);
    for (const u of [s2, merchant]) {
      expect((await u.client.from("prospect_leads").select("status").eq("prospect_id", id)).data).toEqual([]);
      expect(await rpcError(u.client, "sales_lead_status", status(id, "interesse"))).toMatch(/not_found|forbidden/);
      expect(await rpcError(u.client, "sales_lead_note", { p_prospect: id, p_type: "note", p_text: "x", p_key: "" })).toMatch(/not_found|forbidden/);
      expect(await rpcError(u.client, "sales_lead_patch", { p_prospect: id, p_data: { notes: "x" } })).toMatch(/not_found|forbidden/);
    }
    expect(await rpcError(merchant.client, "sales_leads_import", { p_rows: [row("X")], p_dry_run: false })).toMatch(/forbidden/);
    expect(await rpcError(merchant.client, "sales_leads_check", { p_rows: [row("X")] })).toMatch(/forbidden/);
    expect((await s1.client.from("prospect_leads").update({ status: "interesse" }).eq("prospect_id", id)).error).not.toBeNull();
  });

  it("aperçu sans écriture, puis import ; relance = aucun doublon, champs vides complétés seulement", async () => {
    const s = siret();
    const rows = [row("Import A", { siret: s, siren: s.slice(0, 9) }), row("Import B", { siret: "123" })];
    const dry = await rpc<Report>(s1.client, "sales_leads_check", { p_rows: rows });
    expect(dry.results.map((r) => r.status)).toEqual(["new", "error"]);
    expect(await sql("select 1 from public.prospects where business_name like $1", [`Import % ${tag}`])).toHaveLength(0);
    const done = await rpc<Report>(s1.client, "sales_leads_import", { p_rows: rows, p_dry_run: false });
    expect(done.inserted).toBe(1);
    const id = done.results[0].id!;
    await rpc(s1.client, "sales_lead_status", status(id, "interesse", { p_kind: "reponse", p_note: "Oui !" }));
    await rpc(s1.client, "sales_lead_patch", { p_prospect: id, p_data: { notes: "Ma note", email: `a-${tag}@exemple.fr` } });
    // Même SIRET sous un autre nom : reconnu ; Instagram vide complété ; email, note et statut intacts.
    const again = await rpc<Report>(s1.client, "sales_leads_import", { p_rows: [row("Autre enseigne", { siret: s, email: "autre@exemple.fr", notes: "écrase ?", instagram: `ig_${tag}`, status: "nouveau" })], p_dry_run: false });
    expect(again).toMatchObject({ inserted: 0, completed: 1 });
    expect(again.results[0]).toMatchObject({ status: "known", reason: "siret", owner: "me", completed: "instagram" });
    expect(await lead(id)).toMatchObject({ status: "interesse", stage: "interesse", email: `a-${tag}@exemple.fr`, instagram: `ig_${tag}` });
    expect((await sql<any>("select notes, business_name from public.prospects where id=$1", [id]))[0]).toEqual({ notes: "Ma note", business_name: `Import A ${tag}` });
    // Un autre commercial ne voit pas la fiche et ne la modifie pas.
    const other = await rpc<Report>(s2.client, "sales_leads_import", { p_rows: [row("Encore", { siret: s, phone: "0561000000" })], p_dry_run: false });
    expect(other.results[0]).toMatchObject({ status: "known", owner: "other" });
    expect(other.results[0].id).toBeUndefined();
  });

  it("contact noté, relance créée, double sollicitation refusée puis confirmée, réponse solde la relance", async () => {
    const id = await add("Contact", { instagram: `contact_${tag}` });
    await rpc(s1.client, "sales_lead_status", status(id, "dm_envoye", { p_kind: "dm", p_variant: "dm_a", p_follow_on: "2099-01-05" }));
    expect(await lead(id)).toMatchObject({ status: "dm_envoye", stage: "contacte", contact_count: 1, last_contact_kind: "dm", source: "dm_instagram", message_variant: "dm_a" });
    expect(await rpcError(s1.client, "sales_lead_status", status(id, "email_envoye", { p_kind: "email" }))).toMatch(/recently_contacted/);
    expect((await lead(id)).status).toBe("dm_envoye");
    await rpc(s1.client, "sales_lead_status", status(id, "email_envoye", { p_kind: "email", p_force: true }));
    expect(await lead(id)).toMatchObject({ status: "email_envoye", contact_count: 2 });
    const open = () => sql("select 1 from public.prospect_tasks where prospect_id=$1 and done_at is null", [id]);
    expect(await open()).toHaveLength(1);
    await rpc(s1.client, "sales_lead_status", status(id, "a_repondu", { p_kind: "reponse" }));
    expect(await open()).toHaveLength(0);
  });

  it("tous les statuts passent ; client payant réservé à Admin ; étapes fines du CRM gardées", async () => {
    const id = await add("Statuts");
    const stages: Record<string, string> = { a_rechercher: "a_qualifier", a_contacter: "a_contacter", dm_envoye: "contacte", email_envoye: "contacte", a_repondu: "reponse_recue",
      interesse: "interesse", a_relancer: "contacte", essai_gratuit: "essai_active", carte_creee: "essai_active", non_interesse: "perdu", nouveau: "a_qualifier" };
    for (const [st, stage] of Object.entries(stages)) {
      await rpc(s1.client, "sales_lead_status", status(id, st));
      expect(await lead(id)).toMatchObject({ status: st, stage });
    }
    expect(await rpcError(s1.client, "sales_lead_status", status(id, "client_payant"))).toMatch(/forbidden/);
    expect(await rpcError(s1.client, "sales_lead_status", status(id, "nimporte"))).toMatch(/invalid_input/);
    // Étape changée depuis la fiche CRM : le statut suit.
    await rpc(s1.client, "sales_log_interaction", { p_prospect: id, p_kind: "rendez_vous", p_summary: "", p_stage: "demo_envoyee", p_variant: "" });
    expect(await lead(id)).toMatchObject({ status: "interesse", stage: "demo_envoyee" });
    await rpc(s1.client, "sales_lead_status", status(id, "interesse"));
    expect((await lead(id)).stage).toBe("demo_envoyee");
  });

  it("opposition : coordonnées effacées, plus aucun contact, jamais réimporté", async () => {
    const s = siret();
    const id = await add("Opposé", { siret: s, instagram: `opp_${tag}`, email: `opp-${tag}@exemple.fr`, facebook: "https://www.facebook.com/opp" });
    await rpc(s1.client, "sales_lead_note", { p_prospect: id, p_type: "message", p_text: "brouillon", p_key: "dm_a" });
    await rpc(s1.client, "sales_lead_status", status(id, "ne_plus_contacter", { p_note: "Stop" }));
    expect(await lead(id)).toMatchObject({ status: "ne_plus_contacter", stage: "ne_plus_contacter", instagram: null, email: null, facebook: null, messages: {} });
    expect(await rpcError(s1.client, "sales_lead_status", status(id, "dm_envoye", { p_kind: "dm", p_force: true }))).toMatch(/prospect_opposed/);
    expect(await rpcError(s1.client, "sales_lead_patch", { p_prospect: id, p_data: { email: "x@exemple.fr" } })).toMatch(/prospect_opposed/);
    for (const o of [{ siret: s }, { instagram: `opp_${tag}` }, { email: `opp-${tag}@exemple.fr` }]) {
      const r = await rpc<Report>(s1.client, "sales_leads_import", { p_rows: [row(`Retour ${uid()}`, { postal_code: "31500", ...o })], p_dry_run: false });
      expect(r.results[0].status).toBe("opposed");
    }
    expect(await lead(id)).toMatchObject({ email: null, instagram: null });
  });

  it("refus au registre : messages bloqués, visite possible, déblocage par Admin seulement", async () => {
    const id = await add("Registre", { rne_opposition: true, instagram: `rne_${tag}` });
    expect(await rpcError(s1.client, "sales_lead_status", status(id, "dm_envoye", { p_kind: "dm", p_force: true }))).toMatch(/rne_locked/);
    expect(await rpcError(s1.client, "sales_lead_note", { p_prospect: id, p_type: "debloquer_rne", p_text: "moi", p_key: "" })).toMatch(/forbidden/);
    await rpc(s1.client, "sales_lead_patch", { p_prospect: id, p_data: { rne_opposition: false, notes: "n" } });
    expect((await lead(id)).rne_opposition).toBe(true);
    await rpc(s1.client, "sales_lead_status", status(id, "a_relancer", { p_kind: "visite" }));
    await rpc(admin.client, "sales_lead_note", { p_prospect: id, p_type: "debloquer_rne", p_text: "Il nous a écrit", p_key: "" });
    await rpc(s1.client, "sales_lead_status", status(id, "dm_envoye", { p_kind: "dm", p_force: true }));
    expect((await lead(id)).status).toBe("dm_envoye");
  });

  it("note, erreur, exclusion et message personnalisé", async () => {
    const id = await add("Notes");
    const n = (p_type: string, p_text: string, p_key = "") => rpc(s1.client, "sales_lead_note", { p_prospect: id, p_type, p_text, p_key });
    await n("note", "Passe le matin"); await n("erreur", "Mauvaise adresse"); await n("exclure", "Fermé"); await n("message", "Mon texte", "dm_a");
    expect(await lead(id)).toMatchObject({ error_note: "Mauvaise adresse", excluded_reason: "Fermé", messages: { dm_a: "Mon texte" } });
    await n("message", "", "dm_a"); await n("exclure", "");
    expect(await lead(id)).toMatchObject({ messages: {}, excluded_reason: null });
    const h = await sql<any>("select action from public.prospect_history where prospect_id=$1 order by id", [id]);
    expect(h.map((x) => x.action)).toEqual(["create", "note", "erreur", "exclure", "exclure"]);
  });

  it("ancienne base : déjà contacté avec sa date, client payant refusé à un commercial", async () => {
    const r = await rpc<Report>(s1.client, "sales_leads_import", { p_rows: [
      row("Ancien", { status: "email_envoye", last_contact_on: "2026-10-01" }), row("Stop", { status: "ne_plus_contacter", email: `stop-${tag}@exemple.fr` }), row("Payant", { status: "client_payant" })], p_dry_run: false });
    expect(r.results.map((x) => x.status)).toEqual(["new", "new", "error"]);
    expect(await lead(r.results[0].id!)).toMatchObject({ status: "email_envoye", stage: "contacte", contact_count: 1 });
    expect(await lead(r.results[1].id!)).toMatchObject({ status: "ne_plus_contacter", email: null });
    // Déjà dans la base sans contact : l'ancien contact ou refus est repris ; une fiche déjà travaillée ne recule pas.
    const [a, b, c] = [await add("Vierge"), await add("Refus"), await add("Avancé")];
    await rpc(s1.client, "sales_lead_status", status(c, "interesse"));
    const back = await rpc<Report>(s1.client, "sales_leads_import", { p_rows: [row("Vierge", { status: "email_envoye" }), row("Refus", { status: "ne_plus_contacter" }), row("Avancé", { status: "email_envoye" })], p_dry_run: false });
    expect(back).toMatchObject({ inserted: 0 });
    expect(await lead(a)).toMatchObject({ status: "email_envoye", contact_count: 1 });
    expect(await lead(b)).toMatchObject({ status: "ne_plus_contacter" });
    expect(await lead(c)).toMatchObject({ status: "interesse", contact_count: 0 });
  });
});
