import { isSupabaseConfigured, supabase } from '../../lib/supabase';
import { getLeaderboard as getLiveLeaderboard } from '../../lib/rewards.js';
import { calculateEstimatedCo2AndCoins } from './co2Calculator';
import {
  DEFAULT_ACHIEVEMENTS,
  DEFAULT_CHALLENGES,
  DEFAULT_PLANT_CATALOG,
  SAMPLE_DIRECTORY_USERS,
  SAMPLE_LEADERBOARD,
  SAMPLE_PLANTING_LEDGER,
} from './seedCatalog';
import type {
  AchievementItem,
  CoinTransaction,
  CommunityChallenge,
  EcosystemInventoryItem,
  FriendshipRecord,
  LeaderboardEntry,
  PlacedEcosystemItem,
  PlantCatalogItem,
  PlantingLedgerRecord,
  UserAchievement,
  VehicleType,
  VoucherItem,
  VoucherRedemption,
  WalletRecord,
} from './types';

export interface AvatarLoadout {
  gender: 'female' | 'male';
  skin_tone: string;
  hairstyle: string;
  hair_color: string;
  outfit: string;
  outfit_color: string;
  shoes: string;
  accessory: string;
  animation: string;
}

export const DEFAULT_AVATAR_LOADOUT: AvatarLoadout = {
  gender: 'female',
  skin_tone: '#e0ac69',
  hairstyle: 'wavy_bob',
  hair_color: '#1f2937',
  outfit: 'eco_hoodie',
  outfit_color: '#10b981',
  shoes: 'canvas_sneakers',
  accessory: 'eco_backpack',
  animation: 'idle',
};

const PREVIEW_SUSTAINABILITY_KEY = 'revery_member3_preview_v1';

export interface PreviewSustainabilityState {
  wallets: Record<string, WalletRecord>;
  transactions: CoinTransaction[];
  redemptions: VoucherRedemption[];
  userAchievements: UserAchievement[];
  friendships: FriendshipRecord[];
  avatarLoadouts: Record<string, AvatarLoadout>;
  inventory: EcosystemInventoryItem[];
  placements: Record<string, { island_theme: string; items: PlacedEcosystemItem[] }>;
  plantingLedger: PlantingLedgerRecord[];
  claimedChallenges: Record<string, string[]>;
  userStats: Record<string, { co2_kg: number; rides: number }>;
}

function defaultStarterPlacements(userId: string): PlacedEcosystemItem[] {
  return [
    {
      instanceId: `starter-neem-${userId}`,
      plantId: 'pl-neem',
      modelKey: 'tree_neem',
      name: 'Neem Shade Tree',
      x: -2.2,
      z: -1.4,
      rotationY: 0.4,
      scale: 1,
    },
  ];
}

function createInitialState(): PreviewSustainabilityState {
  const userStats: Record<string, { co2_kg: number; rides: number }> = {};
  const wallets: Record<string, WalletRecord> = {};
  const transactions: CoinTransaction[] = [];
  const inventory: EcosystemInventoryItem[] = [];
  const placements: Record<string, { island_theme: string; items: PlacedEcosystemItem[] }> = {};

  for (const u of SAMPLE_DIRECTORY_USERS) {
    userStats[u.id] = { co2_kg: u.total_co2_saved_kg, rides: u.completed_rides_count };
    wallets[u.id] = {
      user_id: u.id,
      balance: 180,
      lifetime_earned: 180,
      lifetime_spent: 0,
      updated_at: new Date().toISOString(),
    };
    transactions.push({
      id: `tx-welcome-${u.id}`,
      user_id: u.id,
      amount: 180,
      tx_type: 'welcome_bonus',
      reference_type: 'profile',
      reference_id: u.id,
      description: 'Starter Revery demo coins (Preview Mode)',
      created_at: new Date(Date.now() - 86400 * 1000).toISOString(),
    });
    inventory.push({
      id: `inv-neem-${u.id}`,
      user_id: u.id,
      plant_id: 'pl-neem',
      unlocked_via: 'starter',
      quantity: 1,
      unlocked_at: new Date().toISOString(),
    });
    placements[u.id] = {
      island_theme: 'emerald_terrace',
      items: defaultStarterPlacements(u.id),
    };
  }

  return {
    wallets,
    transactions,
    redemptions: [],
    userAchievements: [
      { user_id: 'demo-student-1', achievement_id: 'ach-first-ride', unlocked_at: new Date().toISOString() },
      { user_id: 'demo-student-2', achievement_id: 'ach-first-ride', unlocked_at: new Date().toISOString() },
    ],
    friendships: [
      {
        id: 'fr-sample-1',
        requester_id: 'demo-student-1',
        addressee_id: 'demo-driver-3',
        status: 'accepted',
        created_at: new Date(Date.now() - 172800 * 1000).toISOString(),
      },
      {
        id: 'fr-sample-2',
        requester_id: 'demo-student-2',
        addressee_id: 'demo-student-1',
        status: 'pending',
        created_at: new Date(Date.now() - 3600 * 1000).toISOString(),
      },
    ],
    avatarLoadouts: {},
    inventory,
    placements,
    plantingLedger: [...SAMPLE_PLANTING_LEDGER],
    claimedChallenges: {},
    userStats,
  };
}

