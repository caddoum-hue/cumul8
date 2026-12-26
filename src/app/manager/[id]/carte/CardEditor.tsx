"use client";
import { useActionState, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Pass } from "@/components/Pass";
import { STAMP_ICONS, StampIcon } from "@/components/StampIcon";
import { mix, resolveDesign, stampLayout, type Design } from "@/lib/carte/design";
import { textOn } from "@/lib/couleur";
import { effetSeuil } from "@/lib/seuil";
import { saveCardDesign, setCardImage } from "@/app/manager/card-actions";
import type { DesignData } from "./page";

// Ambiances prêtes à l'emploi : fond, texte, tampons. Le gérant peut ensuite tout ajuster.
export const THEMES: { name: string; bg: string; text: string; stamp: string }[] = [
  { name: "Espresso", bg: "#3B2418", text: "#F6E9DA", stamp: "#E8B07A" },
  { name: "Nuit", bg: "#0B1840", text: "#FFFFFF", stamp: "#FF6542" },
  { name: "Bleu roi", bg: "#034BDB", text: "#FFFFFF", stamp: "#FFFFFF" },
  { name: "Noir & or", bg: "#111111", text: "#F4E7C5", stamp: "#D4AF37" },
  { name: "Bordeaux", bg: "#6B1E2E", text: "#FFF1F0", stamp: "#F7C5BE" },
  { name: "Sapin", bg: "#1F4D3A", text: "#EEF6EE", stamp: "#B9E4C9" },
  { name: "Crème", bg: "#F6EFE3", text: "#2B1D14", stamp: "#C0573C" },
  { name: "Rose", bg: "#F4C6D0", text: "#3A1420", stamp: "#B8325A" },
];

/** Contraste WCAG entre deux couleurs (1 à 21). */
export function contrast(a: string, b: string) {
  const L = (hex: string) => {
    const n = parseInt(hex.slice(1), 16);
    const lin = (c: number) => { const v = c / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
    return 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255);
  };
  const [x, y] = [L(a), L(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

/** Redimensionne une image choisie par le gérant (logo : PNG 512 px max ; bandeau : JPEG 1125 × 432 recadré). */
async function prepareImage(file: File, kind: "logo" | "banniere") {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((ok, ko) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = () => ko(new Error("image"));
      i.src = url;
    });
    const w0 = img.naturalWidth || 512, h0 = img.naturalHeight || 512;
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d")!;
    if (kind === "logo") {
      const s = Math.min(1, 512 / Math.max(w0, h0));
      canvas.width = Math.max(16, Math.round(w0 * s));
      canvas.height = Math.max(16, Math.round(h0 * s));
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      return { dataUrl: canvas.toDataURL("image/png"), width: canvas.width, height: canvas.height };
    }
    canvas.width = 1125; canvas.height = 432;
    const s = Math.max(1125 / w0, 432 / h0);
    const w = w0 * s, h = h0 * s;
    ctx.drawImage(img, (1125 - w) / 2, (432 - h) / 2, w, h);
    let q = 0.86;
    let out = canvas.toDataURL("image/jpeg", q);
    while (out.length > 850_000 && q > 0.4) { q -= 0.12; out = canvas.toDataURL("image/jpeg", q); }
    return { dataUrl: out, width: 1125, height: 432 };
  } finally {
    URL.revokeObjectURL(url);
  }
}

const rgba = (hex: string, a: number) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
};

