// Prix centralisés, en centimes. Franchise en base de TVA (art. 293 B du CGI) : prix HT = prix payé. Source unique pour l'interface et (plus tard) Stripe.
export const PRICES = {
  monthlyCents: 1990,
  yearlyCents: 19900,
  trialDays: 30,
} as const;

export const yearlySavingCents = PRICES.monthlyCents * 12 - PRICES.yearlyCents; // 3980

export function euros(cents: number): string {
  return (cents / 100).toLocaleString("fr-FR", { style: "currency", currency: "EUR" });
}