function loadPreviewState(): PreviewSustainabilityState {
  try {
    const raw = localStorage.getItem(PREVIEW_SUSTAINABILITY_KEY);
    if (!raw) return createInitialState();
    return JSON.parse(raw) as PreviewSustainabilityState;
  } catch {
    return createInitialState();
  }
}

function savePreviewState(state: PreviewSustainabilityState) {
  try {
    localStorage.setItem(PREVIEW_SUSTAINABILITY_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage limits in headless test environments
  }
}

function ensureUserRecords(state: PreviewSustainabilityState, userId: string): PreviewSustainabilityState {
  if (!state.wallets[userId]) {
    state.wallets[userId] = {
      user_id: userId,
      balance: 180,
      lifetime_earned: 180,
      lifetime_spent: 0,
      updated_at: new Date().toISOString(),
    };
    state.transactions.unshift({
      id: `tx-welcome-${userId}`,
      user_id: userId,
      amount: 180,
      tx_type: 'welcome_bonus',
      reference_type: 'profile',
      reference_id: userId,
      description: 'Starter Revery demo coins',
      created_at: new Date().toISOString(),
    });
  }
  if (!state.inventory.some((i) => i.user_id === userId && i.plant_id === 'pl-neem')) {
    state.inventory.push({
      id: `inv-neem-${userId}`,
      user_id: userId,
      plant_id: 'pl-neem',
      unlocked_via: 'starter',
      quantity: 1,
      unlocked_at: new Date().toISOString(),
    });
  }
  if (!state.placements[userId]) {
    state.placements[userId] = {
      island_theme: 'emerald_terrace',
      items: defaultStarterPlacements(userId),
    };
  }
  if (!state.userStats[userId]) {
    state.userStats[userId] = { co2_kg: 0, rides: 0 };
  }
  return state;
}

/**
 * Pure duplicate-safe reward application helper (also unit tested directly).
 */
export function applyPreviewRideReward(
  state: PreviewSustainabilityState,
  params: {
    rideId: string;
    driverId: string;
    passengerIds: string[];
    distanceMeters: number | null | undefined;
    vehicleType?: VehicleType;
    passengerCount: number;
  }
): {
  nextState: PreviewSustainabilityState;
  co2SavedKg: number;
  driverCoinsAwarded: number;
  duplicatePrevented: boolean;
} {
  ensureUserRecords(state, params.driverId);

  const alreadyAwarded = state.transactions.some(
    (t) =>
      t.user_id === params.driverId &&
      t.tx_type === 'ride_reward' &&
      t.reference_type === 'ride' &&
      t.reference_id === params.rideId
  );

  const calc = calculateEstimatedCo2AndCoins({
    distanceMeters: params.distanceMeters,
    vehicleType: params.vehicleType ?? 'ev',
    passengerCount: Math.max(1, params.passengerCount),
    routeEfficiencyBonus: true,
  });

  if (alreadyAwarded) {
    return {
      nextState: state,
      co2SavedKg: calc.co2SavedKg,
      driverCoinsAwarded: 0,
      duplicatePrevented: true,
    };
  }

  const now = new Date().toISOString();
  state.wallets[params.driverId].balance += calc.driverDemoCoins;
  state.wallets[params.driverId].lifetime_earned += calc.driverDemoCoins;
  state.wallets[params.driverId].updated_at = now;

  state.transactions.unshift({
    id: `tx-ride-${params.rideId}-${params.driverId}`,
    user_id: params.driverId,
    amount: calc.driverDemoCoins,
    tx_type: 'ride_reward',
    reference_type: 'ride',
    reference_id: params.rideId,
    description: `Completed shared ride (${calc.distanceKm} km, ${calc.co2SavedKg} kg CO₂ saved)`,
    metadata: { co2_saved_kg: calc.co2SavedKg },
    created_at: now,
  });

  state.userStats[params.driverId].co2_kg = Number(
    (state.userStats[params.driverId].co2_kg + calc.co2SavedKg).toFixed(3)
  );
  state.userStats[params.driverId].rides += 1;

  const uniquePax = [...new Set(params.passengerIds)].filter((id) => id !== params.driverId);
  const perPaxCo2 = Number((calc.co2SavedKg / Math.max(1, uniquePax.length)).toFixed(3));

  for (const paxId of uniquePax) {
    ensureUserRecords(state, paxId);
    const paxDup = state.transactions.some(
      (t) =>
        t.user_id === paxId &&
        t.tx_type === 'shared_bonus' &&
        t.reference_type === 'ride' &&
        t.reference_id === params.rideId
    );
    if (!paxDup) {
      state.wallets[paxId].balance += calc.passengerDemoCoins;
      state.wallets[paxId].lifetime_earned += calc.passengerDemoCoins;
      state.wallets[paxId].updated_at = now;
      state.transactions.unshift({
        id: `tx-pax-${params.rideId}-${paxId}`,
        user_id: paxId,
        amount: calc.passengerDemoCoins,
        tx_type: 'shared_bonus',
        reference_type: 'ride',
        reference_id: params.rideId,
        description: `Shared ride passenger bonus (${perPaxCo2} kg CO₂ saved)`,
        metadata: { co2_saved_kg: perPaxCo2 },
        created_at: now,
      });
      state.userStats[paxId].co2_kg = Number((state.userStats[paxId].co2_kg + perPaxCo2).toFixed(3));
      state.userStats[paxId].rides += 1;
    }
  }

  return {
    nextState: state,
    co2SavedKg: calc.co2SavedKg,
    driverCoinsAwarded: calc.driverDemoCoins,
    duplicatePrevented: false,
  };
}

// ============================================================================
// Public Member 3 Sustainability, Wallet & Catalog API
// ============================================================================

function isSchemaMissingError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (
    error.code === 'PGRST205' ||
    error.code === 'PGRST202' ||
    error.code === '42703' ||
    Boolean(error.message?.includes('Could not find the'))
  );
}

