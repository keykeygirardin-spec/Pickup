// Fetch soccer-pitch geometries from OSM via Overpass for a viewport bbox.
// Returns simple [lat, lng] polygon rings.

const OVERPASS_URL = "https://overpass-api.de/api/interpreter";

export type Pitch = {
  id: string;
  polygon: [number, number][];
  name?: string;
};

type OverpassNode = { lat: number; lon: number };
type OverpassWay = {
  type: "way";
  id: number;
  geometry?: OverpassNode[];
  tags?: Record<string, string>;
};
type OverpassRelMember = {
  type: string;
  role: string;
  geometry?: OverpassNode[];
};
type OverpassRel = {
  type: "relation";
  id: number;
  members?: OverpassRelMember[];
  tags?: Record<string, string>;
};
type OverpassElement = OverpassWay | OverpassRel;

export async function fetchPitches(
  bbox: [number, number, number, number],
): Promise<Pitch[]> {
  const [s, w, n, e] = bbox;
  const query = `
    [out:json][timeout:12];
    (
      way[leisure=pitch][sport~"^(soccer|football)$"](${s},${w},${n},${e});
      relation[leisure=pitch][sport~"^(soccer|football)$"](${s},${w},${n},${e});
    );
    out geom;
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
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) return [];
    data = (await res.json()) as { elements: OverpassElement[] };
  } catch {
    return [];
  }

  const pitches: Pitch[] = [];
  for (const el of data.elements ?? []) {
    const name = el.tags?.name?.trim();
    if (el.type === "way" && el.geometry && el.geometry.length >= 3) {
      pitches.push({
        id: `w${el.id}`,
        polygon: el.geometry.map((g) => [g.lat, g.lon] as [number, number]),
        name,
      });
    } else if (el.type === "relation" && el.members) {
      // Multipolygon pitches: take outer rings as separate polygons.
      let i = 0;
      for (const m of el.members) {
        if (m.role !== "outer" || !m.geometry || m.geometry.length < 3) continue;
        pitches.push({
          id: `r${el.id}_${i++}`,
          polygon: m.geometry.map((g) => [g.lat, g.lon] as [number, number]),
          name,
        });
      }
    }
  }
  return pitches;
}
