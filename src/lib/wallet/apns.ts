import { connect } from "node:http2";

// Notification de mise à jour de pass Apple : APNs production, authentification par le certificat
// du pass (même certificat et clé que pour la signature), charge utile vide, topic = passTypeIdentifier.
// Les notifications de pass ne fonctionnent qu'en production.

export type PushResult = { token: string; ok: boolean; status: number; reason?: string; gone: boolean };

export async function pushPassUpdates(
  tokens: string[],
  o: { cert: string; key: string; passphrase?: string; topic: string; host?: string },
): Promise<PushResult[]> {
  if (tokens.length === 0) return [];
  const client = connect(`https://${o.host ?? "api.push.apple.com"}:443`, { cert: o.cert, key: o.key, passphrase: o.passphrase });
  const errored = new Promise<never>((_, reject) => client.once("error", reject));
  try {
    const one = (token: string) => new Promise<PushResult>((resolve) => {
      const req = client.request({
        ":method": "POST", ":path": `/3/device/${token}`,
        // Seul le topic est requis pour un pass ; pas d'en-tête de type d'alerte.
        "apns-topic": o.topic, "content-type": "application/json",
      });
      let status = 0;
      let body = "";
      req.setTimeout(10_000, () => req.close());
      req.on("response", (h) => { status = Number(h[":status"]); });
      req.on("data", (d) => { body += d; });
      req.on("close", () => {
        let reason: string | undefined;
        try { reason = body ? JSON.parse(body).reason : undefined; } catch { reason = body.slice(0, 100); }
        // 410 : jeton expiré ; 400 BadDeviceToken : jeton invalide → inscription à oublier.
        const gone = status === 410 || reason === "BadDeviceToken" || reason === "Unregistered";
        resolve({ token, ok: status === 200, status, reason, gone });
      });
      req.on("error", () => resolve({ token, ok: false, status: 0, reason: "network", gone: false }));
      req.end("{}");
    });
    return await Promise.race([Promise.all(tokens.map(one)), errored]);
  } finally {
    client.close();
  }
}