/** Bandeau des tampons des cartes Wallet, en HTML pour l'aperçu (même dessin que l'image envoyée aux téléphones). */
function StripPreview({ design, count, threshold, ratio }: { design: Design; count: number; threshold: number; ratio: number }) {
  const W = 340, H = W / ratio;
  const photo = design.bannerUrl;
  const areaH = photo ? H * (threshold > 12 ? 0.6 : 0.42) * 0.78 : H * 0.78;
  const { cols, d, gap } = stampLayout(threshold, W * (photo ? 0.9 : 0.88), areaH);
  return (
    <div className="ap-strip" style={{ aspectRatio: `${ratio}`, background: photo ? undefined : `linear-gradient(180deg, ${mix(design.bg, "#FFFFFF", 0.06)}, ${mix(design.bg, "#000000", 0.12)})` }}>
      {photo && <>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={photo} alt="" className="ap-photo" />
        <div className="ap-voile" style={{ background: `linear-gradient(180deg, rgba(0,0,0,0) 30%, ${rgba(design.bg, 0.92)} 100%)` }} />
      </>}
      <div className="ap-tampons" style={{ height: photo ? `${(threshold > 12 ? 60 : 42)}%` : "100%", gridTemplateColumns: `repeat(${cols}, ${(d / W) * 100}cqw)`, gap: `${(gap / W) * 100}cqw` }}>
        {Array.from({ length: threshold }, (_, i) => {
          const on = i < count, last = i === threshold - 1;
          return (
            <span key={i} style={{
              width: `${(d / W) * 100}cqw`, height: `${(d / W) * 100}cqw`,
              background: on ? design.stampFill : rgba(design.text, 0.08),
              border: `2px solid ${on ? design.stampFill : rgba(design.text, last ? 0.75 : 0.38)}`,
              color: on ? design.stampInk : rgba(design.text, last ? 0.85 : 0.45),
            }}>
              <StampIcon kind={last && !on ? "cadeau" : design.icon} size={Math.max(8, d * 0.56)} />
            </span>
          );
        })}
      </div>
    </div>
  );
}

export function ApplePreview({ design, name, count, threshold, reward }: { design: Design; name: string; count: number; threshold: number; reward: string }) {
  const left = threshold - count;
  return (
    <div className="ap" style={{ background: design.bg, color: design.text }}>
      <div className="ap-haut">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {design.logoUrl ? <img src={design.logoUrl} alt="" className="ap-logo" /> : <span className="ap-ico"><StampIcon kind={design.icon} size={16} /></span>}
        <span className="ap-nom">{design.showName || !design.logoUrl ? name : ""}</span>
        <span className="ap-champ droite"><small>TAMPONS</small><b>{count} / {threshold}</b></span>
      </div>
      <StripPreview design={design} count={count} threshold={threshold} ratio={375 / 144} />
      <div className="ap-champs">
        {left <= 0
          ? <span className="ap-champ"><small>CADEAU À RÉCUPÉRER</small><b>{reward}</b></span>
          : <span className="ap-champ"><small>AVANT LE CADEAU</small><b>{left === 1 ? "1 tampon" : `${left} tampons`}</b></span>}
        <span className="ap-champ droite"><small>RÉCOMPENSE</small><b>{reward}</b></span>
      </div>
      <div className="ap-qr" aria-hidden="true"><div /></div>
    </div>
  );
}

export function GooglePreview({ design, name, count, threshold }: { design: Design; name: string; count: number; threshold: number }) {
  return (
    <div className="gp" style={{ background: design.bg, color: textOn(design.bg) }}>
      <div className="gp-haut">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {design.logoUrl ? <img src={design.logoUrl} alt="" className="gp-logo" /> : <span className="gp-logo vide"><StampIcon kind={design.icon} size={18} /></span>}
        <span>{name}</span>
      </div>
      <p className="gp-titre">Carte de fidélité</p>
      <div className="gp-champs"><span><small>Tampons</small><b>{count} / {threshold}</b></span><span><small>Cadeaux</small><b>{count >= threshold ? 1 : 0}</b></span></div>
      <div className="ap-qr" aria-hidden="true"><div /></div>
      <StripPreview design={design} count={count} threshold={threshold} ratio={1032 / 336} />
    </div>
  );
}

