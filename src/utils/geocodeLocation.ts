export interface GeocodedLocation {
  lat: number;
  lon: number;
  label: string;
}

interface NominatimSearchItem {
  lat: string;
  lon: string;
  display_name: string;
}

const CACHE_PREFIX = 'plus_odin_geo_v1:';
const memoryCache = new Map<string, GeocodedLocation | null>();

function normalizeQuery(rawLocation: string, city?: string): string {
  const clean = rawLocation.trim().replace(/\s+/g, ' ');
  if (!clean) return '';
  if (clean.includes(',') || !city?.trim()) {
    return clean;
  }
  return `${city.trim()}, ${clean}`;
}

export async function geocodeLocation(
  rawLocation: string,
  city?: string,
  signal?: AbortSignal,
): Promise<GeocodedLocation | null> {
  const query = normalizeQuery(rawLocation, city);
  if (!query || query.length < 2) return null;

  const cacheKey = query.toLowerCase();

  if (memoryCache.has(cacheKey)) {
    return memoryCache.get(cacheKey) ?? null;
  }

  try {
    const stored = localStorage.getItem(`${CACHE_PREFIX}${cacheKey}`);
    if (stored) {
      const parsed = JSON.parse(stored) as GeocodedLocation | null;
      memoryCache.set(cacheKey, parsed);
      return parsed;
    }
  } catch {
    // ignore storage errors
  }

  const url =
    `https://nominatim.openstreetmap.org/search?format=json&accept-language=ru` +
    `&countrycodes=ru&limit=1&q=${encodeURIComponent(query)}`;

  const res = await fetch(url, { signal });
  if (!res.ok) return null;

  const items: NominatimSearchItem[] = await res.json();
  const first = items[0];
  if (!first) {
    memoryCache.set(cacheKey, null);
    try {
      localStorage.setItem(`${CACHE_PREFIX}${cacheKey}`, JSON.stringify(null));
    } catch {
      // ignore storage errors
    }
    return null;
  }

  const lat = Number(first.lat);
  const lon = Number(first.lon);
  if (Number.isNaN(lat) || Number.isNaN(lon)) return null;

  const shortLabel = first.display_name
    .split(',')
    .slice(0, 3)
    .map((part) => part.trim())
    .join(', ');

  const result: GeocodedLocation = {
    lat,
    lon,
    label: shortLabel || query,
  };

  memoryCache.set(cacheKey, result);
  try {
    localStorage.setItem(`${CACHE_PREFIX}${cacheKey}`, JSON.stringify(result));
  } catch {
    // ignore storage errors
  }

  return result;
}