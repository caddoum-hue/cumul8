import Link from "next/link";
import { Logo } from "./Logo";

export function TopBar({ right, dense }: { right?: React.ReactNode; dense?: boolean }) {
  return (
    <header className={`topbar no-print${dense ? " dense" : ""}`}>
      <div className="wrap-wide">
        <Link href="/"><Logo /></Link>
        <nav className="row">{right}</nav>
      </div>
    </header>
  );
}
