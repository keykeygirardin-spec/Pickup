// Check whether a (lat,lng) point is a reasonable spot for a pickup match.
// Rule: only hard-block if the click is on a road. Anything else is allowed.
// Best-effort: surface the park / pitch / field name when OSM knows it.
// On Overpass error or timeout: fail OPEN so the user is never locked out.

const OVERPASS_URL = "https://overpass-api.de/api/interpreter";

export type LocationCheck =
  | { ok: true; place?: string; kind?: string }
  | { ok: false; reason: string };

type OverpassElement = {
  type: string;
  id: number;
  tags?: Record<string, string>;
};

// Road classes that block a pin. Footway / path / cycleway / pedestrian / track
// are intentionally excluded — those run through parks and shouldn't block.
const BLOCKING_ROAD_TYPES =
  "motorway|trunk|primary|secondary|tertiary|residential|unclassified|living_street|motorway_link|trunk_link|primary_link|secondary_link|tertiary_link";

// How close (meters) a click must be to a road centerline to be rejected.
const ROAD_SEARCH_M = 6;

// Order matters: pick the most specific containing place first.
const PLACE_PRIORITY: { match: (t: Record<string, string>) => boolean; kind: string; fallbackLabel: string }[] = [
  { match: (t) => t.leisure === "pitch" && (t.sport === "soccer" || t.sport === "football"), kind: "soccer pitch", fallbackLabel: "soccer pitch" },
  { match: (t) => t.leisure === "pitch", kind: "pitch", fallbackLabel: "sports pitch" },
  { match: (t) => t.leisure === "stadium", kind: "stadium", fallbackLabel: "stadium" },
  { match: (t) => t.leisure === "sports_centre", kind: "sports centre", fallbackLabel: "sports centre" },
  { match: (t) => t.leisure === "park", kind: "park", fallbackLabel: "park" },
  { match: (t) => t.landuse === "recreation_ground", kind: "recreation ground", fallbackLabel: "recreation ground" },
  { match: (t) => t.landuse === "village_green", kind: "village green", fallbackLabel: "village green" },
  { match: (t) => t.leisure === "garden", kind: "garden", fallbackLabel: "garden" },
  { match: (t) => t.leisure === "playground", kind: "playground", fallbackLabel: "playground" },
  { match: (t) => t.amenity === "school", kind: "school grounds", fallbackLabel: "school grounds" },
  { match: (t) => t.landuse === "grass", kind: "open grass", fallbackLabel: "open grass" },
];

export async function checkLocation(lat: number, lng: number): Promise<LocationCheck> {
  // Single Overpass call: find nearby blocking roads AND any containing place areas.
  const query = `
    [out:json][timeout:8];
    way(around:${ROAD_SEARCH_M},${lat},${lng})[highway~"^(${BLOCKING_ROAD_TYPES})$"]->.roads;
    is_in(${lat},${lng})->.a;
    area.a[leisure]->.lz;
    area.a[landuse]->.lu;
    area.a[amenity=school]->.am;
    (.roads; .lz; .lu; .am;);
    out tags;
  `;

  let data: { elements: OverpassElement[] };
  try {
    const res = await fetch(OVERPASS_URL, {
      method: "POST",
      body: "data=" + encodeURIComponent(query),
      headers: {
        "content-type": "application/x-www-form-urlencoded",
        "user-agent": "pickup-app/0.1 (dev)",
      },
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) return { ok: true }; // fail-open
    data = (await res.json()) as { elements: OverpassElement[] };
  } catch {
    return { ok: true }; // fail-open on network error / timeout
  }

  const elements = data.elements ?? [];

  // Hard block: any blocking road within ROAD_SEARCH_M of the click.
  const onRoad = elements.some((el) => el.tags?.highway);
  if (onRoad) {
    return { ok: false, reason: "that's on a road — try clicking on a park or field" };
  }

  // Best-effort: pick the most specific containing area to label the pin.
  for (const rule of PLACE_PRIORITY) {
    const match = elements.find((el) => el.tags && rule.match(el.tags));
    if (match) {
      const name = match.tags?.name?.trim();
      return { ok: true, place: name || rule.fallbackLabel, kind: rule.kind };
    }
  }

  // No road, no recognized place — still allow.
  return { ok: true };
}
