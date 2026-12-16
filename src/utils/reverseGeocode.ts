export async function reverseGeocodeAddress(
  lat: number,
  lon: number,
  signal?: AbortSignal,
): Promise<string> {
  const fallback = `${lat.toFixed(5)}, ${lon.toFixed(5)}`;
  try {
    const url =
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2` +
      `&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}` +
      `&addressdetails=1&accept-language=ru`;

    const res = await fetch(url, {
      signal,
      headers: {
        Accept: 'application/json',
      },
    });
    if (!res.ok) return fallback;

    const data = (await res.json()) as {
      display_name?: string;
      address?: {
        city?: string;
        town?: string;
        village?: string;
        road?: string;
        house_number?: string;
        amenity?: string;
        leisure?: string;
      };
    };

    const addr = data.address;
    const locality = addr?.city || addr?.town || addr?.village;
    const place =
      (addr?.road && addr?.house_number
        ? `${addr.road}, ${addr.house_number}`
        : addr?.road) ||
      addr?.leisure ||
      addr?.amenity;

    if (locality && place) {
      return `${locality}, ${place}`.slice(0, 200);
    }
    if (place) {
      return place.slice(0, 200);
    }
    if (data.display_name) {
      return data.display_name.replace(/,\s*Россия$/i, '').trim().slice(0, 200);
    }
    return fallback;
  } catch {
    return fallback;
  }
}