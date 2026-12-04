import { describe, expect, it } from 'vitest';
import type { RideRecord, RideRequestRecord } from '../types';
import {
  applyPreviewBookingRequest,
  applyPreviewCancelRequest,
  applyPreviewCancelRide,
  applyPreviewRespondToRequest,
} from './ridesService';

const makeRide = (seats = 2): RideRecord => ({
  id: 'r-1',
  driver_id: 'driver-1',
  pickup_label: 'IISc Gate',
  pickup_lat: 13.0219,
  pickup_lng: 77.5671,
  destination_label: 'MG Road',
  destination_lat: 12.9756,
  destination_lng: 77.6066,
  departure_at: '2026-12-05T09:00:00Z',
  total_seats: seats,
  available_seats: seats,
  route_geometry: null,
  distance_meters: 8200,
  duration_seconds: 1200,
  preferences: {},
  status: 'open',
  created_at: '2026-12-04T08:00:00Z',
});

describe('Ride Request & Booking Lifecycle', () => {
  it('prevents duplicate active requests and updates seats atomically on accept/cancel', () => {
    const initialStore = { rides: [makeRide(2)], requests: [] as RideRequestRecord[] };

    // 1. Passenger requests 2 seats
    const { nextStore: afterReq, created } = applyPreviewBookingRequest(initialStore, {
      rideId: 'r-1',
      passengerId: 'pax-1',
      seatsRequested: 2,
    });
    expect(created.status).toBe('pending');
    expect(afterReq.rides[0].available_seats).toBe(2);

    // 2. Duplicate active request rejected
    expect(() =>
      applyPreviewBookingRequest(afterReq, {
        rideId: 'r-1',
        passengerId: 'pax-1',
        seatsRequested: 1,
      })
    ).toThrow(/already have an active request/i);

    // 3. Driver accepts -> seats drop to 0 and ride becomes full
    const afterAccept = applyPreviewRespondToRequest(afterReq, created.id, 'driver-1', 'accepted');
    expect(afterAccept.rides[0].available_seats).toBe(0);
    expect(afterAccept.rides[0].status).toBe('full');
    expect(afterAccept.requests[0].status).toBe('accepted');

    // 4. Passenger cancels -> seats restored to 2 and ride reopens
    const afterCancel = applyPreviewCancelRequest(afterAccept, created.id, 'pax-1');
    expect(afterCancel.rides[0].available_seats).toBe(2);
    expect(afterCancel.rides[0].status).toBe('open');
    expect(afterCancel.requests[0].status).toBe('cancelled');
  });

  it('prevents overbooking when another request already took the remaining seats', () => {
    const s0 = { rides: [makeRide(1)], requests: [] as RideRequestRecord[] };
    const { nextStore: s1, created: reqA } = applyPreviewBookingRequest(s0, {
      rideId: 'r-1',
      passengerId: 'pax-a',
      seatsRequested: 1,
    });
    const { nextStore: s2, created: reqB } = applyPreviewBookingRequest(s1, {
      rideId: 'r-1',
      passengerId: 'pax-b',
      seatsRequested: 1,
    });

    const s3 = applyPreviewRespondToRequest(s2, reqA.id, 'driver-1', 'accepted');
    expect(() => applyPreviewRespondToRequest(s3, reqB.id, 'driver-1', 'accepted')).toThrow(
      /status is full|not open|insufficient/i
    );
  });

  it('cancelling offered ride cascades cancellation to active requests', () => {
    const s0 = { rides: [makeRide(2)], requests: [] as RideRequestRecord[] };
    const { nextStore: s1, created } = applyPreviewBookingRequest(s0, {
      rideId: 'r-1',
      passengerId: 'pax-1',
      seatsRequested: 1,
    });
    expect(created.status).toBe('pending');
    const s2 = applyPreviewCancelRide(s1, 'r-1', 'driver-1');
    expect(s2.rides[0].status).toBe('cancelled');
    expect(s2.rides[0].available_seats).toBe(0);
    expect(s2.requests[0].status).toBe('cancelled');
  });
});
