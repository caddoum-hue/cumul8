import type { Metadata } from "next";
import { CadreAdmin } from "@/components/controle/Cadre";

export const metadata: Metadata = { title: "Centre de contrôle Cumul8", robots: { index: false, follow: false } };

export default function Layout({ children }: { children: React.ReactNode }) {
  return <CadreAdmin>{children}</CadreAdmin>;
}
