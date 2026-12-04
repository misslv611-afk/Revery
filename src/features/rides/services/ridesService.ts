import { isSupabaseConfigured, supabase } from '../../../lib/supabase';
import { DEMO_PERSONAS } from '../../../contexts/AuthContext';
import { awardRideCompletionRewards } from '../../sustainability/sustainabilityService';
import type {
  CompatibilityResult,
  Coordinates,
  GeoJsonLineString,
  RidePreferences,
  RideRecord,
  RideRequestRecord,
} from '../types';
import { SAMPLE_REQUESTS, SAMPLE_RIDES } from './sampleRides';

const STORAGE_RIDES_KEY = 'revery_preview_rides_v1';
const STORAGE_REQUESTS_KEY = 'revery_preview_requests_v1';

export interface CreateRideInput {
  driverId: string;
  pickupLabel: string;
  pickupLat: number;
  pickupLng: number;
  destinationLabel: string;
  destinationLat: number;
  destinationLng: number;
  departureAt: string;
  totalSeats: number;
  routeGeometry: GeoJsonLineString | null;
  distanceMeters: number | null;
  durationSeconds: number | null;
  preferences: RidePreferences;
}

export interface RequestRideInput {
  rideId: string;
  passengerId: string;
  seatsRequested: number;
  pickupLabel?: string;
  pickupLat?: number;
  pickupLng?: number;
  destinationLabel?: string;
  destinationLat?: number;
  destinationLng?: number;
  compatibility?: CompatibilityResult | null;
  message?: string;
}

interface PreviewStore {
  rides: RideRecord[];
  requests: RideRequestRecord[];
}

function loadPreviewStore(): PreviewStore {
  try {
    const rawRides = localStorage.getItem(STORAGE_RIDES_KEY);
    const rawReqs = localStorage.getItem(STORAGE_REQUESTS_KEY);
    const rides: RideRecord[] = rawRides ? JSON.parse(rawRides) : SAMPLE_RIDES;
    const requests: RideRequestRecord[] = rawReqs ? JSON.parse(rawReqs) : SAMPLE_REQUESTS;
    return { rides, requests };
  } catch {
    return { rides: [...SAMPLE_RIDES], requests: [...SAMPLE_REQUESTS] };
  }
}

function savePreviewStore(store: PreviewStore) {
  try {
    localStorage.setItem(STORAGE_RIDES_KEY, JSON.stringify(store.rides));
    localStorage.setItem(STORAGE_REQUESTS_KEY, JSON.stringify(store.requests));
  } catch {
    // Ignore storage quota errors in restricted environments
  }
}

export function resetPreviewStore() {
  savePreviewStore({ rides: [...SAMPLE_RIDES], requests: [...SAMPLE_REQUESTS] });
}

/**
 * Pure state-transition helper used in preview mode & unit tests to mirror
 * the PostgreSQL RPC seat-locking and duplicate-prevention logic.
 */
