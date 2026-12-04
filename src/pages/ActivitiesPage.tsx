import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Leaf, Sparkles, Star } from 'lucide-react';
import { Card, SectionTitle } from '../components/ui/Card';
import { useAuth } from '../contexts/AuthContext';
import { getMyActivities, saveActivity } from '../lib/activities.js';
import { getAvailablePoints } from '../lib/rewards.js';

export interface EcoActivityOption {
  id: number;
  name: string;
  points: number;
  icon: string;
  description: string;
}

export const ECO_ACTIVITIES: EcoActivityOption[] = [
  {
    id: 1,
    name: 'Recycle Plastic',
    points: 20,
    icon: '♻️',
    description: 'Recycle plastic waste responsibly.',
  },
  {
    id: 2,
    name: 'Walk Instead of Driving',
    points: 30,
    icon: '🚶',
    description: 'Choose walking for short distances.',
  },
  {
    id: 3,
    name: 'Save Water',
    points: 15,
    icon: '💧',
    description: 'Save water in your daily routine.',
  },
  {
    id: 4,
    name: 'Plant a Tree',
    points: 50,
    icon: '🌳',
    description: 'Plant a tree and support nature.',
  },
  {
    id: 5,
    name: 'Use a Reusable Bag',
    points: 10,
    icon: '🛍️',
    description: 'Avoid single-use plastic bags.',
  },
  {
    id: 6,
    name: 'Cycle to College',
    points: 35,
    icon: '🚴',
    description: 'Use a bicycle instead of a vehicle.',
  },
];

interface CompletedActivityRow {
  id: string | number;
  activity_id: number;
  activity_name: string;
  points: number;
  completed_at: string;
}

const PREVIEW_ACTIVITIES_KEY = 'revery_preview_eco_activities_v1';

export function ActivitiesPage() {
  const { activeUserId, isSupabaseConfigured } = useAuth();
  const [completed, setCompleted] = useState<CompletedActivityRow[]>([]);
  const [availablePoints, setAvailablePoints] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const loadData = useCallback(async () => {
    if (!activeUserId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      if (isSupabaseConfigured) {
        const [rows, pts] = await Promise.all([getMyActivities(), getAvailablePoints()]);
        setCompleted((rows || []) as CompletedActivityRow[]);
        setAvailablePoints(Number(pts ?? 0));
      } else {
        const raw = localStorage.getItem(`${PREVIEW_ACTIVITIES_KEY}_${activeUserId}`);
        const rows: CompletedActivityRow[] = raw ? JSON.parse(raw) : [];
        setCompleted(rows);
        setAvailablePoints(rows.reduce((sum, r) => sum + Number(r.points), 0));
      }
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not load eco activities.',
      });
    } finally {
      setLoading(false);
    }
  }, [activeUserId, isSupabaseConfigured]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleComplete = async (activity: EcoActivityOption) => {
    if (!activeUserId) return;
    setBusyId(activity.id);
    setBanner(null);

    try {
      if (isSupabaseConfigured) {
        await saveActivity(activity);
        await loadData();
      } else {
        const exists = completed.some((c) => Number(c.activity_id) === activity.id);
        if (exists) throw new Error('You have already completed this activity.');
        const nextRow: CompletedActivityRow = {
          id: `act-${Date.now()}`,
          activity_id: activity.id,
          activity_name: activity.name,
          points: activity.points,
          completed_at: new Date().toISOString(),
        };
        const next = [nextRow, ...completed];
        localStorage.setItem(`${PREVIEW_ACTIVITIES_KEY}_${activeUserId}`, JSON.stringify(next));
        setCompleted(next);
        setAvailablePoints(next.reduce((sum, r) => sum + Number(r.points), 0));
      }
      setBanner({
        type: 'success',
        text: `Great! You earned +${activity.points} Eco Points for "${activity.name}".`,
      });
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not save activity.',
      });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-300">
            <Sparkles className="h-3.5 w-3.5" />
            Sustainability Action Tracker
          </span>
          <h1 className="mt-2 font-display text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
            Eco Activities
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Record daily sustainable habits to earn Eco Points. Duplicate submissions for the same activity are automatically prevented.
          </p>
        </div>

        <div className="revery-card flex items-center gap-3 rounded-2xl px-4 py-3">
          <Star className="h-6 w-6 text-amber-400" />
          <div>
            <div className="text-[11px] uppercase tracking-wider text-slate-400">
              Available Eco Points
            </div>
            <div className="font-display text-2xl font-extrabold text-white">
              {loading ? '...' : availablePoints}
            </div>
          </div>
        </div>
      </div>

      {banner && (
        <div
          className={`mb-5 flex items-start gap-2 rounded-2xl border p-3.5 text-xs ${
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

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {ECO_ACTIVITIES.map((activity) => {
          const isDone = completed.some((c) => Number(c.activity_id) === activity.id);
          return (
            <Card key={activity.id} className="flex flex-col justify-between">
              <div>
                <div className="text-3xl">{activity.icon}</div>
                <h3 className="mt-3 text-base font-bold text-white">{activity.name}</h3>
                <p className="mt-1 text-xs text-slate-400">{activity.description}</p>
              </div>
              <div className="mt-4 flex items-center justify-between border-t border-slate-800 pt-3">
                <span className="text-xs font-bold text-emerald-300">+{activity.points} Eco Points</span>
                <button
                  type="button"
                  disabled={isDone || busyId === activity.id}
                  onClick={() => handleComplete(activity)}
                  className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                    isDone
                      ? 'border border-emerald-500/30 bg-emerald-500/15 text-emerald-300'
                      : 'bg-gradient-to-r from-emerald-500 to-teal-400 text-slate-950 hover:brightness-110 disabled:opacity-50'
                  }`}
                >
                  {busyId === activity.id
                    ? 'Saving...'
                    : isDone
                      ? 'Completed ✓'
                      : 'Complete Activity'}
                </button>
              </div>
            </Card>
          );
        })}
      </div>

      <Card className="mt-6">
        <SectionTitle
          title={`Completed Activity History (${completed.length})`}
          subtitle="Recorded in Supabase user_activities"
          action={<Leaf className="h-4 w-4 text-emerald-400" />}
        />
        {completed.length === 0 ? (
          <p className="text-xs text-slate-400">
            No eco activities completed yet. Pick one above to earn your first Eco Points!
          </p>
        ) : (
          <div className="space-y-2">
            {completed.map((row) => (
              <div
                key={row.id}
                className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900/75 px-3.5 py-2.5 text-xs"
              >
                <div>
                  <div className="font-semibold text-white">{row.activity_name}</div>
                  <div className="text-[11px] text-slate-400">
                    {new Date(row.completed_at).toLocaleString()}
                  </div>
                </div>
                <span className="font-mono font-bold text-emerald-300">+{row.points} pts</span>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
