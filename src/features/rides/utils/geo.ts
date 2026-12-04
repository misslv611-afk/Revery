import type { Coordinates, GeoJsonLineString } from '../types';

const EARTH_RADIUS_KM = 6371;

export function toRadians(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function isValidCoordinate(coord: Partial<Coordinates> | null | undefined): coord is Coordinates {
  if (!coord) return false;
  return (
    typeof coord.lat === 'number' &&
    typeof coord.lng === 'number' &&
    Number.isFinite(coord.lat) &&
    Number.isFinite(coord.lng) &&
    coord.lat >= -90 &&
    coord.lat <= 90 &&
    coord.lng >= -180 &&
    coord.lng <= 180
  );
}

/**
 * Great-circle Haversine distance in kilometers between two geographic coordinates.
 */
export function haversineDistanceKm(a: Coordinates, b: Coordinates): number {
  const dLat = toRadians(b.lat - a.lat);
  const dLng = toRadians(b.lng - a.lng);
  const lat1 = toRadians(a.lat);
  const lat2 = toRadians(b.lat);

  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h = sinLat * sinLat + Math.cos(lat1) * Math.cos(lat2) * sinLng * sinLng;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * Equirectangular projection relative to reference latitude for accurate short-range segment distance.
 */
function projectKm(point: Coordinates, refLatDeg: number): { x: number; y: number } {
  const refLatRad = toRadians(refLatDeg);
  const x = toRadians(point.lng) * Math.cos(refLatRad) * EARTH_RADIUS_KM;
  const y = toRadians(point.lat) * EARTH_RADIUS_KM;
  return { x, y };
}

/**
 * Shortest distance in km from a point to segment [segStart, segEnd], plus projection fraction t in [0, 1].
 */
export function pointToSegmentDistanceKm(
  point: Coordinates,
  segStart: Coordinates,
  segEnd: Coordinates
): { distanceKm: number; t: number } {
  const refLat = (segStart.lat + segEnd.lat) / 2;
  const p = projectKm(point, refLat);
  const a = projectKm(segStart, refLat);
  const b = projectKm(segEnd, refLat);

  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;

  if (lenSq === 0) {
    return { distanceKm: Math.hypot(p.x - a.x, p.y - a.y), t: 0 };
  }

  const rawT = ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq;
  const t = Math.max(0, Math.min(1, rawT));
  const projX = a.x + t * dx;
  const projY = a.y + t * dy;

  return {
    distanceKm: Math.hypot(p.x - projX, p.y - projY),
    t,
  };
}

/**
 * Closest distance and normalized progress [0..1] of a point along a GeoJSON LineString.
 */
export function analyzePointOnRoute(
  point: Coordinates,
  geometry: GeoJsonLineString
): {
  minDistanceKm: number;
  closestSegmentIndex: number;
  progressRatio: number;
  remainingDistanceKm: number;
  totalRouteKm: number;
} | null {
  const coords = geometry.coordinates;
  if (!coords || coords.length < 2) return null;

  const segLengths: number[] = [];
  let totalRouteKm = 0;

  for (let i = 0; i < coords.length - 1; i++) {
    const start: Coordinates = { lng: coords[i][0], lat: coords[i][1] };
    const end: Coordinates = { lng: coords[i + 1][0], lat: coords[i + 1][1] };
    const len = haversineDistanceKm(start, end);
    segLengths.push(len);
    totalRouteKm += len;
  }

  let bestDistanceKm = Infinity;
  let bestIndex = 0;
  let bestT = 0;

  for (let i = 0; i < coords.length - 1; i++) {
    const start: Coordinates = { lng: coords[i][0], lat: coords[i][1] };
    const end: Coordinates = { lng: coords[i + 1][0], lat: coords[i + 1][1] };
    const res = pointToSegmentDistanceKm(point, start, end);
    if (res.distanceKm < bestDistanceKm) {
      bestDistanceKm = res.distanceKm;
      bestIndex = i;
      bestT = res.t;
    }
  }

  let traveledKm = 0;
  for (let i = 0; i < bestIndex; i++) {
    traveledKm += segLengths[i];
  }
  traveledKm += segLengths[bestIndex] * bestT;

  const remainingDistanceKm = Math.max(0, totalRouteKm - traveledKm);
  const progressRatio = totalRouteKm > 0 ? Math.min(1, Math.max(0, traveledKm / totalRouteKm)) : 0;

  return {
    minDistanceKm: bestDistanceKm,
    closestSegmentIndex: bestIndex,
    progressRatio,
    remainingDistanceKm,
    totalRouteKm,
  };
}

export function formatDistance(meters: number | null | undefined): string {
  if (meters == null || !Number.isFinite(meters)) return 'N/A';
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(1)} km`;
}

export function formatDuration(seconds: number | null | undefined): string {
  if (seconds == null || !Number.isFinite(seconds)) return 'N/A';
  const totalMinutes = Math.max(1, Math.round(seconds / 60));
  if (totalMinutes < 60) return `${totalMinutes} min`;
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
}
