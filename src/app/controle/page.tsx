import Link from "next/link";
import { Ico, type NomIco } from "@/components/espace/Ico";
import { Entete } from "@/components/espace/ui";
import { ACQUISITION, ADMIN, COMMERCIAUX, PROSPECTION, SUIVI, type Menu } from "@/components/controle/menus";
import { euros } from "@/lib/pricing";
import { REPLIED, readyNow, type Lead } from "@/lib/prospection";
import { isDue, parisDay } from "../sales/prospection/outils";
import { loadLeads } from "../sales/prospection/data";
import { exigerAdmin } from "./acces";

type Com = { name: string; status: string; subscription_status: string; trial_ends_at: string | null; is_demo: boolean };
type Dash = { funnel: { total: number; contacted: number; replied: number }; tasks_overdue: number; tasks_today: number };
type Vues = { site: { event: string; n: number }[]; comptes: { comptes: number }[] };
/** Chiffre inconnu (lecture impossible) : un tiret, jamais un faux zéro. */
type N = number | string | null | undefined;

const OUTILS: [string, string, string][] = [
  ["Messages Instagram", "Répondre aux DM", "https://www.instagram.com/direct/inbox/"],
  ["Meta Business Suite", "Programmer les Reels", "https://business.facebook.com/latest/home"],
  ["TikTok Studio", "Vidéos et statistiques", "https://www.tiktok.com/tiktokstudio"],
  ["Stripe", "Paiements et factures", "https://dashboard.stripe.com/"],
  ["Search Console", "Présence sur Google", "https://search.google.com/search-console"],
  ["Resend", "Emails envoyés", "https://resend.com/emails"],
  ["Vercel", "Mises en ligne", "https://vercel.com/dashboard"],
  ["Supabase", "Base de données", "https://supabase.com/dashboard/projects"],
];

function GrandMenu({ m, chiffres, liens, nuit }: { m: Menu; chiffres: [string, N][]; liens: [string, string][]; nuit?: boolean }) {
  return (
    <section className={`ctl-menu${nuit ? " nuit" : ""}`} data-testid={`menu-${m.cle}`}>
      <div className="ctl-menu-tete"><span className="g-pic"><Ico n={m.ico as NomIco} /></span><h2><Link href={m.href}>{m.label}</Link></h2><Ico n="chevron" /></div>
      <dl>{chiffres.map(([l, v]) => <div key={l}><dt>{l}</dt><dd>{v ?? "–"}</dd></div>)}</dl>
      <div className="ctl-raccourcis">{liens.map(([l, h]) => <Link key={h} href={h}>{l}</Link>)}</div>
    </section>
  );
}

