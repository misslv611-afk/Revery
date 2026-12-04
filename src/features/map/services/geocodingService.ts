import type { Coordinates, PlaceLocation } from '../../rides/types';

const NOMINATIM_BASE = (
  import.meta.env.VITE_NOMINATIM_BASE_URL || 'https://nominatim.openstreetmap.org'
).replace(/\/+$/, '');

export interface GeocodeSuggestion extends PlaceLocation {
  placeId: string;
  subtitle?: string;
}

const searchCache = new Map<string, GeocodeSuggestion[]>();

/**
 * Searches real OpenStreetMap places via Nominatim for location autocomplete.
 */
export async function searchLocations(
  query: string,
  signal?: AbortSignal
): Promise<GeocodeSuggestion[]> {
  const trimmed = query.trim();
  if (trimmed.length < 3) return [];

  const cached = searchCache.get(trimmed.toLowerCase());
  if (cached) return cached;

  const params = new URLSearchParams({
    q: trimmed,
    format: 'jsonv2',
    addressdetails: '1',
    limit: '6',
  });

  const response = await fetch(`${NOMINATIM_BASE}/search?${params.toString()}`, {
    signal,
    headers: {
      Accept: 'application/json',
    },
  });

  if (!response.ok) {
    throw new Error(`Location lookup failed (${response.status})`);
  }

  const rows = (await response.json()) as Array<{
    place_id: number;
    display_name: string;
    lat: string;
    lon: string;
    type?: string;
  }>;

  const suggestions: GeocodeSuggestion[] = rows
    .map((row) => {
      const lat = Number.parseFloat(row.lat);
      const lng = Number.parseFloat(row.lon);
      const parts = row.display_name.split(',').map((s) => s.trim());
      return {
        placeId: String(row.place_id),
        label: parts.slice(0, 3).join(', '),
        subtitle: parts.slice(3).join(', '),
        lat,
        lng,
      };
    })
    .filter((item) => Number.isFinite(item.lat) && Number.isFinite(item.lng));

  searchCache.set(trimmed.toLowerCase(), suggestions);
  return suggestions;
}

/**
 * Reverse-geocodes map click coordinates into a human-readable OpenStreetMap address.
 */
export async function reverseGeocode(
  coord: Coordinates,
  signal?: AbortSignal
): Promise<string> {
  const params = new URLSearchParams({
    lat: String(coord.lat),
    lon: String(coord.lng),
    format: 'jsonv2',
  });

  try {
    const response = await fetch(`${NOMINATIM_BASE}/reverse?${params.toString()}`, {
      signal,
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) {
      return `${coord.lat.toFixed(5)}, ${coord.lng.toFixed(5)}`;
    }
    const data = (await response.json()) as { display_name?: string };
    if (!data.display_name) {
      return `${coord.lat.toFixed(5)}, ${coord.lng.toFixed(5)}`;
    }
    return data.display_name
      .split(',')
      .slice(0, 3)
      .map((s) => s.trim())
      .join(', ');
  } catch {
    return `${coord.lat.toFixed(5)}, ${coord.lng.toFixed(5)}`;
  }
}
