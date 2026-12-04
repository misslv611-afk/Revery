import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Clock,
  RefreshCw,
  Search,
  Sparkles,
  Users,
} from 'lucide-react';
import { useAuth } from '../../../contexts/AuthContext';
import { LivingMap3D } from '../../map/components/LivingMap3D';
import { GpsTrackingPanel } from '../../map/components/GpsTrackingPanel';
import { reverseGeocode } from '../../map/services/geocodingService';
import { useGpsTracking } from '../../map/services/gpsTracker';
import { fetchRoadRoute } from '../../map/services/routingService';
import { LocationAutocompleteInput } from '../components/LocationAutocompleteInput';
import { RideCard } from '../components/RideCard';
import {
  fetchUserRidesAndRequests,
  listOpenRides,
  requestRideBooking,
} from '../services/ridesService';
import type {
  Coordinates,
  GeoJsonLineString,
  MatchedRide,
  PlaceLocation,
  RideRecord,
  RideSearchQuery,
} from '../types';
import { rankCompatibleRides } from '../utils/matchingEngine';

function todayDateInput(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function FindRidePage() {
  const { activeUserId, isSupabaseConfigured } = useAuth();

  const [pickup, setPickup] = useState<PlaceLocation | null>(null);
  const [destination, setDestination] = useState<PlaceLocation | null>(null);
  const [departureDate, setDepartureDate] = useState<string>(todayDateInput);
  const [departureTime, setDepartureTime] = useState<string>('09:00');
  const [passengers, setPassengers] = useState<number>(1);
  const [pickingMode, setPickingMode] = useState<'pickup' | 'destination' | null>(null);

  const [rides, setRides] = useState<RideRecord[]>([]);
  const [requestedRideIds, setRequestedRideIds] = useState<Set<string>>(new Set());
  const [loadingRides, setLoadingRides] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [passengerRoute, setPassengerRoute] = useState<GeoJsonLineString | null>(null);
  const [passengerRouteMetrics, setPassengerRouteMetrics] = useState<{
    distanceMeters: number;
    durationSeconds: number;
  } | null>(null);
  const [routeLoading, setRouteLoading] = useState<boolean>(false);
  const [routeError, setRouteError] = useState<string | null>(null);

  const [selectedRideId, setSelectedRideId] = useState<string | null>(null);
  const [selectedRideRoute, setSelectedRideRoute] = useState<{
    geometry: GeoJsonLineString;
    distanceMeters: number;
    durationSeconds: number;
  } | null>(null);

  const [submittingRideId, setSubmittingRideId] = useState<string | null>(null);
  const [actionBanner, setActionBanner] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [recenterTrigger, setRecenterTrigger] = useState(0);

  const refreshData = useCallback(async () => {
    setLoadingRides(true);
    setLoadError(null);
    try {
      const openRides = await listOpenRides();
      setRides(openRides);
      if (activeUserId) {
        const { myRequests } = await fetchUserRidesAndRequests(activeUserId);
        const activeReqIds = new Set(
          myRequests
            .filter((r) => r.status === 'pending' || r.status === 'accepted')
            .map((r) => r.ride_id)
        );
        setRequestedRideIds(activeReqIds);
      }
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Failed to load available rides.');
    } finally {
      setLoadingRides(false);
    }
  }, [activeUserId]);

  useEffect(() => {
    refreshData();
  }, [refreshData]);

  // Fetch authentic OSRM road route for the passenger's search endpoints
  const computePassengerRoute = useCallback(async (from: PlaceLocation, to: PlaceLocation) => {
    setRouteLoading(true);
    setRouteError(null);
    try {
      const res = await fetchRoadRoute([from, to]);
      setPassengerRoute(res.geometry);
      setPassengerRouteMetrics({
        distanceMeters: res.distanceMeters,
        durationSeconds: res.durationSeconds,
      });
    } catch (err) {
      setPassengerRoute(null);
      setPassengerRouteMetrics(null);
      setRouteError(
        err instanceof Error ? err.message : 'Unable to fetch passenger road route from OSRM.'
      );
    } finally {
      setRouteLoading(false);
    }
  }, []);

  useEffect(() => {
    if (pickup && destination) {
      computePassengerRoute(pickup, destination);
    } else {
      setPassengerRoute(null);
      setPassengerRouteMetrics(null);
      setRouteError(null);
    }
  }, [pickup, destination, computePassengerRoute]);

  const searchQuery: RideSearchQuery = useMemo(
    () => ({
      pickup,
      destination,
      departureDate,
      departureTime,
      passengers,
    }),
    [pickup, destination, departureDate, departureTime, passengers]
  );

  const rankedMatches: MatchedRide[] = useMemo(
    () => rankCompatibleRides(rides, searchQuery, passengerRoute),
    [rides, searchQuery, passengerRoute]
  );

  const selectedMatch = useMemo(
    () => rankedMatches.find((m) => m.ride.id === selectedRideId) ?? null,
    [rankedMatches, selectedRideId]
  );

  // When selecting a ride for 3D map preview, fetch real OSRM route if ride_geometry isn't cached yet
  useEffect(() => {
    if (!selectedMatch) {
      setSelectedRideRoute(null);
      return;
    }
    const r = selectedMatch.ride;
    if (r.route_geometry && r.distance_meters != null && r.duration_seconds != null) {
      setSelectedRideRoute({
        geometry: r.route_geometry,
        distanceMeters: r.distance_meters,
        durationSeconds: r.duration_seconds,
      });
      return;
    }

    let cancelled = false;
    setRouteLoading(true);
    fetchRoadRoute([
      { lat: r.pickup_lat, lng: r.pickup_lng },
      { lat: r.destination_lat, lng: r.destination_lng },
    ])
      .then((res) => {
        if (!cancelled) {
          setSelectedRideRoute({
            geometry: res.geometry,
            distanceMeters: res.distanceMeters,
            durationSeconds: res.durationSeconds,
          });
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setRouteError(err instanceof Error ? err.message : 'Failed to load ride route.');
        }
      })
      .finally(() => {
        if (!cancelled) setRouteLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedMatch]);

  const activeMapRoute = selectedRideRoute?.geometry ?? passengerRoute;
  const gps = useGpsTracking(activeMapRoute);

  const handleMapPick = async (coords: Coordinates) => {
    const mode = pickingMode;
    if (!mode) return;
    setPickingMode(null);
    const label = await reverseGeocode(coords);
    const loc: PlaceLocation = { label, lat: coords.lat, lng: coords.lng };
    if (mode === 'pickup') setPickup(loc);
    else setDestination(loc);
  };

  const handleSearchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionBanner(null);
    if (pickup && destination) {
      await computePassengerRoute(pickup, destination);
    }
    await refreshData();
  };

  const handleRequestRide = async (ride: RideRecord, match: MatchedRide, message: string) => {
    if (!activeUserId) {
      setActionBanner({
        type: 'error',
        text: 'Please sign in before sending a ride request.',
      });
      return;
    }

    setSubmittingRideId(ride.id);
    setActionBanner(null);
    try {
      await requestRideBooking({
        rideId: ride.id,
        passengerId: activeUserId,
        seatsRequested: passengers,
        pickupLabel: pickup?.label ?? ride.pickup_label,
        pickupLat: pickup?.lat ?? ride.pickup_lat,
        pickupLng: pickup?.lng ?? ride.pickup_lng,
        destinationLabel: destination?.label ?? ride.destination_label,
        destinationLat: destination?.lat ?? ride.destination_lat,
        destinationLng: destination?.lng ?? ride.destination_lng,
        compatibility: match.compatibility,
        message: message || undefined,
      });

      setRequestedRideIds((prev) => new Set(prev).add(ride.id));
      setActionBanner({
        type: 'success',
        text: `Ride request sent to ${ride.driver?.full_name || 'driver'} (${match.compatibility.totalScore}% compatibility). Track it in My Rides.`,
      });
    } catch (err) {
      setActionBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not send ride request.',
      });
    } finally {
      setSubmittingRideId(null);
    }
  };

  const mapPickup: PlaceLocation | null = selectedMatch
    ? {
        label: selectedMatch.ride.pickup_label,
        lat: selectedMatch.ride.pickup_lat,
        lng: selectedMatch.ride.pickup_lng,
      }
    : pickup;

  const mapDestination: PlaceLocation | null = selectedMatch
    ? {
        label: selectedMatch.ride.destination_label,
        lat: selectedMatch.ride.destination_lat,
        lng: selectedMatch.ride.destination_lng,
      }
    : destination;

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      {/* Page Header */}
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-300">
            <Sparkles className="h-3.5 w-3.5" />
            Smart Ride Matching Engine
          </span>
          <h1 className="mt-2 font-display text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
            Find a Compatible Ride
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Search OpenStreetMap places, compare real OSRM road routes, and request verified rides ranked by geographic and schedule compatibility.
          </p>
        </div>

        <button
          type="button"
          onClick={refreshData}
          className="flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-200 transition hover:border-emerald-500/50 hover:text-white"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loadingRides ? 'animate-spin' : ''}`} />
          Refresh Rides
        </button>
      </div>

      {!isSupabaseConfigured && (
        <div className="mb-5 flex items-start gap-2.5 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-amber-100">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
          <div>
            <strong>Preview Mode (Sample Database):</strong> Supabase environment variables are not configured yet, so sample rides are displayed and clearly tagged as <em>Sample Data</em>. Real OSRM routing, Nominatim autocomplete, 3D MapLibre buildings, and foreground GPS tracking are all live.
          </div>
        </div>
      )}

      {actionBanner && (
        <div
          className={`mb-5 flex items-start gap-2.5 rounded-2xl border p-3.5 text-xs ${
            actionBanner.type === 'success'
              ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-100'
              : 'border-rose-500/35 bg-rose-500/10 text-rose-100'
          }`}
        >
          {actionBanner.type === 'success' ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
          ) : (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
          )}
          <span>{actionBanner.text}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Column: Search Form + Ranked Rides */}
        <div className="space-y-5 lg:col-span-6">
          <form onSubmit={handleSearchSubmit} className="revery-card space-y-4 rounded-2xl p-4 sm:p-5">
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <LocationAutocompleteInput
                label="Pickup Location"
                placeholder="Search campus gate, metro, street..."
                value={pickup}
                onChange={setPickup}
                onPickOnMap={() => setPickingMode((m) => (m === 'pickup' ? null : 'pickup'))}
                isPickingOnMap={pickingMode === 'pickup'}
                accentColor="emerald"
              />
              <LocationAutocompleteInput
                label="Destination"
                placeholder="Search destination..."
                value={destination}
                onChange={setDestination}
                onPickOnMap={() =>
                  setPickingMode((m) => (m === 'destination' ? null : 'destination'))
                }
                isPickingOnMap={pickingMode === 'destination'}
                accentColor="amber"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 flex items-center gap-1.5 text-xs font-medium text-slate-300">
                  <Calendar className="h-3.5 w-3.5 text-emerald-400" />
                  Departure Date
                </label>
                <input
                  type="date"
                  value={departureDate}
                  onChange={(e) => setDepartureDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-900/90 px-3 py-2 text-xs text-white outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="mb-1 flex items-center gap-1.5 text-xs font-medium text-slate-300">
                  <Clock className="h-3.5 w-3.5 text-teal-400" />
                  Departure Time
                </label>
                <input
                  type="time"
                  value={departureTime}
                  onChange={(e) => setDepartureTime(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-900/90 px-3 py-2 text-xs text-white outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="mb-1 flex items-center gap-1.5 text-xs font-medium text-slate-300">
                  <Users className="h-3.5 w-3.5 text-sky-400" />
                  Passengers
                </label>
                <select
                  value={passengers}
                  onChange={(e) => setPassengers(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-700 bg-slate-900/90 px-3 py-2 text-xs text-white outline-none focus:border-emerald-500"
                >
                  {[1, 2, 3, 4, 5, 6].map((n) => (
                    <option key={n} value={n}>
                      {n} {n === 1 ? 'Passenger' : 'Passengers'}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <p className="text-[11px] text-slate-400">
                Scoring weights: Route 25% • Pickup 20% • Dropoff 20% • Time 15% • Seats 10% • Detour 10%
              </p>
              <button
                type="submit"
                className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-400 px-5 py-2.5 text-xs font-semibold text-slate-950 transition hover:brightness-110"
              >
                <Search className="h-3.5 w-3.5" />
                Search Rides
              </button>
            </div>
          </form>

          {/* Ride Results */}
          {loadError && (
            <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-4 text-xs text-rose-200">
              {loadError}
            </div>
          )}

          {loadingRides ? (
            <div className="revery-card flex items-center justify-center gap-3 rounded-2xl p-10 text-sm text-slate-300">
              <span className="h-5 w-5 animate-spin rounded-full border-2 border-emerald-400 border-t-transparent" />
              Loading available rides...
            </div>
          ) : rankedMatches.length === 0 ? (
            <div className="revery-card rounded-2xl p-8 text-center">
              <p className="text-sm font-semibold text-white">No open rides found</p>
              <p className="mt-1 text-xs text-slate-400">
                Try adjusting your passenger count or offer a ride to help fellow commuters.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>
                  Showing <strong className="text-white">{rankedMatches.length}</strong> ranked ride
                  {rankedMatches.length === 1 ? '' : 's'}
                </span>
                {selectedMatch && (
                  <button
                    type="button"
                    onClick={() => setSelectedRideId(null)}
                    className="text-emerald-300 hover:underline"
                  >
                    Reset map to my search route
                  </button>
                )}
              </div>

              {rankedMatches.map((match) => (
                <RideCard
                  key={match.ride.id}
                  ride={match.ride}
                  compatibility={match.compatibility}
                  requestedSeats={passengers}
                  selected={selectedRideId === match.ride.id}
                  alreadyRequested={requestedRideIds.has(match.ride.id)}
                  isOwnRide={Boolean(activeUserId && match.ride.driver_id === activeUserId)}
                  requestSubmitting={submittingRideId === match.ride.id}
                  onSelectForMap={() =>
                    setSelectedRideId((prev) => (prev === match.ride.id ? null : match.ride.id))
                  }
                  onRequestRide={(msg) => handleRequestRide(match.ride, match, msg)}
                />
              ))}
            </div>
          )}
        </div>

        {/* Right Column: Interactive 3D Living Map & Live GPS Panel */}
        <div className="space-y-4 lg:sticky lg:top-20 lg:col-span-6 lg:self-start">
          <LivingMap3D
            pickup={mapPickup}
            destination={mapDestination}
            routeGeometry={selectedRideRoute?.geometry ?? passengerRoute}
            secondaryRouteGeometry={selectedRideRoute ? passengerRoute : null}
            distanceMeters={
              selectedRideRoute?.distanceMeters ?? passengerRouteMetrics?.distanceMeters ?? null
            }
            durationSeconds={
              selectedRideRoute?.durationSeconds ?? passengerRouteMetrics?.durationSeconds ?? null
            }
            driverLocation={
              selectedMatch?.ride.driver_live_lat != null &&
              selectedMatch?.ride.driver_live_lng != null
                ? {
                    lat: selectedMatch.ride.driver_live_lat,
                    lng: selectedMatch.ride.driver_live_lng,
                  }
                : null
            }
            userGpsLocation={gps.reading?.coords ?? null}
            selectionMode={pickingMode}
            onMapPick={handleMapPick}
            routeLoading={routeLoading}
            routeError={routeError}
            recenterTrigger={recenterTrigger}
          />

          <GpsTrackingPanel
            status={gps.status}
            reading={gps.reading}
            errorMessage={gps.errorMessage}
            routeProgress={gps.routeProgress}
            onStart={gps.startTracking}
            onStop={gps.stopTracking}
            onRecenter={() => setRecenterTrigger((c) => c + 1)}
          />
        </div>
      </div>
    </div>
  );
}
