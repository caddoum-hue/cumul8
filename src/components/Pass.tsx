import { StampIcon } from "./StampIcon";
import { brandVars } from "@/lib/couleur";

/** Carte de fidélité façon « pass » de portefeuille, aux couleurs de l'établissement. Purement visuelle. */
export function Pass({
  name, color, sector, count, threshold, reward, cardRef, progressTestId, children, className, style, testId, animate = true, nameAs = "span",
}: {
  name: string; color: string; sector: string; count: number; threshold: number; reward: string;
  cardRef?: string; progressTestId?: string; children?: React.ReactNode; className?: string; style?: React.CSSProperties;
  testId?: string; animate?: boolean; nameAs?: "h1" | "span";
}) {
  const cols = threshold <= 5 ? threshold : threshold <= 12 ? Math.ceil(threshold / 2) : 6;
  return (
    <div className={`pass2${className ? ` ${className}` : ""}`} style={{ ...brandVars(color), ...style }} data-testid={testId}>
      <div className="p-top">
        <span className="p-ico"><StampIcon kind={sector} size={18} /></span>
        {nameAs === "h1" ? <h1 className="p-nom">{name}</h1> : <span className="p-nom">{name}</span>}
        <span className="p-cpt"><small>Tampons</small><b data-testid={progressTestId}>{count} / {threshold}</b></span>
      </div>
      <div className="p-grid" style={{ gridTemplateColumns: `repeat(${cols}, 1fr)` }} aria-hidden="true">
        {Array.from({ length: threshold }, (_, i) => {
          const on = i < count;
          const last = i === threshold - 1;
          return (
            <span key={`${i}-${on}`} className={`p-st${on ? " on" : ""}${on && animate ? " pop" : ""}`}>
              <StampIcon kind={last && !on ? "cadeau" : sector} size={18} />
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