export function applyPreviewBookingRequest(
  store: PreviewStore,
  input: RequestRideInput
): { nextStore: PreviewStore; created: RideRequestRecord } {
  const ride = store.rides.find((r) => r.id === input.rideId);
  if (!ride) throw new Error('Ride not found.');
  if (ride.driver_id === input.passengerId) {
    throw new Error('You cannot request a seat on your own offered ride.');
  }
  if (ride.status !== 'open') {
    throw new Error(`Ride is no longer open (status: ${ride.status}).`);
  }
  if (ride.available_seats < input.seatsRequested) {
    throw new Error(`Only ${ride.available_seats} seat(s) available.`);
  }
  const duplicate = store.requests.find(
    (req) =>
      req.ride_id === input.rideId &&
      req.passenger_id === input.passengerId &&
      (req.status === 'pending' || req.status === 'accepted')
  );
  if (duplicate) {
    throw new Error('You already have an active request for this ride.');
  }

  const persona = Object.values(DEMO_PERSONAS).find((p) => p.id === input.passengerId) ?? {
    id: input.passengerId,
    full_name: 'Preview Passenger',
  };

  const created: RideRequestRecord = {
    id: `sample-req-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    ride_id: input.rideId,
    passenger_id: input.passengerId,
    passenger: persona,
    seats_requested: input.seatsRequested,
    pickup_label: input.pickupLabel ?? null,
    pickup_lat: input.pickupLat ?? null,
    pickup_lng: input.pickupLng ?? null,
    destination_label: input.destinationLabel ?? null,
    destination_lat: input.destinationLat ?? null,
    destination_lng: input.destinationLng ?? null,
    compatibility_score: input.compatibility?.totalScore ?? null,
    compatibility_breakdown: input.compatibility ?? null,
    message: input.message ?? null,
    status: 'pending',
    created_at: new Date().toISOString(),
    is_sample: true,
  };

  return {
    nextStore: {
      rides: store.rides,
      requests: [created, ...store.requests],
    },
    created,
  };
}

export function applyPreviewRespondToRequest(
  store: PreviewStore,
  requestId: string,
  driverId: string,
  decision: 'accepted' | 'rejected'
): PreviewStore {
  const req = store.requests.find((r) => r.id === requestId);
  if (!req) throw new Error('Ride request not found.');
  const ride = store.rides.find((r) => r.id === req.ride_id);
  if (!ride) throw new Error('Associated ride not found.');
  if (ride.driver_id !== driverId) {
    throw new Error('Only the ride driver can respond to this request.');
  }
  if (req.status !== 'pending') {
    throw new Error(`Only pending requests can be updated (current: ${req.status}).`);
  }

  let nextRides = store.rides;
  if (decision === 'accepted') {
    if (ride.status !== 'open') {
      throw new Error(`Cannot accept request while ride status is ${ride.status}.`);
    }
    if (ride.available_seats < req.seats_requested) {
      throw new Error(`Insufficient seats (${ride.available_seats} left, ${req.seats_requested} requested).`);
    }
    const newSeats = ride.available_seats - req.seats_requested;
    nextRides = store.rides.map((r) =>
      r.id === ride.id
        ? {
            ...r,
            available_seats: newSeats,
            status: newSeats === 0 ? 'full' : r.status,
          }
        : r
    );
  }

  const nextRequests = store.requests.map((r) =>
    r.id === requestId ? { ...r, status: decision } : r
  );

  return { rides: nextRides, requests: nextRequests };
}

export function applyPreviewCancelRequest(
  store: PreviewStore,
  requestId: string,
  passengerId: string
): PreviewStore {
  const req = store.requests.find((r) => r.id === requestId);
  if (!req) throw new Error('Ride request not found.');
  if (req.passenger_id !== passengerId) {
    throw new Error('Only the passenger can cancel this request.');
  }
  if (req.status !== 'pending' && req.status !== 'accepted') {
    throw new Error(`Cannot cancel request in status ${req.status}.`);
  }

  let nextRides = store.rides;
  if (req.status === 'accepted') {
    nextRides = store.rides.map((r) => {
      if (r.id !== req.ride_id) return r;
      const restored = Math.min(r.total_seats, r.available_seats + req.seats_requested);
      return {
        ...r,
        available_seats: restored,
        status: r.status === 'full' && restored > 0 ? 'open' : r.status,
      };
    });
  }

  return {
    rides: nextRides,
    requests: store.requests.map((r) =>
      r.id === requestId ? { ...r, status: 'cancelled' } : r
    ),
  };
}

export function applyPreviewCancelRide(
  store: PreviewStore,
  rideId: string,
  driverId: string
): PreviewStore {
  const ride = store.rides.find((r) => r.id === rideId);
  if (!ride) throw new Error('Ride not found.');
  if (ride.driver_id !== driverId) {
    throw new Error('Only the ride driver can cancel this ride.');
  }
  if (ride.status === 'completed' || ride.status === 'cancelled') {
    throw new Error(`Ride is already ${ride.status}.`);
  }

  return {
    rides: store.rides.map((r) =>
      r.id === rideId ? { ...r, status: 'cancelled', available_seats: 0 } : r
    ),
    requests: store.requests.map((req) =>
      req.ride_id === rideId && (req.status === 'pending' || req.status === 'accepted')
        ? { ...req, status: 'cancelled' }
        : req
    ),
  };
}

export function applyPreviewCompleteRide(
  store: PreviewStore,
  rideId: string,
  driverId: string
): PreviewStore {
  const ride = store.rides.find((r) => r.id === rideId);
  if (!ride) throw new Error('Ride not found.');
  if (ride.driver_id !== driverId) {
    throw new Error('Only the ride driver can complete this ride.');
  }
  if (ride.status === 'completed' || ride.status === 'cancelled') {
    throw new Error(`Ride is already ${ride.status}.`);
  }

  return {
    rides: store.rides.map((r) =>
      r.id === rideId ? { ...r, status: 'completed' } : r
    ),
    requests: store.requests.map((req) => {
      if (req.ride_id !== rideId) return req;
      if (req.status === 'accepted') return { ...req, status: 'completed' };
      if (req.status === 'pending') return { ...req, status: 'cancelled' };
      return req;
    }),
  };
}

// ============================================================================
// Public Service Functions (Live Supabase with Preview Fallback)
// ============================================================================

export async function listOpenRides(): Promise<RideRecord[]> {
  if (!isSupabaseConfigured || !supabase) {
    const store = loadPreviewStore();
    return store.rides.filter((r) => r.status === 'open');
  }

  const { data, error } = await supabase
    .from('rides')
    .select(
      `
      *,
      driver:profiles!rides_driver_id_fkey(
        id, full_name, avatar_url, university_email, vehicle_model, vehicle_color, rating
      )
    `
    )
    .eq('status', 'open')
    .gt('available_seats', 0)
    .order('departure_at', { ascending: true });

  if (error) throw new Error(error.message);
  return (data ?? []) as RideRecord[];
}

export async function publishRide(input: CreateRideInput): Promise<RideRecord> {
  if (!isSupabaseConfigured || !supabase) {
    const store = loadPreviewStore();
    const persona = Object.values(DEMO_PERSONAS).find((p) => p.id === input.driverId) ?? {
      id: input.driverId,
      full_name: 'Preview Driver',
    };
    const created: RideRecord = {
      id: `sample-ride-${Date.now()}`,
      driver_id: input.driverId,
      driver: persona,
      pickup_label: input.pickupLabel,
      pickup_lat: input.pickupLat,
      pickup_lng: input.pickupLng,
      destination_label: input.destinationLabel,
      destination_lat: input.destinationLat,
      destination_lng: input.destinationLng,
      departure_at: input.departureAt,
      total_seats: input.totalSeats,
      available_seats: input.totalSeats,
      route_geometry: input.routeGeometry,
      distance_meters: input.distanceMeters,
      duration_seconds: input.durationSeconds,
      preferences: input.preferences,
      status: 'open',
      created_at: new Date().toISOString(),
      is_sample: true,
    };
    savePreviewStore({ rides: [created, ...store.rides], requests: store.requests });
    return created;
  }

  const { data, error } = await supabase
    .from('rides')
    .insert({
      driver_id: input.driverId,
      pickup_label: input.pickupLabel,
      pickup_lat: input.pickupLat,
      pickup_lng: input.pickupLng,
      destination_label: input.destinationLabel,
      destination_lat: input.destinationLat,
      destination_lng: input.destinationLng,
      departure_at: input.departureAt,
      total_seats: input.totalSeats,
      available_seats: input.totalSeats,
      route_geometry: input.routeGeometry,
      distance_meters: input.distanceMeters,
      duration_seconds: input.durationSeconds,
      preferences: input.preferences,
      status: 'open',
    })
    .select(
      `
      *,
      driver:profiles!rides_driver_id_fkey(
        id, full_name, avatar_url, university_email, vehicle_model, vehicle_color, rating
      )
    `
    )
    .single();

  if (error) throw new Error(error.message);
  return data as RideRecord;
}

function isRpcMissing(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (
    error.code === 'PGRST202' ||
    Boolean(error.message?.includes('Could not find the function'))
  );
}

export async function requestRideBooking(input: RequestRideInput): Promise<RideRequestRecord> {
  if (!isSupabaseConfigured || !supabase) {
    const store = loadPreviewStore();
    const { nextStore, created } = applyPreviewBookingRequest(store, input);
    savePreviewStore(nextStore);
    return created;
  }

  const { data, error } = await supabase.rpc('request_ride_booking', {
    p_ride_id: input.rideId,
    p_seats_requested: input.seatsRequested,
    p_pickup_label: input.pickupLabel ?? null,
    p_pickup_lat: input.pickupLat ?? null,
    p_pickup_lng: input.pickupLng ?? null,
    p_destination_label: input.destinationLabel ?? null,
    p_destination_lat: input.destinationLat ?? null,
    p_destination_lng: input.destinationLng ?? null,
    p_compatibility_score: input.compatibility?.totalScore ?? null,
    p_compatibility_breakdown: input.compatibility ?? null,
    p_message: input.message ?? null,
  });

  if (!error) return data as RideRequestRecord;
  if (!isRpcMissing(error)) throw new Error(error.message);

  // Direct table fallback if RPCs haven't been deployed yet
  const { data: ride, error: rideErr } = await supabase
    .from('rides')
    .select('*')
    .eq('id', input.rideId)
    .single();
  if (rideErr || !ride) throw new Error(rideErr?.message || 'Ride not found.');
  if (ride.driver_id === input.passengerId) {
    throw new Error('You cannot request a seat on your own offered ride.');
  }
  if (ride.status !== 'open' || ride.available_seats < input.seatsRequested) {
    throw new Error('Ride does not have enough open seats.');
  }

  const { data: existing } = await supabase
    .from('ride_requests')
    .select('id')
    .eq('ride_id', input.rideId)
    .eq('passenger_id', input.passengerId)
    .in('status', ['pending', 'accepted'])
    .maybeSingle();
  if (existing) {
    throw new Error('You already have an active request for this ride.');
  }

  const { data: inserted, error: insErr } = await supabase
    .from('ride_requests')
    .insert({
      ride_id: input.rideId,
      passenger_id: input.passengerId,
      seats_requested: input.seatsRequested,
      pickup_label: input.pickupLabel ?? null,
      pickup_lat: input.pickupLat ?? null,
      pickup_lng: input.pickupLng ?? null,
      destination_label: input.destinationLabel ?? null,
      destination_lat: input.destinationLat ?? null,
      destination_lng: input.destinationLng ?? null,
      compatibility_score: input.compatibility?.totalScore ?? null,
      compatibility_breakdown: input.compatibility ?? null,
      message: input.message ?? null,
      status: 'pending',
    })
    .select('*')
    .single();

  if (insErr) throw new Error(insErr.message);
  return inserted as RideRequestRecord;
}

export async function respondToRideRequest(
  requestId: string,
  driverId: string,
  decision: 'accepted' | 'rejected'
): Promise<void> {
  if (!isSupabaseConfigured || !supabase) {
    const store = loadPreviewStore();
    const nextStore = applyPreviewRespondToRequest(store, requestId, driverId, decision);
    savePreviewStore(nextStore);
    return;
  }

  const { error } = await supabase.rpc('respond_to_ride_request', {
    p_request_id: requestId,
    p_decision: decision,
  });
  if (!error) return;
  if (!isRpcMissing(error)) throw new Error(error.message);

  const { data: reqRow, error: reqErr } = await supabase
    .from('ride_requests')
    .select('*')
    .eq('id', requestId)
    .single();
  if (reqErr || !reqRow) throw new Error(reqErr?.message || 'Request not found.');

  if (decision === 'accepted') {
    const { data: rideRow, error: rideErr } = await supabase
      .from('rides')
      .select('*')
      .eq('id', reqRow.ride_id)
      .single();
    if (rideErr || !rideRow) throw new Error(rideErr?.message || 'Ride not found.');
    if (rideRow.available_seats < reqRow.seats_requested) {
      throw new Error('Not enough available seats.');
    }
    const nextSeats = rideRow.available_seats - reqRow.seats_requested;
    await supabase
      .from('rides')
      .update({
        available_seats: nextSeats,
        status: nextSeats === 0 ? 'full' : rideRow.status,
      })
      .eq('id', rideRow.id);
  }

  const { error: updErr } = await supabase
    .from('ride_requests')
    .update({ status: decision })
    .eq('id', requestId);
  if (updErr) throw new Error(updErr.message);
}

export async function cancelRideRequest(requestId: string, passengerId: string): Promise<void> {
  if (!isSupabaseConfigured || !supabase) {
    const store = loadPreviewStore();
    const nextStore = applyPreviewCancelRequest(store, requestId, passengerId);
    savePreviewStore(nextStore);
    return;
  }

  const { error } = await supabase.rpc('cancel_ride_request', {
    p_request_id: requestId,
  });
  if (!error) return;
  if (!isRpcMissing(error)) throw new Error(error.message);

  const { data: reqRow } = await supabase
    .from('ride_requests')
    .select('*')
    .eq('id', requestId)
    .single();
  if (reqRow?.status === 'accepted') {
    const { data: rideRow } = await supabase
      .from('rides')
      .select('*')
      .eq('id', reqRow.ride_id)
      .single();
    if (rideRow) {
      const restored = Math.min(rideRow.total_seats, rideRow.available_seats + reqRow.seats_requested);
      await supabase
        .from('rides')
        .update({
          available_seats: restored,
          status: rideRow.status === 'full' && restored > 0 ? 'open' : rideRow.status,
        })
        .eq('id', rideRow.id);
    }
  }
  const { error: updErr } = await supabase
    .from('ride_requests')
    .update({ status: 'cancelled' })
    .eq('id', requestId);
  if (updErr) throw new Error(updErr.message);
}

export async function cancelOfferedRide(rideId: string, driverId: string): Promise<void> {
  if (!isSupabaseConfigured || !supabase) {
    const store = loadPreviewStore();
    const nextStore = applyPreviewCancelRide(store, rideId, driverId);
    savePreviewStore(nextStore);
    return;
  }

  const { error } = await supabase.rpc('cancel_offered_ride', {
    p_ride_id: rideId,
  });
  if (!error) return;
  if (!isRpcMissing(error)) throw new Error(error.message);

  await supabase
    .from('ride_requests')
    .update({ status: 'cancelled' })
    .eq('ride_id', rideId)
    .in('status', ['pending', 'accepted']);
  const { error: updErr } = await supabase
    .from('rides')
    .update({ status: 'cancelled', available_seats: 0 })
    .eq('id', rideId);
  if (updErr) throw new Error(updErr.message);
}

export async function completeOfferedRide(rideId: string, driverId: string): Promise<void> {
  if (!isSupabaseConfigured || !supabase) {
    const store = loadPreviewStore();
    const nextStore = applyPreviewCompleteRide(store, rideId, driverId);
    savePreviewStore(nextStore);

    const completedRide = nextStore.rides.find((r) => r.id === rideId);
    const completedPax = nextStore.requests
      .filter((req) => req.ride_id === rideId && req.status === 'completed')
      .map((req) => req.passenger_id);
    const paxSeats = nextStore.requests
      .filter((req) => req.ride_id === rideId && req.status === 'completed')
      .reduce((acc, req) => acc + req.seats_requested, 0);

    await awardRideCompletionRewards({
      rideId,
      driverId,
      passengerIds: completedPax,
      distanceMeters: completedRide?.distance_meters ?? 5000,
      vehicleType: 'ev',
      passengerCount: Math.max(1, paxSeats),
    });
    return;
  }

  const { error } = await supabase.rpc('complete_offered_ride', {
    p_ride_id: rideId,
  });
  if (error) {
    if (!isRpcMissing(error)) throw new Error(error.message);
    await supabase
      .from('ride_requests')
      .update({ status: 'completed' })
      .eq('ride_id', rideId)
      .eq('status', 'accepted');
    await supabase
      .from('ride_requests')
      .update({ status: 'cancelled' })
      .eq('ride_id', rideId)
      .eq('status', 'pending');
    const { error: updErr } = await supabase
      .from('rides')
      .update({ status: 'completed' })
      .eq('id', rideId);
    if (updErr) throw new Error(updErr.message);
  }

  try {
    await awardRideCompletionRewards({
      rideId,
      driverId,
      passengerIds: [],
      distanceMeters: null,
      passengerCount: 1,
    });
  } catch {
    // Non-fatal if Member 3 wallet RPC isn't deployed yet
  }
}

export async function fetchUserRidesAndRequests(userId: string): Promise<{
  offeredRides: RideRecord[];
  incomingRequests: RideRequestRecord[];
  myRequests: RideRequestRecord[];
}> {
  if (!isSupabaseConfigured || !supabase) {
    const store = loadPreviewStore();
    const rideMap = new Map(store.rides.map((r) => [r.id, r]));

    const offeredRides = store.rides.filter((r) => r.driver_id === userId);
    const offeredIds = new Set(offeredRides.map((r) => r.id));

    const incomingRequests = store.requests
      .filter((req) => offeredIds.has(req.ride_id))
      .map((req) => ({ ...req, ride: rideMap.get(req.ride_id) ?? null }));

    const myRequests = store.requests
      .filter((req) => req.passenger_id === userId)
      .map((req) => ({ ...req, ride: rideMap.get(req.ride_id) ?? null }));

    return { offeredRides, incomingRequests, myRequests };
  }

  const { data: offeredData, error: offeredErr } = await supabase
    .from('rides')
    .select(
      `
      *,
      driver:profiles!rides_driver_id_fkey(
        id, full_name, avatar_url, university_email, vehicle_model, vehicle_color, rating
      )
    `
    )
    .eq('driver_id', userId)
    .order('departure_at', { ascending: false });

  if (offeredErr) throw new Error(offeredErr.message);
  const offeredRides = (offeredData ?? []) as RideRecord[];
  const offeredIds = offeredRides.map((r) => r.id);

  let incomingRequests: RideRequestRecord[] = [];
  if (offeredIds.length > 0) {
    const { data: incData, error: incErr } = await supabase
      .from('ride_requests')
      .select(
        `
        *,
        passenger:profiles!ride_requests_passenger_id_fkey(
          id, full_name, avatar_url, university_email, vehicle_model, vehicle_color, rating
        ),
        ride:rides!ride_requests_ride_id_fkey(*)
      `
      )
      .in('ride_id', offeredIds)
      .order('created_at', { ascending: false });

    if (incErr) throw new Error(incErr.message);
    incomingRequests = (incData ?? []) as RideRequestRecord[];
  }

  const { data: myReqData, error: myReqErr } = await supabase
    .from('ride_requests')
    .select(
      `
      *,
      ride:rides!ride_requests_ride_id_fkey(
        *,
        driver:profiles!rides_driver_id_fkey(
          id, full_name, avatar_url, university_email, vehicle_model, vehicle_color, rating
        )
      )
    `
    )
    .eq('passenger_id', userId)
    .order('created_at', { ascending: false });

  if (myReqErr) throw new Error(myReqErr.message);

  return {
    offeredRides,
    incomingRequests,
    myRequests: (myReqData ?? []) as RideRequestRecord[],
  };
}

export async function updateLiveGpsPosition(
  role: 'driver' | 'passenger',
  recordId: string,
  coords: Coordinates
): Promise<void> {
  if (!isSupabaseConfigured || !supabase) {
    const store = loadPreviewStore();
    const now = new Date().toISOString();
    if (role === 'driver') {
      savePreviewStore({
        rides: store.rides.map((r) =>
          r.id === recordId
            ? { ...r, driver_live_lat: coords.lat, driver_live_lng: coords.lng, driver_live_updated_at: now }
            : r
        ),
        requests: store.requests,
      });
    } else {
      savePreviewStore({
        rides: store.rides,
        requests: store.requests.map((req) =>
          req.id === recordId
            ? {
                ...req,
                passenger_live_lat: coords.lat,
                passenger_live_lng: coords.lng,
                passenger_live_updated_at: now,
              }
            : req
        ),
      });
    }
    return;
  }

  const now = new Date().toISOString();
  if (role === 'driver') {
    await supabase
      .from('rides')
      .update({
        driver_live_lat: coords.lat,
        driver_live_lng: coords.lng,
        driver_live_updated_at: now,
      })
      .eq('id', recordId);
  } else {
    await supabase
      .from('ride_requests')
      .update({
        passenger_live_lat: coords.lat,
        passenger_live_lng: coords.lng,
        passenger_live_updated_at: now,
      })
      .eq('id', recordId);
  }
}