export async function getWalletAndTransactions(userId: string): Promise<{
  wallet: WalletRecord;
  transactions: CoinTransaction[];
  stats: { co2_kg: number; rides: number };
}> {
  if (!isSupabaseConfigured || !supabase) {
    const state = ensureUserRecords(loadPreviewState(), userId);
    savePreviewState(state);
    return {
      wallet: state.wallets[userId],
      transactions: state.transactions.filter((t) => t.user_id === userId),
      stats: state.userStats[userId],
    };
  }

  const [{ data: walletRow, error: wErr }, { data: txRows }, { data: profileRow }] =
    await Promise.all([
      supabase.from('wallets').select('*').eq('user_id', userId).maybeSingle(),
      supabase
        .from('coin_transactions')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(50),
      supabase.from('profiles').select('*').eq('id', userId).maybeSingle(),
    ]);

  if (isSchemaMissingError(wErr)) {
    const state = ensureUserRecords(loadPreviewState(), userId);
    savePreviewState(state);
    return {
      wallet: state.wallets[userId],
      transactions: state.transactions.filter((t) => t.user_id === userId),
      stats: {
        co2_kg: Number(
          (profileRow as Record<string, unknown> | null)?.total_co2_saved_kg ??
            state.userStats[userId].co2_kg
        ),
        rides: Number(
          (profileRow as Record<string, unknown> | null)?.completed_rides_count ??
            state.userStats[userId].rides
        ),
      },
    };
  }

  const wallet: WalletRecord = (walletRow as WalletRecord | null) ?? {
    user_id: userId,
    balance: 0,
    lifetime_earned: 0,
    lifetime_spent: 0,
    updated_at: new Date().toISOString(),
  };

  return {
    wallet,
    transactions: (txRows ?? []) as CoinTransaction[],
    stats: {
      co2_kg: Number((profileRow as Record<string, unknown> | null)?.total_co2_saved_kg ?? 0),
      rides: Number((profileRow as Record<string, unknown> | null)?.completed_rides_count ?? 0),
    },
  };
}

export async function awardRideCompletionRewards(params: {
  rideId: string;
  driverId: string;
  passengerIds: string[];
  distanceMeters: number | null | undefined;
  vehicleType?: VehicleType;
  passengerCount: number;
}): Promise<{ co2SavedKg: number; driverCoinsAwarded: number; duplicatePrevented: boolean }> {
  if (!isSupabaseConfigured || !supabase) {
    const state = loadPreviewState();
    const res = applyPreviewRideReward(state, params);
    savePreviewState(res.nextState);
    return {
      co2SavedKg: res.co2SavedKg,
      driverCoinsAwarded: res.driverCoinsAwarded,
      duplicatePrevented: res.duplicatePrevented,
    };
  }

  const { data, error } = await supabase.rpc('award_ride_completion', {
    p_ride_id: params.rideId,
  });
  if (error) throw new Error(error.message);
  const payload = data as {
    co2_saved_kg: number;
    driver_coins_awarded: number;
    duplicate_prevented: boolean;
  };
  return {
    co2SavedKg: Number(payload.co2_saved_kg ?? 0),
    driverCoinsAwarded: Number(payload.driver_coins_awarded ?? 0),
    duplicatePrevented: Boolean(payload.duplicate_prevented),
  };
}

