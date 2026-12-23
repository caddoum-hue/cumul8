import type { Metadata } from "next";
import "./espace.css";

export const metadata: Metadata = { title: "Cumul8 Manager", robots: { index: false, follow: false } };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
