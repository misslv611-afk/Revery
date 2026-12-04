import type { Coordinates, GeoJsonLineString, RouteResult } from '../../rides/types';
import { isValidCoordinate } from '../../rides/utils/geo';

export class RoutingServiceError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'RoutingServiceError';
  }
}

export interface RoutingConfig {
  provider: 'osrm' | 'graphhopper';
  osrmBaseUrl: string;
  graphhopperBaseUrl: string;
  graphhopperApiKey: string;
}

export function getRoutingConfig(): RoutingConfig {
  const providerRaw = (import.meta.env.VITE_ROUTING_PROVIDER || 'osrm').toLowerCase();
  const provider = providerRaw === 'graphhopper' ? 'graphhopper' : 'osrm';
  return {
    provider,
    osrmBaseUrl: (import.meta.env.VITE_OSRM_BASE_URL || 'https://router.project-osrm.org').replace(
      /\/+$/,
      ''
    ),
    graphhopperBaseUrl: (
      import.meta.env.VITE_GRAPHHOPPER_BASE_URL || 'https://graphhopper.com/api/1'
    ).replace(/\/+$/, ''),
    graphhopperApiKey: import.meta.env.VITE_GRAPHHOPPER_API_KEY || '',
  };
}

const routeCache = new Map<string, RouteResult>();

function makeCacheKey(waypoints: Coordinates[], provider: string): string {
  return `${provider}:${waypoints.map((w) => `${w.lat.toFixed(5)},${w.lng.toFixed(5)}`).join(';')}`;
}

async function fetchOsrmRoute(
  waypoints: Coordinates[],
  baseUrl: string,
  signal?: AbortSignal
): Promise<RouteResult> {
  const coordString = waypoints.map((w) => `${w.lng},${w.lat}`).join(';');
  const url = `${baseUrl}/route/v1/driving/${coordString}?overview=full&geometries=geojson&steps=false`;

  const response = await fetch(url, { signal });
  if (!response.ok) {
    throw new RoutingServiceError(
      `OSRM routing request failed with status ${response.status} ${response.statusText}`
    );
  }

  const data = (await response.json()) as {
    code?: string;
    message?: string;
    routes?: Array<{
      distance: number;
      duration: number;
      geometry: GeoJsonLineString;
    }>;
  };

  if (data.code !== 'Ok' || !data.routes || data.routes.length === 0) {
    throw new RoutingServiceError(
      data.message || `No drivable road route found between the selected points (code: ${data.code || 'unknown'}).`
    );
  }

  const primary = data.routes[0];
  if (!primary.geometry || primary.geometry.type !== 'LineString' || primary.geometry.coordinates.length < 2) {
    throw new RoutingServiceError('OSRM returned an invalid route geometry.');
  }

  return {
    geometry: primary.geometry,
    distanceMeters: primary.distance,
    durationSeconds: primary.duration,
    provider: 'osrm',
  };
}

async function fetchGraphHopperRoute(
  waypoints: Coordinates[],
  baseUrl: string,
  apiKey: string,
  signal?: AbortSignal
): Promise<RouteResult> {
  if (!apiKey) {
    throw new RoutingServiceError(
      'GraphHopper routing selected, but VITE_GRAPHHOPPER_API_KEY is missing.'
    );
  }

  const params = new URLSearchParams();
  for (const wp of waypoints) {
    params.append('point', `${wp.lat},${wp.lng}`);
  }
  params.set('profile', 'car');
  params.set('points_encoded', 'false');
  params.set('key', apiKey);

  const response = await fetch(`${baseUrl}/route?${params.toString()}`, { signal });
  if (!response.ok) {
    throw new RoutingServiceError(
      `GraphHopper routing request failed with status ${response.status} ${response.statusText}`
    );
  }

  const data = (await response.json()) as {
    message?: string;
    paths?: Array<{
      distance: number;
      time: number; // ms
      points: GeoJsonLineString;
    }>;
  };

  if (!data.paths || data.paths.length === 0) {
    throw new RoutingServiceError(data.message || 'GraphHopper found no road route.');
  }

  const primary = data.paths[0];
  return {
    geometry: primary.points,
    distanceMeters: primary.distance,
    durationSeconds: primary.time / 1000,
    provider: 'graphhopper',
  };
}

/**
 * Fetches an authentic road route geometry, distance, and estimated duration
 * from OSRM or GraphHopper. Never synthesizes straight-line fallbacks.
 */
export async function fetchRoadRoute(
  waypoints: Coordinates[],
  options?: { signal?: AbortSignal; bypassCache?: boolean }
): Promise<RouteResult> {
  if (waypoints.length < 2) {
    throw new RoutingServiceError('At least a pickup and destination coordinate are required.');
  }
  for (const wp of waypoints) {
    if (!isValidCoordinate(wp)) {
      throw new RoutingServiceError('Invalid geographic coordinates supplied for routing.');
    }
  }

  const config = getRoutingConfig();
  const cacheKey = makeCacheKey(waypoints, config.provider);
  if (!options?.bypassCache) {
    const cached = routeCache.get(cacheKey);
    if (cached) return cached;
  }

  const timeoutController = new AbortController();
  const timer = setTimeout(() => timeoutController.abort(), 12000);
  const combinedSignal = options?.signal
    ? AbortSignal.any([options.signal, timeoutController.signal])
    : timeoutController.signal;

  try {
    const result =
      config.provider === 'graphhopper'
        ? await fetchGraphHopperRoute(
            waypoints,
            config.graphhopperBaseUrl,
            config.graphhopperApiKey,
            combinedSignal
          )
        : await fetchOsrmRoute(waypoints, config.osrmBaseUrl, combinedSignal);

    routeCache.set(cacheKey, result);
    return result;
  } catch (err) {
    if (err instanceof RoutingServiceError) {
      throw err;
    }
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new RoutingServiceError('Routing service request timed out or was cancelled.');
    }
    throw new RoutingServiceError(
      err instanceof Error
        ? `Unable to reach road routing service: ${err.message}`
        : 'Unable to reach road routing service.'
    );
  } finally {
    clearTimeout(timer);
  }
}