export async function getVouchersAndRedemptions(userId: string): Promise<{
  vouchers: VoucherItem[];
  redemptions: VoucherRedemption[];
}> {
  if (!isSupabaseConfigured || !supabase) {
    // Never present locally invented partner offers or generated codes as commercial vouchers.
    return { vouchers: [], redemptions: [] };
  }

  const [{ data: vouchers }, { data: redemptions }] = await Promise.all([
    supabase.from('vouchers').select('*').eq('active', true).eq('redemption_enabled', true).order('coin_cost', { ascending: true }),
    supabase
      .from('voucher_redemptions')
      .select('*, vouchers(title,active,redemption_enabled)')
      .eq('user_id', userId)
      .order('redeemed_at', { ascending: false }),
  ]);

  return {
    vouchers: (vouchers ?? []) as VoucherItem[],
    redemptions: ((redemptions ?? []) as Array<VoucherRedemption & { vouchers?: { title?: string; active?: boolean; redemption_enabled?: boolean } }>).filter((r) => r.vouchers?.active === true && r.vouchers?.redemption_enabled === true).map(
      (r) => ({ ...r, voucher_title: r.vouchers?.title })
    ),
  };
}

export async function redeemVoucher(_userId: string, voucherId: string): Promise<VoucherRedemption> {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Commercial voucher redemption is not connected yet. No coins were deducted and no voucher code was created.');
  }

  const { data, error } = await supabase.rpc('redeem_voucher', { p_voucher_id: voucherId });
  if (!error) return data as VoucherRedemption;
  if (isSchemaMissingError(error)) {
    throw new Error(
      'Voucher redemption is unavailable because the redeem_voucher backend RPC is not deployed. No coins were deducted.'
    );
  }
  throw new Error(error.message);
}

export async function getAchievements(
  userId: string,
  metrics: { rides: number; co2Kg: number; plantsCount: number }
): Promise<{ achievements: AchievementItem[]; unlockedIds: string[] }> {
  if (!isSupabaseConfigured || !supabase) {
    const state = ensureUserRecords(loadPreviewState(), userId);
    const unlockedSet = new Set(
      state.userAchievements.filter((ua) => ua.user_id === userId).map((ua) => ua.achievement_id)
    );

    for (const ach of DEFAULT_ACHIEVEMENTS) {
      const value =
        ach.metric === 'rides'
          ? metrics.rides
          : ach.metric === 'co2_kg'
            ? metrics.co2Kg
            : ach.metric === 'plants'
              ? metrics.plantsCount
              : 0;
      if (value >= ach.threshold && !unlockedSet.has(ach.id)) {
        unlockedSet.add(ach.id);
        state.userAchievements.push({
          user_id: userId,
          achievement_id: ach.id,
          unlocked_at: new Date().toISOString(),
        });
      }
    }
    savePreviewState(state);
    return { achievements: DEFAULT_ACHIEVEMENTS, unlockedIds: [...unlockedSet] };
  }

  const [{ data: achs }, { data: unlocked }] = await Promise.all([
    supabase.from('achievements').select('*'),
    supabase.from('user_achievements').select('achievement_id').eq('user_id', userId),
  ]);

  return {
    achievements: (achs && achs.length > 0 ? achs : DEFAULT_ACHIEVEMENTS) as AchievementItem[],
    unlockedIds: (unlocked ?? []).map((u: { achievement_id: string }) => u.achievement_id),
  };
}

export async function getAvatarLoadout(userId: string): Promise<AvatarLoadout> {
  if (!isSupabaseConfigured || !supabase) {
    const state = loadPreviewState();
    return state.avatarLoadouts[userId] ?? DEFAULT_AVATAR_LOADOUT;
  }

  const { data, error } = await supabase
    .from('avatar_loadouts')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle();

  if (error && isSchemaMissingError(error)) {
    const state = loadPreviewState();
    return state.avatarLoadouts[userId] ?? DEFAULT_AVATAR_LOADOUT;
  }
  if (!data) return DEFAULT_AVATAR_LOADOUT;
  return data as AvatarLoadout;
}

export async function saveAvatarLoadout(userId: string, loadout: AvatarLoadout): Promise<void> {
  if (!isSupabaseConfigured || !supabase) {
    const state = loadPreviewState();
    state.avatarLoadouts[userId] = loadout;
    savePreviewState(state);
    return;
  }

  const { error } = await supabase.from('avatar_loadouts').upsert({
    user_id: userId,
    ...loadout,
    updated_at: new Date().toISOString(),
  });
  if (error) {
    if (isSchemaMissingError(error)) {
      const state = loadPreviewState();
      state.avatarLoadouts[userId] = loadout;
      savePreviewState(state);
      return;
    }
    throw new Error(error.message);
  }
}

