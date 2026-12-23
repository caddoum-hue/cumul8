import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { JsonLd } from "@/components/JsonLd";
import { Ico } from "@/components/vitrine/Icones";
import { PRICES } from "@/lib/pricing";
import { CONSEILS } from "@/lib/vitrine/conseils";
import { article } from "@/lib/vitrine/donnees-structurees";

type Props = { params: Promise<{ slug: string }> };
const trouver = (slug: string) => CONSEILS.find((c) => c.slug === slug);
/** Espaces insécables : jamais de « : », « ? » ou guillemet seul en début ou fin de ligne. */
const fr = (t: string) => t.replace(/ ([:;?!»€%])/g, "\u00a0$1").replace(/« /g, "«\u00a0");

export const dynamicParams = false;
export const generateStaticParams = () => CONSEILS.map(({ slug }) => ({ slug }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const c = trouver((await params).slug);
  if (!c) return {};
  const url = `/conseils/${c.slug}`;
  return {
    title: c.titreSeo, description: c.description, alternates: { canonical: url },
    openGraph: { type: "article", locale: "fr_FR", siteName: "Cumul8", url, title: c.titre, description: c.description, publishedTime: c.publie },
  };
}

export default async function PageConseil({ params }: Props) {
  const c = trouver((await params).slug);
  if (!c) notFound();
  const date = new Date(`${c.publie}T12:00:00Z`).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
  return (
    <article className="v-article">
      <JsonLd data={article(c)} />
      <header>
        <Link href="/conseils" className="v-kicker">Conseils</Link>
        <h1>{fr(c.titre)}</h1>
        <p className="chapo">{fr(c.chapo)}</p>
        <p className="date">Par l’équipe Cumul8, le <time dateTime={c.publie}>{date}</time></p>
      </header>
      {c.sections.map((s) => (
        <section key={s.titre}>
          <h2>{fr(s.titre)}</h2>
          {s.paragraphes.map((p) => <p key={p}>{fr(p)}</p>)}
          {s.points && <ul>{s.points.map((p) => <li key={p}>{fr(p)}</li>)}</ul>}
          {s.tableau && (
            <div className="v-table" tabIndex={0} role="region" aria-label={s.titre}>
              <table>
                <thead><tr>{s.tableau.entetes.map((e, i) => <th key={i} scope="col">{e}</th>)}</tr></thead>
                <tbody>{s.tableau.lignes.map((l) => <tr key={l[0]}>{l.map((x, i) => i ? <td key={i}>{x}</td> : <th key={i} scope="row">{x}</th>)}</tr>)}</tbody>
              </table>
            </div>
          )}
        </section>
      ))}
      <footer>
        <h2>Pour aller plus loin</h2>
        <ul>{c.suite.map((l) => <li key={l.href}><Link href={l.href}>{l.nom}</Link></li>)}</ul>
        <Link className="v-btn principal" href="/inscription" data-mesure="cta_essai">Créer ma carte gratuitement <span className="fl"><Ico n="fleche" size={16} /></span></Link>
        <p className="v-mention" style={{ textAlign: "left", marginInline: 0 }}>{PRICES.trialDays} jours gratuits, sans carte bancaire.</p>
      </footer>
    </article>
  );
}
