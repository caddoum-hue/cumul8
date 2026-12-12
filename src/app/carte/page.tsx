import type { Metadata } from "next";
import { ClaimCard } from "./ClaimCard";

export const metadata: Metadata = { title: "Ouvrir ma carte", robots: { index: false, follow: false } };

export default function Page() {
  return <main className="wrap" style={{ maxWidth: 480 }}><ClaimCard /></main>;
}
