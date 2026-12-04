export interface Coordinates {
  lat: number;
  lng: number;
}

export interface PlaceLocation extends Coordinates {
  label: string;
}

export interface GeoJsonLineString {
  type: 'LineString';
  coordinates: [number, number][]; // [lng, lat]
}

export interface RouteResult {
  geometry: GeoJsonLineString;
  distanceMeters: number;
  durationSeconds: number;
  provider: 'osrm' | 'graphhopper';
}

export interface ProfileSummary {
  id: string;
  full_name: string;
  avatar_url?: string | null;
  university_email?: string | null;
  vehicle_model?: string | null;
  vehicle_color?: string | null;
  rating?: number | null;
}

export interface RidePreferences {
  maxDetourKm?: number;
  quietRide?: boolean;
  luggageSpace?: boolean;
  musicFriendly?: boolean;
  notes?: string;
}

export type RideStatus = 'open' | 'full' | 'in_progress' | 'completed' | 'cancelled';
export type RideRequestStatus = 'pending' | 'accepted' | 'rejected' | 'cancelled' | 'completed';

export interface RideRecord {
  id: string;
  driver_id: string;
  driver?: ProfileSummary | null;
  pickup_label: string;
  pickup_lat: number;
  pickup_lng: number;
  destination_label: string;
  destination_lat: number;
  destination_lng: number;
  departure_at: string;
  total_seats: number;
  available_seats: number;
  route_geometry: GeoJsonLineString | null;
  distance_meters: number | null;
  duration_seconds: number | null;
  preferences: RidePreferences;
  status: RideStatus;
  driver_live_lat?: number | null;
  driver_live_lng?: number | null;
  driver_live_updated_at?: string | null;
  created_at: string;
  updated_at?: string;
  is_sample?: boolean;
}

export interface CompatibilityFactor {
  key:
    | 'pickup_proximity'
    | 'destination_proximity'
    | 'route_overlap'
    | 'departure_time'
    | 'available_seats'
    | 'detour_distance';
  label: string;
  weight: number;
  score: number; // 0..100 raw factor score
  weightedContribution: number; // out of weight
  detail: string;
}

export interface CompatibilityResult {
  totalScore: number; // 0..100
  factors: CompatibilityFactor[];
  summary: string;
  warnings: string[];
  estimatedDetourKm: number | null;
  pickupDistanceKm: number | null;
  destinationDistanceKm: number | null;
}

export interface RideRequestRecord {
  id: string;
  ride_id: string;
  passenger_id: string;
  passenger?: ProfileSummary | null;
  ride?: RideRecord | null;
  seats_requested: number;
  pickup_label: string | null;
  pickup_lat: number | null;
  pickup_lng: number | null;
  destination_label: string | null;
  destination_lat: number | null;
  destination_lng: number | null;
  compatibility_score: number | null;
  compatibility_breakdown: CompatibilityResult | null;
  message: string | null;
  status: RideRequestStatus;
  passenger_live_lat?: number | null;
  passenger_live_lng?: number | null;
  passenger_live_updated_at?: string | null;
  created_at: string;
  updated_at?: string;
  is_sample?: boolean;
}

export interface RideSearchQuery {
  pickup: PlaceLocation | null;
  destination: PlaceLocation | null;
  departureDate: string; // YYYY-MM-DD
  departureTime: string; // HH:mm
  passengers: number;
}

export interface MatchedRide {
  ride: RideRecord;
  compatibility: CompatibilityResult;
}