export async function getEcosystemCatalogAndInventory(userId: string): Promise<{
  catalog: PlantCatalogItem[];
  inventory: EcosystemInventoryItem[];
  placements: { island_theme: string; items: PlacedEcosystemItem[] };
  ledger: PlantingLedgerRecord[];
}> {
  if (!isSupabaseConfigured || !supabase) {
    const state = ensureUserRecords(loadPreviewState(), userId);
    savePreviewState(state);
    return {
      catalog: DEFAULT_PLANT_CATALOG,
      inventory: state.inventory.filter((i) => i.user_id === userId),
      placements: state.placements[userId],
      ledger: state.plantingLedger,
    };
  }

  const [
    { data: catalog, error: catErr },
    { data: inventory },
    { data: placements },
    { data: ledger },
  ] = await Promise.all([
    supabase.from('plant_catalog').select('*').eq('active', true),
    supabase.from('ecosystem_inventory').select('*').eq('user_id', userId),
    supabase.from('ecosystem_placements').select('*').eq('user_id', userId).maybeSingle(),
    supabase
      .from('planting_fund_ledger')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(20),
  ]);

  if (isSchemaMissingError(catErr)) {
    const state = ensureUserRecords(loadPreviewState(), userId);
    savePreviewState(state);
    return {
      catalog: DEFAULT_PLANT_CATALOG,
      inventory: state.inventory.filter((i) => i.user_id === userId),
      placements: state.placements[userId],
      ledger: state.plantingLedger,
    };
  }

  return {
    catalog: (catalog && catalog.length > 0 ? catalog : DEFAULT_PLANT_CATALOG) as PlantCatalogItem[],
    inventory: (inventory ?? []) as EcosystemInventoryItem[],
    placements: (placements as { island_theme: string; items: PlacedEcosystemItem[] } | null) ?? {
      island_theme: 'emerald_terrace',
      items: defaultStarterPlacements(userId),
    },
    ledger: (ledger ?? []) as PlantingLedgerRecord[],
  };
}

export async function unlockEcosystemPlant(
  userId: string,
  plantId: string
): Promise<EcosystemInventoryItem> {
  if (!isSupabaseConfigured || !supabase) {
    const state = ensureUserRecords(loadPreviewState(), userId);
    const plant = DEFAULT_PLANT_CATALOG.find((p) => p.id === plantId && !p.is_special);
    if (!plant) throw new Error('Coin-unlockable plant not found.');
    if (state.inventory.some((i) => i.user_id === userId && i.plant_id === plantId)) {
      throw new Error('You already unlocked this item.');
    }
    const wallet = state.wallets[userId];
    if (wallet.balance < plant.coin_cost) {
      throw new Error(`Need ${plant.coin_cost} Revery coins (balance: ${wallet.balance}).`);
    }
    const now = new Date().toISOString();
    if (plant.coin_cost > 0) {
      wallet.balance -= plant.coin_cost;
      wallet.lifetime_spent += plant.coin_cost;
      wallet.updated_at = now;
      state.transactions.unshift({
        id: `tx-plant-${Date.now()}`,
        user_id: userId,
        amount: -plant.coin_cost,
        tx_type: 'plant_unlock',
        reference_type: 'plant_catalog',
        reference_id: plantId,
        description: `Unlocked ${plant.name} for 3D Island`,
        created_at: now,
      });
    }
    const item: EcosystemInventoryItem = {
      id: `inv-${Date.now()}`,
      user_id: userId,
      plant_id: plantId,
      unlocked_via: plant.coin_cost === 0 ? 'starter' : 'coins',
      quantity: 1,
      unlocked_at: now,
    };
    state.inventory.push(item);
    savePreviewState(state);
    return item;
  }

  const { data, error } = await supabase.rpc('unlock_ecosystem_plant', { p_plant_id: plantId });
  if (!error) return data as EcosystemInventoryItem;
  if (isSchemaMissingError(error)) {
    throw new Error(
      'Plant unlocking is unavailable because the unlock_ecosystem_plant backend RPC is not deployed. No coins were deducted.'
    );
  }
  throw new Error(error.message);
}

export async function purchaseSpecialPlantSimulated(
  userId: string,
  plantId: string
): Promise<PlantingLedgerRecord> {
  if (!isSupabaseConfigured || !supabase) {
    const state = ensureUserRecords(loadPreviewState(), userId);
    const plant = DEFAULT_PLANT_CATALOG.find((p) => p.id === plantId && p.is_special);
    if (!plant) throw new Error('Special contribution plant not found.');

    const contribUsd = Number(((plant.real_price_usd * plant.contribution_percent) / 100).toFixed(2));
    const ref = `SIM-PAY-${Math.random().toString(36).slice(2, 9).toUpperCase()}`;
    const existing = state.inventory.find((i) => i.user_id === userId && i.plant_id === plantId);
    if (existing) {
      existing.quantity += 1;
    } else {
      state.inventory.push({
        id: `inv-sp-${Date.now()}`,
        user_id: userId,
        plant_id: plantId,
        unlocked_via: 'simulated_purchase',
        quantity: 1,
        unlocked_at: new Date().toISOString(),
      });
    }

    const record: PlantingLedgerRecord = {
      id: `ledger-${Date.now()}`,
      user_id: userId,
      plant_name: plant.name,
      payment_amount_usd: plant.real_price_usd,
      contribution_percent: plant.contribution_percent,
      contribution_received_usd: contribUsd,
      funds_allocated_usd: contribUsd,
      planting_partner: 'Revery Campus & Urban Reforestation Collective (Simulated)',
      region: 'Bengaluru Urban Ecological Corridor',
      status: 'planted_simulated',
      verified_note: `Hackathon simulated payment & planting verification record (${ref})`,
      payment_mode: 'simulated',
      created_at: new Date().toISOString(),
    };
    state.plantingLedger.unshift(record);
    savePreviewState(state);
    return record;
  }

  const { data, error } = await supabase.rpc('purchase_special_plant_simulated', {
    p_plant_id: plantId,
  });
  if (!error) return data as PlantingLedgerRecord;
  if (!isSchemaMissingError(error)) throw new Error(error.message);

  const state = ensureUserRecords(loadPreviewState(), userId);
  const plant = DEFAULT_PLANT_CATALOG.find((p) => p.id === plantId && p.is_special);
  if (!plant) throw new Error('Special plant not found.');
  const contribUsd = Number(((plant.real_price_usd * plant.contribution_percent) / 100).toFixed(2));
  const record: PlantingLedgerRecord = {
    id: `ledger-${Date.now()}`,
    user_id: userId,
    plant_name: plant.name,
    payment_amount_usd: plant.real_price_usd,
    contribution_percent: plant.contribution_percent,
    contribution_received_usd: contribUsd,
    funds_allocated_usd: contribUsd,
    planting_partner: 'Revery Campus & Urban Reforestation Collective (Simulated)',
    region: 'Bengaluru Urban Ecological Corridor',
    status: 'planted_simulated',
    verified_note: 'Hackathon simulated payment & planting record',
    payment_mode: 'simulated',
    created_at: new Date().toISOString(),
  };
  state.plantingLedger.unshift(record);
  savePreviewState(state);
  return record;
}

