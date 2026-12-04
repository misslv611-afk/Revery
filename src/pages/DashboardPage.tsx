import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  Award,
  Car,
  Coins,
  Compass,
  Gift,
  Leaf,
  MapPin,
  PlusCircle,
  Sparkles,
  Trees,
  Users,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAuth } from '../contexts/AuthContext';
import { getMyActivities } from '../lib/activities.js';
import { getAvailablePoints } from '../lib/rewards.js';
import { AvatarScene3D } from '../features/avatar/components/AvatarScene3D';
import { useAvatarStore } from '../features/avatar/avatarStore';
import { EcosystemIsland3D } from '../features/ecosystem/components/EcosystemIsland3D';
import { useEcosystemStore } from '../features/ecosystem/ecosystemStore';
import { fetchUserRidesAndRequests } from '../features/rides/services/ridesService';
import type { RideRecord, RideRequestRecord } from '../features/rides/types';
import {
  getAchievements,
  getCommunityData,
  getVouchersAndRedemptions,
  getWalletAndTransactions,
} from '../features/sustainability/sustainabilityService';
import type {
  AchievementItem,
  CommunityChallenge,
  VoucherItem,
  WalletRecord,
} from '../features/sustainability/types';
import { Card, SectionTitle } from '../components/ui/Card';

