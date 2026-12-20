import { logoFictif, type CarteExemple } from "@/lib/vitrine/cartes";

/** Notification d'écran verrouillé, façon Wallet. Exemple : commerce fictif. */
export function Notif({ carte, texte, quand = "maintenant", entre, cle }: { carte: CarteExemple; texte: string; quand?: string; entre?: boolean; cle?: string }) {
  return (
    <div key={cle} className={`v-notif${entre ? " entre" : ""}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <span className="ico" style={{ background: carte.bg }}><img src={logoFictif(carte)} alt="" /></span>
      <div className="t">
        <div className="l1"><b>{carte.nom}</b><span>{quand}</span></div>
        <p>{texte}</p>
      </div>
    </div>
  );
}

export function Telephone({ children, date = "mardi 14 octobre", heure = "9:41", label }: { children: React.ReactNode; date?: string; heure?: string; label?: string }) {
  return (
    <div className="v-tel" role="img" aria-label={label ?? "Exemple d’écran verrouillé avec une notification"}>
      <div className="v-tel-ecran">
        <div className="v-verrou">
          <div className="date">{date}</div>
          <div className="heure">{heure}</div>
          {children}
        </div>
      </div>
    </div>
  );
}