export async function saveEcosystemPlacements(
  userId: string,
  islandTheme: string,
  items: PlacedEcosystemItem[]
): Promise<void> {
  if (!isSupabaseConfigured || !supabase) {
    const state = ensureUserRecords(loadPreviewState(), userId);
    state.placements[userId] = { island_theme: islandTheme, items };
    savePreviewState(state);
    return;
  }

  const { error } = await supabase.from('ecosystem_placements').upsert({
    user_id: userId,
    island_theme: islandTheme,
    items,
    updated_at: new Date().toISOString(),
  });
  if (error) {
    if (isSchemaMissingError(error)) {
      const state = ensureUserRecords(loadPreviewState(), userId);
      state.placements[userId] = { island_theme: islandTheme, items };
      savePreviewState(state);
      return;
    }
    throw new Error(error.message);
  }
}

export async function getFriendEcosystem(friendId: string) {
  if (!isSupabaseConfigured || !supabase) throw new Error('Connect Supabase to visit a friend’s saved grove.');
  const { data, error } = await supabase.from('ecosystem_placements').select('island_theme,items').eq('user_id', friendId).maybeSingle();
  if (error) throw new Error(error.message);
  return { island_theme: data?.island_theme ?? 'emerald_terrace', items: (data?.items ?? []) as PlacedEcosystemItem[] };
}

export async function getEcosystemBattles(userId: string) {
  if (!isSupabaseConfigured || !supabase) return [];
  const { data, error } = await supabase.from('ecosystem_battles').select('*')
    .or(`challenger_id.eq.${userId},opponent_id.eq.${userId}`).order('created_at', { ascending: false });
  if (error) {
    if (isSchemaMissingError(error)) return [];
    throw new Error(error.message);
  }
  return data ?? [];
}

export async function getEcosystemBattleScores(battles: Array<{ challenger_id: string; opponent_id: string }>) {
  if (!isSupabaseConfigured || !supabase || battles.length === 0) return {} as Record<string, number>;
  const participantIds = [...new Set(battles.flatMap((battle) => [battle.challenger_id, battle.opponent_id]))];
  const { data, error } = await supabase.from('ecosystem_inventory').select('user_id,plant_id').in('user_id', participantIds);
  if (error) throw new Error(error.message);
  const counts: Record<string, Set<string>> = {};
  for (const row of data ?? []) {
    counts[row.user_id] ??= new Set<string>();
    counts[row.user_id].add(row.plant_id);
  }
  return Object.fromEntries(participantIds.map((id) => [id, counts[id]?.size ?? 0]));
}

export async function inviteEcosystemBattle(userId: string, opponentId: string) {
  if (!isSupabaseConfigured || !supabase) throw new Error('Connect Supabase and apply migration 004 to invite friends to a grove battle.');
  const { data, error } = await supabase.from('ecosystem_battles').insert({ challenger_id: userId, opponent_id: opponentId, challenge_type: 'biodiversity', target_species: 5 }).select('*').single();
  if (error) throw new Error(error.message);
  return data;
}

export async function respondEcosystemBattle(_userId: string, battleId: string, accept: boolean) {
  if (!isSupabaseConfigured || !supabase) throw new Error('Connect Supabase and apply migration 004 to respond to grove battles.');
  const { data, error } = await supabase.rpc('respond_ecosystem_battle', { p_battle_id: battleId, p_accept: accept });
  if (error) throw new Error(error.message);
  return data;
}