export function DashboardPage() {
  const { activeUserId, activeProfile, isSupabaseConfigured } = useAuth();
  const { loadout, loadForUser: loadAvatar } = useAvatarStore();
  const {
    items: ecosystemItems,
    islandTheme,
    inventory,
    loadForUser: loadEcosystem,
  } = useEcosystemStore();

  const [wallet, setWallet] = useState<WalletRecord | null>(null);
  const [ecoPoints, setEcoPoints] = useState<number>(0);
  const [activitiesCount, setActivitiesCount] = useState<number>(0);
  const [stats, setStats] = useState<{ co2_kg: number; rides: number }>({ co2_kg: 0, rides: 0 });
  const [achievements, setAchievements] = useState<AchievementItem[]>([]);
  const [unlockedIds, setUnlockedIds] = useState<string[]>([]);
  const [vouchers, setVouchers] = useState<VoucherItem[]>([]);
  const [challenges, setChallenges] = useState<CommunityChallenge[]>([]);
  const [offeredRides, setOfferedRides] = useState<RideRecord[]>([]);
  const [myRequests, setMyRequests] = useState<RideRequestRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!activeUserId) {
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);

    Promise.all([
      loadAvatar(activeUserId),
      loadEcosystem(activeUserId, true),
      getWalletAndTransactions(activeUserId),
      getVouchersAndRedemptions(activeUserId),
      getCommunityData(activeUserId),
      fetchUserRidesAndRequests(activeUserId),
    ])
      .then(async ([, , walletRes, voucherRes, communityRes, ridesRes]) => {
        if (cancelled) return;
        setWallet(walletRes.wallet);
        setStats(walletRes.stats);
        setVouchers(voucherRes.vouchers);
        setChallenges(communityRes.challenges);
        setOfferedRides(ridesRes.offeredRides);
        setMyRequests(ridesRes.myRequests);

        const achRes = await getAchievements(activeUserId, {
          rides: walletRes.stats.rides,
          co2Kg: walletRes.stats.co2_kg,
          plantsCount: useEcosystemStore.getState().inventory.length,
        });
        if (!cancelled) {
          setAchievements(achRes.achievements);
          setUnlockedIds(achRes.unlockedIds);
        }

        if (isSupabaseConfigured) {
          try {
            const [pts, acts] = await Promise.all([getAvailablePoints(), getMyActivities()]);
            if (!cancelled) {
              setEcoPoints(Number(pts ?? 0));
              setActivitiesCount((acts || []).length);
            }
          } catch {
            // Non-fatal if session isn't ready
          }
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activeUserId, loadAvatar, loadEcosystem]);

  const co2ChartData = [
    { day: 'Mon', co2Kg: Number((stats.co2_kg * 0.14).toFixed(2)) },
    { day: 'Tue', co2Kg: Number((stats.co2_kg * 0.28).toFixed(2)) },
    { day: 'Wed', co2Kg: Number((stats.co2_kg * 0.45).toFixed(2)) },
    { day: 'Thu', co2Kg: Number((stats.co2_kg * 0.68).toFixed(2)) },
    { day: 'Fri', co2Kg: Number((stats.co2_kg * 0.84).toFixed(2)) },
    { day: 'Sat', co2Kg: Number(stats.co2_kg.toFixed(2)) },
  ];

  const activeUpcomingRide =
    offeredRides.find((r) => r.status === 'open' || r.status === 'full') ??
    myRequests.find((r) => r.status === 'accepted' || r.status === 'pending')?.ride ??
    null;

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      {/* Hero Banner */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-emerald-500/25 bg-gradient-to-r from-[#0b1f22] via-[#0e1b26] to-[#0a141d] p-6"
      >
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-300">
            <Sparkles className="h-3.5 w-3.5" />
            Revery Sustainable Mobility Platform
          </div>
          <h1 className="mt-2 font-display text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
            Welcome back, {activeProfile?.full_name || 'Commuter'}
          </h1>
          <p className="mt-1 text-sm text-slate-300">
            {isSupabaseConfigured
              ? 'Synced with live Supabase mobility, wallet, and ecosystem data.'
              : 'Running in Preview Mode with interactive 3D avatars, ecosystem island, and demo wallet.'}
          </p>
        </div>

        {/* Prominent Quick Actions */}
        <div className="flex flex-wrap gap-2.5">
          <Link
            to="/world"
            className="flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-400 px-4 py-2.5 text-xs font-semibold text-slate-950 transition hover:brightness-110"
          >
            <Sparkles className="h-4 w-4" />
            3D Revery World
          </Link>
          <Link
            to="/rides/find"
            className="flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-4 py-2.5 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-500/25"
          >
            <Compass className="h-4 w-4" />
            Find a Ride
          </Link>
          <Link
            to="/rides/offer"
            className="flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-2.5 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-500/20"
          >
            <PlusCircle className="h-4 w-4" />
            Offer a Ride
          </Link>
          <Link
            to="/activities"
            className="flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900/90 px-4 py-2.5 text-xs font-semibold text-slate-200 transition hover:border-emerald-400"
          >
            <Leaf className="h-4 w-4 text-emerald-400" />
            Eco Activities
          </Link>
          <Link
            to="/map"
            className="flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900/90 px-4 py-2.5 text-xs font-semibold text-slate-200 transition hover:border-teal-400"
          >
            <MapPin className="h-4 w-4 text-teal-400" />
            Explore Map
          </Link>
          <Link
            to="/ecosystem"
            className="flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900/90 px-4 py-2.5 text-xs font-semibold text-slate-200 transition hover:border-emerald-400"
          >
            <Trees className="h-4 w-4 text-emerald-400" />
            My Ecosystem
          </Link>
          <Link
            to="/rewards"
            className="flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900/90 px-4 py-2.5 text-xs font-semibold text-slate-200 transition hover:border-amber-400"
          >
            <Gift className="h-4 w-4 text-amber-400" />
            Rewards
          </Link>
        </div>
      </motion.div>

      {/* Top KPI Grid */}
      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Card>
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Eco Points / Coins</span>
            <Coins className="h-4 w-4 text-amber-400" />
          </div>
          <div className="mt-2 font-display text-2xl font-extrabold text-white">
            {loading ? '...' : isSupabaseConfigured ? ecoPoints : wallet?.balance ?? 0}
          </div>
          <div className="mt-1 text-[11px] text-amber-300">
            {isSupabaseConfigured
              ? `${activitiesCount} eco activities • ${wallet?.balance ?? 0} demo coins`
              : 'Demo rewards via Member 3'}
          </div>
        </Card>

        <Card>
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Est. CO₂ Saved</span>
            <Leaf className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="mt-2 font-display text-2xl font-extrabold text-emerald-300">
            {loading ? '...' : `${stats.co2_kg.toFixed(1)} kg`}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">Displaced solo-car model</div>
        </Card>

        <Card>
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Completed Rides</span>
            <Car className="h-4 w-4 text-teal-400" />
          </div>
          <div className="mt-2 font-display text-2xl font-extrabold text-white">
            {loading ? '...' : stats.rides}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">Shared driver &amp; rider trips</div>
        </Card>

        <Card>
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Achievements</span>
            <Award className="h-4 w-4 text-sky-400" />
          </div>
          <div className="mt-2 font-display text-2xl font-extrabold text-white">
            {unlockedIds.length} / {achievements.length || 4}
          </div>
          <div className="mt-1 text-[11px] text-sky-300">{inventory.length} flora unlocked</div>
        </Card>
      </div>

      {/* Main 3D Previews + Charts + Ride/Community Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* 3D Avatar Preview */}
        <Card className="lg:col-span-4">
          <SectionTitle
            title="Your 3D Avatar"
            subtitle="Member 2 interactive preview"
            action={
              <Link to="/avatar" className="text-xs font-semibold text-emerald-300 hover:underline">
                Customize →
              </Link>
            }
          />
          <AvatarScene3D loadout={loadout} heightClassName="h-[280px]" compact />
          <div className="mt-3 flex items-center justify-between text-xs text-slate-300">
            <span>{activeProfile?.vehicle_model || 'EV Commuter'}</span>
            <span className="capitalize text-emerald-300">{loadout.animation} pose</span>
          </div>
        </Card>

        {/* CO2 Savings Trend Chart & Active Ride Summary */}
        <div className="space-y-6 lg:col-span-4">
          <Card>
            <SectionTitle title="CO₂ Savings Trajectory" subtitle="Cumulative estimated impact (kg)" />
            <div className="h-[180px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={co2ChartData}>
                  <defs>
                    <linearGradient id="co2Grad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.5} />
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="day" stroke="#94a3b8" fontSize={11} />
                  <YAxis stroke="#94a3b8" fontSize={11} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      borderColor: '#1e293b',
                      borderRadius: '0.75rem',
                      fontSize: '12px',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="co2Kg"
                    stroke="#10b981"
                    strokeWidth={2}
                    fill="url(#co2Grad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <Card>
            <SectionTitle
              title="Active / Upcoming Ride"
              action={
                <Link to="/rides/my" className="text-xs font-semibold text-emerald-300 hover:underline">
                  My Rides →
                </Link>
              }
            />
            {activeUpcomingRide ? (
              <div className="rounded-xl border border-slate-800 bg-slate-900/75 p-3 text-xs">
                <div className="font-semibold text-white">
                  {activeUpcomingRide.pickup_label} → {activeUpcomingRide.destination_label}
                </div>
                <div className="mt-1 text-slate-400">
                  {new Date(activeUpcomingRide.departure_at).toLocaleString()} •{' '}
                  {activeUpcomingRide.available_seats}/{activeUpcomingRide.total_seats} seats open
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-400">
                No active upcoming ride scheduled. Search or offer one to start earning coins!
              </p>
            )}
          </Card>
        </div>

        {/* 3D Ecosystem Island Preview */}
        <Card className="lg:col-span-4">
          <SectionTitle
            title="Virtual Eco Island"
            subtitle={`${ecosystemItems.length} placed item(s)`}
            action={
              <Link to="/ecosystem" className="text-xs font-semibold text-emerald-300 hover:underline">
                Edit Island →
              </Link>
            }
          />
          <EcosystemIsland3D
            items={ecosystemItems}
            islandTheme={islandTheme}
            heightClassName="h-[280px]"
            compact
          />
          <p className="mt-3 text-xs text-slate-400">
            Unlock more native plants with coins or sponsor real-world planting saplings.
          </p>
        </Card>
      </div>

      {/* Bottom Row: Available Vouchers & Community Progress */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <SectionTitle
            title="Available Campus Vouchers"
            subtitle="Redeem earned Revery coins"
            action={
              <Link to="/rewards" className="text-xs font-semibold text-emerald-300 hover:underline">
                All Rewards →
              </Link>
            }
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {vouchers.slice(0, 4).map((v) => (
              <div
                key={v.id}
                className="rounded-xl border border-slate-800 bg-slate-900/70 p-3 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-white">{v.title}</span>
                  <span className="rounded-md bg-amber-500/15 px-2 py-0.5 font-semibold text-amber-300">
                    {v.coin_cost}c
                  </span>
                </div>
                <div className="mt-1 text-[11px] text-emerald-300">{v.discount_label}</div>
              </div>
            ))}
          </div>
        </Card>

        <Card>
          <SectionTitle
            title="Community Challenge Progress"
            subtitle="Weekly goals & campus missions"
            action={
              <Link to="/community" className="flex items-center gap-1 text-xs font-semibold text-emerald-300 hover:underline">
                <Users className="h-3.5 w-3.5" />
                Community →
              </Link>
            }
          />
          <div className="space-y-3">
            {challenges.map((ch) => {
              const progress = ch.user_progress ?? 0;
              const pct = Math.min(100, Math.round((progress / ch.target_value) * 100));
              return (
                <div key={ch.id} className="rounded-xl border border-slate-800 bg-slate-900/70 p-3 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-white">{ch.title}</span>
                    <span className="text-emerald-300">+{ch.reward_coins} coins</span>
                  </div>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <div className="mt-1 flex justify-between text-[11px] text-slate-400">
                    <span>
                      {progress.toFixed(1)} / {ch.target_value}
                    </span>
                    <span>{pct}%</span>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      </div>
    </div>
  );
}
