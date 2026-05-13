// Geocoding via OpenStreetMap Nominatim. Free, no API key. Fair-use policy
// requires a meaningful User-Agent and ≤1 req/s — we debounce on the client.

const NOMINATIM_URL = "https://nominatim.openstreetmap.org/search";

export type SearchResult = {
  display_name: string;
  name?: string;
  lat: number;
  lng: number;
  category?: string;
  type?: string;
};

type NominatimRow = {
  lat: string;
  lon: string;
  display_name: string;
  name?: string;
  category?: string;
  type?: string;
};

export async function searchPlaces(query: string): Promise<SearchResult[]> {
  if (!query.trim()) return [];
  const url = new URL(NOMINATIM_URL);
  url.searchParams.set("format", "jsonv2");
  url.searchParams.set("q", query);
  url.searchParams.set("limit", "8");
  url.searchParams.set("addressdetails", "0");
  try {
    const res = await fetch(url.toString(), {
      headers: {
        "user-agent": "pickup-app/0.1 (dev)",
        "accept-language": "en",
      },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return [];
    const data = (await res.json()) as NominatimRow[];
    return data
      .map((r) => ({
        lat: parseFloat(r.lat),
        lng: parseFloat(r.lon),
        display_name: r.display_name,
        name: r.name,
        category: r.category,
        type: r.type,
      }))
      .filter((r) => Number.isFinite(r.lat) && Number.isFinite(r.lng));
  } catch {
    return [];
  }
}