export async function getCommunityData(userId: string): Promise<{
  leaderboard: LeaderboardEntry[];
  friendships: FriendshipRecord[];
  directory: typeof SAMPLE_DIRECTORY_USERS;
  challenges: CommunityChallenge[];
}> {
  if (!isSupabaseConfigured || !supabase) {
    const state = ensureUserRecords(loadPreviewState(), userId);
    const stats = state.userStats[userId] ?? { co2_kg: 0, rides: 0 };
    const claimed = new Set(state.claimedChallenges[userId] ?? []);

    const friendships = state.friendships
      .filter((f) => f.requester_id === userId || f.addressee_id === userId)
      .map((f) => {
        const otherId = f.requester_id === userId ? f.addressee_id : f.requester_id;
        const found = SAMPLE_DIRECTORY_USERS.find((u) => u.id === otherId);
        const dynStats = state.userStats[otherId];
        return {
          ...f,
          other_user: found
            ? {
                ...found,
                total_co2_saved_kg: dynStats?.co2_kg ?? found.total_co2_saved_kg,
                completed_rides_count: dynStats?.rides ?? found.completed_rides_count,
              }
            : { id: otherId, full_name: 'Revery Member' },
        };
      });

    const leaderboard = SAMPLE_LEADERBOARD.map((entry) => {
      const s = state.userStats[entry.user_id];
      if (!s) return entry;
      return {
        ...entry,
        total_co2_saved_kg: s.co2_kg,
        completed_rides_count: s.rides,
        eco_points: Math.round(s.co2_kg * 10 + s.rides * 25),
      };
    }).sort((a, b) => b.eco_points - a.eco_points);

    const challenges = DEFAULT_CHALLENGES.map((ch) => ({
      ...ch,
      user_progress:
        ch.challenge_type === 'rides'
          ? stats.rides
          : ch.is_collaborative
            ? ch.community_progress + stats.co2_kg
            : stats.co2_kg,
      reward_claimed: claimed.has(ch.id),
    }));

    return {
      leaderboard,
      friendships,
      directory: SAMPLE_DIRECTORY_USERS.filter((u) => u.id !== userId),
      challenges,
    };
  }

  const [{ data: profiles }, { data: friendships }, { data: challenges }, { data: parts }] =
    await Promise.all([
      supabase.from('profiles').select('*').limit(30),
      supabase.from('friendships').select('*').or(`requester_id.eq.${userId},addressee_id.eq.${userId}`),
      supabase.from('community_challenges').select('*'),
      supabase.from('challenge_participations').select('*').eq('user_id', userId),
    ]);

  let liveLeaderboardRows: Array<{
    id: string;
    username?: string;
    display_name?: string;
    totalPoints: number;
  }> = [];
  try {
    liveLeaderboardRows = await getLiveLeaderboard();
  } catch {
    // Fallback to profiles-derived leaderboard below
  }

  const profileRows = ((profiles ?? []) as Array<Record<string, unknown>>).map((p) => ({
    id: String(p.id),
    full_name: String(p.display_name || p.full_name || p.username || 'Revery Member'),
    university_email: (p.university_email as string | null) ?? null,
    vehicle_model: (p.vehicle_model as string | null) ?? null,
    total_co2_saved_kg: Number(p.total_co2_saved_kg ?? 0),
    completed_rides_count: Number(p.completed_rides_count ?? 0),
  }));

  const profileMap = new Map(profileRows.map((p) => [p.id, p]));
  const friendIds = ((friendships ?? []) as FriendshipRecord[]).map((f) => f.requester_id === userId ? f.addressee_id : f.requester_id);
  const { data: avatarRows } = friendIds.length
    ? await supabase.from('avatar_loadouts').select('*').in('user_id', friendIds)
    : { data: [] as Array<Record<string, unknown>> };
  const avatarMap = new Map((avatarRows ?? []).map((row) => [String(row.user_id), row]));
  const leaderboard: LeaderboardEntry[] =
    liveLeaderboardRows.length > 0
      ? liveLeaderboardRows.map((row) => {
          const prof = profileMap.get(row.id);
          return {
            user_id: row.id,
            full_name: row.display_name || row.username || prof?.full_name || 'Revery Member',
            vehicle_model: prof?.vehicle_model ?? null,
            total_co2_saved_kg: prof?.total_co2_saved_kg ?? 0,
            completed_rides_count: prof?.completed_rides_count ?? 0,
            eco_points: Number(row.totalPoints ?? 0),
          };
        })
      : profileRows
          .map((p) => ({
            user_id: p.id,
            full_name: p.full_name,
            vehicle_model: p.vehicle_model,
            total_co2_saved_kg: p.total_co2_saved_kg,
            completed_rides_count: p.completed_rides_count,
            eco_points: Math.round(p.total_co2_saved_kg * 10 + p.completed_rides_count * 25),
          }))
          .sort((a, b) => b.eco_points - a.eco_points);

  const enrichedFriends: FriendshipRecord[] = ((friendships ?? []) as FriendshipRecord[]).map((f) => {
    const otherId = f.requester_id === userId ? f.addressee_id : f.requester_id;
    const other = profileMap.get(otherId);
    return {
      ...f,
      other_user: { ...(other ?? { id: otherId, full_name: 'Revery Member' }), avatar_loadout: avatarMap.get(otherId) as NonNullable<FriendshipRecord['other_user']>['avatar_loadout'] },
    };
  });

  const partMap = new Map(
    ((parts ?? []) as Array<{ challenge_id: string; progress_value: number; reward_claimed: boolean }>).map(
      (p) => [p.challenge_id, p]
    )
  );
  const myStats = profileMap.get(userId);
  const enrichedChallenges = (
    (challenges && challenges.length > 0 ? challenges : DEFAULT_CHALLENGES) as CommunityChallenge[]
  ).map((ch) => {
    const part = partMap.get(ch.id);
    const fallbackVal =
      ch.challenge_type === 'rides'
        ? Number(myStats?.completed_rides_count ?? 0)
        : Number(myStats?.total_co2_saved_kg ?? 0);
    return {
      ...ch,
      user_progress: part ? Number(part.progress_value) : fallbackVal,
      reward_claimed: part?.reward_claimed ?? false,
    };
  });

  return {
    leaderboard,
    friendships: enrichedFriends,
    directory: profileRows
      .filter((p) => p.id !== userId)
      .map((p) => ({
        id: p.id,
        full_name: p.full_name,
        university_email: p.university_email ?? '',
        vehicle_model: p.vehicle_model ?? 'EV Commuter',
        total_co2_saved_kg: Number(p.total_co2_saved_kg ?? 0),
        completed_rides_count: Number(p.completed_rides_count ?? 0),
      })),
    challenges: enrichedChallenges,
  };
}

