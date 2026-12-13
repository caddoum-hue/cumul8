import { headers } from "next/headers";
import { appleReady, googleReady } from "@/lib/wallet/config";

// Boutons « Ajouter à Apple Wallet / Google Wallet ». Chaque bouton n'apparaît que si la plateforme
// est entièrement configurée côté serveur. L'ajout est confirmé par l'iPhone ou par Google, jamais simulé ici.

const MESSAGES: Record<string, string> = {
  erreur: "L’ajout au Wallet n’a pas abouti. Votre carte reste disponible ici ; réessayez dans un instant.",
  limite: "Trop de tentatives d’ajout au Wallet. Réessayez dans une heure.",
  indisponible: "L’ajout au Wallet n’est pas disponible pour le moment.",
};

const badge: React.CSSProperties = {
  display: "flex", alignItems: "center", justifyContent: "center", gap: 10, minHeight: 52, padding: "0 20px",
  borderRadius: 12, background: "#000", color: "#fff", fontWeight: 600, fontSize: "1rem", textDecoration: "none",
};

export async function WalletButtons({ slug, status }: { slug: string; status?: string }) {
  const apple = appleReady();
  const google = googleReady();
  const message = status ? MESSAGES[status] : undefined;
  if (!apple && !google && !message) return null;

  const ua = (await headers()).get("user-agent") ?? "";
  const isIos = /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/i.test(ua) && /Mobile/i.test(ua));
  const isAndroid = /Android/i.test(ua);
  // Sur téléphone, seul le Wallet du système est proposé ; sur ordinateur, les deux.
  const showApple = apple && !isAndroid;
  const showGoogle = google && !isIos;

  return (
    <section aria-label="Ajouter au Wallet" style={{ maxWidth: 480, margin: "16px auto", padding: "0 16px", display: "grid", gap: 10 }}>
      {message && <p className="alert err" role="alert">{message}</p>}
      {showApple && (
        <a href={`/e/${slug}/carte/wallet/apple`} style={badge} data-testid="wallet-apple">
           Ajouter à Apple Wallet
        </a>
      )}
      {showGoogle && (
        <a href={`/e/${slug}/carte/wallet/google`} style={badge} data-testid="wallet-google">
          Ajouter à Google Wallet
        </a>
      )}
      {(showApple || showGoogle) && (
        <p className="small" style={{ textAlign: "center", margin: 0 }}>
          Votre carte se met à jour toute seule dans le Wallet à chaque tampon. Elle reste aussi disponible ici.
        </p>
      )}
    </section>
  );
}
