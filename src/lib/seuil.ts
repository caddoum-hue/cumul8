/** Effet d'un nouveau nombre de tampons sur les cartes en cours. Même règle que `private.settle_card` en base. */
export function effetSeuil(balances: Record<string, number>, seuil: number) {
  let clients = 0, cadeaux = 0;
  for (const [tampons, cartes] of Object.entries(balances)) {
    const gagnes = Math.floor(Number(tampons) / seuil);
    if (gagnes > 0) { clients += cartes; cadeaux += gagnes * cartes; }
  }
  return { clients, cadeaux };
}
