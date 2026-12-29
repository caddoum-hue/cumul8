import Link from "next/link";
import { FormAction } from "@/components/FormAction";
import { Ico } from "@/components/espace/Ico";
import { Entete } from "@/components/espace/ui";
import { SITE_URL } from "@/lib/env";
import { dateLongue } from "@/lib/essai";
import { setPaperImport, updateEstablishment } from "../../actions";
import { exigerGerant } from "../espace";
import { ActivateButton } from "../OwnerWidgets";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { est, user } = await exigerGerant(id);
  const base = `/manager/${id}`;
  const fini = est.trial_ends_at && new Date(est.trial_ends_at) < new Date() && est.subscription_status !== "active";
  return (
    <>
      <Entete titre="Paramètres" sous="Votre établissement, votre comptoir et votre compte." />
      <div className="g-deux">
        <section className="card">
          <h2>Établissement et comptoir</h2>
          <FormAction action={updateEstablishment} submit="Enregistrer" className="">
            <input type="hidden" name="est" value={id} />
            <input type="hidden" name="name" value={est.name} />
            <input type="hidden" name="brand" value={est.brand_color} />
            <input type="hidden" name="accent" value={est.accent_color} />
            <label htmlFor="city">Ville</label>
            <input id="city" name="city" defaultValue={est.city ?? ""} maxLength={80} />
            <label htmlFor="phrase">Phrase de l’affiche</label>
            <input id="phrase" name="phrase" defaultValue={est.poster_phrase ?? ""} maxLength={160} />
            <label htmlFor="cooldown">Délai minimal entre deux tampons sur une même carte (secondes)</label>
            <input id="cooldown" name="cooldown" type="number" min={0} max={86400} defaultValue={est.scan_cooldown_seconds} />
            <p className="small muted">Évite les doubles scans accidentels. Seul le gérant peut passer outre, avec un motif enregistré.</p>
          </FormAction>
          <p className="small muted" style={{ marginTop: 14 }}>Le nom, le logo, les couleurs et la récompense se changent dans <Link href={`${base}/carte`}>Ma carte</Link>. L’adresse pour les notifications de proximité, dans <Link href={`${base}/campagnes?onglet=proximite`}>Campagnes</Link>.</p>
        </section>
        <div className="g-pile">
          <section className="card" id="carte-papier">
            <h2>Cartes papier</h2>
            <p className="small muted">Un client a déjà des tampons sur votre ancienne carte ? Au comptoir, après le scan, touchez « Reprendre sa carte papier » et choisissez leur nombre. Une seule reprise par client.</p>
            <FormAction action={setPaperImport} submit="Enregistrer ce choix" className="">
              <input type="hidden" name="est" value={id} />
              <label className="row" style={{ flexWrap: "nowrap", gap: 10 }}>
                <input type="checkbox" name="enabled" defaultChecked={est.paper_import_enabled} style={{ width: 20, height: 20, flex: "none" }} />
                <span>Permettre la reprise des cartes papier au comptoir</span>
              </label>
            </FormAction>
          </section>
          <section className="card">
            <div className="g-titre-l"><h2>Statut</h2>{est.status === "active" ? <span className="tag ok">● Actif</span> : est.status === "draft" ? <span className="tag accent">Pas encore ouvert</span> : <span className="tag">Désactivé</span>}</div>
            {est.status === "draft" ? (
              <><p>Votre programme n’est pas encore ouvert aux clients. L’ouverture démarre l’essai gratuit de 30 jours. Aucun paiement ne sera demandé automatiquement.</p><ActivateButton estId={id} /></>
            ) : (
              <>
                <p>{est.subscription_status === "active" ? "Votre accès est actif." : fini
                  ? "Essai terminé : plus de nouveaux tampons. Les récompenses déjà gagnées restent utilisables, et vos données sont conservées."
                  : est.trial_ends_at ? `Essai gratuit jusqu’au ${dateLongue(new Date(est.trial_ends_at))}.` : ""} <Link href={`${base}/abonnement`}>Voir l’abonnement</Link></p>
                <p className="small muted" style={{ margin: 0 }}>Page de vos clients : <Link href={`/e/${est.slug}`} target="_blank" style={{ overflowWrap: "anywhere" }}>{SITE_URL.replace(/^https?:\/\//, "")}/e/{est.slug}</Link></p>
              </>
            )}
          </section>
          <section className="card">
            <h2>Votre compte</h2>
            <p className="muted" style={{ overflowWrap: "anywhere" }}>{user.email}</p>
            <div className="row">
              <Link className="btn secondaire compact" href="/compte/mot-de-passe">Changer mon mot de passe</Link>
              <Link className="btn secondaire compact" href="/manager?liste=1">Mes établissements</Link>
            </div>
          </section>
          <section className="card">
            <h2>Vos données</h2>
            <p className="small muted">Elles vous appartiennent. Vous pouvez les exporter à tout moment, même après la fin de l’essai.</p>
            <Link className="btn secondaire compact" href={`${base}/statistiques#exports`}><Ico n="telecharger" size={17} />Exporter</Link>
          </section>
        </div>
      </div>
    </>
  );
}