function ImagePicker({ estId, kind, current, onChange }: { estId: string; kind: "logo" | "banniere"; current: string | null; onChange: (url: string | null) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok?: string; error?: string } | null>(null);
  const router = useRouter();
  const pick = (f: File | undefined) => {
    if (!f) return;
    setMsg(null);
    start(async () => {
      try {
        const img = await prepareImage(f, kind);
        const r = await setCardImage(estId, kind, img.dataUrl, img.width, img.height);
        setMsg(r ?? null);
        if (r?.ok) { onChange(img.dataUrl); router.refresh(); }
      } catch {
        setMsg({ error: "Impossible de lire cette image. Essayez avec une photo JPG ou PNG." });
      }
      if (input.current) input.current.value = "";
    });
  };
  const remove = () => start(async () => {
    const r = await setCardImage(estId, kind, null);
    setMsg(r ?? null);
    if (r?.ok) { onChange(null); router.refresh(); }
  });
  const label = kind === "logo" ? "Logo" : "Photo du bandeau";
  return (
    <div className={`ce-image ce-${kind}`}>
      <div className="ce-vignette">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {current ? <img src={current} alt={label} /> : <span className="muted" style={{ fontSize: ".78rem" }}>{kind === "logo" ? "Aucun logo" : "Aucune photo"}</span>}
      </div>
      <div>
        <strong>{label}</strong>
        <p className="small muted" style={{ margin: "2px 0 8px" }}>
          {kind === "logo" ? "PNG avec fond transparent idéalement. Il s’affiche en haut de la carte." : "Une belle photo de vos produits ou de votre boutique. Elle est recadrée en bandeau, les tampons s’affichent par-dessus."}
        </p>
        <div className="row">
          <label className="btn secondaire compact" style={{ cursor: pending ? "wait" : "pointer" }}>
            {pending ? "Envoi…" : current ? "Changer" : "Ajouter"}
            <input ref={input} type="file" accept="image/*" hidden disabled={pending} onChange={(e) => pick(e.target.files?.[0])} data-testid={`upload-${kind}`} />
          </label>
          {current && <button type="button" className="btn secondaire compact" disabled={pending} onClick={remove}>Retirer</button>}
        </div>
        {msg?.error && <p className="alert err small">{msg.error}</p>}
        {msg?.ok && <p className="alert ok small">{msg.ok}</p>}
      </div>
    </div>
  );
}

export function ColorField({ id, label, value, auto, onChange, autoLabel }: { id: string; label: string; value: string; auto?: string; autoLabel?: string; onChange: (v: string) => void }) {
  const isAuto = auto !== undefined && value === "";
  return (
    <div className="ce-couleur">
      <label htmlFor={id}>{label}</label>
      <div className="row" style={{ flexWrap: "nowrap" }}>
        <input id={id} type="color" value={value || auto || "#000000"} onChange={(e) => onChange(e.target.value.toUpperCase())} />
        {auto !== undefined && (
          <label className="small" style={{ display: "flex", gap: 6, alignItems: "center", margin: 0, fontWeight: 500 }}>
            <input type="checkbox" checked={isAuto} onChange={(e) => onChange(e.target.checked ? "" : (auto || "#FFFFFF"))} style={{ width: "auto" }} />
            {autoLabel ?? "Automatique"}
          </label>
        )}
      </div>
    </div>
  );
}

