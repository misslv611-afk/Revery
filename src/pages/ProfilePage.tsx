import { useEffect, useState } from 'react';
import { AlertCircle, Car, CheckCircle2, LogOut, Save, UserCircle2 } from 'lucide-react';
import { Card, SectionTitle } from '../components/ui/Card';
import { useAuth } from '../contexts/AuthContext';
import { AvatarScene3D } from '../features/avatar/components/AvatarScene3D';
import { useAvatarStore } from '../features/avatar/avatarStore';
import { getAvailablePoints } from '../lib/rewards.js';

export function ProfilePage() {
  const {
    user,
    activeUserId,
    activeProfile,
    isSupabaseConfigured,
    updateProfileData,
    signOut,
  } = useAuth();
  const { loadout, loadForUser } = useAvatarStore();

  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [vehicleModel, setVehicleModel] = useState('');
  const [vehicleColor, setVehicleColor] = useState('');
  const [ecoPoints, setEcoPoints] = useState<number>(0);
  const [saving, setSaving] = useState(false);
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    if (activeProfile) {
      setDisplayName(activeProfile.display_name || activeProfile.full_name || '');
      setUsername(activeProfile.username || '');
      setVehicleModel(activeProfile.vehicle_model || '');
      setVehicleColor(activeProfile.vehicle_color || '');
    }
  }, [activeProfile]);

  useEffect(() => {
    if (activeUserId) {
      loadForUser(activeUserId);
    }
    if (isSupabaseConfigured && user) {
      getAvailablePoints()
        .then((pts) => setEcoPoints(Number(pts ?? 0)))
        .catch(() => {});
    }
  }, [activeUserId, isSupabaseConfigured, user, loadForUser]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBanner(null);
    if (!displayName.trim() || !username.trim()) {
      setBanner({ type: 'error', text: 'Display name and username are required.' });
      return;
    }
    setSaving(true);
    const res = await updateProfileData({
      displayName: displayName.trim(),
      username: username.trim(),
      vehicleModel: vehicleModel.trim(),
      vehicleColor: vehicleColor.trim(),
    });
    setSaving(false);
    if (res.error) {
      setBanner({ type: 'error', text: res.error });
    } else {
      setBanner({ type: 'success', text: 'Profile updated successfully!' });
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-300">
            <UserCircle2 className="h-3.5 w-3.5" />
            Explorer Profile &amp; Vehicle Settings
          </span>
          <h1 className="mt-2 font-display text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
            My Revery Profile
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            {user?.email || activeProfile?.university_email || 'Preview Explorer'}
          </p>
        </div>

        {user && (
          <button
            type="button"
            onClick={signOut}
            className="flex items-center gap-1.5 rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-2 text-xs font-semibold text-rose-200 transition hover:bg-rose-500/20"
          >
            <LogOut className="h-3.5 w-3.5" />
            Log Out
          </button>
        )}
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

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <SectionTitle title="Account &amp; Driver Information" subtitle="Synced with Supabase profiles" />
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  Display Name *
                </label>
                <input
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm text-white outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">Username *</label>
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="letters, numbers, underscores"
                  className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm text-white outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 flex items-center gap-1.5 text-xs font-medium text-slate-300">
                  <Car className="h-3.5 w-3.5 text-teal-400" />
                  Vehicle Model (for Ride Sharing)
                </label>
                <input
                  type="text"
                  value={vehicleModel}
                  onChange={(e) => setVehicleModel(e.target.value)}
                  placeholder="e.g. Tata Nexon EV"
                  className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm text-white outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  Vehicle Color
                </label>
                <input
                  type="text"
                  value={vehicleColor}
                  onChange={(e) => setVehicleColor(e.target.value)}
                  placeholder="e.g. Teal"
                  className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm text-white outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-2">
              <div className="text-xs text-slate-400">
                Available Eco Points: <strong className="text-emerald-300">{ecoPoints}</strong>
              </div>
              <button
                type="submit"
                disabled={saving}
                className="flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-400 px-5 py-2.5 text-xs font-semibold text-slate-950 transition hover:brightness-110 disabled:opacity-50"
              >
                <Save className="h-3.5 w-3.5" />
                {saving ? 'Saving...' : 'Save Profile'}
              </button>
            </div>
          </form>
        </Card>

        <Card className="lg:col-span-5">
          <SectionTitle title="Avatar Identity" subtitle="Live 3D character preview" />
          <AvatarScene3D loadout={loadout} heightClassName="h-[300px]" compact />
        </Card>
      </div>
    </div>
  );
}
