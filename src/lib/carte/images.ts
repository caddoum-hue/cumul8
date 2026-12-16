import "server-only";
import { supabasePublic } from "@/lib/supabase/server";

export type StoredImage = { data: Buffer; mime: string; width: number; height: number; dataUrl: string };

// Petit cache en mémoire : une image ne change jamais pour une même version (`v`).
const cache = new Map<string, StoredImage | null>();

export async function loadImage(estId: string, kind: "logo" | "banniere", v?: number | null): Promise<StoredImage | null> {
  const key = `${estId}:${kind}:${v ?? "?"}`;
  if (v && cache.has(key)) return cache.get(key)!;
  const { data, error } = await supabasePublic().rpc("card_image", { p_est: estId, p_kind: kind });
  if (error) throw new Error(`card_image: ${error.message}`);
  const d = data as { data: string; mime: string; width: number; height: number } | null;
  const img = d ? { data: Buffer.from(d.data, "base64"), mime: d.mime, width: d.width, height: d.height, dataUrl: `data:${d.mime};base64,${d.data}` } : null;
  if (v) {
    if (cache.size > 200) cache.clear();
    cache.set(key, img);
  }
  return img;
}