export default async function Page() {
  const { sb, user, porte } = await exigerAdmin("/controle");
  if (porte) return porte;
  const [ov, ests, sales, dash, acq, leads] = await Promise.all([
    sb.rpc("admin_overview"), sb.rpc("admin_list_establishments"), sb.rpc("admin_list_sales"),
    sb.rpc("sales_dashboard", { p_user: null, p_include_tests: false }), sb.rpc("admin_acquisition", { p_days: 7 }),
    loadLeads(sb, user.id).catch(() => null),
  ]);
  const o = ov.data as Record<string, number> | null;
  const d = dash.data as Dash | null;
  const a = acq.data as Vues | null;
  const equipe = sales.data as { revoked_at: string | null }[] | null;
  const now = new Date(), jour = parisDay(now), dans7 = now.getTime() + 7 * 86_400_000;
  const actifs = leads?.filter((l) => !l.excluded_reason) ?? null;
  const nb = (test: (l: Lead) => boolean) => actifs?.filter(test).length;
  const relances = nb((l) => isDue(l, jour)), prets = nb(readyNow);
  const finEssai = ((ests.data ?? []) as Com[]).filter((e) => e.status === "active" && !e.is_demo && e.subscription_status !== "active"
    && e.trial_ends_at && new Date(e.trial_ends_at).getTime() > now.getTime() && new Date(e.trial_ends_at).getTime() <= dans7);
  const visites = a?.site.filter((s) => s.event === "visite").reduce((t, s) => t + s.n, 0);
  const incomplet = [ov, ests, sales, dash, acq].some((r) => r.error) || !leads;

  const urgent = ([
    [o?.past_due, "Paiement en échec", "Abonnement à régulariser", "/admin#commerces", true],
    [o?.demo_requests_new, "Demandes reçues par le site", "À attribuer à un commercial", "/admin#demandes", true],
    [nb((l) => l.status === "a_repondu"), "Commerces qui ont répondu", "Répondre et avancer vers l’essai", "/sales/prospection?statut=a_repondu", true],
    [nb((l) => l.status === "interesse"), "Commerces intéressés", "Les amener à créer leur carte", "/sales/prospection?statut=interesse", true],
    [finEssai.length, "Essais finis dans 7 jours", finEssai.map((e) => e.name).join(", "), "/admin#commerces", true],
    [relances, "Relances du jour", "Prospection, échéance arrivée", "/sales/prospection?vue=relances", false],
    [prets, "Prêts à contacter", "Un canal trouvé, jamais sollicités", "/sales/prospection/session", false],
  ] as [number | undefined, string, string, string, boolean][]).filter(([n]) => n);

  return (
    <>
      <Entete titre="Centre de contrôle" sous={now.toLocaleDateString("fr-FR", { timeZone: "Europe/Paris", weekday: "long", day: "numeric", month: "long" }).replace(/^./, (c) => c.toUpperCase())}>
        <Link className="btn accent" href="/sales/prospection/session">Commencer ma session</Link>
      </Entete>
      {incomplet && <p className="alert err" role="alert">Une partie des chiffres n’a pas pu être lue. Rechargez la page dans un instant.</p>}

      <section className="card ctl-urgent" aria-labelledby="a-traiter">
        <h2 id="a-traiter">À traiter</h2>
        {urgent.length === 0 ? <p className="ctl-rien">{incomplet ? "Liste indisponible pour le moment." : "Rien en attente. Vous êtes à jour."}</p> : (
          <ul>{urgent.map(([n, titre, detail, href, fort]) => (
            <li key={titre} className={fort ? "fort" : undefined}><Link href={href}><b>{n}</b><span>{titre}<small>{detail}</small></span><Ico n="chevron" size={18} /></Link></li>
          ))}</ul>
        )}
      </section>

      <div className="ctl-menus">
        <GrandMenu nuit m={PROSPECTION}
          chiffres={[["Commerces", actifs?.length], ["Contactés", nb((l) => l.contact_count > 0)], ["Réponses", nb((l) => REPLIED.includes(l.status))], ["Relances du jour", relances]]}
          liens={[["Ma session", "/sales/prospection/session"], ["Terrain", "/sales/prospection/terrain"], ["Importer", "/sales/prospection/import"]]} />
        <GrandMenu m={COMMERCIAUX}
          chiffres={[["Commerciaux actifs", equipe?.filter((s) => !s.revoked_at).length], ["Commerces contactés", d?.funnel.contacted], ["Relances en retard", d?.tasks_overdue]]}
          liens={[["Résultats de l’équipe", "/sales/tableau-de-bord"], ["Ajouter", "/controle/commerciaux#ajouter"]]} />
        <GrandMenu m={SUIVI}
          chiffres={[["Prospects", d?.funnel.total], ["Relances prévues aujourd’hui", d?.tasks_today]]}
          liens={[["Relances", "/sales/relances"], ["Démos", "/sales/demos"], ["Simulateur", "/sales/simulateur"]]} />
        <GrandMenu m={ACQUISITION}
          chiffres={[["Visites (7 j)", visites], ["Comptes créés (7 j)", a?.comptes.reduce((t, c) => t + c.comptes, 0)]]}
          liens={[["Sources", "/controle/acquisition#acquisition"], ["Test A/B", "/controle/acquisition#variantes"]]} />
        <GrandMenu m={ADMIN}
          chiffres={[["En essai", o?.pilots_in_trial], ["Abonnés payants", o?.subscriptions_active], ["Revenu mensuel", o ? euros(o.mrr_cents) : null]]}
          liens={[["Commerces", "/admin#commerces"], ["Demandes", "/admin#demandes"]]} />
      </div>

      <h2 className="ctl-titre">Mes outils</h2>
      <div className="ctl-outils">{OUTILS.map(([nom, role, url]) => (
        <a key={nom} href={url} target="_blank" rel="noopener noreferrer"><span>{nom}<small>{role}</small></span><Ico n="externe" size={18} /></a>
      ))}</div>
    </>
  );
}
