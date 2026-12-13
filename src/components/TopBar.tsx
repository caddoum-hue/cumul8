import Image from "next/image";
import Link from "next/link";
import { Logo } from "./Logo";

export function TopBar({ right, dense, sombre }: { right?: React.ReactNode; dense?: boolean; sombre?: boolean }) {
  return (
    <header className={`topbar no-print${dense ? " dense" : ""}${sombre ? " sombre" : ""}`}>
      <div className="wrap-wide">
        <Link href="/" aria-label="Cumul8, accueil" style={{ display: "inline-flex" }}>
          <span className="logo-plein"><Logo variant={sombre ? "clair" : "sombre"} /></span>
          {dense && <Image className="logo-icone" src="/marque/icone.png" alt="Cumul8" width={36} height={36} />}
        </Link>
        <nav className="row">{right}</nav>
      </div>
    </header>
  );
}
