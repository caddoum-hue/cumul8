"use server";
import { after } from "next/server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { supabasePublic } from "@/lib/supabase/server";
import { errorCode, frenchError } from "@/lib/errors";
import type { StaffCard } from "@/lib/types";
import { SCAN_TOKEN_RE, normalizeShortCode } from "@/lib/validation";
import { syncPending } from "@/lib/wallet/service";
import { clearCounterToken, getCounterToken, setCounterToken } from "@/lib/comptoir";
import type { ActionResult, FormState } from "@/app/manager/actions";

// Actions de la tablette en mode comptoir : aucune session Supabase, seulement le jeton de l'appareil
// (cookie httpOnly) et le code de l'employé, vérifiés en base à chaque appel.
const uuid = z.string().uuid();
const PIN = /^[0-9]{4}$/;

async function rpc<T>(fn: string, args: Record<string, unknown>): Promise<ActionResult<T>> {
  const token = await getCounterToken();
  if (!token) return { ok: false, code: "counter_device_revoked", error: frenchError("counter_device_revoked") };
  const { data, error } = await supabasePublic().rpc(fn, { p_token: token, ...args });
  if (error) {
    const code = errorCode(error.message);
    return { ok: false, code, error: frenchError(code) };
  }
  if (data && typeof data === "object" && "error" in data) {
    const code = String((data as { error: string }).error);
    return { ok: false, code, error: frenchError(code) };
  }
  return { ok: true, data: data as T };
}

function syncAfter<T>(r: ActionResult<T>) {
  const cardId = r.ok ? (r.data as { card_id?: string } | null)?.card_id : undefined;
  if (cardId) after(async () => { try { await syncPending(cardId); } catch (e) { console.error("[wallet] comptoir", e); } });
  return r;
}

export async function pairCounter(_: FormState, form: FormData): Promise<FormState> {
  const code = String(form.get("code") ?? "").replace(/[^A-Za-z0-9]/g, "").toUpperCase();
  if (code.length !== 8) return { error: "Le code d’appairage fait 8 caractères (ex. ABCD-2345)." };
  const { data, error } = await supabasePublic().rpc("counter_pair", { p_code: code });
  if (error) return { error: frenchError(errorCode(error.message)) };
  const d = data as { token?: string; error?: string };
  if (!d.token) return { error: frenchError(d.error ?? "counter_pairing_invalid") };
  await setCounterToken(d.token);
  redirect("/comptoir");
}

export async function forgetCounter() {
  const token = await getCounterToken();
  if (token) await supabasePublic().rpc("counter_unpair", { p_token: token });
  await clearCounterToken();
  redirect("/comptoir");
}

export async function checkPin(pin: string): Promise<ActionResult<{ staff_label: string }>> {
  if (!PIN.test(pin)) return { ok: false, code: "counter_pin_invalid", error: frenchError("counter_pin_invalid") };
  return rpc("counter_check_pin", { p_pin: pin });
}

export async function counterLookup(pin: string, input: { scan?: string; code?: string }): Promise<ActionResult<StaffCard>> {
  if (!PIN.test(pin)) return { ok: false, code: "counter_pin_invalid", error: frenchError("counter_pin_invalid") };
  const scan = input.scan?.trim();
  const code = normalizeShortCode(input.code);
  if (scan) {
    if (!SCAN_TOKEN_RE.test(scan)) {
      return { ok: false, code: "card_not_found", error: "Ce QR code n’est pas une carte client Cumul8 (le QR de l’affiche ne donne pas de tampon)." };
    }
    return rpc("counter_lookup", { p_pin: pin, p_scan_token: scan });
  }
  if (code) return rpc("counter_lookup", { p_pin: pin, p_short_code: code });
  return { ok: false, code: "code_invalid", error: frenchError("code_invalid") };
}

export async function counterStamp(pin: string, cardId: string, key: string): Promise<ActionResult<StaffCard>> {
  if (!PIN.test(pin) || !uuid.safeParse(cardId).success || !uuid.safeParse(key).success) {
    return { ok: false, code: "invalid_input", error: frenchError("invalid_input") };
  }
  return syncAfter(await rpc<StaffCard>("counter_add_stamp", { p_pin: pin, p_card_id: cardId, p_idempotency_key: key }));
}

export async function counterImportPaper(pin: string, cardId: string, count: number, key: string): Promise<ActionResult<StaffCard>> {
  if (!PIN.test(pin) || !uuid.safeParse(cardId).success || !uuid.safeParse(key).success || !Number.isInteger(count) || count < 1 || count > 49) {
    return { ok: false, code: "invalid_input", error: frenchError("invalid_input") };
  }
  return syncAfter(await rpc<StaffCard>("counter_import_paper", { p_pin: pin, p_card_id: cardId, p_count: count, p_idempotency_key: key }));
}

export async function counterRedeem(pin: string, rewardId: string, key: string): Promise<ActionResult<StaffCard>> {
  if (!PIN.test(pin) || !uuid.safeParse(rewardId).success || !uuid.safeParse(key).success) {
    return { ok: false, code: "invalid_input", error: frenchError("invalid_input") };
  }
  return syncAfter(await rpc<StaffCard>("counter_redeem_reward", { p_pin: pin, p_reward_id: rewardId, p_idempotency_key: key }));
}
