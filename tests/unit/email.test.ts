import { describe, it, expect, vi, afterEach } from "vitest";
vi.mock("server-only", () => ({}));
import { demoAlert, demoAck, trialReminder, staffInvitation } from "@/lib/email/templates";
import { sendEmail } from "@/lib/email/send";

const req = { kind: "apercu" as const, business: "<script>x</script> Café", name: "Inès", contact: "ines@cafe.fr", sector: "coffee", city: "Toulouse", link: "@cafe", logoOk: true };

describe("emails", () => {
  afterEach(() => { vi.unstubAllGlobals(); delete process.env.RESEND_API_KEY; });

  it("échappe les données saisies par le visiteur", () => {
    const m = demoAlert(req, "kader@example.com");
    expect(m.html).not.toContain("<script>");
    expect(m.html).toContain("&lt;script&gt;");
    expect(m.replyTo).toBe("ines@cafe.fr");
    expect(demoAck(req).to).toBe("ines@cafe.fr");
    // Formulaire court sans prénom : « Bonjour, » tout court.
    const anonyme = demoAck({ ...req, name: "" });
    expect(anonyme.html).toContain("Bonjour,");
    expect(anonyme.text).toContain("Bonjour,");
    expect(demoAlert({ ...req, name: "" }, "a@b.fr").html).toContain("font-weight:600;\">ines@cafe.fr</td>");
  });

  it("rappels de fin d'essai : lien vers l'abonnement, prix, pas de prélèvement automatique", () => {
    const m = trialReminder({ kind: "j7", to: "g@x.fr", business: "Café", estId: "abc", endsAt: new Date("2027-01-10T12:00:00Z") });
    expect(m.subject).toContain("7 jours");
    expect(m.html).toContain("/manager/abc#abonnement");
    expect(m.html).toContain("19,90");
    expect(m.text).toContain("Rien n’est prélevé automatiquement");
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
});
