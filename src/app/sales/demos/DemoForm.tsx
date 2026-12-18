"use client";
import { useActionState, useMemo, useRef, useState } from "react";
import { Pass } from "@/components/Pass";
import { STAMP_ICONS, StampIcon } from "@/components/StampIcon";
import { ApplePreview, ColorField, GooglePreview, THEMES, contrast } from "@/app/manager/[id]/carte/CardEditor";
import { DEMO_MODELES, demoDesign, logoDataUrl, modele, type DemoData } from "@/lib/demo/modeles";
import { saveDemo } from "./actions";

export type ProspectOption = { id: string; business_name: string; city: string | null };

/** Logo choisi par le commercial : converti en PNG (transparence conservée), 512 px maximum. */
async function prepareLogo(file: File) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((ok, ko) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = () => ko(new Error("image"));
      i.src = url;
    });
    const w0 = img.naturalWidth || 512, h0 = img.naturalHeight || 512;
    for (const max of [512, 384, 256]) {
      const s = Math.min(1, max / Math.max(w0, h0));
      const c = document.createElement("canvas");
      c.width = Math.max(16, Math.round(w0 * s));
      c.height = Math.max(16, Math.round(h0 * s));
      c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
      const dataUrl = c.toDataURL("image/png");
      if (dataUrl.length < 600_000) return { dataUrl, width: c.width, height: c.height };
    }
    throw new Error("trop lourd");
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function DemoForm({ demo, id, prospects, prospectId }: { demo?: DemoData; id?: string; prospects: ProspectOption[]; prospectId?: string | null }) {
  const start = modele(demo?.template ?? "coffee");
  const [template, setTemplate] = useState(start.id);
  const [name, setName] = useState(demo?.business_name ?? "");
  const [city, setCity] = useState(demo?.city ?? "");
  const [brand, setBrand] = useState(demo?.brand_color ?? start.bg);
  const [text, setText] = useState(demo ? demo.text_color ?? "" : start.text);
  const [stamp, setStamp] = useState(demo ? demo.stamp_color ?? "" : start.stamp);
  const [icon, setIcon] = useState(demo?.stamp_icon ?? start.icon);
  const [showName, setShowName] = useState(demo?.show_name ?? true);
  const [eligible, setEligible] = useState(demo?.eligible_purchase ?? start.achat);
  const [threshold, setThreshold] = useState(demo?.threshold ?? start.seuil);
  const [reward, setReward] = useState(demo?.reward_label ?? start.cadeau);
  const [conditions, setConditions] = useState(demo?.conditions ?? start.conditions);
  const [logo, setLogo] = useState<{ dataUrl: string; width: number; height: number } | null>(null);
  const [logoState, setLogoState] = useState<"keep" | "new" | "removed">(demo?.logo_base64 ? "keep" : "removed");
  const [logoErr, setLogoErr] = useState<string | null>(null);
  const [count, setCount] = useState(3);
  const [vue, setVue] = useState<"apple" | "google" | "web">("apple");
  const [state, action, pending] = useActionState(saveDemo, undefined);
  const input = useRef<HTMLInputElement>(null);

  const t = Math.min(20, Math.max(3, Number(threshold) || 3));
  const n = Math.min(count, t);
  const currentLogo = logoState === "new" ? logo?.dataUrl ?? null : logoState === "keep" && demo ? logoDataUrl(demo) : null;
  const design = useMemo(() => ({
    ...demoDesign({ token: "", business_name: name, template, city, brand_color: brand, text_color: text || null, stamp_color: stamp || null,
      stamp_icon: icon, show_name: showName, eligible_purchase: eligible, threshold: t, reward_label: reward, conditions, logo_base64: null }),
    logoUrl: currentLogo,
  }), [name, template, city, brand, text, stamp, icon, showName, eligible, t, reward, conditions, currentLogo]);
  const shown = name.trim() || "Votre commerce";

  const applyModele = (id: string) => {
    const m = modele(id);
    setTemplate(m.id); setBrand(m.bg); setText(m.text); setStamp(m.stamp); setIcon(m.icon);
    setEligible(m.achat); setThreshold(m.seuil); setReward(m.cadeau); setConditions(m.conditions);
    setCount(Math.min(3, m.seuil - 1));
  };

  const pick = async (f: File | undefined) => {
    if (!f) return;
    setLogoErr(null);
    try {
      const l = await prepareLogo(f);
      setLogo(l); setLogoState("new");
    } catch {
      setLogoErr("Impossible d’utiliser cette image. Essayez un PNG ou un JPG plus léger.");
    }
    if (input.current) input.current.value = "";
  };

  return (
    <div className="ce">
      <form action={action} className="ce-form" data-testid="demo-form">
        <input type="hidden" name="id" value={id ?? ""} />
        <input type="hidden" name="template" value={template} />
        <input type="hidden" name="brand" value={brand} />
        <input type="hidden" name="text" value={text} />
        <input type="hidden" name="stamp" value={stamp} />
        <input type="hidden" name="icon" value={icon} />
        <input type="hidden" name="logo" value={logoState === "keep" ? "keep" : logoState === "new" ? logo?.dataUrl ?? "" : ""} />
        <input type="hidden" name="logo_w" value={logo?.width ?? 0} />
        <input type="hidden" name="logo_h" value={logo?.height ?? 0} />

        <section className="card">
          <h2>1. Métier</h2>
          <p className="small muted" style={{ marginTop: 0 }}>Un modèle prêt à l’emploi : couleurs, tampons, cadeau et conditions. Tout reste modifiable.</p>
          <div className="dm-modeles" role="radiogroup" aria-label="Modèle par métier">
            {DEMO_MODELES.map((m) => (
              <button type="button" key={m.id} role="radio" aria-checked={template === m.id} className={template === m.id ? "actif" : ""} onClick={() => applyModele(m.id)}>
                <span aria-hidden="true">{m.emoji}</span>{m.nom}
              </button>
            ))}
          </div>
        </section>

        <section className="card">
          <h2>2. Le commerce</h2>
          <div className="dm-deux">
            <div><label htmlFor="dm-nom">Nom du commerce</label>
              <input id="dm-nom" name="business" value={name} onChange={(e) => setName(e.target.value)} required minLength={2} maxLength={80} placeholder="Ex. : Le Comptoir" /></div>
            <div><label htmlFor="dm-ville">Ville</label>
              <input id="dm-ville" name="city" value={city} onChange={(e) => setCity(e.target.value)} maxLength={80} /></div>
          </div>
          {prospects.length > 0 && <>
            <label htmlFor="dm-prospect">Prospect rattaché <span className="muted small">(facultatif)</span></label>
            <select id="dm-prospect" name="prospect" defaultValue={prospectId ?? ""}>
              <option value="">Aucun</option>
              {prospects.map((p) => <option key={p.id} value={p.id}>{p.business_name}{p.city ? ` · ${p.city}` : ""}</option>)}
            </select>
          </>}
          <div className="ce-image ce-logo">
            <div className="ce-vignette">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {currentLogo ? <img src={currentLogo} alt="Logo" /> : <span className="muted" style={{ fontSize: ".78rem" }}>Aucun logo</span>}
            </div>
            <div>
              <strong>Logo</strong>
              <p className="small muted" style={{ margin: "2px 0 8px" }}>Seulement un logo fourni par le commerce ou dont il a autorisé l’usage. Sinon, laissez vide : la démo affiche le nom.</p>
              <div className="row">
                <label className="btn secondaire compact" style={{ cursor: "pointer" }}>
                  {currentLogo ? "Changer" : "Ajouter"}
                  <input ref={input} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => pick(e.target.files?.[0])} data-testid="demo-logo" />
                </label>
                {currentLogo && <button type="button" className="btn secondaire compact" onClick={() => { setLogo(null); setLogoState("removed"); }}>Retirer</button>}
              </div>
              {logoErr && <p className="alert err small">{logoErr}</p>}
              {logoState === "new" && (
                <label className="ce-case">
                  <input type="checkbox" name="logo_ok" required data-testid="demo-logo-ok" />
                  <span>Le commerce m’a fourni ce logo ou a autorisé son utilisation pour cette démo.</span>
                </label>
              )}
              {currentLogo && (
                <label className="ce-case">
                  <input type="checkbox" name="show_name" checked={showName} onChange={(e) => setShowName(e.target.checked)} />
                  <span>Afficher aussi le nom <span className="muted small">(décochez si le logo contient déjà le nom)</span></span>
                </label>
              )}
              {!currentLogo && <input type="hidden" name="show_name" value="on" />}
            </div>
          </div>
        </section>

        <section className="card">
          <h2>3. Couleurs et tampons</h2>
          <div className="ce-themes">
            {THEMES.map((th) => (
              <button type="button" key={th.name} onClick={() => { setBrand(th.bg); setText(th.text); setStamp(th.stamp); }}
                className={brand === th.bg && text === th.text && stamp === th.stamp ? "actif" : ""}
                style={{ background: th.bg, color: th.text }} aria-label={`Ambiance ${th.name}`}>
                <span className="pastille" style={{ background: th.stamp }} />{th.name}
              </button>
            ))}
          </div>
          <div className="ce-couleurs">
            <ColorField id="dm-fond" label="Fond de la carte" value={brand} onChange={setBrand} />
            <ColorField id="dm-texte" label="Texte" value={text} auto={design.text} onChange={setText} />
            <ColorField id="dm-tampon" label="Tampons" value={stamp} auto={design.stampFill} autoLabel="Comme le texte" onChange={setStamp} />
          </div>
          {contrast(design.bg, design.text) < 3 && <p className="alert info small">Le texte se lit mal sur ce fond.</p>}
          <p className="small" style={{ fontWeight: 600, margin: "14px 0 6px" }}>Dessin des tampons</p>
          <div className="ce-icones" role="radiogroup" aria-label="Dessin des tampons">
            {STAMP_ICONS.map((i) => (
              <button type="button" key={i.id} role="radio" aria-checked={icon === i.id} className={icon === i.id ? "actif" : ""} onClick={() => setIcon(i.id)}
                style={icon === i.id ? { background: design.bg, color: design.stampFill, borderColor: design.bg } : undefined}>
                <StampIcon kind={i.id} size={24} /><span>{i.label}</span>
              </button>
            ))}
          </div>
        </section>

        <section className="card">
          <h2>4. Programme</h2>
          <label htmlFor="dm-achat">Achat qui donne un tampon</label>
          <input id="dm-achat" name="eligible" value={eligible} onChange={(e) => setEligible(e.target.value)} required minLength={2} maxLength={120} />
          <label htmlFor="dm-seuil">Nombre de tampons : {t}</label>
          <input id="dm-seuil" name="threshold" type="range" min={3} max={20} value={t} onChange={(e) => setThreshold(Number(e.target.value))} style={{ padding: 0 }} />
          <label htmlFor="dm-cadeau">Récompense</label>
          <input id="dm-cadeau" name="reward" value={reward} onChange={(e) => setReward(e.target.value)} required minLength={2} maxLength={120} />
          <label htmlFor="dm-cond">Conditions <span className="muted small">(facultatif)</span></label>
          <textarea id="dm-cond" name="conditions" rows={2} value={conditions} onChange={(e) => setConditions(e.target.value)} maxLength={600} />
        </section>

        <div className="ce-enregistrer">
          <div role="status" aria-live="polite">{state?.error && <p className="alert err">{state.error}</p>}</div>
          <button className="btn" disabled={pending}>{pending ? "Création…" : id ? "Enregistrer la démo" : "Créer la démo et son lien privé"}</button>
          <p className="small muted" style={{ margin: "6px 0 0", textAlign: "center" }}>Aucun compte commerçant n’est créé. Le lien expire au bout de 90 jours et peut être révoqué.</p>
        </div>
      </form>

      <aside className="ce-apercu" aria-label="Aperçu de la démo">
        <p className="dm-fictif small">Aperçu · démo fictive</p>
        <div className="ce-onglets" role="tablist">
          {([["apple", "iPhone"], ["google", "Android"], ["web", "Carte web"]] as const).map(([k, l]) => (
            <button key={k} type="button" role="tab" aria-selected={vue === k} className={vue === k ? "actif" : ""} onClick={() => setVue(k)}>{l}</button>
          ))}
        </div>
        <div className="ce-scene" data-testid="demo-apercu">
          {vue === "apple" && <ApplePreview design={design} name={shown} count={n} threshold={t} reward={reward} />}
          {vue === "google" && <GooglePreview design={design} name={shown} count={n} threshold={t} />}
          {vue === "web" && <Pass name={shown} color={brand} sector={icon} count={n} threshold={t} reward={reward} design={design} animate={false} />}
        </div>
        <label htmlFor="dm-essai" className="small" style={{ marginTop: 12 }}>Aperçu avec {n} tampon{n > 1 ? "s" : ""}</label>
        <input id="dm-essai" type="range" min={0} max={t} value={n} onChange={(e) => setCount(Number(e.target.value))} style={{ padding: 0 }} />
      </aside>
    </div>
  );
}
