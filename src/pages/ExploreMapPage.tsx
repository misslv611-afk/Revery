import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { MapPin, Navigation } from 'lucide-react';
import { GpsTrackingPanel } from '../features/map/components/GpsTrackingPanel';
import { LivingMap3D } from '../features/map/components/LivingMap3D';
import { useGpsTracking } from '../features/map/services/gpsTracker';
import { fetchRoadRoute } from '../features/map/services/routingService';
import { listOpenRides } from '../features/rides/services/ridesService';
import type { GeoJsonLineString, RideRecord } from '../features/rides/types';
import { formatDistance, formatDuration } from '../features/rides/utils/geo';

export function ExploreMapPage() {
  const [rides, setRides] = useState<RideRecord[]>([]);
  const [selectedRide, setSelectedRide] = useState<RideRecord | null>(null);
  const [routeGeo, setRouteGeo] = useState<{
    geometry: GeoJsonLineString;
    distanceMeters: number;
    durationSeconds: number;
  } | null>(null);
  const [routeLoading, setRouteLoading] = useState(false);
  const [routeError, setRouteError] = useState<string | null>(null);
  const [recenterTrigger, setRecenterTrigger] = useState(0);

  useEffect(() => {
    listOpenRides().then((rows) => {
      setRides(rows);
      if (rows.length > 0) setSelectedRide(rows[0]);
    });
  }, []);

  useEffect(() => {
    if (!selectedRide) return;
    if (
      selectedRide.route_geometry &&
      selectedRide.distance_meters != null &&
      selectedRide.duration_seconds != null
    ) {
      setRouteGeo({
        geometry: selectedRide.route_geometry,
        distanceMeters: selectedRide.distance_meters,
        durationSeconds: selectedRide.duration_seconds,
      });
      return;
    }

    let cancelled = false;
    setRouteLoading(true);
    setRouteError(null);
    fetchRoadRoute([
      { lat: selectedRide.pickup_lat, lng: selectedRide.pickup_lng },
      { lat: selectedRide.destination_lat, lng: selectedRide.destination_lng },
    ])
      .then((res) => {
        if (!cancelled) {
          setRouteGeo({
            geometry: res.geometry,
            distanceMeters: res.distanceMeters,
            durationSeconds: res.durationSeconds,
          });
        }
      })
      .catch((err) => {
        if (!cancelled) setRouteError(err instanceof Error ? err.message : 'Routing error.');
      })
      .finally(() => {
        if (!cancelled) setRouteLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedRide]);

  const gps = useGpsTracking(routeGeo?.geometry ?? null);

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-500/30 bg-teal-500/10 px-3 py-1 text-xs font-semibold text-teal-300">
            <Navigation className="h-3.5 w-3.5" />
            3D Living Mobility Map
          </span>
          <h1 className="mt-2 font-display text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
            Explore Live Corridors &amp; 3D Buildings
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Inspect active ride corridors, real OpenStreetMap 3D building extrusions, verified transit landmarks, and foreground GPS tracking.
          </p>
        </div>
        <Link
          to="/rides/find"
          className="rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400"
        >
          Book a Ride →
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-3 lg:col-span-4">
          <div className="revery-card rounded-2xl p-4">
            <h2 className="mb-3 text-sm font-bold text-white">Active Ride Corridors ({rides.length})</h2>
            <div className="space-y-2.5">
              {rides.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setSelectedRide(r)}
                  className={`w-full rounded-xl border p-3 text-left text-xs transition ${
                    selectedRide?.id === r.id
                      ? 'border-emerald-500 bg-emerald-500/15 text-white'
                      : 'border-slate-800 bg-slate-900/75 text-slate-300 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center gap-1.5 font-semibold">
                    <MapPin className="h-3.5 w-3.5 text-emerald-400" />
                    {r.pickup_label}
                  </div>
                  <div className="mt-1 text-slate-400">→ {r.destination_label}</div>
                  <div className="mt-1.5 flex justify-between text-[11px] text-teal-300">
                    <span>{r.driver?.full_name || 'Driver'}</span>
                    <span>
                      {formatDistance(r.distance_meters)} • {formatDuration(r.duration_seconds)}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </div>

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

        <div className="lg:col-span-8">
          <LivingMap3D
            pickup={
              selectedRide
                ? {
                    label: selectedRide.pickup_label,
                    lat: selectedRide.pickup_lat,
                    lng: selectedRide.pickup_lng,
                  }
                : null
            }
            destination={
              selectedRide
                ? {
                    label: selectedRide.destination_label,
                    lat: selectedRide.destination_lat,
                    lng: selectedRide.destination_lng,
                  }
                : null
            }
            routeGeometry={routeGeo?.geometry ?? null}
            distanceMeters={routeGeo?.distanceMeters ?? null}
            durationSeconds={routeGeo?.durationSeconds ?? null}
            userGpsLocation={gps.reading?.coords ?? null}
            routeLoading={routeLoading}
            routeError={routeError}
            heightClassName="h-[480px] lg:h-[620px]"
            recenterTrigger={recenterTrigger}
          />
        </div>
      </div>
    </div>
  );
}
