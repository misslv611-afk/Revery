import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Flag,
  MapPin,
  Navigation,
  RefreshCw,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../../../contexts/AuthContext';
import { GpsTrackingPanel } from '../../map/components/GpsTrackingPanel';
import { LivingMap3D } from '../../map/components/LivingMap3D';
import { useGpsTracking } from '../../map/services/gpsTracker';
import { fetchRoadRoute } from '../../map/services/routingService';
import { StatusBadge } from '../components/StatusBadge';
import {
  cancelOfferedRide,
  cancelRideRequest,
  completeOfferedRide,
  fetchUserRidesAndRequests,
  respondToRideRequest,
  updateLiveGpsPosition,
} from '../services/ridesService';
import type { GeoJsonLineString, RideRecord, RideRequestRecord } from '../types';
import { formatDistance, formatDuration } from '../utils/geo';
import { useGameStore } from '../../../store/gameStore';
import { fetchNearbyWorld } from '../../../services/osmWorld';

type MyRidesTab =
  | 'requested'
  | 'offered'
  | 'pending'
  | 'accepted'
  | 'rejected'
  | 'cancelled'
  | 'completed';

const TABS: Array<{ id: MyRidesTab; label: string }> = [
  { id: 'requested', label: 'My Requested Rides' },
  { id: 'offered', label: 'My Offered Rides' },
  { id: 'pending', label: 'Pending Requests' },
  { id: 'accepted', label: 'Accepted Rides' },
  { id: 'rejected', label: 'Rejected Rides' },
  { id: 'cancelled', label: 'Cancelled Rides' },
  { id: 'completed', label: 'Completed Rides' },
];

