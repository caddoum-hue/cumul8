import Image from "next/image";

// Logotype officiel Cumul8 (écureuil + « cumul8 »). Fichiers sources : public/marque/.
// « sombre » = lettres bleu nuit, pour fond clair ; « clair » = lettres blanches, pour fond bleu ou sombre.
export function Logo({ size, variant = "sombre" }: { size?: "sm"; variant?: "sombre" | "clair" }) {
  const h = size === "sm" ? 24 : 32;
  return (
    <Image src={`/marque/logo-${variant}.png`} alt="Cumul8" width={Math.round(h * 4.65)} height={h} priority={!size}
      className="logo" style={{ height: h, width: "auto" }} />
  );
}

export function Mascotte({ pose, size = 160, className, style }: { pose: "salut" | "fete" | "dodo"; size?: number; className?: string; style?: React.CSSProperties }) {
  const ratio = pose === "salut" ? 539 / 640 : pose === "fete" ? 630 / 640 : 545 / 640;
  return (
    <Image src={`/marque/mascotte-${pose}.png`} alt="" aria-hidden="true" width={size} height={Math.round(size * ratio)}
      className={className} style={{ height: "auto", ...style }} />
  );
}
