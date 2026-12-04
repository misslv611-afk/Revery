export type VehicleType = 'ev' | 'hybrid' | 'petrol' | 'diesel';

export interface WalletRecord {
  user_id: string;
  balance: number;
  lifetime_earned: number;
  lifetime_spent: number;
  updated_at: string;
}

export type CoinTxType =
  | 'welcome_bonus'
  | 'ride_reward'
  | 'shared_bonus'
  | 'efficiency_bonus'
  | 'challenge_reward'
  | 'achievement_bonus'
  | 'voucher_redemption'
  | 'plant_unlock';

export interface CoinTransaction {
  id: string;
  user_id: string;
  amount: number;
  tx_type: CoinTxType;
  reference_type: string;
  reference_id: string | null;
  description: string;
  metadata?: Record<string, unknown>;
  created_at: string;
}

export interface VoucherItem {
  id: string;
  title: string;
  partner: string;
  category: string;
  coin_cost: number;
  discount_label: string;
  description: string;
  stock: number;
  active: boolean;
}

export interface VoucherRedemption {
  id: string;
  user_id: string;
  voucher_id: string;
  voucher_title?: string;
  coin_cost: number;
  redemption_code: string;
  status: 'active' | 'used';
  redeemed_at: string;
}

export interface AchievementItem {
  id: string;
  title: string;
  description: string;
  category: string;
  metric: 'rides' | 'co2_kg' | 'plants' | 'challenges';
  threshold: number;
  coin_bonus: number;
}

export interface UserAchievement {
  user_id: string;
  achievement_id: string;
  unlocked_at: string;
}

export interface EcosystemBattle {
  id: string; challenger_id: string; opponent_id: string; status: 'pending' | 'active' | 'declined' | 'completed'; challenge_type: 'biodiversity' | 'garden_care'; target_species: number; created_at: string; ends_at: string;
}

export interface FriendshipRecord {
  id: string;
  requester_id: string;
  addressee_id: string;
  status: 'pending' | 'accepted' | 'rejected';
  created_at: string;
  other_user?: {
    id: string;
    full_name: string;
    university_email?: string | null;
    total_co2_saved_kg?: number;
    completed_rides_count?: number;
    avatar_loadout?: { gender: 'female' | 'male'; skin_tone: string; hairstyle: string; hair_color: string; outfit: string; outfit_color: string; shoes: string; accessory: string; animation: string };
  };
}

export interface LeaderboardEntry {
  user_id: string;
  full_name: string;
  vehicle_model?: string | null;
  total_co2_saved_kg: number;
  completed_rides_count: number;
  eco_points: number;
}

export interface CommunityChallenge {
  id: string;
  title: string;
  description: string;
  challenge_type: 'rides' | 'co2_kg' | 'shared_trips';
  target_value: number;
  reward_coins: number;
  is_collaborative: boolean;
  community_progress: number;
  ends_at: string;
  user_progress?: number;
  reward_claimed?: boolean;
}

export interface PlantCatalogItem {
  id: string;
  name: string;
  category: 'tree' | 'flower' | 'bush' | 'shrub' | 'grass' | 'pond' | 'path' | 'decoration' | 'special';
  coin_cost: number;
  real_price_usd: number;
  contribution_percent: number;
  is_special: boolean;
  description: string;
  model_key: string;
}

export interface EcosystemInventoryItem {
  id: string;
  user_id: string;
  plant_id: string;
  unlocked_via: 'starter' | 'coins' | 'simulated_purchase';
  quantity: number;
  unlocked_at: string;
}

export interface PlacedEcosystemItem {
  instanceId: string;
  plantId: string;
  modelKey: string;
  name: string;
  x: number;
  z: number;
  rotationY: number;
  scale: number;
}

export interface PlantingLedgerRecord {
  id: string;
  user_id: string;
  plant_name: string;
  payment_amount_usd: number;
  contribution_percent: number;
  contribution_received_usd: number;
  funds_allocated_usd: number;
  planting_partner: string;
  region: string;
  status: 'allocated' | 'planted_simulated';
  verified_note: string;
  payment_mode: 'simulated';
  created_at: string;
}