export function MyRidesPage() {
  const { activeUserId, isSupabaseConfigured } = useAuth();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState<MyRidesTab>('requested');
  const [offeredRides, setOfferedRides] = useState<RideRecord[]>([]);
  const [incomingRequests, setIncomingRequests] = useState<RideRequestRecord[]>([]);
  const [myRequests, setMyRequests] = useState<RideRequestRecord[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Selected ride for 3D map & live GPS tracking
  const [trackedRide, setTrackedRide] = useState<{
    ride: RideRecord;
    role: 'driver' | 'passenger';
    requestId?: string;
    passengerLoc?: { lat: number; lng: number } | null;
  } | null>(null);

  const [trackedRoute, setTrackedRoute] = useState<{
    geometry: GeoJsonLineString;
    distanceMeters: number;
    durationSeconds: number;
  } | null>(null);
  const [routeLoading, setRouteLoading] = useState(false);
  const [routeError, setRouteError] = useState<string | null>(null);
  const [recenterTrigger, setRecenterTrigger] = useState(0);

  const refresh = useCallback(async () => {
    if (!activeUserId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const data = await fetchUserRidesAndRequests(activeUserId);
      setOfferedRides(data.offeredRides);
      setIncomingRequests(data.incomingRequests);
      setMyRequests(data.myRequests);
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to load your rides.',
      });
    } finally {
      setLoading(false);
    }
  }, [activeUserId]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  // Load real road route when tracking a ride
  useEffect(() => {
    if (!trackedRide) {
      setTrackedRoute(null);
      return;
    }
    const r = trackedRide.ride;
    if (r.route_geometry && r.distance_meters != null && r.duration_seconds != null) {
      setTrackedRoute({
        geometry: r.route_geometry,
        distanceMeters: r.distance_meters,
        durationSeconds: r.duration_seconds,
      });
      return;
    }
    let cancelled = false;
    setRouteLoading(true);
    setRouteError(null);
    fetchRoadRoute([
      { lat: r.pickup_lat, lng: r.pickup_lng },
      { lat: r.destination_lat, lng: r.destination_lng },
    ])
      .then((res) => {
        if (!cancelled) {
          setTrackedRoute({
            geometry: res.geometry,
            distanceMeters: res.distanceMeters,
            durationSeconds: res.durationSeconds,
          });
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setRouteError(err instanceof Error ? err.message : 'Could not fetch road route.');
        }
      })
      .finally(() => {
        if (!cancelled) setRouteLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [trackedRide]);

  const gps = useGpsTracking(trackedRoute?.geometry ?? null, (reading) => {
    if (!trackedRide) return;
    if (trackedRide.role === 'driver') {
      updateLiveGpsPosition('driver', trackedRide.ride.id, reading.coords).catch(() => {});
    } else if (trackedRide.requestId) {
      updateLiveGpsPosition('passenger', trackedRide.requestId, reading.coords).catch(() => {});
    }
  });

  const launchSampleRideInWorld = async (ride: RideRecord) => {
    setBusyId(`world-${ride.id}`);
    setBanner(null);
    try {
      const routeResult = ride.route_geometry && ride.distance_meters != null && ride.duration_seconds != null
        ? {
            geometry: ride.route_geometry,
            distanceMeters: ride.distance_meters,
            durationSeconds: ride.duration_seconds,
            provider: 'stored sample route',
          }
        : await fetchRoadRoute([
            { lat: ride.pickup_lat, lng: ride.pickup_lng },
            { lat: ride.destination_lat, lng: ride.destination_lng },
          ]);

      const origin = { lat: ride.pickup_lat, lng: ride.pickup_lng };
      let nearbyWorld = null;
      try {
        nearbyWorld = await fetchNearbyWorld(origin.lat, origin.lng);
      } catch {
        // The real OSRM route still works; the 3D scene will clearly fall back to its marked demo environment.
      }

      const game = useGameStore.getState();
      game.setWorldData(nearbyWorld, origin);
      game.setRouteState('ready', routeResult);
      game.startJourney(game.journeyVehicleType || 'car', 'demo');
      setBanner({
        type: 'success',
        text: 'Sample ride launched in the main Revery 3D world. This is a simulated demonstration, not a live driver booking.',
      });
      navigate('/');
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not prepare the sample ride in the 3D world.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleRespond = async (requestId: string, decision: 'accepted' | 'rejected') => {
    if (!activeUserId) return;
    setBusyId(requestId);
    setBanner(null);
    try {
      await respondToRideRequest(requestId, activeUserId, decision);
      setBanner({
        type: 'success',
        text: decision === 'accepted' ? 'Request accepted and seats updated.' : 'Request rejected.',
      });
      await refresh();
    } catch (err) {
      setBanner({ type: 'error', text: err instanceof Error ? err.message : 'Action failed.' });
    } finally {
      setBusyId(null);
    }
  };

  const handleCancelRequest = async (requestId: string) => {
    if (!activeUserId) return;
    setBusyId(requestId);
    setBanner(null);
    try {
      await cancelRideRequest(requestId, activeUserId);
      setBanner({ type: 'success', text: 'Ride request cancelled.' });
      await refresh();
    } catch (err) {
      setBanner({ type: 'error', text: err instanceof Error ? err.message : 'Cancel failed.' });
    } finally {
      setBusyId(null);
    }
  };

  const handleCancelRide = async (rideId: string) => {
    if (!activeUserId) return;
    setBusyId(rideId);
    setBanner(null);
    try {
      await cancelOfferedRide(rideId, activeUserId);
      setBanner({ type: 'success', text: 'Offered ride cancelled.' });
      await refresh();
    } catch (err) {
      setBanner({ type: 'error', text: err instanceof Error ? err.message : 'Cancel failed.' });
    } finally {
      setBusyId(null);
    }
  };

  const handleCompleteRide = async (rideId: string) => {
    if (!activeUserId) return;
    setBusyId(rideId);
    setBanner(null);
    try {
      await completeOfferedRide(rideId, activeUserId);
      setBanner({ type: 'success', text: 'Ride marked as completed!' });
      await refresh();
    } catch (err) {
      setBanner({ type: 'error', text: err instanceof Error ? err.message : 'Complete failed.' });
    } finally {
      setBusyId(null);
    }
  };

  const counts = useMemo(
    () => ({
      requested: myRequests.length,
      offered: offeredRides.length,
      pending:
        myRequests.filter((r) => r.status === 'pending').length +
        incomingRequests.filter((r) => r.status === 'pending').length,
      accepted:
        myRequests.filter((r) => r.status === 'accepted').length +
        incomingRequests.filter((r) => r.status === 'accepted').length,
      rejected:
        myRequests.filter((r) => r.status === 'rejected').length +
        incomingRequests.filter((r) => r.status === 'rejected').length,
      cancelled:
        myRequests.filter((r) => r.status === 'cancelled').length +
        offeredRides.filter((r) => r.status === 'cancelled').length,
      completed:
        myRequests.filter((r) => r.status === 'completed').length +
        offeredRides.filter((r) => r.status === 'completed').length,
    }),
    [myRequests, offeredRides, incomingRequests]
  );

  const renderRequestItem = (req: RideRequestRecord, role: 'passenger' | 'driver') => {
    const ride = req.ride;
    const departure = ride ? new Date(ride.departure_at) : null;

    return (
      <div key={req.id} className="revery-card rounded-2xl p-4 text-xs">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-slate-800 px-2 py-0.5 text-[10px] font-semibold uppercase text-slate-300">
                {role === 'driver' ? 'Incoming Request' : 'Your Request'}
              </span>
              <StatusBadge status={req.status} />
              {req.compatibility_score != null && (
                <span className="text-emerald-300">
                  {Math.round(req.compatibility_score)}% Match
                </span>
              )}
            </div>

            <h3 className="mt-2 text-sm font-semibold text-white">
              {ride ? `${ride.pickup_label} → ${ride.destination_label}` : 'Ride details unavailable'}
            </h3>

            <p className="mt-1 text-slate-300">
              {role === 'driver'
                ? `Passenger: ${req.passenger?.full_name || 'REVERY Rider'}`
                : `Driver: ${ride?.driver?.full_name || 'REVERY Driver'}${
                    ride?.driver?.vehicle_model ? ` • ${ride.driver.vehicle_model}` : ''
                  }`}
            </p>
          </div>

          <div className="text-right text-slate-400">
            <div className="flex items-center justify-end gap-1">
              <Users className="h-3.5 w-3.5 text-sky-400" />
              {req.seats_requested} seat(s) requested
            </div>
            {ride && (
              <div className="mt-0.5 text-[11px]">
                {ride.available_seats}/{ride.total_seats} seats remaining
              </div>
            )}
          </div>
        </div>

        {ride && departure && !Number.isNaN(departure.getTime()) && (
          <div className="mt-3 flex flex-wrap gap-3 text-slate-400">
            <span className="inline-flex items-center gap-1">
              <Calendar className="h-3.5 w-3.5 text-emerald-400" />
              {departure.toLocaleDateString()}
            </span>
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3.5 w-3.5 text-teal-400" />
              {departure.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </span>
            {ride.distance_meters != null && (
              <span>
                {formatDistance(ride.distance_meters)} • {formatDuration(ride.duration_seconds)}
              </span>
            )}
          </div>
        )}

        {req.message && (
          <p className="mt-2.5 rounded-xl bg-slate-900/80 px-3 py-2 text-slate-300">
            “{req.message}”
          </p>
        )}

        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-3">
          {ride && (
            <button
              type="button"
              onClick={() =>
                setTrackedRide({
                  ride,
                  role,
                  requestId: req.id,
                  passengerLoc:
                    req.passenger_live_lat != null && req.passenger_live_lng != null
                      ? { lat: req.passenger_live_lat, lng: req.passenger_live_lng }
                      : null,
                })
              }
              className="flex items-center gap-1.5 rounded-xl border border-slate-700 px-3 py-1.5 font-medium text-slate-200 hover:border-emerald-500/50 hover:text-white"
            >
              <Navigation className="h-3.5 w-3.5 text-emerald-400" />
              3D Map &amp; Live GPS
            </button>
          )}

          <div className="flex items-center gap-2">
            {role === 'driver' && req.status === 'pending' && (
              <>
                <button
                  type="button"
                  disabled={busyId === req.id}
                  onClick={() => handleRespond(req.id, 'rejected')}
                  className="flex items-center gap-1 rounded-xl border border-rose-500/35 px-3 py-1.5 font-medium text-rose-200 hover:bg-rose-500/15 disabled:opacity-50"
                >
                  <X className="h-3.5 w-3.5" />
                  Reject
                </button>
                <button
                  type="button"
                  disabled={busyId === req.id}
                  onClick={() => handleRespond(req.id, 'accepted')}
                  className="flex items-center gap-1 rounded-xl bg-emerald-500 px-3.5 py-1.5 font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
                >
                  <Check className="h-3.5 w-3.5" />
                  Accept
                </button>
              </>
            )}

            {role === 'passenger' && req.status === 'accepted' && ride?.is_sample && (
              <button
                type="button"
                disabled={busyId === `world-${ride.id}`}
                onClick={() => launchSampleRideInWorld(ride)}
                className="flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3 py-1.5 font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
              >
                <Navigation className="h-3.5 w-3.5" />
                {busyId === `world-${ride.id}` ? 'Preparing 3D world…' : 'Launch 3D demo ride'}
              </button>
            )}

            {role === 'passenger' && (req.status === 'pending' || req.status === 'accepted') && (
              <button
                type="button"
                disabled={busyId === req.id}
                onClick={() => handleCancelRequest(req.id)}
                className="flex items-center gap-1 rounded-xl border border-rose-500/35 bg-rose-500/10 px-3 py-1.5 font-medium text-rose-200 hover:bg-rose-500/20 disabled:opacity-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Cancel Request
              </button>
            )}
          </div>
        </div>
      </div>
    );
  };

  const renderOfferedRideItem = (ride: RideRecord) => {
    const departure = new Date(ride.departure_at);
    const rideRequests = incomingRequests.filter((req) => req.ride_id === ride.id);

    return (
      <div key={ride.id} className="revery-card rounded-2xl p-4 text-xs">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <StatusBadge status={ride.status} />
              {ride.is_sample && (
                <span className="rounded bg-amber-500/10 px-1.5 py-0.5 text-[10px] text-amber-200">
                  Sample Data
                </span>
              )}
            </div>
            <h3 className="mt-2 text-sm font-semibold text-white">
              {ride.pickup_label} → {ride.destination_label}
            </h3>
            <div className="mt-1 flex flex-wrap gap-3 text-slate-400">
              <span className="inline-flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5 text-emerald-400" />
                {departure.toLocaleDateString()}
              </span>
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3.5 w-3.5 text-teal-400" />
                {departure.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </span>
              <span className="inline-flex items-center gap-1">
                <Users className="h-3.5 w-3.5 text-sky-400" />
                {ride.available_seats} / {ride.total_seats} seats open
              </span>
            </div>
          </div>
        </div>

        {rideRequests.length > 0 && (
          <div className="mt-3 space-y-2 rounded-xl border border-slate-800 bg-slate-900/70 p-3">
            <div className="text-[11px] font-semibold text-slate-300">
              Passenger Requests ({rideRequests.length})
            </div>
            {rideRequests.map((req) => (
              <div
                key={req.id}
                className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-2 first:border-t-0 first:pt-0"
              >
                <div>
                  <span className="font-medium text-white">
                    {req.passenger?.full_name || 'Passenger'}
                  </span>{' '}
                  <span className="text-slate-400">({req.seats_requested} seat)</span>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={req.status} />
                  {req.status === 'pending' && (
                    <>
                      <button
                        type="button"
                        disabled={busyId === req.id}
                        onClick={() => handleRespond(req.id, 'rejected')}
                        className="rounded-lg border border-rose-500/35 px-2 py-1 text-[11px] text-rose-200"
                      >
                        Reject
                      </button>
                      <button
                        type="button"
                        disabled={busyId === req.id}
                        onClick={() => handleRespond(req.id, 'accepted')}
                        className="rounded-lg bg-emerald-500 px-2.5 py-1 text-[11px] font-semibold text-slate-950"
                      >
                        Accept
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-3">
          <button
            type="button"
            onClick={() => setTrackedRide({ ride, role: 'driver' })}
            className="flex items-center gap-1.5 rounded-xl border border-slate-700 px-3 py-1.5 font-medium text-slate-200 hover:border-emerald-500/50 hover:text-white"
          >
            <MapPin className="h-3.5 w-3.5 text-emerald-400" />
            3D Map &amp; Live GPS
          </button>

          {(ride.status === 'open' || ride.status === 'full' || ride.status === 'in_progress') && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={busyId === ride.id}
                onClick={() => handleCompleteRide(ride.id)}
                className="flex items-center gap-1 rounded-xl border border-teal-500/40 bg-teal-500/15 px-3 py-1.5 font-semibold text-teal-200 hover:bg-teal-500/25 disabled:opacity-50"
              >
                <Flag className="h-3.5 w-3.5" />
                Mark Completed
              </button>
              <button
                type="button"
                disabled={busyId === ride.id}
                onClick={() => handleCancelRide(ride.id)}
                className="flex items-center gap-1 rounded-xl border border-rose-500/35 bg-rose-500/10 px-3 py-1.5 font-medium text-rose-200 hover:bg-rose-500/20 disabled:opacity-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Cancel Ride
              </button>
            </div>
          )}
        </div>
      </div>
    );
  };

  const renderActiveTabContent = () => {
    if (!activeUserId) {
      return (
        <div className="revery-card rounded-2xl p-8 text-center text-sm text-slate-300">
          Please sign in to view your requested and offered rides.
        </div>
      );
    }

    if (loading) {
      return (
        <div className="revery-card flex items-center justify-center gap-2 rounded-2xl p-10 text-sm text-slate-300">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-emerald-400 border-t-transparent" />
          Loading your rides...
        </div>
      );
    }

    if (activeTab === 'requested') {
      return myRequests.length === 0 ? (
        <EmptyState text="You haven't requested any rides yet. Search compatible rides on Find a Ride." />
      ) : (
        <div className="space-y-4">{myRequests.map((r) => renderRequestItem(r, 'passenger'))}</div>
      );
    }

    if (activeTab === 'offered') {
      return offeredRides.length === 0 ? (
        <EmptyState text="You haven't offered any rides yet. Publish one from Offer a Ride." />
      ) : (
        <div className="space-y-4">{offeredRides.map(renderOfferedRideItem)}</div>
      );
    }

    if (activeTab === 'pending') {
      const paxPending = myRequests.filter((r) => r.status === 'pending');
      const drvPending = incomingRequests.filter((r) => r.status === 'pending');
      if (paxPending.length === 0 && drvPending.length === 0) {
        return <EmptyState text="No pending requests right now." />;
      }
      return (
        <div className="space-y-4">
          {drvPending.map((r) => renderRequestItem(r, 'driver'))}
          {paxPending.map((r) => renderRequestItem(r, 'passenger'))}
        </div>
      );
    }

    if (activeTab === 'accepted') {
      const paxAcc = myRequests.filter((r) => r.status === 'accepted');
      const drvAcc = incomingRequests.filter((r) => r.status === 'accepted');
      if (paxAcc.length === 0 && drvAcc.length === 0) {
        return <EmptyState text="No accepted rides yet." />;
      }
      return (
        <div className="space-y-4">
          {drvAcc.map((r) => renderRequestItem(r, 'driver'))}
          {paxAcc.map((r) => renderRequestItem(r, 'passenger'))}
        </div>
      );
    }

    if (activeTab === 'rejected') {
      const paxRej = myRequests.filter((r) => r.status === 'rejected');
      const drvRej = incomingRequests.filter((r) => r.status === 'rejected');
      if (paxRej.length === 0 && drvRej.length === 0) {
        return <EmptyState text="No rejected requests." />;
      }
      return (
        <div className="space-y-4">
          {drvRej.map((r) => renderRequestItem(r, 'driver'))}
          {paxRej.map((r) => renderRequestItem(r, 'passenger'))}
        </div>
      );
    }

    if (activeTab === 'cancelled') {
      const paxCan = myRequests.filter((r) => r.status === 'cancelled');
      const drvCan = offeredRides.filter((r) => r.status === 'cancelled');
      if (paxCan.length === 0 && drvCan.length === 0) {
        return <EmptyState text="No cancelled rides or requests." />;
      }
      return (
        <div className="space-y-4">
          {drvCan.map(renderOfferedRideItem)}
          {paxCan.map((r) => renderRequestItem(r, 'passenger'))}
        </div>
      );
    }

    // completed
    const paxComp = myRequests.filter((r) => r.status === 'completed');
    const drvComp = offeredRides.filter((r) => r.status === 'completed');
    if (paxComp.length === 0 && drvComp.length === 0) {
      return <EmptyState text="No completed rides yet." />;
    }
    return (
      <div className="space-y-4">
        {drvComp.map(renderOfferedRideItem)}
        {paxComp.map((r) => renderRequestItem(r, 'passenger'))}
      </div>
    );
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
            My Rides &amp; Live Tracking
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Track requested and offered rides across their full lifecycle, manage seats, and monitor foreground GPS route progress.
          </p>
        </div>

        <button
          type="button"
          onClick={refresh}
          className="flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-200 hover:border-emerald-500/50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {!isSupabaseConfigured && (
        <div className="mb-5 flex items-start gap-2.5 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-amber-100">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
          <span>
            <strong>Preview Mode:</strong> Switch between <em>Aarav (Rider)</em> and <em>Maya (Driver)</em> in the navbar to test sending, accepting, rejecting, cancelling, and completing rides end-to-end.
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

      {/* Status Filter Tabs */}
      <div className="mb-6 flex flex-wrap gap-2">
        {TABS.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                active
                  ? 'bg-emerald-500 text-slate-950'
                  : 'border border-slate-800 bg-slate-900/80 text-slate-300 hover:border-slate-700 hover:text-white'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                  active ? 'bg-slate-950/20 text-slate-950' : 'bg-slate-800 text-slate-300'
                }`}
              >
                {counts[tab.id]}
              </span>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-6">{renderActiveTabContent()}</div>

        <div className="space-y-4 lg:sticky lg:top-20 lg:col-span-6 lg:self-start">
          <LivingMap3D
            pickup={
              trackedRide
                ? {
                    label: trackedRide.ride.pickup_label,
                    lat: trackedRide.ride.pickup_lat,
                    lng: trackedRide.ride.pickup_lng,
                  }
                : null
            }
            destination={
              trackedRide
                ? {
                    label: trackedRide.ride.destination_label,
                    lat: trackedRide.ride.destination_lat,
                    lng: trackedRide.ride.destination_lng,
                  }
                : null
            }
            routeGeometry={trackedRoute?.geometry ?? null}
            distanceMeters={trackedRoute?.distanceMeters ?? null}
            durationSeconds={trackedRoute?.durationSeconds ?? null}
            driverLocation={
              trackedRide?.ride.driver_live_lat != null &&
              trackedRide?.ride.driver_live_lng != null
                ? {
                    lat: trackedRide.ride.driver_live_lat,
                    lng: trackedRide.ride.driver_live_lng,
                  }
                : null
            }
            passengerLocation={trackedRide?.passengerLoc ?? null}
            userGpsLocation={gps.reading?.coords ?? null}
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

function EmptyState({ text }: { text: string }) {
  return (
    <div className="revery-card rounded-2xl p-8 text-center">
      <p className="text-sm font-medium text-slate-300">{text}</p>
    </div>
  );
}
