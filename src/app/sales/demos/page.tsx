import type { Metadata } from "next";
import Link from "next/link";
import { TopBar } from "@/components/TopBar";
import { StampIcon } from "@/components/StampIcon";
import { SITE_URL } from "@/lib/env";
import { modele } from "@/lib/demo/modeles";
import { requireSales } from "./access";
import { setDemoStatus } from "./actions";
import { CopyLink } from "./CopyLink";

export const metadata: Metadata = { title: "Démos · Cumul8 Sales", robots: { index: false, follow: false } };

type Row = {
  id: string; token: string; business_name: string; template: string; city: string | null; brand_color: string; text_color: string | null;
  stamp_icon: string; created_at: string; expires_at: string; revoked_at: string | null; views: number; last_viewed_at: string | null;
  prospect_id: string | null; prospects: { business_name: string } | null;
};

/** Lien expiré (lu à chaque requête : la page est dynamique). */
function expired(s: string) { return new Date(s).getTime() < Date.now(); }

const date = (s: string) => new Date(s).toLocaleDateString("fr-FR", { day: "numeric", month: "short" });

export default async function Page({ searchParams }: { searchParams: Promise<{ ok?: string }> }) {
  const { sb, user } = await requireSales("/sales/demos");
  const { ok } = await searchParams;
  const { data } = await sb.from("sales_demos")
    .select("id, token, business_name, template, city, brand_color, text_color, stamp_icon, created_at, expires_at, revoked_at, views, last_viewed_at, prospect_id, prospects(business_name)")
    .eq("created_by", user.id).order("created_at", { ascending: false });
  const demos = (data ?? []) as unknown as Row[];
  return (
    <>
      <TopBar right={<Link href="/sales" className="btn secondaire" style={{ minHeight: 36, padding: "4px 12px" }}>← Sales</Link>} />
      <main className="wrap-wide">
        <div className="entete-page">
          <div>
            <h1>Démonstrations</h1>
            <p className="muted" style={{ margin: 0 }}>Une carte aux couleurs du prospect en deux minutes, avec un lien privé à lui envoyer. Rien n’est créé en production.</p>
          </div>
          <Link href="/sales/demos/nouvelle" className="btn" data-testid="nouvelle-demo">Nouvelle démo</Link>
        </div>
        {demos.length === 0 && (
          <section className="card"><p className="muted" style={{ margin: 0 }}>Aucune démo pour l’instant. Créez la première : choisissez le métier, tapez le nom du commerce, c’est prêt.</p></section>
        )}
        <div className="dm-liste">
          {demos.map((d) => {
            const url = `${SITE_URL}/demo/${d.token}`;
            const status = d.revoked_at ? "Révoquée" : expired(d.expires_at) ? "Expirée" : "Active";
            const active = status === "Active";
            return (
              <section key={d.id} className={`card dm-ligne${ok === d.id ? " dm-nouvelle" : ""}`} data-testid="demo-ligne">
                <div className="dm-ligne-haut">
                  <span className="dm-pastille" style={{ background: d.brand_color, color: d.text_color ?? "#fff" }}><StampIcon kind={d.stamp_icon} size={20} /></span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <strong>{d.business_name}</strong>
                    <div className="small muted">{modele(d.template).nom}{d.city ? ` · ${d.city}` : ""}{d.prospects ? ` · prospect : ${d.prospects.business_name}` : ""}</div>
                  </div>
                  <span className={`dm-statut ${active ? "ok" : "off"}`}>{status}</span>
                </div>
                {ok === d.id && <p className="alert ok small">Démo prête. Copiez le lien et envoyez-le au commerçant, ou ouvrez-la sur votre téléphone pour la montrer.</p>}
                <p className="small muted" style={{ margin: "6px 0" }}>
                  Créée le {date(d.created_at)} · {d.views === 0 ? "pas encore ouverte" : `ouverte ${d.views} fois, la dernière le ${date(d.last_viewed_at!)}`}
                  {active ? ` · expire le ${date(d.expires_at)}` : ""}
                </p>
                {active && <p className="code small" style={{ wordBreak: "break-all", margin: "0 0 8px" }} data-testid="demo-lien">{url}</p>}
                <div className="row">
                  {active && <>
                    <CopyLink url={url} />
                    <a className="btn secondaire compact" href={`/demo/${d.token}?apercu=1`} target="_blank" rel="noreferrer">Ouvrir</a>
                    <a className="btn secondaire compact" href={`/demo/${d.token}/visuel.png`} download={`demo-${d.token.slice(0, 6)}.png`}>Visuel PNG</a>
                    <a className="btn secondaire compact" href={`/demo/${d.token}/affiche`} target="_blank" rel="noreferrer">Affiche A5</a>
                  </>}
                  {!d.revoked_at && <Link className="btn secondaire compact" href={`/sales/demos/${d.id}`}>Modifier</Link>}
                  {!d.revoked_at && (
                    <form action={setDemoStatus}><input type="hidden" name="id" value={d.id} /><input type="hidden" name="action" value="extend" />
                      <button className="btn secondaire compact">Prolonger 90 jours</button></form>
                  )}
                  {!d.revoked_at && (
                    <details className="dm-revoquer">
                      <summary className="btn secondaire compact">Révoquer</summary>
                      <form action={setDemoStatus}><input type="hidden" name="id" value={d.id} /><input type="hidden" name="action" value="revoke" />
                        <span className="small">Le lien ne marchera plus, définitivement.</span>
                        <button className="btn compact danger">Confirmer</button></form>
                    </details>
                  )}
                </div>
              </section>
            );
          })}
        </div>
      </main>
    </>
  );
}
