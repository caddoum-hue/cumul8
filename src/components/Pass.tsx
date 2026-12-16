import { StampIcon } from "./StampIcon";
import { brandVars } from "@/lib/couleur";
import type { Design } from "@/lib/carte/design";

/**
 * Carte de fidélité façon « pass » de portefeuille, aux couleurs de l'établissement. Purement visuelle.
 * `design` (logo, photo, couleurs du texte et des tampons, pictogramme) vient de « Personnaliser ma carte ».
 */
export function Pass({
  name, color, sector, count, threshold, reward, cardRef, progressTestId, children, className, style, testId, animate = true, nameAs = "span", design,
}: {
  name: string; color: string; sector: string; count: number; threshold: number; reward: string;
  cardRef?: string; progressTestId?: string; children?: React.ReactNode; className?: string; style?: React.CSSProperties;
  testId?: string; animate?: boolean; nameAs?: "h1" | "span"; design?: Design;
}) {
  const cols = threshold <= 5 ? threshold : threshold <= 12 ? Math.ceil(threshold / 2) : 6;
  const icon = design?.icon ?? sector;
  const vars: Record<string, string> = design ? {
    "--marque": design.bg, "--sur-marque": design.text, "--tampon": design.stampFill, "--tampon-encre": design.stampInk,
  } : {};
  const showName = !design?.logoUrl || design.showName;
  return (
    <div className={`pass2${className ? ` ${className}` : ""}`} style={{ ...brandVars(color), ...vars, ...style }} data-testid={testId}>
      <div className="p-top">
        {design?.logoUrl
          // eslint-disable-next-line @next/next/no-img-element
          ? <img className="p-logo" src={design.logoUrl} alt={showName ? "" : name} />
          : <span className="p-ico"><StampIcon kind={icon} size={18} /></span>}
        {showName ? (nameAs === "h1" ? <h1 className="p-nom">{name}</h1> : <span className="p-nom">{name}</span>) : <span className="p-nom" />}
        <span className="p-cpt"><small>Tampons</small><b data-testid={progressTestId}>{count} / {threshold}</b></span>
      </div>
      <div className={`p-grid${design?.bannerUrl ? " photo" : ""}`}
        style={{ gridTemplateColumns: `repeat(${cols}, 1fr)`, ...(design?.bannerUrl ? { ["--photo" as string]: `url("${design.bannerUrl}")` } : {}) }} aria-hidden="true">
        {Array.from({ length: threshold }, (_, i) => {
          const on = i < count;
          const last = i === threshold - 1;
          return (
            <span key={`${i}-${on}`} className={`p-st${on ? " on" : ""}${on && animate ? " pop" : ""}`}>
              <StampIcon kind={last && !on ? "cadeau" : icon} size={18} />
            </span>
          );
        })}
      </div>
      <div className="p-info">
        <div>{cardRef ? <><small>Carte n°</small><span className="mono">{cardRef}</span></> : <><small>Seuil</small><span>{threshold} tampons</span></>}</div>
        <div style={{ textAlign: "right" }}><small>Récompense</small><span>{reward}</span></div>
      </div>
      {children}
    </div>
  );
}
