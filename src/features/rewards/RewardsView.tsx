import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Award,
  CheckCircle2,
  Coins,
  Gift,
  HeartHandshake,
  History,
  Info,
  Ticket,
} from 'lucide-react';
import { Card, SectionTitle } from '../../components/ui/Card';
import { useAuth } from '../../contexts/AuthContext';
import {
  getAvailablePoints,
  getMyRedemptions,
  getRewards as getEcoRewards,
  redeemReward as redeemEcoReward,
} from '../../lib/rewards.js';
import { useEcosystemStore } from '../ecosystem/ecosystemStore';
import { EMISSIONS_ASSUMPTIONS } from '../sustainability/co2Calculator';
import {
  getAchievements,
  getEcosystemCatalogAndInventory,
  getVouchersAndRedemptions,
  getWalletAndTransactions,
  redeemVoucher,
} from '../sustainability/sustainabilityService';
import type {
  AchievementItem,
  CoinTransaction,
  PlantingLedgerRecord,
  VoucherItem,
  VoucherRedemption,
  WalletRecord,
} from '../sustainability/types';

export function RewardsView() {
  const { activeUserId, isSupabaseConfigured } = useAuth();
  const { buySpecialPlantSimulated } = useEcosystemStore();

  const [ecoPoints, setEcoPoints] = useState<number>(0);
  const [ecoRewards, setEcoRewards] = useState<
    Array<{
      id: number | string;
      name: string;
      description?: string;
      icon?: string;
      points_required: number;
    }>
  >([]);
  const [ecoRedemptions, setEcoRedemptions] = useState<
    Array<{
      id: number | string;
      points_spent: number;
      redeemed_at: string;
      rewards?: { name?: string; icon?: string } | null;
    }>
  >([]);
  const [wallet, setWallet] = useState<WalletRecord | null>(null);
  const [transactions, setTransactions] = useState<CoinTransaction[]>([]);
  const [vouchers, setVouchers] = useState<VoucherItem[]>([]);
  const [redemptions, setRedemptions] = useState<VoucherRedemption[]>([]);
  const [achievements, setAchievements] = useState<AchievementItem[]>([]);
  const [unlockedIds, setUnlockedIds] = useState<string[]>([]);
  const [ledger, setLedger] = useState<PlantingLedgerRecord[]>([]);
  const [specialPlants, setSpecialPlants] = useState<
    Array<{
      id: string;
      name: string;
      real_price_usd: number;
      contribution_percent: number;
      description: string;
    }>
  >([]);

  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const loadAll = useCallback(async () => {
    if (!activeUserId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [walletRes, voucherRes, ecoRes] = await Promise.all([
        getWalletAndTransactions(activeUserId),
        getVouchersAndRedemptions(activeUserId),
        getEcosystemCatalogAndInventory(activeUserId),
      ]);
      setWallet(walletRes.wallet);
      setTransactions(walletRes.transactions);
      setVouchers(voucherRes.vouchers);
      setRedemptions(voucherRes.redemptions);
      setLedger(ecoRes.ledger);
      setSpecialPlants(ecoRes.catalog.filter((p) => p.is_special));

      if (isSupabaseConfigured) {
        try {
          const [pts, rwds, reds] = await Promise.all([
            getAvailablePoints(),
            getEcoRewards(),
            getMyRedemptions(),
          ]);
          setEcoPoints(Number(pts ?? 0));
          setEcoRewards(rwds || []);
          setEcoRedemptions(reds || []);
        } catch {
          // Non-fatal if user isn't logged into Supabase yet
        }
      }

      const achRes = await getAchievements(activeUserId, {
        rides: walletRes.stats.rides,
        co2Kg: walletRes.stats.co2_kg,
        plantsCount: ecoRes.inventory.length,
      });
      setAchievements(achRes.achievements);
      setUnlockedIds(achRes.unlockedIds);
    } finally {
      setLoading(false);
    }
  }, [activeUserId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleRedeem = async (voucher: VoucherItem) => {
    if (!activeUserId) return;
    setBusyId(voucher.id);
    setBanner(null);
    try {
      const red = await redeemVoucher(activeUserId, voucher.id);
      setBanner({
        type: 'success',
        text: isSupabaseConfigured
          ? `Redeemed ${voucher.title}! Code: ${red.redemption_code}`
          : `Preview redemption recorded for ${voucher.title}. Demo code: ${red.redemption_code}`,
      });
      await loadAll();
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Voucher redemption failed.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleRedeemEcoReward = async (reward: {
    id: number | string;
    name: string;
    points_required: number;
  }) => {
    if (ecoPoints < reward.points_required) {
      setBanner({ type: 'error', text: 'Not enough Eco Points for this reward.' });
      return;
    }
    setBusyId(`eco-${reward.id}`);
    setBanner(null);
    try {
      await redeemEcoReward(reward.id);
      setBanner({ type: 'success', text: `${reward.name} redeemed with Eco Points!` });
      await loadAll();
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Eco reward redemption failed.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleSponsorPlant = async (plantId: string, name: string) => {
    if (!activeUserId) return;
    setBusyId(plantId);
    setBanner(null);
    try {
      const rec = await buySpecialPlantSimulated(activeUserId, plantId);
      setBanner({
        type: 'success',
        text: `Simulated contribution recorded for ${name}: $${rec.funds_allocated_usd.toFixed(
          2
        )} (${rec.contribution_percent}%) allocated to reforestation ledger.`,
      });
      await loadAll();
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Simulated purchase failed.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const totalContributionsUsd = ledger.reduce((acc, l) => acc + Number(l.contribution_received_usd), 0);

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs font-semibold text-amber-300">
            <Gift className="h-3.5 w-3.5" />
            Member 3 &amp; 4 • Rewards &amp; Planting Ledger
          </span>
          <h1 className="mt-2 font-display text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
            Revery Wallet, Vouchers &amp; Contributions
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Demo coins are owned exclusively by Member 3&apos;s duplicate-safe reward ledger. Redeem campus vouchers or inspect simulated reforestation records.
          </p>
        </div>

        <div className="revery-card flex items-center gap-4 rounded-2xl px-4 py-3">
          <Coins className="h-7 w-7 text-amber-400" />
          <div>
            <div className="text-[11px] uppercase tracking-wider text-slate-400">Available Balance</div>
            <div className="font-display text-2xl font-extrabold text-white">
              {loading ? '...' : wallet?.balance ?? 0}{' '}
              <span className="text-xs font-medium text-amber-300">
                {isSupabaseConfigured ? 'Revery Coins' : 'Preview RC'}
              </span>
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

      {!isSupabaseConfigured && (
        <div className="mb-5 flex items-start gap-2 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-amber-100">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
          <span>
            Preview catalogue only: partner names, offers, balances, and codes below are demonstration data stored locally and are not real commercial offers.
          </span>
        </div>
      )}

      {/* CO2 Assumptions Transparency */}
      <Card className="mb-6 border-teal-500/25">
        <div className="flex items-start gap-2.5 text-xs text-slate-300">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-teal-400" />
          <div>
            <strong className="text-white">Disclosed CO₂ &amp; Reward Assumptions:</strong>{' '}
            Savings compare each shared passenger-km against a solo car baseline of{' '}
            <strong>{EMISSIONS_ASSUMPTIONS.baselineSoloCarKgPerKm * 1000} g CO₂/km</strong>{' '}
            (EV shared displacement factor:{' '}
            <strong>{EMISSIONS_ASSUMPTIONS.displacedSavingsPerPassengerKm.ev * 1000} g/km</strong>;
            Hybrid: <strong>{EMISSIONS_ASSUMPTIONS.displacedSavingsPerPassengerKm.hybrid * 1000} g/km</strong>;
            Petrol: <strong>{EMISSIONS_ASSUMPTIONS.displacedSavingsPerPassengerKm.petrol * 1000} g/km</strong>).
          </div>
        </div>
      </Card>

      {/* Live Supabase Eco Points Rewards (user_activities / rewards / reward_redemptions) */}
      {isSupabaseConfigured && (
        <Card className="mb-6 border-emerald-500/25">
          <SectionTitle
            title="Eco Points Rewards (Supabase Sustainability)"
            subtitle={`Available Eco Points from Eco Activities: ${ecoPoints} pts`}
            action={<Gift className="h-4 w-4 text-emerald-400" />}
          />
          {ecoRewards.length === 0 ? (
            <p className="text-xs text-slate-400">
              No active rewards found in the Supabase rewards table yet. Run migration 003 or add rows to public.rewards.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {ecoRewards.map((rw) => {
                const unlocked = ecoPoints >= rw.points_required;
                return (
                  <div
                    key={rw.id}
                    className="flex flex-col justify-between rounded-xl border border-slate-800 bg-slate-900/75 p-3.5 text-xs"
                  >
                    <div>
                      <div className="text-2xl">{rw.icon || '🏅'}</div>
                      <div className="mt-2 font-semibold text-white">{rw.name}</div>
                      {rw.description && (
                        <p className="mt-1 text-[11px] text-slate-400">{rw.description}</p>
                      )}
                    </div>
                    <div className="mt-3 pt-2 border-t border-slate-800 flex items-center justify-between gap-2">
                      <span className="font-semibold text-emerald-300">{rw.points_required} pts</span>
                      <button
                        type="button"
                        disabled={!unlocked || busyId === `eco-${rw.id}`}
                        onClick={() => handleRedeemEcoReward(rw)}
                        className="rounded-lg bg-emerald-500 px-3 py-1.5 font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-45"
                      >
                        {busyId === `eco-${rw.id}` ? 'Redeeming...' : unlocked ? 'Redeem' : 'Locked'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {ecoRedemptions.length > 0 && (
            <div className="mt-4 border-t border-slate-800 pt-3">
              <div className="mb-2 text-xs font-semibold text-white">Eco Reward Redemption History</div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {ecoRedemptions.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900/60 px-3 py-2 text-xs"
                  >
                    <span className="text-slate-200">
                      {item.rewards?.icon || '🎁'} {item.rewards?.name || 'Redeemed Reward'}
                    </span>
                    <span className="font-mono text-amber-300">-{item.points_spent} pts</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </Card>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Voucher Catalogue & Redemptions */}
        <div className="space-y-6 lg:col-span-6">
          <Card>
            <SectionTitle
              title="Voucher Catalogue"
              subtitle={isSupabaseConfigured ? 'Atomic Revery Coin redemption via Supabase' : 'Demonstration offers for preview testing'}
              action={<Ticket className="h-4 w-4 text-emerald-400" />}
            />
            <p className="mb-3 text-[11px] leading-relaxed text-slate-400">
              Offer expiry, minimum purchase, maximum discount, terms, eligibility, and redemption instructions are shown only when supplied by backend voucher records. They are not currently part of the voucher API contract and are not inferred.
            </p>
            <div className="space-y-3">
              {vouchers.map((v) => {
                const canAfford = (wallet?.balance ?? 0) >= v.coin_cost;
                return (
                  <div
                    key={v.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900/75 p-3.5 text-xs"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-white">{v.title}</span>
                        <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-300">
                          {isSupabaseConfigured ? v.partner : `${v.partner} · Demo`}
                        </span>
                      </div>
                      <div className="mt-0.5 font-medium text-emerald-300">{v.discount_label}</div>
                      <p className="mt-0.5 text-[11px] text-slate-400">{v.description}</p>
                    </div>
                    <button
                      type="button"
                      disabled={!canAfford || busyId === v.id}
                      onClick={() => handleRedeem(v)}
                      className="rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      {busyId === v.id ? 'Redeeming...' : `Redeem (${v.coin_cost}c)`}
                    </button>
                  </div>
                );
              })}
            </div>

            {redemptions.length > 0 && (
              <div className="mt-5 border-t border-slate-800 pt-4">
                <div className="mb-2 text-xs font-semibold text-white">Your Voucher Codes</div>
                <div className="space-y-2">
                  {redemptions.map((r) => (
                    <div
                      key={r.id}
                      className="flex items-center justify-between rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-3 py-2 text-xs"
                    >
                      <span className="font-medium text-emerald-100">
                        {r.voucher_title || r.voucher_id}
                      </span>
                      <span className="font-mono font-bold text-emerald-300">
                        {r.redemption_code}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </Card>

          {/* Achievements */}
          <Card>
            <SectionTitle
              title={`Achievements (${unlockedIds.length}/${achievements.length})`}
              action={<Award className="h-4 w-4 text-sky-400" />}
            />
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {achievements.map((ach) => {
                const unlocked = unlockedIds.includes(ach.id);
                return (
                  <div
                    key={ach.id}
                    className={`rounded-xl border p-3 text-xs ${
                      unlocked
                        ? 'border-emerald-500/40 bg-emerald-500/10'
                        : 'border-slate-800 bg-slate-900/60 opacity-70'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-white">{ach.title}</span>
                      <span className="text-[11px] font-semibold text-amber-300">
                        +{ach.coin_bonus}c
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-slate-400">{ach.description}</p>
                    <div className="mt-1.5 text-[10px] font-semibold uppercase tracking-wider text-emerald-300">
                      {unlocked ? 'Unlocked ✓' : `Goal: ${ach.threshold} ${ach.metric}`}
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>
        </div>

        {/* Right: Transaction History & Special Planting Contributions */}
        <div className="space-y-6 lg:col-span-6">
          <Card>
            <SectionTitle
              title="Coin Transaction History"
              subtitle={`Earned: ${wallet?.lifetime_earned ?? 0}c • Spent: ${wallet?.lifetime_spent ?? 0}c`}
              action={<History className="h-4 w-4 text-teal-400" />}
            />
            <div className="max-h-[280px] space-y-2 overflow-y-auto pr-1">
              {transactions.length === 0 ? (
                <p className="text-xs text-slate-400">No transactions yet.</p>
              ) : (
                transactions.map((tx) => (
                  <div
                    key={tx.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-900/75 px-3 py-2.5 text-xs"
                  >
                    <div>
                      <div className="font-medium text-white">{tx.description}</div>
                      <div className="text-[10px] text-slate-400">
                        {tx.tx_type.replace('_', ' ')} • {new Date(tx.created_at).toLocaleString()}
                      </div>
                    </div>
                    <span
                      className={`font-mono font-bold ${
                        tx.amount >= 0 ? 'text-emerald-300' : 'text-amber-300'
                      }`}
                    >
                      {tx.amount >= 0 ? `+${tx.amount}` : tx.amount}c
                    </span>
                  </div>
                ))
              )}
            </div>
          </Card>

          <Card className="border-emerald-500/25">
            <SectionTitle
              title="Special Plant Contributions & Simulated Planting Fund"
              subtitle={`Total Simulated Allocations: $${totalContributionsUsd.toFixed(2)}`}
              action={<HeartHandshake className="h-4 w-4 text-emerald-400" />}
            />
            <div className="mb-3 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-100">
              Hackathon Simulation Notice: Payments and real-world planting confirmations shown below are simulated records stored in Member 3&apos;s ledger.
            </div>

            <div className="mb-4 grid grid-cols-1 gap-2 sm:grid-cols-3">
              {specialPlants.map((sp) => (
                <button
                  key={sp.id}
                  type="button"
                  disabled={busyId === sp.id}
                  onClick={() => handleSponsorPlant(sp.id, sp.name)}
                  className="rounded-xl border border-emerald-500/30 bg-emerald-950/30 p-3 text-left text-xs transition hover:border-emerald-400 disabled:opacity-50"
                >
                  <div className="font-semibold text-white">{sp.name}</div>
                  <div className="mt-1 text-emerald-300">
                    ${sp.real_price_usd} • {sp.contribution_percent}% planted
                  </div>
                </button>
              ))}
            </div>

            <div className="max-h-[220px] space-y-2 overflow-y-auto pr-1">
              {ledger.map((rec) => (
                <div
                  key={rec.id}
                  className="rounded-xl border border-slate-800 bg-slate-900/75 p-3 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-white">{rec.plant_name}</span>
                    <span className="rounded bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                      {rec.status === 'planted_simulated' ? 'Planted (Simulated)' : 'Allocated'}
                    </span>
                  </div>
                  <div className="mt-1 text-[11px] text-slate-300">
                    Contribution received: <strong>${Number(rec.contribution_received_usd).toFixed(2)}</strong> •
                    Allocated: <strong>${Number(rec.funds_allocated_usd).toFixed(2)}</strong>
                  </div>
                  <div className="mt-0.5 text-[10px] text-slate-400">{rec.verified_note}</div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
