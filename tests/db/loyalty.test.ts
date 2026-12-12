import { describe, it, expect, beforeAll } from "vitest";
import { admin, anon, key, newCard, newEstablishment, newUser, rpc, rpcError, sql } from "./helpers";

describe("Isolation, droits et intégrité des tampons", () => {
  let ownerA: Awaited<ReturnType<typeof newUser>>;
  let ownerB: Awaited<ReturnType<typeof newUser>>;
  let staffA: Awaited<ReturnType<typeof newUser>>;
  let estA: { id: string; slug: string };
  let estB: { id: string; slug: string };

  beforeAll(async () => {
    ownerA = await newUser("owner-a");
    ownerB = await newUser("owner-b");
    staffA = await newUser("staff-a");
    estA = await newEstablishment(ownerA.client, { threshold: 8, cooldown: 0 });
    estB = await newEstablishment(ownerB.client, { threshold: 8, cooldown: 0 });
    const token = await rpc<string>(ownerA.client, "create_invitation", { p_est: estA.id, p_email: staffA.email });
    await rpc(staffA.client, "accept_invitation", { p_token: token });
  });

  it("un visiteur anonyme ne lit aucune table et ne peut pas créditer", async () => {
    const v = anon();
    for (const t of ["establishments", "cards", "loyalty_events", "rewards", "card_secrets", "memberships", "audit_log"]) {
      const { data, error } = await v.from(t).select("*").limit(1);
      expect(error !== null || (data ?? []).length === 0, t).toBe(true);
    }
    const card = await newCard(estA.slug);
    const lookup = await v.rpc("staff_lookup", { p_est: estA.id, p_scan_token: card.scan });
    expect(lookup.error).not.toBeNull();
    const stamp = await v.rpc("staff_add_stamp", { p_est: estA.id, p_card_id: "00000000-0000-0000-0000-000000000000", p_idempotency_key: key() });
    expect(stamp.error).not.toBeNull();
  });

  it("le QR public crée une carte à 0 tampon, jamais un tampon", async () => {
    const card = await newCard(estA.slug);
    const view = await rpc<any>(card.visitor, "card_view", { p_access_secret: card.access_secret });
    expect(view.stamp_balance).toBe(0);
    expect(view.scan_token).toBeNull();
    // Créer plusieurs cartes ne crédite rien non plus.
    const events = await sql("select count(*)::int n from public.loyalty_events where establishment_id=$1", [estA.id]);
    expect(events[0].n).toBe(0);
  });

  it("aucune écriture directe dans le registre, ni rôle auto-attribué", async () => {
    const ins = await ownerA.client.from("loyalty_events").insert({ establishment_id: estA.id });
    expect(ins.error).not.toBeNull();
    const mem = await ownerB.client.from("memberships").insert({ establishment_id: estA.id, user_id: ownerB.id, role: "owner" });
    expect(mem.error).not.toBeNull();
    const adm = await ownerA.client.from("profiles").update({ is_platform_admin: true }).eq("id", ownerA.id);
    expect(adm.error).not.toBeNull();
    const rows = await sql<{ is_platform_admin: boolean }>("select is_platform_admin from public.profiles where id=$1", [ownerA.id]);
    expect(rows[0].is_platform_admin).toBe(false);
  });

  it("refuse les accès croisés entre commerces", async () => {
    const card = await newCard(estA.slug);
    // B ne peut pas agir au nom de A.
    expect(await rpcError(ownerB.client, "staff_lookup", { p_est: estA.id, p_scan_token: card.scan })).toMatch(/forbidden/);
    // B ne retrouve pas la carte de A depuis son propre établissement.
    expect(await rpcError(ownerB.client, "staff_lookup", { p_est: estB.id, p_scan_token: card.scan })).toMatch(/card_not_found/);
    const looked = await rpc<any>(staffA.client, "staff_lookup", { p_est: estA.id, p_scan_token: card.scan });
    expect(await rpcError(ownerB.client, "staff_add_stamp", { p_est: estB.id, p_card_id: looked.card_id, p_idempotency_key: key() })).toMatch(/card_not_found/);
    // Lecture directe : B ne voit rien de A.
    for (const t of ["establishments", "cards", "loyalty_events", "rewards", "programs"]) {
      const { data } = await ownerB.client.from(t).select("*").eq(t === "establishments" ? "id" : "establishment_id", estA.id);
      expect(data ?? [], t).toHaveLength(0);
    }
  });

  it("l'employé crédite mais ne lit pas les cartes ni ne corrige", async () => {
    const card = await newCard(estA.slug);
    const looked = await rpc<any>(staffA.client, "staff_lookup", { p_est: estA.id, p_scan_token: card.scan });
    const res = await rpc<any>(staffA.client, "staff_add_stamp", { p_est: estA.id, p_card_id: looked.card_id, p_idempotency_key: key() });
    expect(res.stamp_balance).toBe(1);
    const { data } = await staffA.client.from("cards").select("*").eq("establishment_id", estA.id);
    expect(data ?? []).toHaveLength(0);
    expect(await rpcError(staffA.client, "owner_reverse_stamp", { p_est: estA.id, p_event_id: res.event_id, p_reason: "x", p_idempotency_key: key() })).toMatch(/forbidden/);
    expect(await rpcError(staffA.client, "create_invitation", { p_est: estA.id, p_email: "x@y.fr" })).toMatch(/forbidden/);
  });

  it("double clic : la même clé d'idempotence ne crédite qu'une fois", async () => {
    const card = await newCard(estA.slug);
    const looked = await rpc<any>(staffA.client, "staff_lookup", { p_est: estA.id, p_scan_token: card.scan });
    const k = key();
    const [a, b] = await Promise.all([
      rpc<any>(staffA.client, "staff_add_stamp", { p_est: estA.id, p_card_id: looked.card_id, p_idempotency_key: k }),
      rpc<any>(staffA.client, "staff_add_stamp", { p_est: estA.id, p_card_id: looked.card_id, p_idempotency_key: k }),
    ]);
    expect([a.replayed, b.replayed].sort()).toEqual([false, true]);
    expect(a.stamp_balance).toBe(1);
    expect(b.stamp_balance).toBe(1);
  });

  it("scans concurrents au seuil : un seul cadeau, surplus conservé", async () => {
    const card = await newCard(estA.slug);
    const looked = await rpc<any>(staffA.client, "staff_lookup", { p_est: estA.id, p_scan_token: card.scan });
    for (let i = 0; i < 7; i++) {
      await rpc(staffA.client, "staff_add_stamp", { p_est: estA.id, p_card_id: looked.card_id, p_idempotency_key: key() });
    }
    const results = await Promise.all(
      Array.from({ length: 5 }, () =>
        rpc<any>(ownerA.client, "staff_add_stamp", { p_est: estA.id, p_card_id: looked.card_id, p_idempotency_key: key() })),
    );
    expect(results.filter((r) => r.reward_earned)).toHaveLength(1);
    const view = await rpc<any>(card.visitor, "card_view", { p_access_secret: card.access_secret });
    expect(view.stamp_balance).toBe(4); // 7 + 5 = 12 = 8 + 4
    expect(view.rewards_available).toHaveLength(1);
  });

  it("cadeau : utilisation unique, même en concurrence, et cadeau visible indépendamment du nouveau cycle", async () => {
    const card = await newCard(estA.slug);
    const looked = await rpc<any>(staffA.client, "staff_lookup", { p_est: estA.id, p_scan_token: card.scan });
    let last: any;
    for (let i = 0; i < 9; i++) {
      last = await rpc<any>(staffA.client, "staff_add_stamp", { p_est: estA.id, p_card_id: looked.card_id, p_idempotency_key: key() });
    }
    expect(last.stamp_balance).toBe(1);
    expect(last.rewards_available).toHaveLength(1);
    const rewardId = last.rewards_available[0].id;
    const attempts = await Promise.all([1, 2, 3].map(() =>
      staffA.client.rpc("staff_redeem_reward", { p_est: estA.id, p_reward_id: rewardId, p_idempotency_key: key() })));
    expect(attempts.filter((a) => !a.error)).toHaveLength(1);
    expect(attempts.filter((a) => a.error?.message.includes("reward_not_available"))).toHaveLength(2);
    const events = await sql("select count(*)::int n from public.loyalty_events where card_id=$1 and kind='reward_redeemed'", [looked.card_id]);
    expect(events[0].n).toBe(1);
  });

  it("délai anti double scan : refus, dérogation réservée au gérant et journalisée", async () => {
    const est = await newEstablishment(ownerA.client, { threshold: 8 });
    const tok = await rpc<string>(ownerA.client, "create_invitation", { p_est: est.id, p_email: staffA.email });
    await rpc(staffA.client, "accept_invitation", { p_token: tok });
    const card = await newCard(est.slug);
    const looked = await rpc<any>(staffA.client, "staff_lookup", { p_est: est.id, p_scan_token: card.scan });
    await rpc(staffA.client, "staff_add_stamp", { p_est: est.id, p_card_id: looked.card_id, p_idempotency_key: key() });
    expect(await rpcError(staffA.client, "staff_add_stamp", { p_est: est.id, p_card_id: looked.card_id, p_idempotency_key: key() })).toMatch(/cooldown/);
    expect(await rpcError(staffA.client, "staff_add_stamp", { p_est: est.id, p_card_id: looked.card_id, p_idempotency_key: key(), p_cooldown_override: true, p_reason: "deux formules" })).toMatch(/forbidden/);
    expect(await rpcError(ownerA.client, "staff_add_stamp", { p_est: est.id, p_card_id: looked.card_id, p_idempotency_key: key(), p_cooldown_override: true })).toMatch(/forbidden/);
    const ok = await rpc<any>(ownerA.client, "staff_add_stamp", { p_est: est.id, p_card_id: looked.card_id, p_idempotency_key: key(), p_cooldown_override: true, p_reason: "deux formules" });
    expect(ok.stamp_balance).toBe(2);
    const audit = await sql("select count(*)::int n from public.audit_log where establishment_id=$1 and action='stamp.cooldown_override'", [est.id]);
    expect(audit[0].n).toBe(1);
  });

  it("annulation motivée : compensation, pas de double annulation, blocage si cadeau déjà utilisé", async () => {
    const card = await newCard(estA.slug);
    const looked = await rpc<any>(staffA.client, "staff_lookup", { p_est: estA.id, p_scan_token: card.scan });
    const ids: number[] = [];
    let last: any;
    for (let i = 0; i < 8; i++) {
      last = await rpc<any>(staffA.client, "staff_add_stamp", { p_est: estA.id, p_card_id: looked.card_id, p_idempotency_key: key() });
      ids.push(last.event_id);
    }
    expect(last.reward_earned).toBe(true);
    expect(await rpcError(ownerA.client, "owner_reverse_stamp", { p_est: estA.id, p_event_id: ids[7], p_reason: "", p_idempotency_key: key() })).toMatch(/invalid_input/);
    // Solde à 0, cadeau disponible : l'annulation retire le cadeau et rend 7 tampons.
    const r1 = await rpc<any>(ownerA.client, "owner_reverse_stamp", { p_est: estA.id, p_event_id: ids[7], p_reason: "erreur de caisse", p_idempotency_key: key() });
    expect(r1.stamp_balance).toBe(7);
    expect(r1.rewards_available).toHaveLength(0);
    expect(await rpcError(ownerA.client, "owner_reverse_stamp", { p_est: estA.id, p_event_id: ids[7], p_reason: "encore", p_idempotency_key: key() })).toMatch(/already_reversed/);
    // On regagne le cadeau, on l'utilise, puis on tente d'annuler un tampon : refusé.
    const again = await rpc<any>(staffA.client, "staff_add_stamp", { p_est: estA.id, p_card_id: looked.card_id, p_idempotency_key: key() });
    expect(again.rewards_available).toHaveLength(1);
    await rpc(staffA.client, "staff_redeem_reward", { p_est: estA.id, p_reward_id: again.rewards_available[0].id, p_idempotency_key: key() });
    expect(await rpcError(ownerA.client, "owner_reverse_stamp", { p_est: estA.id, p_event_id: ids[0], p_reason: "test", p_idempotency_key: key() })).toMatch(/reward_already_used/);
    // Le registre reste immuable, même pour un super-utilisateur.
    await expect(sql("update public.loyalty_events set delta=5 where id=$1", [ids[0]])).rejects.toThrow(/immutable_ledger/);
    await expect(sql("delete from public.loyalty_events where id=$1", [ids[0]])).rejects.toThrow(/immutable_ledger/);
  });

  it("invitations : usage unique, email lié, expiration ; employé révoqué bloqué", async () => {
    const staff2 = await newUser("staff-2");
    const intruder = await newUser("intrus");
    const tok = await rpc<string>(ownerA.client, "create_invitation", { p_est: estA.id, p_email: staff2.email });
    expect(await rpcError(intruder.client, "accept_invitation", { p_token: tok })).toMatch(/invitation_invalid/);
    await rpc(staff2.client, "accept_invitation", { p_token: tok });
    expect(await rpcError(staff2.client, "accept_invitation", { p_token: tok })).toMatch(/invitation_invalid/);

    const staff3 = await newUser("staff-3");
    const tok3 = await rpc<string>(ownerA.client, "create_invitation", { p_est: estA.id, p_email: staff3.email });
    await sql("update public.invitations set expires_at = now() - interval '1 minute' where email=$1", [staff3.email]);
    expect(await rpcError(staff3.client, "accept_invitation", { p_token: tok3 })).toMatch(/invitation_invalid/);

    const card = await newCard(estA.slug);
    const looked = await rpc<any>(staff2.client, "staff_lookup", { p_est: estA.id, p_scan_token: card.scan });
    await rpc(ownerA.client, "revoke_member", { p_est: estA.id, p_user: staff2.id });
    expect(await rpcError(staff2.client, "staff_add_stamp", { p_est: estA.id, p_card_id: looked.card_id, p_idempotency_key: key() })).toMatch(/forbidden/);
    expect(await rpcError(staff2.client, "staff_lookup", { p_est: estA.id, p_scan_token: card.scan })).toMatch(/forbidden/);
  });

  it("récupération : les anciens secrets et QR sont révoqués", async () => {
    const card = await newCard(estA.slug);
    const looked = await rpc<any>(staffA.client, "staff_lookup", { p_est: estA.id, p_scan_token: card.scan });
    await rpc(staffA.client, "staff_add_stamp", { p_est: estA.id, p_card_id: looked.card_id, p_idempotency_key: key() });
    const v = anon();
    expect(await rpcError(v, "recover_card", { p_slug: estA.slug, p_recovery_code: "AAAA-BBBB-CCCC-DDDD" })).toMatch(/code_invalid/);
    // Saisie tolérante (minuscules, sans tirets).
    const rec = await rpc<any>(v, "recover_card", { p_slug: estA.slug, p_recovery_code: card.recovery_code.toLowerCase().replaceAll("-", "") });
    expect(await rpcError(v, "card_view", { p_access_secret: card.access_secret })).toMatch(/card_not_found/);
    expect(await rpcError(staffA.client, "staff_lookup", { p_est: estA.id, p_scan_token: card.scan })).toMatch(/card_not_found/);
    expect(await rpcError(v, "recover_card", { p_slug: estA.slug, p_recovery_code: card.recovery_code })).toMatch(/code_invalid/);
    const view = await rpc<any>(v, "card_view", { p_access_secret: rec.access_secret });
    expect(view.stamp_balance).toBe(1);
    // Un code d'un autre commerce ne fonctionne pas.
    expect(await rpcError(v, "recover_card", { p_slug: estB.slug, p_recovery_code: rec.recovery_code })).toMatch(/code_invalid/);
  });

  it("code manuel éphémère : fonctionne, limité en essais", async () => {
    const card = await newCard(estA.slug);
    const { code } = await rpc<any>(card.visitor, "card_issue_short_code", { p_access_secret: card.access_secret });
    expect(code).toMatch(/^\d{6}$/);
    const staff4 = await newUser("staff-4");
    const tok = await rpc<string>(ownerA.client, "create_invitation", { p_est: estA.id, p_email: staff4.email });
    await rpc(staff4.client, "accept_invitation", { p_token: tok });
    const found = await rpc<any>(staff4.client, "staff_lookup", { p_est: estA.id, p_short_code: code });
    expect(found.stamp_balance).toBe(0);
    for (let i = 0; i < 5; i++) {
      const wrong = String((Number(code) + 1 + i) % 1000000).padStart(6, "0");
      await staff4.client.rpc("staff_lookup", { p_est: estA.id, p_short_code: wrong });
    }
    expect(await rpcError(staff4.client, "staff_lookup", { p_est: estA.id, p_short_code: code })).toMatch(/rate_limited/);
  });

  it("un QR de présentation expiré ou révoqué est refusé", async () => {
    const card = await newCard(estA.slug);
    await sql("update public.card_secrets set created_at = now() - interval '13 hours' where kind='scan' and establishment_id=$1", [estA.id]);
    expect(await rpcError(staffA.client, "staff_lookup", { p_est: estA.id, p_scan_token: card.scan })).toMatch(/card_not_found/);
  });

  it("programme : seuil et cadeau verrouillés après le premier tampon", async () => {
    const est = await newEstablishment(ownerA.client, { threshold: 8, cooldown: 0 });
    await rpc(ownerA.client, "update_program", { p_est: est.id, p_eligible_purchase: "formule", p_threshold: 10, p_reward_label: "un dessert offert", p_conditions: "" });
    const card = await newCard(est.slug);
    const looked = await rpc<any>(ownerA.client, "staff_lookup", { p_est: est.id, p_scan_token: card.scan });
    expect(looked.threshold).toBe(10);
    await rpc(ownerA.client, "staff_add_stamp", { p_est: est.id, p_card_id: looked.card_id, p_idempotency_key: key() });
    expect(await rpcError(ownerA.client, "update_program", { p_est: est.id, p_eligible_purchase: "formule", p_threshold: 6, p_reward_label: "un dessert offert", p_conditions: "" })).toMatch(/program_locked/);
    await rpc(ownerA.client, "update_program", { p_est: est.id, p_eligible_purchase: "formule midi", p_threshold: 10, p_reward_label: "un dessert offert", p_conditions: "Valable le midi." });
    const view = await rpc<any>(card.visitor, "card_view", { p_access_secret: card.access_secret });
    expect(view.stamp_balance).toBe(1);
    expect(view.conditions).toBe("Valable le midi.");
  });

  it("fin d'essai : plus de tampon ni de nouvelle carte, mais les cadeaux acquis restent utilisables", async () => {
    const est = await newEstablishment(ownerA.client, { threshold: 2, cooldown: 0 });
    const card = await newCard(est.slug);
    const looked = await rpc<any>(ownerA.client, "staff_lookup", { p_est: est.id, p_scan_token: card.scan });
    await rpc(ownerA.client, "staff_add_stamp", { p_est: est.id, p_card_id: looked.card_id, p_idempotency_key: key() });
    const r = await rpc<any>(ownerA.client, "staff_add_stamp", { p_est: est.id, p_card_id: looked.card_id, p_idempotency_key: key() });
    await sql("update public.establishments set trial_ends_at = now() - interval '1 second' where id=$1", [est.id]);
    expect(await rpcError(ownerA.client, "staff_add_stamp", { p_est: est.id, p_card_id: looked.card_id, p_idempotency_key: key() })).toMatch(/establishment_inactive/);
    expect(await rpcError(anon(), "create_card", { p_slug: est.slug })).toMatch(/establishment_inactive/);
    const red = await rpc<any>(ownerA.client, "staff_redeem_reward", { p_est: est.id, p_reward_id: r.rewards_available[0].id, p_idempotency_key: key() });
    expect(red.rewards_available).toHaveLength(0);
  });

  it("établissement désactivé : plus aucun accès, données conservées", async () => {
    const est = await newEstablishment(ownerA.client, { cooldown: 0 });
    const card = await newCard(est.slug);
    await sql("update public.establishments set status='disabled' where id=$1", [est.id]);
    expect(await rpcError(ownerA.client, "staff_lookup", { p_est: est.id, p_scan_token: card.scan })).toMatch(/forbidden/);
    expect(await rpcError(anon(), "card_view", { p_access_secret: card.access_secret })).toMatch(/card_not_found/);
    const rows = await sql("select count(*)::int n from public.cards where establishment_id=$1", [est.id]);
    expect(rows[0].n).toBe(1);
  });

  it("les secrets ne sont jamais stockés en clair", async () => {
    const card = await newCard(estA.slug);
    const rows = await sql("select count(*)::int n from public.card_secrets where secret_hash in ($1,$2,$3)", [card.access_secret, card.scan, card.recovery_code]);
    expect(rows[0].n).toBe(0);
    void admin;
  });
});
