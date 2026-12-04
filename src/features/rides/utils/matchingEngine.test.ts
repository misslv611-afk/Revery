import { describe, expect, it } from 'vitest';
import type { RideRecord, RideSearchQuery } from '../types';
import {
  calculateRideCompatibility,
  MATCHING_WEIGHTS,
  rankCompatibleRides,
} from './matchingEngine';

const baseRide: RideRecord = {
  id: 'ride-1',
  driver_id: 'driver-1',
  pickup_label: 'IISc Main Gate, Bengaluru',
  pickup_lat: 13.0219,
  pickup_lng: 77.5671,
  destination_label: 'MG Road Metro, Bengaluru',
  destination_lat: 12.9756,
  destination_lng: 77.6066,
  departure_at: '2026-12-05T09:00:00',
  total_seats: 3,
  available_seats: 2,
  route_geometry: {
    type: 'LineString',
    coordinates: [
      [77.5671, 13.0219],
      [77.575, 13.005],
      [77.588, 12.989],
      [77.6066, 12.9756],
    ],
  },
  distance_meters: 8200,
  duration_seconds: 1200,
  preferences: { maxDetourKm: 4 },
  status: 'open',
  created_at: '2026-12-04T10:00:00Z',
};

describe('Smart Ride Matching Engine', () => {
  it('uses exact weights summing to 100', () => {
    const sum = Object.values(MATCHING_WEIGHTS).reduce((a, b) => a + b, 0);
    expect(sum).toBe(100);
  });

  it('scores an aligned ride with matching departure time and seats very high', () => {
    const query: RideSearchQuery = {
      pickup: { label: 'Malleswaram near IISc', lat: 13.019, lng: 77.569 },
      destination: { label: 'Cubbon / MG Road', lat: 12.976, lng: 77.604 },
      departureDate: '2026-12-05',
      departureTime: '09:05',
      passengers: 1,
    };

    const result = calculateRideCompatibility(baseRide, query);
    expect(result.totalScore).toBeGreaterThanOrEqual(88);
    expect(result.factors).toHaveLength(6);
    expect(result.warnings).toHaveLength(0);
  });

  it('penalizes opposite-direction routes and excessive detours', () => {
    const oppositeQuery: RideSearchQuery = {
      pickup: { label: 'MG Road', lat: 12.9756, lng: 77.6066 },
      destination: { label: 'IISc', lat: 13.0219, lng: 77.5671 },
      departureDate: '2026-12-05',
      departureTime: '09:00',
      passengers: 1,
    };

    const res = calculateRideCompatibility(baseRide, oppositeQuery);
    const overlap = res.factors.find((f) => f.key === 'route_overlap');
    expect(overlap?.score).toBeLessThan(35);
    expect(res.warnings.some((w) => w.toLowerCase().includes('opposite'))).toBe(true);
  });

  it('handles missing geographic data safely without NaN', () => {
    const missingGeoRide: RideRecord = {
      ...baseRide,
      id: 'ride-bad-geo',
      pickup_lat: Number.NaN,
      route_geometry: null,
    };
    const query: RideSearchQuery = {
      pickup: null,
      destination: null,
      departureDate: '',
      departureTime: '',
      passengers: 1,
    };

    const res = calculateRideCompatibility(missingGeoRide, query);
    expect(Number.isFinite(res.totalScore)).toBe(true);
    expect(res.warnings.length).toBeGreaterThan(0);
  });

  it('ranks closer and better-timed rides ahead of distant rides', () => {
    const distantRide: RideRecord = {
      ...baseRide,
      id: 'ride-far',
      pickup_label: 'Electronic City',
      pickup_lat: 12.8452,
      pickup_lng: 77.6602,
      destination_label: 'Whitefield',
      destination_lat: 12.9698,
      destination_lng: 77.75,
      departure_at: '2026-12-05T13:30:00',
      route_geometry: null,
    };

    const query: RideSearchQuery = {
      pickup: { label: 'IISc Gate', lat: 13.021, lng: 77.568 },
      destination: { label: 'MG Road', lat: 12.975, lng: 77.606 },
      departureDate: '2026-12-05',
      departureTime: '09:00',
      passengers: 1,
    };

    const ranked = rankCompatibleRides([distantRide, baseRide], query);
    expect(ranked[0].ride.id).toBe('ride-1');
    expect(ranked[0].compatibility.totalScore).toBeGreaterThan(ranked[1].compatibility.totalScore);
  });
});
