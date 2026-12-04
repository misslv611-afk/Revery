import type { RideRequestStatus, RideStatus } from '../types';

const STYLE_MAP: Record<RideStatus | RideRequestStatus, string> = {
  open: 'border-emerald-500/35 bg-emerald-500/15 text-emerald-300',
  full: 'border-amber-500/35 bg-amber-500/15 text-amber-300',
  in_progress: 'border-sky-500/35 bg-sky-500/15 text-sky-300',
  pending: 'border-amber-500/35 bg-amber-500/15 text-amber-200',
  accepted: 'border-emerald-500/35 bg-emerald-500/15 text-emerald-300',
  rejected: 'border-rose-500/35 bg-rose-500/15 text-rose-300',
  cancelled: 'border-slate-600/50 bg-slate-800/80 text-slate-300',
  completed: 'border-teal-500/35 bg-teal-500/15 text-teal-200',
};

export function StatusBadge({ status }: { status: RideStatus | RideRequestStatus }) {
  const label = status.replace('_', ' ');
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold capitalize ${
        STYLE_MAP[status] ?? 'border-slate-700 bg-slate-800 text-slate-300'
      }`}
    >
      {label}
    </span>
  );
}
