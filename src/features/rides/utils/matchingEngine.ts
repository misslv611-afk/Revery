import type {
  CompatibilityFactor,
  CompatibilityResult,
  Coordinates,
  GeoJsonLineString,
  MatchedRide,
  RideRecord,
  RideSearchQuery,
} from '../types';
import {
  analyzePointOnRoute,
  haversineDistanceKm,
  isValidCoordinate,
} from './geo';

export const MATCHING_WEIGHTS = {
  pickup_proximity: 20,
  destination_proximity: 20,
  route_overlap: 25,
  departure_time: 15,
  available_seats: 10,
  detour_distance: 10,
} as const;

export interface MatchRideOptions {
  passengerRouteGeometry?: GeoJsonLineString | null;
  actualRoadDetourKm?: number | null;
}

function clampScore(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)));
}

function scoreProximityKm(distanceKm: number): number {
  if (distanceKm <= 0.4) return 100;
  if (distanceKm <= 2.0) return clampScore(100 - ((distanceKm - 0.4) / 1.6) * 20); // 100..80
  if (distanceKm <= 6.0) return clampScore(80 - ((distanceKm - 2.0) / 4.0) * 45); // 80..35
  if (distanceKm <= 14.0) return clampScore(35 - ((distanceKm - 6.0) / 8.0) * 35); // 35..0
  return 0;
}

function scoreDetourKm(detourKm: number): number {
  if (detourKm <= 0.8) return 100;
  if (detourKm <= 3.0) return clampScore(100 - ((detourKm - 0.8) / 2.2) * 22); // 100..78
  if (detourKm <= 8.0) return clampScore(78 - ((detourKm - 3.0) / 5.0) * 48); // 78..30
  if (detourKm <= 16.0) return clampScore(30 - ((detourKm - 8.0) / 8.0) * 30); // 30..0
  return 0;
}

function scoreDepartureMinutes(diffMinutes: number): number {
  if (diffMinutes <= 10) return 100;
  if (diffMinutes <= 30) return clampScore(100 - ((diffMinutes - 10) / 20) * 20); // 100..80
  if (diffMinutes <= 90) return clampScore(80 - ((diffMinutes - 30) / 60) * 40); // 80..40
  if (diffMinutes <= 240) return clampScore(40 - ((diffMinutes - 90) / 150) * 40); // 40..0
  return 0;
}

function sampleLineString(geometry: GeoJsonLineString, sampleCount = 16): Coordinates[] {
  const coords = geometry.coordinates;
  if (coords.length <= 2) {
    return coords.map(([lng, lat]) => ({ lat, lng }));
  }
  const result: Coordinates[] = [];
  const steps = Math.min(sampleCount, coords.length);
  for (let i = 0; i < steps; i++) {
    const idx = Math.round((i / (steps - 1)) * (coords.length - 1));
    const [lng, lat] = coords[idx];
    result.push({ lat, lng });
  }
  return result;
}

function computeBearingVector(from: Coordinates, to: Coordinates): { dx: number; dy: number } {
  const latRad = ((from.lat + to.lat) / 2) * (Math.PI / 180);
  const dx = (to.lng - from.lng) * Math.cos(latRad);
  const dy = to.lat - from.lat;
  const mag = Math.hypot(dx, dy);
  return mag > 0 ? { dx: dx / mag, dy: dy / mag } : { dx: 0, dy: 0 };
}

