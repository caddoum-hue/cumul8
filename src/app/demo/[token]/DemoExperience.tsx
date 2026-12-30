"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Pass } from "@/components/Pass";
import { StampIcon } from "@/components/StampIcon";
import { Logo, Mascotte } from "@/components/Logo";
import { ApplePreview, GooglePreview } from "@/app/manager/[id]/carte/CardEditor";
import type { Design } from "@/lib/carte/design";
import { MENTION_FICTIVE, type DemoData } from "@/lib/demo/modeles";

type Phase = "attente" | "scan" | "reconnue" | "cadeau";

/**
 * Démo interactive : la carte du prospect dans un téléphone, et l'écran de l'équipe qui valide les tampons.
 * Tout est simulé dans le navigateur : rien n'est enregistré, aucun tampon n'existe réellement.
 */
export function DemoExperience({ d, design, metier }: { d: DemoData; design: Design; metier: string }) {
  const t = d.threshold;
  const [count, setCount] = useState(Math.max(0, t - 3));
  const [phase, setPhase] = useState<Phase>("attente");
  const [cadeaux, setCadeaux] = useState(0);
  const [vue, setVue] = useState<"apple" | "google" | "web">("apple");
  const [notif, setNotif] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const notifTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); if (notifTimer.current) clearTimeout(notifTimer.current); }, []);

  const notifier = (msg: string) => {
    setNotif(msg);
    if (notifTimer.current) clearTimeout(notifTimer.current);
    notifTimer.current = setTimeout(() => setNotif(null), 4200);
  };

  const scanner = () => {
    setPhase("scan");
    timer.current = setTimeout(() => setPhase("reconnue"), 900);
  };
  const valider = () => {
    const n = Math.min(t, count + 1);
    setCount(n);
    if (n >= t) {
      setPhase("cadeau");
      notifier(`Votre cadeau vous attend : ${d.reward_label} 🎁`);
    } else {
      setPhase("attente");
      const left = t - n;
      notifier(left === 1 ? `Plus qu’un tampon avant ${d.reward_label} !` : `Tampon ajouté. Plus que ${left} avant ${d.reward_label}.`);
    }
  };
  const remettre = () => {
    setCount(0);
    setCadeaux((c) => c + 1);
    setPhase("attente");
    notifier("Cadeau utilisé. Une nouvelle carte commence !");
  };

  const left = t - count;
  return (
    <div className="dm-page">
      <div className="dm-bandeau" role="note" data-testid="demo-fictive">
        <strong>APERÇU · DÉMO FICTIVE</strong> préparée pour {d.business_name} · aucun tampon ni cadeau réel
      </div>

      <header className="dm-entete wrap-wide">
        <Logo size="sm" />
        <a className="btn compact" href="#essai">Essayer gratuitement</a>
      </header>

      <main className="wrap-wide">
        <section className="dm-hero">
          <p className="kicker">{metier}{d.city ? ` · ${d.city}` : ""}</p>
          <h1>Voici à quoi ressemblerait la carte de fidélité de {d.business_name}</h1>
          <p className="muted dm-sous">Vos clients la gardent dans leur téléphone, sans appli à télécharger. Votre équipe valide chaque passage. Essayez : faites avancer la carte jusqu’au cadeau.</p>
        </section>

        <div className="dm-scene">
          <div className="dm-col-tel">
            <div className="ce-onglets dm-onglets" role="tablist" aria-label="Type de téléphone">
              {([["apple", "iPhone"], ["google", "Android"], ["web", "Sans Wallet"]] as const).map(([k, l]) => (
                <button key={k} type="button" role="tab" aria-selected={vue === k} className={vue === k ? "actif" : ""} onClick={() => setVue(k)}>{l}</button>
              ))}
            </div>
            <div className="dm-tel" data-testid="demo-telephone">
              <div className="dm-tel-ecran">
                <div className="dm-tel-barre"><span>9:41</span><span className="dm-encoche" /><span>●●● ▮</span></div>
                {notif && (
                  <div className="dm-notif" role="status" aria-live="polite" data-testid="demo-notif">
                    <span className="dm-notif-ico" style={{ background: design.bg, color: design.stampFill }}><StampIcon kind={design.icon} size={16} /></span>
                    <span><b>{d.business_name}</b><br />{notif}</span>
                  </div>
                )}
                <div className="dm-tel-carte">
                  {vue === "apple" && <ApplePreview design={design} name={d.business_name} count={count} threshold={t} reward={d.reward_label} />}
                  {vue === "google" && <GooglePreview design={design} name={d.business_name} count={count} threshold={t} />}
                  {vue === "web" && <Pass name={d.business_name} color={design.bg} sector={design.icon} count={count} threshold={t} reward={d.reward_label} design={design} />}
                </div>
                <p className="dm-tel-legende">Exemple fictif · {count} / {t} tampons</p>
              </div>
            </div>
          </div>

          <div className="dm-col-vendeur">
            <section className="card dm-vendeur" aria-live="polite" data-testid="demo-vendeur">
              <p className="kicker" style={{ marginTop: 0 }}>Écran de votre équipe (simulation)</p>
              {phase === "attente" && <>
                <h2>Un client passe en caisse</h2>
                <p className="muted">Il montre sa carte. Votre équipe la scanne avec son téléphone, puis valide le tampon. Personne ne peut se tamponner tout seul.</p>
                <button className="btn" onClick={scanner} data-testid="demo-scanner">Scanner la carte du client</button>
              </>}
              {phase === "scan" && <>
                <h2>Scan en cours…</h2>
                <div className="dm-viseur" aria-hidden="true"><span /></div>
              </>}
              {phase === "reconnue" && <>
                <h2>Carte reconnue</h2>
                <p className="dm-compteur"><b>{count} / {t}</b> tampons · {left === 1 ? "le prochain débloque le cadeau" : `encore ${left} avant le cadeau`}</p>
                <button className="btn" onClick={valider} data-testid="demo-valider">Valider 1 tampon pour : {d.eligible_purchase}</button>
              </>}
              {phase === "cadeau" && (
                <div className="dm-cadeau" data-testid="demo-cadeau">
                  <Mascotte pose="fete" size={120} />
                  <h2>Cadeau débloqué !</h2>
                  <p><b>{d.reward_label}</b> pour ce client fidèle.</p>
                  <button className="btn" onClick={remettre} data-testid="demo-remettre">Remettre le cadeau</button>
                </div>
              )}
              {cadeaux > 0 && phase !== "cadeau" && <p className="small muted" style={{ marginBottom: 0 }}>Cadeaux remis dans cette démo : {cadeaux}. La carte repart de zéro.</p>}
            </section>

            <section className="card dm-programme">
              <h2>Le programme proposé</h2>
              <ul className="dm-points">
                <li><StampIcon kind={design.icon} size={20} /><span>Un tampon par {d.eligible_purchase}</span></li>
                <li><StampIcon kind="cadeau" size={20} /><span>Après {t} tampons : <b>{d.reward_label}</b></span></li>
                {d.conditions && <li><span className="dm-puce">i</span><span>{d.conditions}</span></li>}
              </ul>
              <p className="small muted" style={{ marginBottom: 0 }}>Tout se règle depuis votre espace : nombre de tampons, cadeau, couleurs, logo.</p>
            </section>
          </div>
        </div>

        <section className="dm-atouts">
          <div className="card"><h3>Rappels sur le téléphone</h3><p className="muted small">Avec Apple ou Google Wallet, la carte se met à jour et peut prévenir le client qu’il approche du cadeau.</p></div>
          <div className="card"><h3>Validation par votre équipe</h3><p className="muted small">Chaque tampon est validé par un membre de l’équipe, depuis son téléphone. Rien à installer en caisse.</p></div>
          <div className="card"><h3>Une affiche prête à poser</h3><p className="muted small">Un QR code au comptoir : le client scanne et sa carte est créée. Téléphone et email restent facultatifs.</p>
            <a href={`/demo/${d.token}/affiche`} target="_blank" rel="noreferrer" className="small">Voir l’affiche A5 de démonstration →</a></div>
        </section>

        <section className="card dm-essai" id="essai">
          <div>
            <h2>Envie de la vraie carte pour {d.business_name} ?</h2>
            <p className="muted">30 jours d’essai gratuit, sans carte bancaire, sans engagement. Vous créez votre compte vous-même et vous gardez la main sur tout.</p>
          </div>
          <div className="dm-essai-actions">
            <Link className="btn" href="/inscription?depuis=demo" data-testid="demo-essai">Démarrer mon essai gratuit</Link>
            <a className="btn secondaire" href={`/demo/${d.token}/visuel.png`} download={`carte-${d.business_name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-demo.png`}>Télécharger l’image</a>
          </div>
        </section>

        <p className="small muted dm-pied">{MENTION_FICTIVE} Cette page a été préparée pour vous présenter Cumul8 ; elle n’est pas publique et sera désactivée{d.expires_at ? ` au plus tard le ${new Date(d.expires_at).toLocaleDateString("fr-FR")}` : ""}.
          {" "}<Link href="/confidentialite">Confidentialité</Link> · <Link href="/mentions-legales">Mentions légales</Link></p>
      </main>
    </div>
  );
}
