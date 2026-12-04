import { Navigation, Square, AlertTriangle, Radio, LocateFixed } from 'lucide-react';
import type { GpsReading, GpsTrackingStatus, RouteProgressInfo } from '../services/gpsTracker';

interface GpsTrackingPanelProps {
  status: GpsTrackingStatus;
  reading: GpsReading | null;
  errorMessage: string | null;
  routeProgress: RouteProgressInfo | null;
  onStart: () => void;
  onStop: () => void;
  onRecenter?: () => void;
}

export function GpsTrackingPanel({
  status,
  reading,
  errorMessage,
  routeProgress,
  onStart,
  onStop,
  onRecenter,
}: GpsTrackingPanelProps) {
  const isTracking = status === 'tracking' || status === 'requesting';
  const isUnavailable = status === 'denied' || status === 'unsupported' || status === 'error';

  return (
    <div className="revery-card rounded-2xl p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div
            className={`flex h-9 w-9 items-center justify-center rounded-xl ${
              status === 'tracking'
                ? 'bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/40'
                : isUnavailable
                  ? 'bg-rose-500/15 text-rose-300 ring-1 ring-rose-500/30'
                  : 'bg-slate-800 text-slate-300'
            }`}
          >
            <Radio className={`h-4 w-4 ${status === 'tracking' ? 'animate-pulse' : ''}`} />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-white">Foreground GPS Tracking</h3>
            <p className="text-xs text-slate-400">
              {status === 'tracking' && 'Live device GPS active via watchPosition'}
              {status === 'requesting' && 'Requesting browser location permission...'}
              {status === 'idle' && 'Start tracking to stream live GPS coordinates'}
              {status === 'stopped' && 'Tracking paused by user'}
              {isUnavailable && 'Live tracking is unavailable'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {reading && onRecenter && (
            <button
              type="button"
              onClick={onRecenter}
              className="flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-emerald-500/50 hover:text-white"
            >
              <LocateFixed className="h-3.5 w-3.5 text-emerald-400" />
              Recenter GPS
            </button>
          )}
          {isTracking ? (
            <button
              type="button"
              onClick={onStop}
              className="flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/15 px-3.5 py-1.5 text-xs font-semibold text-rose-200 transition hover:bg-rose-500/25"
            >
              <Square className="h-3.5 w-3.5 fill-current" />
              Stop Tracking
            </button>
          ) : (
            <button
              type="button"
              onClick={onStart}
              disabled={status === 'unsupported'}
              className="flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Navigation className="h-3.5 w-3.5" />
              Start Live GPS
            </button>
          )}
        </div>
      </div>

      {errorMessage && (
        <div className="mt-3 flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
          <span>{errorMessage}</span>
        </div>
      )}

      {reading && (
        <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <div className="rounded-xl bg-slate-900/80 p-2.5">
            <div className="text-[10px] uppercase tracking-wider text-slate-400">Latitude</div>
            <div className="mt-0.5 font-mono text-xs font-semibold text-emerald-300">
              {reading.coords.lat.toFixed(6)}
            </div>
          </div>
          <div className="rounded-xl bg-slate-900/80 p-2.5">
            <div className="text-[10px] uppercase tracking-wider text-slate-400">Longitude</div>
            <div className="mt-0.5 font-mono text-xs font-semibold text-emerald-300">
              {reading.coords.lng.toFixed(6)}
            </div>
          </div>
          <div className="rounded-xl bg-slate-900/80 p-2.5">
            <div className="text-[10px] uppercase tracking-wider text-slate-400">Accuracy</div>
            <div className="mt-0.5 font-mono text-xs font-semibold text-slate-200">
              ±{Math.round(reading.accuracyMeters)} m
            </div>
          </div>
          <div className="rounded-xl bg-slate-900/80 p-2.5">
            <div className="text-[10px] uppercase tracking-wider text-slate-400">Speed</div>
            <div className="mt-0.5 font-mono text-xs font-semibold text-slate-200">
              {reading.speedMps != null && Number.isFinite(reading.speedMps)
                ? `${(reading.speedMps * 3.6).toFixed(1)} km/h`
                : 'N/A'}
            </div>
          </div>
        </div>
      )}

      {routeProgress && (
        <div className="mt-3 rounded-xl border border-slate-800 bg-slate-900/70 p-3">
          <div className="mb-1.5 flex items-center justify-between text-xs">
            <span className="font-medium text-slate-300">Route Progress</span>
            <span className="font-semibold text-emerald-300">
              {routeProgress.progressPercent}% • {routeProgress.remainingDistanceKm.toFixed(2)} km remaining
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400 transition-all duration-300"
              style={{ width: `${routeProgress.progressPercent}%` }}
            />
          </div>
          <div className="mt-1.5 flex justify-between text-[11px] text-slate-400">
            <span>Total road route: {routeProgress.totalRouteKm.toFixed(2)} km</span>
            <span>
              Offset from route: {(routeProgress.distanceOffRouteKm * 1000).toFixed(0)} m
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