function parseDesiredDeparture(dateStr: string, timeStr: string): Date | null {
  if (!dateStr) return null;
  const timePart = timeStr && /^\d{2}:\d{2}$/.test(timeStr) ? timeStr : '09:00';
  const parsed = new Date(`${dateStr}T${timePart}:00`);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/**
 * Deterministic multi-factor compatibility scoring engine (0–100).
 * Never produces random scores and handles missing coordinates safely.
 */
export function calculateRideCompatibility(
  ride: RideRecord,
  query: RideSearchQuery,
  options?: MatchRideOptions
): CompatibilityResult {
  const warnings: string[] = [];

  const ridePickup: Coordinates = { lat: ride.pickup_lat, lng: ride.pickup_lng };
  const rideDest: Coordinates = { lat: ride.destination_lat, lng: ride.destination_lng };
  const hasRidePickup = isValidCoordinate(ridePickup);
  const hasRideDest = isValidCoordinate(rideDest);
  const hasSearchPickup = isValidCoordinate(query.pickup);
  const hasSearchDest = isValidCoordinate(query.destination);

  if (!hasRidePickup || !hasRideDest) {
    warnings.push('Ride is missing valid pickup or destination coordinates.');
  }

  // 1. Pickup proximity (20%)
  let pickupScore = 50;
  let pickupDetail = 'Pickup location not entered; using neutral baseline.';
  let pickupDistanceKm: number | null = null;

  if (!hasRidePickup) {
    pickupScore = 0;
    pickupDetail = 'Ride pickup coordinates are unavailable.';
  } else if (hasSearchPickup && query.pickup) {
    const startDist = haversineDistanceKm(query.pickup, ridePickup);
    const onRoute = ride.route_geometry
      ? analyzePointOnRoute(query.pickup, ride.route_geometry)
      : null;
    pickupDistanceKm = onRoute ? Math.min(startDist, onRoute.minDistanceKm) : startDist;
    pickupScore = scoreProximityKm(pickupDistanceKm);
    pickupDetail =
      onRoute && onRoute.minDistanceKm < startDist - 0.2
        ? `${pickupDistanceKm.toFixed(2)} km from driver's road route (${startDist.toFixed(2)} km from start)`
        : `${pickupDistanceKm.toFixed(2)} km from driver pickup point`;
  } else {
    warnings.push('Passenger pickup not selected; proximity scored neutrally.');
  }

  // 2. Destination proximity (20%)
  let destScore = 50;
  let destDetail = 'Destination not entered; using neutral baseline.';
  let destinationDistanceKm: number | null = null;

  if (!hasRideDest) {
    destScore = 0;
    destDetail = 'Ride destination coordinates are unavailable.';
  } else if (hasSearchDest && query.destination) {
    const endDist = haversineDistanceKm(query.destination, rideDest);
    const onRoute = ride.route_geometry
      ? analyzePointOnRoute(query.destination, ride.route_geometry)
      : null;
    destinationDistanceKm = onRoute ? Math.min(endDist, onRoute.minDistanceKm) : endDist;
    destScore = scoreProximityKm(destinationDistanceKm);
    destDetail =
      onRoute && onRoute.minDistanceKm < endDist - 0.2
        ? `${destinationDistanceKm.toFixed(2)} km from driver's road route (${endDist.toFixed(2)} km from end)`
        : `${destinationDistanceKm.toFixed(2)} km from driver destination`;
  } else {
    warnings.push('Passenger destination not selected; proximity scored neutrally.');
  }

  // 3. Route overlap (25%)
  let overlapScore = 50;
  let overlapDetail = 'Insufficient route data to evaluate road overlap.';

  if (hasRidePickup && hasRideDest && hasSearchPickup && hasSearchDest && query.pickup && query.destination) {
    const rideRoute = ride.route_geometry;
    const paxRoute = options?.passengerRouteGeometry;

    if (rideRoute && rideRoute.coordinates.length >= 2) {
      const pickupProj = analyzePointOnRoute(query.pickup, rideRoute);
      const destProj = analyzePointOnRoute(query.destination, rideRoute);
      const forwardDirection =
        pickupProj && destProj ? destProj.progressRatio >= pickupProj.progressRatio - 0.05 : true;

      if (paxRoute && paxRoute.coordinates.length >= 2) {
        const samples = sampleLineString(paxRoute, 14);
        let sumPointScores = 0;
        for (const pt of samples) {
          const analysis = analyzePointOnRoute(pt, rideRoute);
          const dist = analysis ? analysis.minDistanceKm : 15;
          sumPointScores += scoreProximityKm(dist);
        }
        const rawOverlap = sumPointScores / samples.length;
        overlapScore = forwardDirection ? clampScore(rawOverlap) : clampScore(rawOverlap * 0.25);
        overlapDetail = forwardDirection
          ? `Compared actual road polylines (${overlapScore}% corridor alignment)`
          : 'Opposite travel direction along road corridor (heavy penalty applied)';
      } else if (pickupProj && destProj) {
        const corridorSpan = Math.max(0, destProj.progressRatio - pickupProj.progressRatio);
        const avgOffset = (pickupProj.minDistanceKm + destProj.minDistanceKm) / 2;
        const offsetScore = scoreProximityKm(avgOffset);
        overlapScore = forwardDirection
          ? clampScore(offsetScore * (0.65 + 0.35 * Math.min(1, corridorSpan * 1.5)))
          : clampScore(offsetScore * 0.25);
        overlapDetail = forwardDirection
          ? `Pickup & dropoff map onto ${Math.round(corridorSpan * 100)}% of driver's road route`
          : 'Dropoff occurs before pickup along driver route (opposite direction)';
      }
      if (!forwardDirection) {
        warnings.push('Travel direction is opposite to the offered route.');
      }
    } else {
      // Safe fallback when road polyline is absent: directional vector cosine + endpoint offsets
      const vRide = computeBearingVector(ridePickup, rideDest);
      const vPax = computeBearingVector(query.pickup, query.destination);
      const cosine = vRide.dx * vPax.dx + vRide.dy * vPax.dy;
      const dirScore = cosine <= 0 ? 10 : clampScore(cosine * 100);
      const avgEndpointScore = (pickupScore + destScore) / 2;
      overlapScore = clampScore(dirScore * 0.55 + avgEndpointScore * 0.45);
      overlapDetail = `Estimated from heading alignment (cosine ${cosine.toFixed(2)}; road geometry unavailable)`;
      warnings.push('Driver road geometry missing; route overlap estimated geographically.');
    }
  } else {
    warnings.push('Enter both pickup and destination to compute route overlap.');
  }

  // 4. Departure time compatibility (15%)
  let timeScore = 65;
  let timeDetail = 'No preferred departure time entered; scored neutrally.';
  const desiredDate = parseDesiredDeparture(query.departureDate, query.departureTime);
  const rideDate = new Date(ride.departure_at);

  if (Number.isNaN(rideDate.getTime())) {
    timeScore = 0;
    timeDetail = 'Ride departure timestamp is invalid.';
    warnings.push('Invalid ride departure time.');
  } else if (desiredDate) {
    const diffMinutes = Math.abs(rideDate.getTime() - desiredDate.getTime()) / 60000;
    timeScore = scoreDepartureMinutes(diffMinutes);
    if (diffMinutes < 60) {
      timeDetail = `${Math.round(diffMinutes)} min difference from requested time`;
    } else {
      const hours = (diffMinutes / 60).toFixed(1);
      timeDetail = `${hours} hrs difference from requested time`;
    }
  }

  // 5. Available seats (10%)
  const requestedSeats = Math.max(1, query.passengers || 1);
  let seatsScore = 0;
  let seatsDetail = '';

  if (ride.status !== 'open') {
    seatsScore = 0;
    seatsDetail = `Ride status is ${ride.status} (not open)`;
    warnings.push(`Ride is currently ${ride.status}.`);
  } else if (ride.available_seats < requestedSeats) {
    seatsScore = 0;
    seatsDetail = `Only ${ride.available_seats} seat(s) left; ${requestedSeats} requested`;
    warnings.push('Insufficient available seats for your group.');
  } else if (ride.available_seats === requestedSeats) {
    seatsScore = 85;
    seatsDetail = `Exact capacity match (${ride.available_seats} seat(s) available)`;
  } else {
    seatsScore = 100;
    seatsDetail = `${ride.available_seats} seats available (${requestedSeats} requested)`;
  }

  // 6. Additional detour distance (10%)
  let detourScore = 50;
  let detourDetail = 'Detour cannot be computed without pickup and destination.';
  let estimatedDetourKm: number | null = null;

  if (options?.actualRoadDetourKm != null && Number.isFinite(options.actualRoadDetourKm)) {
    estimatedDetourKm = Math.max(0, options.actualRoadDetourKm);
    detourScore = scoreDetourKm(estimatedDetourKm);
    detourDetail = `${estimatedDetourKm.toFixed(2)} km actual OSRM road detour`;
  } else if (hasRidePickup && hasRideDest && hasSearchPickup && hasSearchDest) {
    const pOff = pickupDistanceKm ?? 0;
    const dOff = destinationDistanceKm ?? 0;
    // Out-and-back road circuity estimate when full multi-stop OSRM detour wasn't queried
    estimatedDetourKm = Number(((pOff + dOff) * 1.35).toFixed(2));
    detourScore = scoreDetourKm(estimatedDetourKm);
    detourDetail = `~${estimatedDetourKm.toFixed(2)} km estimated detour from route offsets`;
  }

  const maxDetourAllowed = ride.preferences?.maxDetourKm;
  if (
    maxDetourAllowed != null &&
    estimatedDetourKm != null &&
    estimatedDetourKm > maxDetourAllowed
  ) {
    detourScore = clampScore(detourScore * 0.5);
    warnings.push(
      `Estimated detour (${estimatedDetourKm.toFixed(1)} km) exceeds driver preference (${maxDetourAllowed} km).`
    );
  }

  const factors: CompatibilityFactor[] = [
    {
      key: 'pickup_proximity',
      label: 'Pickup proximity',
      weight: MATCHING_WEIGHTS.pickup_proximity,
      score: pickupScore,
      weightedContribution: Number(((pickupScore * MATCHING_WEIGHTS.pickup_proximity) / 100).toFixed(1)),
      detail: pickupDetail,
    },
    {
      key: 'destination_proximity',
      label: 'Destination proximity',
      weight: MATCHING_WEIGHTS.destination_proximity,
      score: destScore,
      weightedContribution: Number(((destScore * MATCHING_WEIGHTS.destination_proximity) / 100).toFixed(1)),
      detail: destDetail,
    },
    {
      key: 'route_overlap',
      label: 'Route overlap',
      weight: MATCHING_WEIGHTS.route_overlap,
      score: overlapScore,
      weightedContribution: Number(((overlapScore * MATCHING_WEIGHTS.route_overlap) / 100).toFixed(1)),
      detail: overlapDetail,
    },
    {
      key: 'departure_time',
      label: 'Departure time compatibility',
      weight: MATCHING_WEIGHTS.departure_time,
      score: timeScore,
      weightedContribution: Number(((timeScore * MATCHING_WEIGHTS.departure_time) / 100).toFixed(1)),
      detail: timeDetail,
    },
    {
      key: 'available_seats',
      label: 'Available seats',
      weight: MATCHING_WEIGHTS.available_seats,
      score: seatsScore,
      weightedContribution: Number(((seatsScore * MATCHING_WEIGHTS.available_seats) / 100).toFixed(1)),
      detail: seatsDetail,
    },
    {
      key: 'detour_distance',
      label: 'Additional detour distance',
      weight: MATCHING_WEIGHTS.detour_distance,
      score: detourScore,
      weightedContribution: Number(((detourScore * MATCHING_WEIGHTS.detour_distance) / 100).toFixed(1)),
      detail: detourDetail,
    },
  ];

  const totalScore = clampScore(
    factors.reduce((sum, factor) => sum + (factor.score * factor.weight) / 100, 0)
  );

  const strongest = [...factors].sort((a, b) => b.score - a.score)[0];
  const weakest = [...factors].sort((a, b) => a.score - b.score)[0];

  const summary =
    totalScore >= 80
      ? `Strong match (${totalScore}%): ${strongest.label.toLowerCase()} is high (${strongest.score}/100).`
      : totalScore >= 55
        ? `Moderate match (${totalScore}%): best on ${strongest.label.toLowerCase()}, limited by ${weakest.label.toLowerCase()}.`
        : `Low compatibility (${totalScore}%): constrained by ${weakest.label.toLowerCase()} (${weakest.detail}).`;

  return {
    totalScore,
    factors,
    summary,
    warnings,
    estimatedDetourKm,
    pickupDistanceKm,
    destinationDistanceKm,
  };
}

/**
 * Scores and ranks rides from highest to lowest compatibility.
 */
export function rankCompatibleRides(
  rides: RideRecord[],
  query: RideSearchQuery,
  passengerRouteGeometry?: GeoJsonLineString | null
): MatchedRide[] {
  return rides
    .map((ride) => ({
      ride,
      compatibility: calculateRideCompatibility(ride, query, { passengerRouteGeometry }),
    }))
    .sort((a, b) => {
      if (b.compatibility.totalScore !== a.compatibility.totalScore) {
        return b.compatibility.totalScore - a.compatibility.totalScore;
      }
      return new Date(a.ride.departure_at).getTime() - new Date(b.ride.departure_at).getTime();
    });
}
