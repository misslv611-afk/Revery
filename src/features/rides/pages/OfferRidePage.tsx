import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  Calendar,
  Bike,
  CarFront,
  Coins,
  Navigation,
  Play,
  Check,
  CheckCircle2,
  Clock,
  PlusCircle,
  Sliders,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../../../contexts/AuthContext';
import { LivingMap3D } from '../../map/components/LivingMap3D';
import { fetchNearbyWorld } from '../../../services/osmWorld';
import { useGameStore } from '../../../store/gameStore';
import { reverseGeocode } from '../../map/services/geocodingService';
import { fetchRoadRoute } from '../../map/services/routingService';
import { LocationAutocompleteInput } from '../components/LocationAutocompleteInput';
import { StatusBadge } from '../components/StatusBadge';
import {
  cancelOfferedRide,
  fetchUserRidesAndRequests,
  publishRide,
  respondToRideRequest,
} from '../services/ridesService';
import type {
  Coordinates,
  PlaceLocation,
  RideRecord,
  RideRequestRecord,
  RouteResult,
} from '../types';
import { formatDistance, formatDuration } from '../utils/geo';

function defaultDate(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;
}

export function OfferRidePage() {
  const { activeUserId, isSupabaseConfigured } = useAuth();
  const navigate = useNavigate();
  const [vehicleType, setVehicleType] = useState<'car' | 'bike'>('car');
  const [launchingWorld, setLaunchingWorld] = useState(false);

  const [pickup, setPickup] = useState<PlaceLocation | null>(null);
  const [destination, setDestination] = useState<PlaceLocation | null>(null);
  const [departureDate, setDepartureDate] = useState<string>(defaultDate);
  const [departureTime, setDepartureTime] = useState<string>('09:00');
  const [availableSeats, setAvailableSeats] = useState<number>(3);
  const [maxDetourKm, setMaxDetourKm] = useState<number>(4);
  const [quietRide, setQuietRide] = useState<boolean>(false);
  const [luggageSpace, setLuggageSpace] = useState<boolean>(true);
  const [musicFriendly, setMusicFriendly] = useState<boolean>(true);
  const [notes, setNotes] = useState<string>('');

  const [pickingMode, setPickingMode] = useState<'pickup' | 'destination' | null>(null);
  const [routeResult, setRouteResult] = useState<RouteResult | null>(null);
  const [routeLoading, setRouteLoading] = useState<boolean>(false);
  const [routeError, setRouteError] = useState<string | null>(null);

  const [publishing, setPublishing] = useState<boolean>(false);
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [offeredRides, setOfferedRides] = useState<RideRecord[]>([]);
  const [incomingRequests, setIncomingRequests] = useState<RideRequestRecord[]>([]);
  const [loadingManaged, setLoadingManaged] = useState<boolean>(false);
  const [busyActionId, setBusyActionId] = useState<string | null>(null);

  const loadDriverData = useCallback(async () => {
    if (!activeUserId) return;
    setLoadingManaged(true);
    try {
      const data = await fetchUserRidesAndRequests(activeUserId);
      setOfferedRides(data.offeredRides);
      setIncomingRequests(data.incomingRequests);
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to load your offered rides.',
      });
    } finally {
      setLoadingManaged(false);
    }
  }, [activeUserId]);

  useEffect(() => {
    loadDriverData();
  }, [loadDriverData]);

  // Calculate real OSRM road route whenever pickup & destination are both chosen
  useEffect(() => {
    if (!pickup || !destination) {
      setRouteResult(null);
      setRouteError(null);
      return;
    }

    const controller = new AbortController();
    setRouteLoading(true);
    setRouteError(null);

    fetchRoadRoute([pickup, destination], { signal: controller.signal })
      .then((res) => {
        setRouteResult(res);
      })
      .catch((err) => {
        if (!(err instanceof DOMException && err.name === 'AbortError')) {
          setRouteResult(null);
          setRouteError(err instanceof Error ? err.message : 'Road routing failed.');
        }
      })
      .finally(() => {
        setRouteLoading(false);
      });

    return () => controller.abort();
  }, [pickup, destination]);

  const launchOfferedRouteInWorld = async () => {
    if (!pickup || !destination || !routeResult) {
      setBanner({ type: 'error', text: 'Choose a pickup and destination and wait for the road route before launching.' });
      return;
    }
    setLaunchingWorld(true);
    setBanner(null);
    try {
      // Load real OSM surroundings around the route origin. If Overpass is unavailable,
      // the 3D world keeps its clearly-labelled demonstration environment.
      let nearbyWorld = null;
      try {
        nearbyWorld = await fetchNearbyWorld(pickup.lat, pickup.lng);
      } catch (error) {
        console.warn('[Revery] Nearby OSM world unavailable; using the existing world fallback.', error);
      }
      const game = useGameStore.getState();
      game.setWorldData(nearbyWorld, { lat: pickup.lat, lng: pickup.lng });
      game.setRouteState('ready', routeResult);
      game.startJourney(vehicleType, 'demo');
      navigate('/');
    } catch (error) {
      setBanner({ type: 'error', text: error instanceof Error ? error.message : 'Could not launch the offered route in the 3D world.' });
    } finally {
      setLaunchingWorld(false);
    }
  };

  const handleMapPick = async (coords: Coordinates) => {
    const mode = pickingMode;
    if (!mode) return;
    setPickingMode(null);
    const label = await reverseGeocode(coords);
    const loc: PlaceLocation = { label, lat: coords.lat, lng: coords.lng };
    if (mode === 'pickup') setPickup(loc);
    else setDestination(loc);
  };

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    setBanner(null);

    if (!activeUserId) {
      setBanner({ type: 'error', text: 'Please sign in before publishing a ride.' });
      return;
    }
    if (!pickup || !destination) {
      setBanner({
        type: 'error',
        text: 'Select both a valid pickup location and destination (via search or map click).',
      });
      return;
    }
    if (!routeResult) {
      setBanner({
        type: 'error',
        text: 'A valid road route must be calculated before publishing this ride.',
      });
      return;
    }

    const departureDateTime = new Date(`${departureDate}T${departureTime}:00`);
    if (Number.isNaN(departureDateTime.getTime())) {
      setBanner({ type: 'error', text: 'Enter a valid departure date and time.' });
      return;
    }

    setPublishing(true);
    try {
      await publishRide({
        driverId: activeUserId,
        pickupLabel: pickup.label,
        pickupLat: pickup.lat,
        pickupLng: pickup.lng,
        destinationLabel: destination.label,
        destinationLat: destination.lat,
        destinationLng: destination.lng,
        departureAt: departureDateTime.toISOString(),
        totalSeats: availableSeats,
        routeGeometry: routeResult.geometry,
        distanceMeters: routeResult.distanceMeters,
        durationSeconds: routeResult.durationSeconds,
        preferences: {
          maxDetourKm,
          quietRide,
          luggageSpace,
          musicFriendly,
          notes: notes.trim() || undefined,
        },
      });

      setBanner({
        type: 'success',
        text: 'Ride published! Commuters can now discover and request seats on your route.',
      });
      setNotes('');
      await loadDriverData();
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to publish ride.',
      });
    } finally {
      setPublishing(false);
    }
  };

  const handleRespond = async (requestId: string, decision: 'accepted' | 'rejected') => {
    if (!activeUserId) return;
    setBusyActionId(requestId);
    setBanner(null);
    try {
      await respondToRideRequest(requestId, activeUserId, decision);
      setBanner({
        type: 'success',
        text:
          decision === 'accepted'
            ? 'Request accepted and available seats updated.'
            : 'Request rejected.',
      });
      await loadDriverData();
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to update request.',
      });
    } finally {
      setBusyActionId(null);
    }
  };

  const handleCancelRide = async (rideId: string) => {
    if (!activeUserId) return;
    setBusyActionId(rideId);
    setBanner(null);
    try {
      await cancelOfferedRide(rideId, activeUserId);
      setBanner({
        type: 'success',
        text: 'Ride cancelled and active passenger requests updated.',
      });
      await loadDriverData();
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to cancel ride.',
      });
    } finally {
      setBusyActionId(null);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      <div className="mb-6">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-500/30 bg-teal-500/10 px-3 py-1 text-xs font-semibold text-teal-300">
          <PlusCircle className="h-3.5 w-3.5" />
          Driver Route Publisher
        </span>
        <h1 className="mt-2 font-display text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
          Offer a Ride
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Pick your start and destination on the 3D Living Map or via search. Real road distance and duration are computed via {routeResult?.provider.toUpperCase() || 'OSRM'}.
        </p>
      </div>

      {!isSupabaseConfigured && (
        <div className="mb-5 flex items-start gap-2.5 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-amber-100">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
          <span>
            <strong>Preview Mode:</strong> Rides published here are saved locally as sample preview data until Supabase credentials are configured. Switch persona in the top bar to test driver vs passenger workflows.
          </span>
        </div>
      )}

      {banner && (
        <div
          className={`mb-5 flex items-start gap-2.5 rounded-2xl border p-3.5 text-xs ${
            banner.type === 'success'
              ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-100'
              : 'border-rose-500/35 bg-rose-500/10 text-rose-100'
          }`}
        >
          {banner.type === 'success' ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
          ) : (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
          )}
          <span>{banner.text}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Offer Ride Form */}
        <form onSubmit={handlePublish} className="revery-card space-y-4 rounded-2xl p-5 lg:col-span-5">
          <LocationAutocompleteInput
            label="Pickup Location *"
            placeholder="Search pickup or click 'Pick on map'"
            value={pickup}
            onChange={setPickup}
            onPickOnMap={() => setPickingMode((m) => (m === 'pickup' ? null : 'pickup'))}
            isPickingOnMap={pickingMode === 'pickup'}
            accentColor="emerald"
          />

          <LocationAutocompleteInput
            label="Destination *"
            placeholder="Search destination or click 'Pick on map'"
            value={destination}
            onChange={setDestination}
            onPickOnMap={() => setPickingMode((m) => (m === 'destination' ? null : 'destination'))}
            isPickingOnMap={pickingMode === 'destination'}
            accentColor="amber"
          />

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 flex items-center gap-1.5 text-xs font-medium text-slate-300">
                <Calendar className="h-3.5 w-3.5 text-emerald-400" />
                Date *
              </label>
              <input
                type="date"
                required
                value={departureDate}
                onChange={(e) => setDepartureDate(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white outline-none focus:border-emerald-500"
              />
            </div>
            <div>
              <label className="mb-1 flex items-center gap-1.5 text-xs font-medium text-slate-300">
                <Clock className="h-3.5 w-3.5 text-teal-400" />
                Time *
              </label>
              <input
                type="time"
                required
                value={departureTime}
                onChange={(e) => setDepartureTime(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white outline-none focus:border-emerald-500"
              />
            </div>
            <div>
              <label className="mb-1 flex items-center gap-1.5 text-xs font-medium text-slate-300">
                <Users className="h-3.5 w-3.5 text-sky-400" />
                Seats *
              </label>
              <select
                value={availableSeats}
                onChange={(e) => setAvailableSeats(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white outline-none focus:border-emerald-500"
              >
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <option key={n} value={n}>
                    {n} {n === 1 ? 'Seat' : 'Seats'}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Route Summary */}
          <div className="rounded-xl border border-slate-800 bg-slate-900/75 p-3">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Calculated Road Route
            </div>
            {routeLoading ? (
              <p className="mt-1 text-xs text-teal-300">Fetching OSRM road route...</p>
            ) : routeError ? (
              <p className="mt-1 text-xs text-rose-300">{routeError}</p>
            ) : routeResult ? (
              <div className="mt-1.5 flex items-center justify-between text-xs">
                <span className="font-semibold text-emerald-300">
                  {formatDistance(routeResult.distanceMeters)}
                </span>
                <span className="font-semibold text-teal-300">
                  Est. {formatDuration(routeResult.durationSeconds)}
                </span>
              </div>
            ) : (
              <p className="mt-1 text-xs text-slate-400">
                Select pickup and destination to preview road distance &amp; duration.
              </p>
            )}
          </div>

          {/* Launch the published offer as a connected 3D driver journey */}
          <div className="rounded-xl border border-emerald-400/25 bg-emerald-400/5 p-3.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-emerald-200">
              <Navigation className="h-4 w-4" /> Drive this offered route in Revery 3D
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
              Preview your vehicle travelling along the calculated road route. The trip is a simulation, not a live driver feed or confirmed passenger booking.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" onClick={() => setVehicleType('car')} className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs ${vehicleType === 'car' ? 'border-emerald-300 bg-emerald-300/15 text-emerald-100' : 'border-slate-700 bg-slate-900 text-slate-300'}`}>
                <CarFront className="h-4 w-4" /> Car
              </button>
              <button type="button" onClick={() => setVehicleType('bike')} className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs ${vehicleType === 'bike' ? 'border-emerald-300 bg-emerald-300/15 text-emerald-100' : 'border-slate-700 bg-slate-900 text-slate-300'}`}>
                <Bike className="h-4 w-4" /> Bike
              </button>
            </div>
            <button type="button" onClick={launchOfferedRouteInWorld} disabled={!routeResult || routeLoading || launchingWorld} className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-300 px-4 py-3 text-sm font-bold text-slate-950 transition hover:bg-emerald-200 disabled:cursor-not-allowed disabled:opacity-40">
              <Play className="h-4 w-4" /> {launchingWorld ? 'Preparing 3D world…' : `Launch ${vehicleType === 'car' ? 'car' : 'bike'} journey`}
            </button>
            <div className="mt-2 flex items-center gap-1.5 text-[10px] text-amber-200/90"><Coins className="h-3.5 w-3.5" /> Collect 5 glowing route coins during the journey (preview only; not credited to your wallet).</div>
          </div>

          {/* Optional Preferences */}
          <div className="space-y-3 rounded-xl border border-slate-800/90 bg-slate-900/50 p-3.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-200">
              <Sliders className="h-3.5 w-3.5 text-emerald-400" />
              Optional Route Preferences
            </div>

            <div>
              <div className="mb-1 flex justify-between text-xs text-slate-300">
                <span>Max Detour Willingness</span>
                <span className="font-mono text-emerald-300">{maxDetourKm} km</span>
              </div>
              <input
                type="range"
                min={1}
                max={15}
                step={0.5}
                value={maxDetourKm}
                onChange={(e) => setMaxDetourKm(Number(e.target.value))}
                className="w-full accent-emerald-400"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              <label className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-200">
                <input
                  type="checkbox"
                  checked={quietRide}
                  onChange={(e) => setQuietRide(e.target.checked)}
                  className="accent-emerald-500"
                />
                Quiet ride
              </label>
              <label className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-200">
                <input
                  type="checkbox"
                  checked={luggageSpace}
                  onChange={(e) => setLuggageSpace(e.target.checked)}
                  className="accent-emerald-500"
                />
                Backpack / luggage space
              </label>
              <label className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-200">
                <input
                  type="checkbox"
                  checked={musicFriendly}
                  onChange={(e) => setMusicFriendly(e.target.checked)}
                  className="accent-emerald-500"
                />
                Music friendly
              </label>
            </div>

            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional pickup landmark notes (e.g. White EV parked near gate)..."
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white placeholder-slate-500 outline-none focus:border-emerald-500"
            />
          </div>

          <button
            type="submit"
            disabled={publishing || routeLoading || !routeResult}
            className="w-full rounded-xl bg-gradient-to-r from-emerald-500 to-teal-400 py-3 text-sm font-semibold text-slate-950 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45"
          >
            {publishing ? 'Publishing Ride...' : 'Publish Ride'}
          </button>
        </form>

        {/* Right: 3D Map */}
        <div className="lg:col-span-7">
          <LivingMap3D
            pickup={pickup}
            destination={destination}
            routeGeometry={routeResult?.geometry ?? null}
            distanceMeters={routeResult?.distanceMeters ?? null}
            durationSeconds={routeResult?.durationSeconds ?? null}
            selectionMode={pickingMode}
            onMapPick={handleMapPick}
            routeLoading={routeLoading}
            routeError={routeError}
            heightClassName="h-[460px] lg:h-[590px]"
          />
        </div>
      </div>

      {/* Driver Management Section: Offered Rides & Incoming Passenger Requests */}
      <section className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="revery-card rounded-2xl p-5">
          <h2 className="text-base font-bold text-white">Your Offered Rides ({offeredRides.length})</h2>
          <p className="mb-4 text-xs text-slate-400">Manage seats or cancel published rides.</p>

          {loadingManaged ? (
            <p className="text-xs text-slate-400">Loading offered rides...</p>
          ) : offeredRides.length === 0 ? (
            <p className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 text-xs text-slate-400">
              You have not published any rides yet.
            </p>
          ) : (
            <div className="space-y-3">
              {offeredRides.map((ride) => (
                <div
                  key={ride.id}
                  className="rounded-xl border border-slate-800 bg-slate-900/75 p-3.5 text-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-semibold text-white">
                        {ride.pickup_label} → {ride.destination_label}
                      </div>
                      <div className="mt-1 text-slate-400">
                        {new Date(ride.departure_at).toLocaleString()} • {ride.available_seats}/
                        {ride.total_seats} seats left
                      </div>
                    </div>
                    <StatusBadge status={ride.status} />
                  </div>
                  {(ride.status === 'open' || ride.status === 'full') && (
                    <div className="mt-3 flex justify-end">
                      <button
                        type="button"
                        disabled={busyActionId === ride.id}
                        onClick={() => handleCancelRide(ride.id)}
                        className="flex items-center gap-1 rounded-lg border border-rose-500/35 bg-rose-500/10 px-2.5 py-1 text-[11px] font-medium text-rose-200 hover:bg-rose-500/20 disabled:opacity-50"
                      >
                        <Trash2 className="h-3 w-3" />
                        Cancel Ride
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="revery-card rounded-2xl p-5">
          <h2 className="text-base font-bold text-white">
            Incoming Passenger Requests ({incomingRequests.length})
          </h2>
          <p className="mb-4 text-xs text-slate-400">
            Accept or reject requests; seat counts update atomically.
          </p>

          {loadingManaged ? (
            <p className="text-xs text-slate-400">Loading passenger requests...</p>
          ) : incomingRequests.length === 0 ? (
            <p className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 text-xs text-slate-400">
              No passenger requests received yet.
            </p>
          ) : (
            <div className="space-y-3">
              {incomingRequests.map((req) => (
                <div
                  key={req.id}
                  className="rounded-xl border border-slate-800 bg-slate-900/75 p-3.5 text-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-semibold text-white">
                        {req.passenger?.full_name || 'Passenger'} • {req.seats_requested} seat(s)
                      </div>
                      {req.ride && (
                        <div className="mt-0.5 text-slate-400">
                          {req.ride.pickup_label} → {req.ride.destination_label}
                        </div>
                      )}
                      {req.compatibility_score != null && (
                        <div className="mt-1 text-emerald-300">
                          Compatibility: {Math.round(req.compatibility_score)}%
                        </div>
                      )}
                      {req.message && (
                        <p className="mt-1 rounded-lg bg-slate-950/70 px-2.5 py-1.5 text-slate-300">
                          “{req.message}”
                        </p>
                      )}
                    </div>
                    <StatusBadge status={req.status} />
                  </div>

                  {req.status === 'pending' && (
                    <div className="mt-3 flex justify-end gap-2">
                      <button
                        type="button"
                        disabled={busyActionId === req.id}
                        onClick={() => handleRespond(req.id, 'rejected')}
                        className="flex items-center gap-1 rounded-lg border border-rose-500/35 px-3 py-1 text-[11px] font-medium text-rose-200 hover:bg-rose-500/15 disabled:opacity-50"
                      >
                        <X className="h-3 w-3" />
                        Reject
                      </button>
                      <button
                        type="button"
                        disabled={busyActionId === req.id}
                        onClick={() => handleRespond(req.id, 'accepted')}
                        className="flex items-center gap-1 rounded-lg bg-emerald-500 px-3 py-1 text-[11px] font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
                      >
                        <Check className="h-3 w-3" />
                        Accept
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
