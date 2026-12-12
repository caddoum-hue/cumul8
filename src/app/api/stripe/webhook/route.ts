import { NextResponse, type NextRequest } from "next/server";
import { handleStripeWebhook } from "@/lib/billing/webhook";
import { billingConfig, billingDb, stripe } from "@/lib/billing/server";

export async function POST(request: NextRequest) {
  if (!billingConfig.webhookSecret || !billingConfig.secretKey) return new NextResponse("Facturation non configurée", { status: 503 });
  const raw = await request.text(); // corps brut, indispensable à la vérification de signature
  const out = await handleStripeWebhook(raw, request.headers.get("stripe-signature"), {
    secret: billingConfig.webhookSecret, stripe: stripe(), db: billingDb(),
  });
  return NextResponse.json({ result: out.result }, { status: out.status });
}
