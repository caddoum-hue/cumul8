import "server-only";

// Géocodage d'une adresse française par le service public de l'IGN (ex-API Adresse de la BAN),
// gratuit et sans clé : https://data.geopf.fr/geocodage/search/
export type Geocode = { label: string; latitude: number; longitude: number; score: number };

export async function geocodeAddress(q: string): Promise<Geocode | null> {
  const url = new URL("https://data.geopf.fr/geocodage/search/");
  url.searchParams.set("q", q);
  url.searchParams.set("limit", "1");
  url.searchParams.set("index", "address");
  const res = await fetch(url, { signal: AbortSignal.timeout(6000), cache: "no-store" });
  if (!res.ok) throw new Error(`geocodage ${res.status}`);
  const body = (await res.json()) as { features?: { geometry: { coordinates: [number, number] }; properties: { label: string; score: number } }[] };
  const f = body.features?.[0];
  if (!f) return null;
  const [longitude, latitude] = f.geometry.coordinates;
  return { label: f.properties.label, latitude, longitude, score: f.properties.score };
}
