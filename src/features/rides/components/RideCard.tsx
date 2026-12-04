import { useState } from 'react';
import {
  Calendar,
  Car,
  ChevronDown,
  ChevronUp,
  Clock,
  MapPin,
  Route,
  Send,
  Star,
  Users,
} from 'lucide-react';
import type { CompatibilityResult, RideRecord } from '../types';
import { formatDistance, formatDuration } from '../utils/geo';
import { CompatibilityBreakdown } from './CompatibilityBreakdown';
import { StatusBadge } from './StatusBadge';

interface RideCardProps {
  ride: RideRecord;
  compatibility: CompatibilityResult;
  requestedSeats: number;
  selected?: boolean;
  alreadyRequested?: boolean;
  isOwnRide?: boolean;
  requestSubmitting?: boolean;
  onSelectForMap: () => void;
  onRequestRide: (message: string) => Promise<void>;
}

export function RideCard({
  ride,
  compatibility,
  requestedSeats,
  selected = false,
  alreadyRequested = false,
  isOwnRide = false,
  requestSubmitting = false,
  onSelectForMap,
  onRequestRide,
}: RideCardProps) {
  const [expanded, setExpanded] = useState(false);
  const [message, setMessage] = useState('');
  const [showRequestBox, setShowRequestBox] = useState(false);

  const departureDate = new Date(ride.departure_at);
  const dateDisplay = Number.isNaN(departureDate.getTime())
    ? 'Unknown date'
    : departureDate.toLocaleDateString(undefined, {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
      });
  const timeDisplay = Number.isNaN(departureDate.getTime())
    ? ''
    : departureDate.toLocaleTimeString(undefined, {
        hour: '2-digit',
        minute: '2-digit',
      });

  const canRequest =
    !isOwnRide &&
    !alreadyRequested &&
    ride.status === 'open' &&
    ride.available_seats >= requestedSeats;

  const scoreTone =
    compatibility.totalScore >= 80
      ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
      : compatibility.totalScore >= 55
        ? 'border-teal-500/40 bg-teal-500/15 text-teal-200'
        : 'border-amber-500/40 bg-amber-500/15 text-amber-200';

  return (
    <article
      className={`revery-card rounded-2xl p-4 transition ${
        selected ? 'ring-2 ring-emerald-400/70' : 'hover:border-slate-700'
      }`}
    >
      {/* Top Row: Driver + Compatibility Badge */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500/25 to-teal-500/25 text-sm font-bold text-emerald-300 ring-1 ring-emerald-500/30">
            {(ride.driver?.full_name || 'R')[0].toUpperCase()}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-semibold text-white">
                {ride.driver?.full_name || 'REVERY Driver'}
              </h3>
              {ride.driver?.rating != null && (
                <span className="inline-flex items-center gap-0.5 text-xs text-amber-300">
                  <Star className="h-3 w-3 fill-current" />
                  {Number(ride.driver.rating).toFixed(1)}
                </span>
              )}
              {ride.is_sample && (
                <span className="rounded-md border border-amber-500/30 bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-medium text-amber-200">
                  Sample Data
                </span>
              )}
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-400">
              {ride.driver?.vehicle_model && (
                <span className="inline-flex items-center gap-1">
                  <Car className="h-3 w-3 text-teal-400" />
                  {ride.driver.vehicle_model}
                  {ride.driver.vehicle_color ? ` (${ride.driver.vehicle_color})` : ''}
                </span>
              )}
              <StatusBadge status={ride.status} />
            </div>
          </div>
        </div>

        <div className={`rounded-xl border px-3 py-1.5 text-right ${scoreTone}`}>
          <div className="text-[10px] font-medium uppercase tracking-wider opacity-80">
            Match Score
          </div>
          <div className="font-display text-lg font-extrabold leading-tight">
            {compatibility.totalScore}%
          </div>
        </div>
      </div>

      {/* Route Endpoints */}
      <div className="mt-4 space-y-2 rounded-xl bg-slate-900/70 p-3">
        <div className="flex items-start gap-2.5 text-xs">
          <span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full bg-emerald-400" />
          <div>
            <div className="text-[10px] uppercase tracking-wider text-slate-400">Pickup</div>
            <div className="font-medium text-slate-100">{ride.pickup_label}</div>
          </div>
        </div>
        <div className="flex items-start gap-2.5 text-xs">
          <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
          <div>
            <div className="text-[10px] uppercase tracking-wider text-slate-400">Destination</div>
            <div className="font-medium text-slate-100">{ride.destination_label}</div>
          </div>
        </div>
      </div>

      {/* Key Metrics */}
      <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-slate-300 sm:grid-cols-4">
        <div className="flex items-center gap-1.5 rounded-lg bg-slate-900/60 px-2.5 py-1.5">
          <Calendar className="h-3.5 w-3.5 text-emerald-400" />
          <span>{dateDisplay}</span>
        </div>
        <div className="flex items-center gap-1.5 rounded-lg bg-slate-900/60 px-2.5 py-1.5">
          <Clock className="h-3.5 w-3.5 text-teal-400" />
          <span>{timeDisplay}</span>
        </div>
        <div className="flex items-center gap-1.5 rounded-lg bg-slate-900/60 px-2.5 py-1.5">
          <Users className="h-3.5 w-3.5 text-sky-400" />
          <span>
            {ride.available_seats} / {ride.total_seats} seats left
          </span>
        </div>
        <div className="flex items-center gap-1.5 rounded-lg bg-slate-900/60 px-2.5 py-1.5">
          <Route className="h-3.5 w-3.5 text-emerald-400" />
          <span>
            {ride.distance_meters != null
              ? `${formatDistance(ride.distance_meters)} • ${formatDuration(ride.duration_seconds)}`
              : 'Distance pending'}
          </span>
        </div>
      </div>

      <p className="mt-2.5 text-xs text-slate-300">{compatibility.summary}</p>

      {/* Action Buttons */}
      <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="flex items-center gap-1 rounded-xl border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-slate-500 hover:text-white"
          >
            Why {compatibility.totalScore}%?
            {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            onClick={onSelectForMap}
            className={`rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
              selected
                ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-300'
                : 'border-slate-700 text-slate-200 hover:border-emerald-500/40 hover:text-white'
            }`}
          >
            {selected ? 'Showing on 3D Map' : 'Preview on 3D Map'}
          </button>
        </div>

        <div>
          {isOwnRide ? (
            <span className="text-xs font-medium text-slate-400">Your offered ride</span>
          ) : alreadyRequested ? (
            <span className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-300">
              Request Sent
            </span>
          ) : (
            <button
              type="button"
              disabled={!canRequest || requestSubmitting}
              onClick={() => setShowRequestBox((v) => !v)}
              className="flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-400 px-4 py-1.5 text-xs font-semibold text-slate-950 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Send className="h-3.5 w-3.5" />
              Request Ride
            </button>
          )}
        </div>
      </div>

      {showRequestBox && canRequest && (
        <div className="mt-3 rounded-xl border border-emerald-500/30 bg-slate-900/90 p-3">
          <label className="mb-1.5 block text-xs font-medium text-slate-300">
            Note to {ride.driver?.full_name || 'driver'} (optional)
          </label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              type="text"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder={`Requesting ${requestedSeats} seat(s) — e.g. waiting near main gate`}
              className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white outline-none focus:border-emerald-500"
            />
            <button
              type="button"
              disabled={requestSubmitting}
              onClick={async () => {
                await onRequestRide(message.trim());
                setShowRequestBox(false);
                setMessage('');
              }}
              className="rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-50"
            >
              {requestSubmitting ? 'Sending...' : `Confirm (${requestedSeats} seat${requestedSeats > 1 ? 's' : ''})`}
            </button>
          </div>
        </div>
      )}

      {expanded && <CompatibilityBreakdown compatibility={compatibility} />}
    </article>
  );
}
