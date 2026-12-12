import Link from "next/link";
import { Logo } from "./Logo";

export function TopBar({ right }: { right?: React.ReactNode }) {
  return (
    <header className="topbar no-print">
      <div className="wrap-wide">
        <Link href="/"><Logo /></Link>
        <nav className="row">{right}</nav>
      </div>
    </header>
  );
}
