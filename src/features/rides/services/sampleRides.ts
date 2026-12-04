import type { RideRecord, RideRequestRecord } from '../types';

function futureIso(hoursFromNow: number): string {
  const date = new Date(Date.now() + hoursFromNow * 3600 * 1000);
  date.setMinutes(0, 0, 0);
  return date.toISOString();
}

/**
 * Sample preview dataset used ONLY when VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY
 * are not configured. Every item carries `is_sample: true` so the UI clearly
 * distinguishes preview data from live database records.
 */
export const SAMPLE_RIDES: RideRecord[] = [
  {
    id: 'sample-ride-1',
    driver_id: 'demo-student-2',
    driver: {
      id: 'demo-student-2',
      full_name: 'Maya Krishnan (Sample Driver)',
      university_email: 'maya.k@campus.edu',
      vehicle_model: 'Tata Nexon EV',
      vehicle_color: 'Teal Mist',
      rating: 4.95,
    },
    pickup_label: 'IISc Main Gate, Bengaluru',
    pickup_lat: 13.0219,
    pickup_lng: 77.5671,
    destination_label: 'MG Road Metro Station, Bengaluru',
    destination_lat: 12.9756,
    destination_lng: 77.6066,
    departure_at: futureIso(2),
    total_seats: 3,
    available_seats: 2,
    route_geometry: null,
    distance_meters: 8400,
    duration_seconds: 1380,
    preferences: {
      maxDetourKm: 4,
      quietRide: true,
      luggageSpace: true,
      notes: 'Morning commute along Sankey Road & Cubbon Park.',
    },
    status: 'open',
    created_at: new Date().toISOString(),
    is_sample: true,
  },
  {
    id: 'sample-ride-2',
    driver_id: 'demo-driver-3',
    driver: {
      id: 'demo-driver-3',
      full_name: 'Rohan Kulkarni (Sample Driver)',
      university_email: 'rohan.k@campus.edu',
      vehicle_model: 'MG ZS EV',
      vehicle_color: 'Slate Silver',
      rating: 4.82,
    },
    pickup_label: 'Kempegowda Bus Station (Majestic), Bengaluru',
    pickup_lat: 12.9767,
    pickup_lng: 77.5713,
    destination_label: 'Indiranagar Metro Station, Bengaluru',
    destination_lat: 12.9784,
    destination_lng: 77.6408,
    departure_at: futureIso(3),
    total_seats: 4,
    available_seats: 3,
    route_geometry: null,
    distance_meters: 9600,
    duration_seconds: 1560,
    preferences: {
      maxDetourKm: 3,
      musicFriendly: true,
      notes: 'Passing Cubbon Park & MG Road corridor.',
    },
    status: 'open',
    created_at: new Date().toISOString(),
    is_sample: true,
  },
  {
    id: 'sample-ride-3',
    driver_id: 'demo-driver-4',
    driver: {
      id: 'demo-driver-4',
      full_name: 'Diya Nair (Sample Driver)',
      university_email: 'diya.n@campus.edu',
      vehicle_model: 'Hyundai Kona Electric',
      vehicle_color: 'Emerald Pearl',
      rating: 4.9,
    },
    pickup_label: 'Cubbon Park, Bengaluru',
    pickup_lat: 12.9763,
    pickup_lng: 77.5929,
    destination_label: 'Koramangala 4th Block, Bengaluru',
    destination_lat: 12.9352,
    destination_lng: 77.6245,
    departure_at: futureIso(5),
    total_seats: 2,
    available_seats: 1,
    route_geometry: null,
    distance_meters: 6900,
    duration_seconds: 1140,
    preferences: {
      maxDetourKm: 2.5,
      quietRide: false,
      luggageSpace: false,
      notes: 'Quick afternoon hop south via Richmond Circle.',
    },
    status: 'open',
    created_at: new Date().toISOString(),
    is_sample: true,
  },
];

export const SAMPLE_REQUESTS: RideRequestRecord[] = [];