export async function sendFriendRequest(userId: string, targetUserId: string): Promise<void> {
  if (!isSupabaseConfigured || !supabase) {
    const state = loadPreviewState();
    const exists = state.friendships.some(
      (f) =>
        (f.requester_id === userId && f.addressee_id === targetUserId) ||
        (f.requester_id === targetUserId && f.addressee_id === userId)
    );
    if (exists) throw new Error('Friendship or request already exists.');
    state.friendships.unshift({
      id: `fr-${Date.now()}`,
      requester_id: userId,
      addressee_id: targetUserId,
      status: 'pending',
      created_at: new Date().toISOString(),
    });
    savePreviewState(state);
    return;
  }

  const { error } = await supabase.from('friendships').insert({
    requester_id: userId,
    addressee_id: targetUserId,
    status: 'pending',
  });
  if (error) throw new Error(error.message);
}

export async function respondFriendRequest(
  userId: string,
  friendshipId: string,
  decision: 'accepted' | 'rejected'
): Promise<void> {
  if (!isSupabaseConfigured || !supabase) {
    const state = loadPreviewState();
    const target = state.friendships.find((f) => f.id === friendshipId);
    if (!target || target.addressee_id !== userId) {
      throw new Error('Friend request not found or unauthorized.');
    }
    target.status = decision;
    savePreviewState(state);
    return;
  }

  const { error } = await supabase
    .from('friendships')
    .update({ status: decision, updated_at: new Date().toISOString() })
    .eq('id', friendshipId)
    .eq('addressee_id', userId);
  if (error) throw new Error(error.message);
}

export async function claimChallengeReward(userId: string, challengeId: string): Promise<number> {
  const challenge = DEFAULT_CHALLENGES.find((c) => c.id === challengeId);
  if (!challenge) throw new Error('Challenge not found.');

  if (!isSupabaseConfigured || !supabase) {
    const state = ensureUserRecords(loadPreviewState(), userId);
    const claimed = state.claimedChallenges[userId] ?? [];
    if (claimed.includes(challengeId)) {
      throw new Error('Challenge reward already claimed.');
    }
    claimed.push(challengeId);
    state.claimedChallenges[userId] = claimed;

    const now = new Date().toISOString();
    state.wallets[userId].balance += challenge.reward_coins;
    state.wallets[userId].lifetime_earned += challenge.reward_coins;
    state.wallets[userId].updated_at = now;
    state.transactions.unshift({
      id: `tx-ch-${challengeId}-${userId}`,
      user_id: userId,
      amount: challenge.reward_coins,
      tx_type: 'challenge_reward',
      reference_type: 'community_challenge',
      reference_id: challengeId,
      description: `Completed challenge: ${challenge.title}`,
      created_at: now,
    });
    savePreviewState(state);
    return challenge.reward_coins;
  }

  const { data: existing } = await supabase
    .from('challenge_participations')
    .select('reward_claimed')
    .eq('challenge_id', challengeId)
    .eq('user_id', userId)
    .maybeSingle();

  if (existing?.reward_claimed) {
    throw new Error('Challenge reward already claimed.');
  }

  await supabase.from('challenge_participations').upsert({
    challenge_id: challengeId,
    user_id: userId,
    progress_value: challenge.target_value,
    completed_at: new Date().toISOString(),
    reward_claimed: true,
  });

  return challenge.reward_coins;
}
