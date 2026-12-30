import { existsSync } from "node:fs";
import path from "node:path";
import { describe, it, expect, vi, afterEach } from "vitest";
const invitations = vi.hoisted(() => ({ rows: [] as { id: string }[] }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/wallet/config", () => {
  const q: Record<string, unknown> = { limit: async () => ({ data: invitations.rows, error: null }) };
  for (const m of ["select", "eq", "is", "gt"]) q[m] = () => q;
  return { walletDb: () => ({ from: () => q }) };
});
import type { User } from "@supabase/supabase-js";
import { sendWelcome } from "@/lib/email/bienvenue";
import { demoAlert, demoAck, onboardingReminder, trialReminder, staffInvitation, welcome } from "@/lib/email/templates";
import { sendEmail } from "@/lib/email/send";

const req = { kind: "apercu" as const, business: "<script>x</script> Café", name: "Inès", contact: "ines@cafe.fr", sector: "coffee", city: "Toulouse", link: "@cafe", logoOk: true };

describe("emails", () => {
  afterEach(() => { invitations.rows = []; vi.unstubAllGlobals(); delete process.env.RESEND_API_KEY; });

  it("échappe les données saisies par le visiteur", () => {
    const m = demoAlert(req, "kader@example.com");
    expect(m.html).not.toContain("<script>");
    expect(m.html).toContain("&lt;script&gt;");
    expect(m.replyTo).toBe("ines@cafe.fr");
    expect(demoAck(req).to).toBe("ines@cafe.fr");
  });

  it("rappels de fin d'essai : lien vers l'abonnement, prix, pas de prélèvement automatique", () => {
    const m = trialReminder({ kind: "j7", to: "g@x.fr", business: "Café", estId: "abc", endsAt: new Date("2027-01-10T12:00:00Z") });
    expect(m.subject).toContain("7 jours");
    expect(m.html).toContain("/manager/abc/abonnement");
    expect(m.html).toContain("19,90");
    expect(m.text).toContain("Rien n’est prélevé automatiquement");
    const reserve = trialReminder({ kind: "j7", to: "g@x.fr", business: "Café", estId: "abc", endsAt: new Date(), reservedYearlyCents: 11988 }).html;
    expect(reserve).toContain("9,99"); expect(reserve).toContain("119,88"); expect(reserve).not.toContain("19,90");
    expect(trialReminder({ kind: "j0", to: "g@x.fr", business: "Café", estId: "abc", endsAt: new Date() }).subject).toContain("en pause");
    expect(staffInvitation({ to: "e@x.fr", business: "Café", link: "https://getcumul8.com/invitation#t=abc" }).html).toContain("invitation#t=abc");
  });

  it("n'envoie rien sans clé Resend, et envoie avec la clé", async () => {
    const f = vi.fn(async () => new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", f);
    expect(await sendEmail(demoAck(req))).toBe(false);
    expect(f).not.toHaveBeenCalled();
    process.env.RESEND_API_KEY = "re_test";
    expect(await sendEmail(demoAck(req))).toBe(true);
    const body = JSON.parse((f.mock.calls[0] as unknown as [string, RequestInit])[1].body as string);
    expect(body.to).toEqual(["ines@cafe.fr"]);
    expect(body.from).toContain("notif.getcumul8.com");
    f.mockResolvedValueOnce(new Response("err", { status: 500 }));
    expect(await sendEmail(demoAck(req))).toBe(false);
  });

  it("bienvenue : étapes, lien du guide et PDF joint, présent sur le site", () => {
    const m = welcome({ to: "g@x.fr", firstName: "<b>Léa</b>" });
    expect(m.html).not.toContain("<b>Léa</b>");
    expect(m.html).toContain("/guide\"");
    expect(m.text).toContain("5. Donnez votre premier tampon");
    expect(existsSync(path.join(process.cwd(), "public", new URL(m.attachments![0].path).pathname))).toBe(true);
  });

  it("bienvenue : repart sans le PDF si l'envoi échoue, et jamais à un employé invité", async () => {
    process.env.RESEND_API_KEY = "re_test";
    const f = vi.fn(async () => new Response("{}", { status: 200 }));
    f.mockResolvedValueOnce(new Response("pièce jointe illisible", { status: 422 }));
    vi.stubGlobal("fetch", f);
    const user = { email: "g@x.fr", user_metadata: { display_name: "Léa" } } as unknown as User;
    expect(await sendWelcome(user)).toBe(true);
    const corps = f.mock.calls.map((c) => JSON.parse((c as unknown as [string, RequestInit])[1].body as string));
    expect(corps.map((c) => Boolean(c.attachments))).toEqual([true, false]);
    invitations.rows = [{ id: "1" }];
    expect(await sendWelcome(user)).toBe(false);
    expect(f).toHaveBeenCalledTimes(2);
  });

  it("relance de démarrage : le bouton mène à l'étape où le gérant s'est arrêté", () => {
    const m = (kind: "creer" | "activer" | "tampon", estId?: string) => onboardingReminder({ kind, to: "g@x.fr", business: "L'Atelier <i>", estId });
    expect(m("creer").html).toMatch(/\/manager"/);
    expect(m("activer", "abc").html).toContain("/manager/abc\"");
    expect(m("tampon", "abc").html).toContain("/manager/abc/scan\"");
    expect(m("tampon", "abc").html).not.toContain("<i>");
    expect(m("tampon", "abc").text).toContain("L'Atelier <i>");
  });

  it("les images des emails existent sur le site", () => {
    const mails = [welcome({ to: "g@x.fr" }), ...(["j7", "j1", "j0"] as const).map((kind) => trialReminder({ kind, to: "g@x.fr", business: "Café", estId: "abc", endsAt: new Date() }))];
    for (const m of mails) for (const [, src] of m.html.matchAll(/<img src="([^"]+)"/g))
      expect(existsSync(path.join(process.cwd(), "public", new URL(src).pathname)), src).toBe(true);
  });
});