export function CardEditor({ d }: { d: DesignData }) {
  const [name, setName] = useState(d.name);
  const [brand, setBrand] = useState(d.brand_color.toUpperCase());
  const [text, setText] = useState(d.text_color ?? "");
  const [stamp, setStamp] = useState(d.stamp_color ?? "");
  const [icon, setIcon] = useState(d.stamp_icon ?? d.sector);
  const [showName, setShowName] = useState(d.show_name ?? true);
  const [eligible, setEligible] = useState(d.program.eligible_purchase);
  const [threshold, setThreshold] = useState(d.program.threshold);
  const [reward, setReward] = useState(d.program.reward_label);
  const [conditions, setConditions] = useState(d.program.conditions ?? "");
  const saved = resolveDesign(d);
  const [logo, setLogo] = useState<string | null>(saved.logoUrl);
  const [banner, setBanner] = useState<string | null>(saved.bannerUrl);
  const [count, setCount] = useState(Math.min(3, d.program.threshold - 1));
  const [vue, setVue] = useState<"web" | "apple" | "google">("apple");
  const [state, action, pending] = useActionState(saveCardDesign, undefined);

  const t = Math.min(50, Math.max(2, Number(threshold) || 2));
  const n = Math.min(count, t);
  const enCours = Object.values(d.balances ?? {}).reduce((a, b) => a + b, 0);
  const effet = enCours > 0 && t !== d.program.threshold ? effetSeuil(d.balances, t) : null;
  const design = useMemo<Design>(() => ({
    ...resolveDesign({ ...d, brand_color: brand, text_color: text || null, stamp_color: stamp || null, stamp_icon: icon, show_name: showName }),
    logoUrl: logo, bannerUrl: banner,
  }), [d, brand, text, stamp, icon, showName, logo, banner]);
  const lowContrast = contrast(design.bg, design.text) < 3;

  const apply = (th: (typeof THEMES)[number]) => { setBrand(th.bg); setText(th.text); setStamp(th.stamp); };

  return (
    <div className="ce">
      <form action={action} className="ce-form">
        <input type="hidden" name="est" value={d.id} />
        <input type="hidden" name="brand" value={brand} />
        <input type="hidden" name="text" value={text} />
        <input type="hidden" name="stamp" value={stamp} />
        <input type="hidden" name="icon" value={icon} />

        <section className="card">
          <h2>Logo et photo</h2>
          <ImagePicker estId={d.id} kind="logo" current={logo} onChange={setLogo} />
          <ImagePicker estId={d.id} kind="banniere" current={banner} onChange={setBanner} />
          <p className="small muted" style={{ marginBottom: 0 }}>Le logo et la photo sont enregistrés dès que vous les choisissez.</p>
        </section>

        <section className="card">
          <h2>Nom affiché</h2>
          <label htmlFor="ce-nom">Nom sur la carte</label>
          <input id="ce-nom" name="name" value={name} onChange={(e) => setName(e.target.value)} required minLength={2} maxLength={80} />
          <label className="ce-case">
            <input type="checkbox" name="show_name" checked={showName} onChange={(e) => setShowName(e.target.checked)} />
            <span>Afficher le nom à côté du logo <span className="muted small">(décochez si votre logo contient déjà le nom)</span></span>
          </label>
        </section>

        <section className="card">
          <h2>Couleurs</h2>
          <p className="small muted" style={{ marginTop: 0 }}>Choisissez une ambiance, puis ajustez si besoin.</p>
          <div className="ce-themes">
            {THEMES.map((th) => (
              <button type="button" key={th.name} onClick={() => apply(th)} className={brand === th.bg && text === th.text && stamp === th.stamp ? "actif" : ""}
                style={{ background: th.bg, color: th.text }} aria-label={`Ambiance ${th.name}`}>
                <span className="pastille" style={{ background: th.stamp }} />{th.name}
              </button>
            ))}
          </div>
          <div className="ce-couleurs">
            <ColorField id="ce-fond" label="Fond de la carte" value={brand} onChange={setBrand} />
            <ColorField id="ce-texte" label="Texte" value={text} auto={design.text} onChange={setText} />
            <ColorField id="ce-tampon" label="Tampons" value={stamp} auto={design.stampFill} autoLabel="Comme le texte" onChange={setStamp} />
          </div>
          {lowContrast && <p className="alert info small">Le texte se lit mal sur ce fond. Essayez une couleur de texte plus claire ou plus foncée.</p>}
        </section>

        <section className="card">
          <h2>Dessin des tampons</h2>
          <div className="ce-icones" role="radiogroup" aria-label="Dessin des tampons">
            {STAMP_ICONS.map((i) => (
              <button type="button" key={i.id} role="radio" aria-checked={icon === i.id} className={icon === i.id ? "actif" : ""} onClick={() => setIcon(i.id)}
                style={icon === i.id ? { background: design.bg, color: design.stampFill, borderColor: design.bg } : undefined}>
                <StampIcon kind={i.id} size={24} /><span>{i.label}</span>
              </button>
            ))}
          </div>
        </section>

        <section className="card" id="programme">
          <h2>Récompense</h2>
          <label htmlFor="ce-achat">Achat qui donne un tampon</label>
          <input id="ce-achat" name="eligible" value={eligible} onChange={(e) => setEligible(e.target.value)} required maxLength={120} />
          <label htmlFor="ce-seuil">Nombre de tampons pour le cadeau</label>
          <input id="ce-seuil" name="threshold" type="number" min={2} max={50} value={threshold}
            onChange={(e) => setThreshold(Number(e.target.value))} required />
          {effet && <div className="alert info small" data-testid="effet-seuil" style={{ marginTop: 8 }}>
            {effet.cadeaux > 0
              ? <>
                  <p style={{ margin: 0 }}><strong>{effet.clients} client{effet.clients > 1 ? "s ont" : " a"} déjà {t} tampons ou plus.</strong> En enregistrant, {effet.cadeaux > 1 ? `${effet.cadeaux} cadeaux se débloquent` : "1 cadeau se débloque"} tout de suite, et les tampons en trop restent sur leur carte.</p>
                  <label className="ce-case" style={{ marginBottom: 0 }}><input type="checkbox" required key={t} /><span>D’accord, débloquer {effet.cadeaux > 1 ? "ces cadeaux" : "ce cadeau"}</span></label>
                </>
              : t > d.program.threshold
                ? <p style={{ margin: 0 }}>Vos clients gardent leurs tampons et leurs cadeaux déjà gagnés, mais il leur en faudra {t} au lieu de {d.program.threshold} pour le prochain. Pensez à les prévenir.</p>
                : <p style={{ margin: 0 }}>Vos clients gardent tous leurs tampons et seront plus proches du cadeau.</p>}
          </div>}
          <label htmlFor="ce-cadeau">Cadeau</label>
          <input id="ce-cadeau" name="reward" value={reward} onChange={(e) => setReward(e.target.value)} required maxLength={120} />
          <label htmlFor="ce-cond">Conditions <span className="muted small">(facultatif)</span></label>
          <textarea id="ce-cond" name="conditions" rows={2} value={conditions} onChange={(e) => setConditions(e.target.value)} maxLength={600} />
          {enCours > 0 && <p className="small muted">Un nouveau cadeau vaut pour les prochains cadeaux gagnés. Ceux déjà gagnés restent inchangés.</p>}
        </section>

        <div className="ce-enregistrer">
          <div role="status" aria-live="polite">
            {state?.error && <p className="alert err">{state.error}</p>}
            {state?.ok && <p className="alert ok">{state.ok}</p>}
          </div>
          <button className="btn" disabled={pending}>{pending ? "Enregistrement…" : "Enregistrer ma carte"}</button>
        </div>
      </form>

      <aside className="ce-apercu" aria-label="Aperçu de la carte">
        <div className="ce-onglets" role="tablist">
          {([["apple", "iPhone"], ["google", "Android"], ["web", "Carte web"]] as const).map(([k, l]) => (
            <button key={k} type="button" role="tab" aria-selected={vue === k} className={vue === k ? "actif" : ""} onClick={() => setVue(k)}>{l}</button>
          ))}
        </div>
        <div className="ce-scene" data-testid="apercu">
          {vue === "apple" && <ApplePreview design={design} name={name} count={n} threshold={t} reward={reward} />}
          {vue === "google" && <GooglePreview design={design} name={name} count={n} threshold={t} />}
          {vue === "web" && <Pass name={name} color={brand} sector={d.sector} count={n} threshold={t} reward={reward} design={design} animate={false} />}
        </div>
        <label htmlFor="ce-essai" className="small" style={{ marginTop: 12 }}>Aperçu avec {n} tampon{n > 1 ? "s" : ""}</label>
        <input id="ce-essai" type="range" min={0} max={t} value={n} onChange={(e) => setCount(Number(e.target.value))} style={{ padding: 0 }} />
      </aside>
    </div>
  );
}
