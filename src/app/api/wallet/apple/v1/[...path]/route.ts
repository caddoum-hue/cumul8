import { NextResponse, type NextRequest } from "next/server";
import { appleConfig, appleReady, walletDb, walletSecret } from "@/lib/wallet/config";
import { appleAuthToken, safeEqual } from "@/lib/wallet/tokens";
import { passData, renderApplePass } from "@/lib/wallet/service";

// Web service PassKit (Apple appelle ces adresses depuis l'iPhone) :
//   POST   v1/devices/{device}/registrations/{passTypeId}/{serial}   inscription (corps { pushToken })
//   DELETE v1/devices/{device}/registrations/{passTypeId}/{serial}   désinscription
//   GET    v1/devices/{device}/registrations/{passTypeId}?passesUpdatedSince=tag
//   GET    v1/passes/{passTypeId}/{serial}                           dernière version du pass
//   POST   v1/log                                                    journaux de l'appareil
// https://developer.apple.com/documentation/walletpasses/adding-a-web-service-to-update-passes

type Ctx = { params: Promise<{ path: string[] }> };

const SERIAL_RE = /^[A-Za-z0-9_-]{20,64}$/;
const DEVICE_RE = /^[A-Za-z0-9._-]{1,128}$/;
const TAG_RE = /^\d{4}-\d{2}-\d{2}[T ][\d:.]+([+-]\d{2}(:?\d{2})?|Z)$/;

const empty = (status: number) => new NextResponse(null, { status });

function authorized(request: NextRequest, serial: string) {
  const header = request.headers.get("authorization") ?? "";
  return safeEqual(header, `ApplePass ${appleAuthToken(walletSecret(), serial)}`);
}

async function route(request: NextRequest, ctx: Ctx) {
  if (!appleReady()) return empty(404);
  const { path } = await ctx.params;
  const passTypeId = appleConfig().passTypeId;
  const method = request.method;
  const db = walletDb();

  // v1/log
  if (path.length === 1 && path[0] === "log" && method === "POST") {
    const body = await request.json().catch(() => null) as { logs?: unknown[] } | null;
    for (const line of (body?.logs ?? []).slice(0, 20)) console.warn("[wallet] apple log", String(line).slice(0, 300));
    return empty(200);
  }

  // v1/passes/{passTypeId}/{serial}
  if (path.length === 3 && path[0] === "passes" && method === "GET") {
    const [, ptid, serial] = path;
    if (ptid !== passTypeId || !SERIAL_RE.test(serial)) return empty(404);
    if (!authorized(request, serial)) return empty(401);
    const data = await passData(serial);
    if (!data || data.platform !== "apple") return empty(404);
    const modified = new Date(data.updated_at);
    const since = Date.parse(request.headers.get("if-modified-since") ?? "");
    if (!Number.isNaN(since) && Math.floor(modified.getTime() / 1000) <= Math.floor(since / 1000)) return empty(304);
    return new NextResponse(new Uint8Array(await renderApplePass(data)), {
      headers: { "content-type": "application/vnd.apple.pkpass", "last-modified": modified.toUTCString(), "cache-control": "no-store" },
    });
  }

  if (path[0] !== "devices" || path[2] !== "registrations" || !DEVICE_RE.test(path[1] ?? "") || path[3] !== passTypeId) {
    return empty(404);
  }
  const device = path[1];

  // v1/devices/{device}/registrations/{passTypeId}
  if (path.length === 4 && method === "GET") {
    const tag = request.nextUrl.searchParams.get("passesUpdatedSince");
    const { data, error } = await db.rpc("wallet_apple_updated", { p_device: device, p_since: tag && TAG_RE.test(tag) ? tag : null });
    if (error) return empty(500);
    const out = data as { serials: string[]; last_updated: string | null };
    if (!out.serials.length) return empty(204);
    return NextResponse.json({ serialNumbers: out.serials, lastUpdated: out.last_updated });
  }

  // v1/devices/{device}/registrations/{passTypeId}/{serial}
  if (path.length === 5 && SERIAL_RE.test(path[4])) {
    const serial = path[4];
    if (!authorized(request, serial)) return empty(401);
    if (method === "POST") {
      const body = await request.json().catch(() => null) as { pushToken?: unknown } | null;
      const token = typeof body?.pushToken === "string" ? body.pushToken : "";
      if (!/^[A-Fa-f0-9]{16,200}$/.test(token)) return empty(400);
      const { data, error } = await db.rpc("wallet_apple_register", { p_device: device, p_serial: serial, p_push_token: token });
      if (error) return empty(error.message.includes("not_found") ? 404 : 500);
      return empty(data === "created" ? 201 : 200);
    }
    if (method === "DELETE") {
      const { error } = await db.rpc("wallet_apple_unregister", { p_device: device, p_serial: serial });
      return empty(error ? 500 : 200);
    }
  }
  return empty(404);
}

export const GET = route;
export const POST = route;
export const DELETE = route;
