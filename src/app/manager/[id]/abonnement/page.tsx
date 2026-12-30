import Link from "next/link";
import { Mascotte } from "@/components/Logo";
import { Ico, type NomIco } from "@/components/espace/Ico";
import { Entete } from "@/components/espace/ui";
import { billingConfig, billingReady } from "@/lib/billing/server";
import { ABONNEMENT_FINI, dateLongue, joursRestants, premierPrelevement } from "@/lib/essai";
import { TVA_MENTION } from "@/lib/legal";
import { PRICES, euros, yearlySavingCents } from "@/lib/pricing";
import { chargerAbonnement, chargerAccueil, chargerOffre, exigerGerant } from "../espace";
import { AttenteConfirmation, BoutonFormule, BoutonPortail } from "./Formules";

const parMois = euros(Math.floor(PRICES.yearlyCents / 12)); // 16,58 €
const moisOfferts = Math.round(yearlySavingCents / PRICES.monthlyCents); // 2
const INCLUS: [NomIco, string, string][] = [
  ["carte", "Votre carte à vos couleurs", "Logo, photo, tampons et récompense."],
  ["telecharger", "Apple Wallet et Google Wallet", "Sans appli à installer pour vos clients."],
  ["clients", "Suivi de vos clients", "Par groupe, avec l’historique de chaque carte."],
  ["campagnes", "Messages et relances", "À tous ou à un groupe, avec rappels automatiques."],
  ["scanner", "Scanner et mode comptoir", "Pour vous et toute votre équipe."],
  ["affiche", "Affiches et visuels", "A4, A5, A6, chevalet, story et publication."],
  ["stats", "Statistiques et exports", "Vos retours clients, et vos données en CSV."],
  ["email", "Aide par email", "Une question ? Écrivez-nous."],
];

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ retour?: string }> }) {
  const { id } = await params;
  const { retour } = await searchParams;
  const { est } = await exigerGerant(id);
  const [sub, a, reserve] = await Promise.all([chargerAbonnement(id), chargerAccueil(id), chargerOffre(id)]);
  const maintenant = new Date();
  const fin = est.trial_ends_at ? new Date(est.trial_ends_at) : null;
  const enEssai = Boolean(fin && fin > maintenant);
  const vivant = sub && !ABONNEMENT_FINI.includes(sub.stripe_status) ? sub : null;

  if (vivant) {
    const impaye = !["active", "trialing"].includes(vivant.stripe_status);
    const programme = vivant.stripe_status === "trialing";
    const ech = vivant.current_period_end ? dateLongue(new Date(vivant.current_period_end)) : null;
    const annuel = vivant.plan === "yearly";
    const prix = euros(annuel ? reserve ?? PRICES.yearlyCents : PRICES.monthlyCents);
    return (
      <>
        <Entete titre="Abonnement" sous={`${est.name}, formule ${annuel ? "annuelle" : "mensuelle"}.`} />
        <section className={`g-abo-etat${impaye ? " impaye" : ""}`} data-testid="abonnement-etat">
          <Mascotte pose={impaye ? "dodo" : "fete"} size={128} />
          <div>
            <h2>{impaye ? "Votre dernier paiement n’est pas passé" : vivant.cancel_at_period_end ? "Résiliation programmée" : programme ? "C’est prêt, votre abonnement est programmé" : "Votre abonnement est actif"}</h2>
            <p>{impaye ? "Mettez à jour votre moyen de paiement pour continuer à donner des tampons. Vos clients et leurs cartes sont conservés."
              : vivant.cancel_at_period_end ? `Votre programme continue normalement jusqu’au ${ech}. Rien ne sera prélevé ensuite.`
              : programme ? `Vous profitez de vos jours gratuits jusqu’au bout. Premier prélèvement de ${prix} le ${ech}.`
              : `Prochain renouvellement de ${prix} le ${ech}.`}</p>
            <BoutonPortail estId={id} label={impaye ? "Mettre à jour mon paiement" : "Gérer ou résilier mon abonnement"} />
            <p className="small muted">{reserve ? "Factures, moyen de paiement et résiliation" : "Factures, moyen de paiement, changement de formule et résiliation"}, sur l’espace sécurisé de Stripe.</p>
          </div>
        </section>
      </>
    );
  }

  // Accès offert par Cumul8 : actif sans abonnement Stripe. Ni prix, ni bouton de paiement, ni date de fin.
  if (est.subscription_status === "active") {
    return (
      <>
        <Entete titre="Abonnement" sous={est.name} />
        <section className="g-abo-etat" data-testid="acces-offert">
          <Mascotte pose="fete" size={128} />
          <div>
            <h2>Votre accès est offert</h2>
            <p>Toutes les fonctions de Cumul8 sont ouvertes gratuitement. Aucune carte bancaire n’est enregistrée et rien ne sera prélevé.</p>
          </div>
        </section>
        <section className="card">
          <h2>Tout est inclus</h2>
          <ul className="g-inclus">{INCLUS.map(([i, t, d]) => <li key={t}><span className="g-pic"><Ico n={i} size={18} /></span><span><b>{t}</b>{d}</span></li>)}</ul>
        </section>
      </>
    );
  }

  const premier = premierPrelevement(fin, billingConfig.trialPreserved, maintenant);
  const quand = premier ? `le ${dateLongue(premier)}` : "aujourd’hui, à la validation";
  const pret = billingReady() && est.status === "active";
  const jours = fin && enEssai ? joursRestants(fin, maintenant) : 0;
  const titre = est.status === "draft" ? "Votre abonnement, le moment venu" : enEssai ? "Gardez le lien avec vos habitués" : "Reprenez là où vous en étiez";
  return (
    <>
      <Entete titre="Abonnement" />
      {retour && <AttenteConfirmation />}
      <section className="g-abo-hero">
        <div>
          <h2>{titre}</h2>
          <p>{est.status === "draft" ? `Commencez par activer votre programme : ${PRICES.trialDays} jours gratuits, sans carte bancaire.`
            : enEssai ? `Essai gratuit jusqu’au ${dateLongue(fin!)}${jours > 0 ? `, encore ${jours} jour${jours > 1 ? "s" : ""}` : ""}. Rien n’est prélevé si vous ne choisissez pas de formule.`
            : "Vos clients, leurs tampons et vos réglages sont conservés. Tout repart dès l’activation."}</p>
          {a && a.clients > 0 && (
            <ul className="g-abo-valeur" aria-label="Votre programme jusqu’ici">
              <li><b>{a.clients}</b> client{a.clients > 1 ? "s" : ""}</li><li><b>{a.passages}</b> passage{a.passages > 1 ? "s" : ""}</li>
              {a.revenus > 0 && <li><b>{a.revenus}</b> revenu{a.revenus > 1 ? "s" : ""}</li>}{a.cadeaux_remis > 0 && <li><b>{a.cadeaux_remis}</b> récompense{a.cadeaux_remis > 1 ? "s" : ""}</li>}
            </ul>
          )}
        </div>
        <Mascotte pose={enEssai || est.status === "draft" ? "salut" : "dodo"} size={150} />
      </section>

      {!billingReady() && <p className="alert info">La souscription en ligne n’est pas encore ouverte. Aucun prélèvement n’est possible.</p>}

      {reserve ? (
        <div className="g-formules">
          <section className="g-formule vedette" aria-labelledby="f-reserve" data-testid="tarif-reserve">
            <span className="g-badge">Votre tarif réservé</span>
            <h3 id="f-reserve">Tarif {est.name}</h3>
            <p className="g-prix"><b>{euros(Math.round(reserve / 12))}</b> / mois</p>
            <p className="g-prix-sous">Facturé {euros(reserve)} une fois par an</p>
            <p className="g-eco">Garanti à vie pour cet établissement</p>
            {pret && <BoutonFormule estId={id} plan="reserve" label="Choisir mon tarif réservé" fort />}
            <dl>
              <div><dt>Premier prélèvement</dt><dd>{euros(reserve)} {quand}</dd></div>
              <div><dt>Ensuite</dt><dd>{euros(reserve)} chaque année, avec un rappel par email 30 jours avant</dd></div>
              <div><dt>Engagement</dt><dd>12 mois, résiliable avant l’échéance</dd></div>
            </dl>
          </section>
        </div>
      ) : (
      <div className="g-formules">
        <section className="g-formule vedette" aria-labelledby="f-annuel">
          <span className="g-badge">Meilleur tarif</span>
          <h3 id="f-annuel">Annuel</h3>
          <p className="g-prix"><b>{euros(PRICES.yearlyCents).replace(",00", "")}</b> / an</p>
          <p className="g-prix-sous">Soit {parMois} par mois</p>
          <p className="g-eco">{euros(yearlySavingCents)} d’économie par an, l’équivalent de {moisOfferts} mois offerts</p>
          {pret && <BoutonFormule estId={id} plan="yearly" label="Choisir l’annuel" fort />}
          <dl>
            <div><dt>Premier prélèvement</dt><dd>{euros(PRICES.yearlyCents)} {quand}</dd></div>
            <div><dt>Ensuite</dt><dd>{euros(PRICES.yearlyCents)} chaque année, avec un rappel par email 30 jours avant</dd></div>
            <div><dt>Engagement</dt><dd>12 mois, résiliable avant l’échéance</dd></div>
          </dl>
        </section>
        <section className="g-formule" aria-labelledby="f-mensuel">
          <h3 id="f-mensuel">Mensuel</h3>
          <p className="g-prix"><b>{euros(PRICES.monthlyCents)}</b> / mois</p>
          <p className="g-prix-sous">Sans engagement</p>
          <p className="g-eco neutre">Vous arrêtez quand vous voulez</p>
          {pret && <BoutonFormule estId={id} plan="monthly" label="Choisir le mensuel" />}
          <dl>
            <div><dt>Premier prélèvement</dt><dd>{euros(PRICES.monthlyCents)} {quand}</dd></div>
            <div><dt>Ensuite</dt><dd>{euros(PRICES.monthlyCents)} chaque mois</dd></div>
            <div><dt>Engagement</dt><dd>Aucun, l’accès reste ouvert jusqu’à la fin du mois payé</dd></div>
          </dl>
        </section>
      </div>
      )}
      {enEssai && pret && (premier
        ? <p className="g-note"><Ico n="calendrier" size={18} />Vous gardez vos jours gratuits : rien n’est prélevé avant le {dateLongue(premier)}. Si vous résiliez avant, vous ne payez rien.</p>
        : <p className="g-note"><Ico n="calendrier" size={18} />L’abonnement démarre dès la souscription. Pour profiter de tout votre essai, vous pouvez attendre le {dateLongue(fin!)}.</p>)}

      <ul className="g-rassure">
        <li><Ico n="bouclier" /><span><b>Paiement sécurisé par Stripe</b>Cumul8 ne voit jamais votre numéro de carte.</span></li>
        <li><Ico n="retour" /><span><b>Résiliation en ligne</b>Depuis cette page, sans appel ni courrier.</span></li>
        <li><Ico n="telecharger" /><span><b>Vos données restent à vous</b>Exportables à tout moment.</span></li>
      </ul>

      <section className="card">
        <h2>{reserve ? "Tout est inclus" : "Tout est inclus, dans les deux formules"}</h2>
        <ul className="g-inclus">{INCLUS.map(([i, t, d]) => <li key={t}><span className="g-pic"><Ico n={i} size={18} /></span><span><b>{t}</b>{d}</span></li>)}</ul>
      </section>

      <section className="card g-faq">
        <h2>Vos questions</h2>
        <details><summary>Que se passe-t-il si je ne m’abonne pas ?<Ico n="chevron" size={18} /></summary><div className="muted">Votre programme passe en pause, il n’est pas effacé. Les nouveaux tampons, les nouvelles inscriptions et les messages s’arrêtent. Vos clients gardent leur carte et leurs tampons, et leurs récompenses déjà gagnées restent valables.</div></details>
        <details><summary>Mes données sont-elles supprimées ?<Ico n="chevron" size={18} /></summary><div className="muted">Non, la fin de l’essai ne supprime rien. Vous pouvez encore les consulter et les exporter. Nos conditions garantissent l’export pendant 90 jours ; au-delà, Cumul8 peut supprimer un compte resté sans abonnement.</div></details>
        {!reserve && <details><summary>Puis-je changer de formule plus tard ?<Ico n="chevron" size={18} /></summary><div className="muted">Oui, du mensuel à l’annuel ou l’inverse, depuis l’espace de facturation ouvert par cette page.</div></details>}
      </section>
      <p className="small muted g-legal">Prix par établissement. {TVA_MENTION}. En souscrivant, vous acceptez les <Link href="/cgv" target="_blank">conditions générales de vente</Link>.</p>
    </>
  );
}
