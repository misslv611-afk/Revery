-- ============================================================================
-- REVERY – Member 3 Migration: Backend, Sustainability, Avatars, Ecosystem,
-- Rewards, Community & Simulated Planting Fund
-- Extends Member 1's 001_member1_rides_schema.sql without modifying it.
-- ============================================================================

-- 1. Extend Member 1 profiles & rides with sustainability metadata
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS vehicle_type text NOT NULL DEFAULT 'ev'
    CHECK (vehicle_type IN ('ev', 'hybrid', 'petrol', 'diesel')),
  ADD COLUMN IF NOT EXISTS total_co2_saved_kg numeric(10,3) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS completed_rides_count integer NOT NULL DEFAULT 0;

ALTER TABLE public.rides
  ADD COLUMN IF NOT EXISTS vehicle_type text NOT NULL DEFAULT 'ev'
    CHECK (vehicle_type IN ('ev', 'hybrid', 'petrol', 'diesel')),
  ADD COLUMN IF NOT EXISTS co2_saved_kg numeric(10,3) NOT NULL DEFAULT 0;

-- 2. Wallets & Coin Transaction Ledger (Owned exclusively by Member 3 RPCs)
CREATE TABLE IF NOT EXISTS public.wallets (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  balance integer NOT NULL DEFAULT 150 CHECK (balance >= 0),
  lifetime_earned integer NOT NULL DEFAULT 150,
  lifetime_spent integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.coin_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  amount integer NOT NULL,
  tx_type text NOT NULL CHECK (
    tx_type IN (
      'welcome_bonus',
      'ride_reward',
      'shared_bonus',
      'efficiency_bonus',
      'challenge_reward',
      'achievement_bonus',
      'voucher_redemption',
      'plant_unlock'
    )
  ),
  reference_type text NOT NULL,
  reference_id text,
  description text NOT NULL,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_coin_transactions_user ON public.coin_transactions (user_id, created_at DESC);

-- Prevent duplicate rewards for the same user + event reference
CREATE UNIQUE INDEX IF NOT EXISTS uniq_coin_reward_ref
  ON public.coin_transactions (user_id, tx_type, reference_type, reference_id)
  WHERE reference_id IS NOT NULL;

-- Ensure every profile automatically gets a starter wallet
CREATE OR REPLACE FUNCTION public.ensure_user_wallet()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.wallets (user_id, balance, lifetime_earned, lifetime_spent)
  VALUES (NEW.id, 150, 150, 0)
  ON CONFLICT (user_id) DO NOTHING;

  INSERT INTO public.coin_transactions (user_id, amount, tx_type, reference_type, reference_id, description)
  VALUES (NEW.id, 150, 'welcome_bonus', 'profile', NEW.id::text, 'Starter REVERY demo coins')
  ON CONFLICT DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profile_create_wallet ON public.profiles;
CREATE TRIGGER trg_profile_create_wallet
  AFTER INSERT ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.ensure_user_wallet();

-- 3. Vouchers & Redemptions
CREATE TABLE IF NOT EXISTS public.vouchers (
  id text PRIMARY KEY,
  title text NOT NULL,
  partner text NOT NULL,
  category text NOT NULL,
  coin_cost integer NOT NULL CHECK (coin_cost > 0),
  discount_label text NOT NULL,
  description text NOT NULL,
  stock integer NOT NULL DEFAULT 100 CHECK (stock >= 0),
  active boolean NOT NULL DEFAULT true
);

CREATE TABLE IF NOT EXISTS public.voucher_redemptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  voucher_id text NOT NULL REFERENCES public.vouchers(id),
  coin_cost integer NOT NULL,
  redemption_code text NOT NULL,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'used')),
  redeemed_at timestamptz NOT NULL DEFAULT now()
);

-- 4. Achievements
CREATE TABLE IF NOT EXISTS public.achievements (
  id text PRIMARY KEY,
  title text NOT NULL,
  description text NOT NULL,
  category text NOT NULL,
  metric text NOT NULL CHECK (metric IN ('rides', 'co2_kg', 'plants', 'challenges')),
  threshold numeric(10,2) NOT NULL,
  coin_bonus integer NOT NULL DEFAULT 25
);

CREATE TABLE IF NOT EXISTS public.user_achievements (
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  achievement_id text NOT NULL REFERENCES public.achievements(id) ON DELETE CASCADE,
  unlocked_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, achievement_id)
);

-- 5. Friendships
CREATE TABLE IF NOT EXISTS public.friendships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  requester_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  addressee_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'rejected')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (requester_id <> addressee_id)
);

CREATE UNIQUE INDEX IF NOT EXISTS uniq_friendship_pair
  ON public.friendships (LEAST(requester_id, addressee_id), GREATEST(requester_id, addressee_id));

-- 6. Member 2 Avatar Loadouts
CREATE TABLE IF NOT EXISTS public.avatar_loadouts (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  gender text NOT NULL DEFAULT 'female' CHECK (gender IN ('female', 'male')),
  skin_tone text NOT NULL DEFAULT '#e0ac69',
  hairstyle text NOT NULL DEFAULT 'wavy_bob',
  hair_color text NOT NULL DEFAULT '#1f2937',
  outfit text NOT NULL DEFAULT 'eco_hoodie',
  outfit_color text NOT NULL DEFAULT '#10b981',
  shoes text NOT NULL DEFAULT 'canvas_sneakers',
  accessory text NOT NULL DEFAULT 'eco_backpack',
  animation text NOT NULL DEFAULT 'idle',
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 7. Member 2 Plant Catalog, Inventory, Placements & Member 3 Special Planting Fund
CREATE TABLE IF NOT EXISTS public.plant_catalog (
  id text PRIMARY KEY,
  name text NOT NULL,
  category text NOT NULL CHECK (category IN ('tree', 'flower', 'bush', 'pond', 'path', 'decoration', 'special')),
  coin_cost integer NOT NULL DEFAULT 0 CHECK (coin_cost >= 0),
  real_price_usd numeric(8,2) NOT NULL DEFAULT 0,
  contribution_percent integer NOT NULL DEFAULT 0 CHECK (contribution_percent BETWEEN 0 AND 100),
  is_special boolean NOT NULL DEFAULT false,
  description text NOT NULL,
  model_key text NOT NULL,
  active boolean NOT NULL DEFAULT true
);

CREATE TABLE IF NOT EXISTS public.ecosystem_inventory (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  plant_id text NOT NULL REFERENCES public.plant_catalog(id),
  unlocked_via text NOT NULL CHECK (unlocked_via IN ('starter', 'coins', 'simulated_purchase')),
  quantity integer NOT NULL DEFAULT 1 CHECK (quantity >= 1),
  unlocked_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, plant_id)
);

CREATE TABLE IF NOT EXISTS public.ecosystem_placements (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  island_theme text NOT NULL DEFAULT 'emerald_terrace',
  items jsonb NOT NULL DEFAULT '[]'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.special_plant_purchases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  plant_id text NOT NULL REFERENCES public.plant_catalog(id),
  payment_amount_usd numeric(8,2) NOT NULL,
  contribution_percent integer NOT NULL,
  contribution_amount_usd numeric(8,2) NOT NULL,
  payment_mode text NOT NULL DEFAULT 'simulated',
  payment_reference text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.planting_fund_ledger (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  purchase_id uuid REFERENCES public.special_plant_purchases(id) ON DELETE SET NULL,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  plant_name text NOT NULL,
  contribution_received_usd numeric(8,2) NOT NULL,
  funds_allocated_usd numeric(8,2) NOT NULL,
  planting_partner text NOT NULL,
  region text NOT NULL,
  status text NOT NULL DEFAULT 'allocated' CHECK (status IN ('allocated', 'planted_simulated')),
  verified_note text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 8. Community Challenges
CREATE TABLE IF NOT EXISTS public.community_challenges (
  id text PRIMARY KEY,
  title text NOT NULL,
  description text NOT NULL,
  challenge_type text NOT NULL CHECK (challenge_type IN ('rides', 'co2_kg', 'shared_trips')),
  target_value numeric(10,2) NOT NULL,
  reward_coins integer NOT NULL,
  is_collaborative boolean NOT NULL DEFAULT false,
  community_progress numeric(10,2) NOT NULL DEFAULT 0,
  ends_at timestamptz NOT NULL DEFAULT (now() + interval '7 days')
);

CREATE TABLE IF NOT EXISTS public.challenge_participations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  challenge_id text NOT NULL REFERENCES public.community_challenges(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  progress_value numeric(10,2) NOT NULL DEFAULT 0,
  completed_at timestamptz,
  reward_claimed boolean NOT NULL DEFAULT false,
  UNIQUE (challenge_id, user_id)
);

-- 9. Row Level Security
ALTER TABLE public.wallets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coin_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vouchers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.voucher_redemptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.achievements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_achievements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.friendships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.avatar_loadouts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.plant_catalog ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ecosystem_inventory ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ecosystem_placements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.special_plant_purchases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.planting_fund_ledger ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.community_challenges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.challenge_participations ENABLE ROW LEVEL SECURITY;

-- Read policies
CREATE POLICY "Users read own wallet" ON public.wallets FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users read own transactions" ON public.coin_transactions FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Authenticated read vouchers" ON public.vouchers FOR SELECT TO authenticated USING (true);
CREATE POLICY "Users read own voucher redemptions" ON public.voucher_redemptions FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Authenticated read achievements" ON public.achievements FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated read user achievements" ON public.user_achievements FOR SELECT TO authenticated USING (true);
CREATE POLICY "Users manage own friendships" ON public.friendships FOR ALL TO authenticated
  USING (auth.uid() = requester_id OR auth.uid() = addressee_id)
  WITH CHECK (auth.uid() = requester_id OR auth.uid() = addressee_id);
CREATE POLICY "Users manage own avatar loadout" ON public.avatar_loadouts FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Authenticated read plant catalog" ON public.plant_catalog FOR SELECT TO authenticated USING (true);
CREATE POLICY "Users read own ecosystem inventory" ON public.ecosystem_inventory FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users manage own ecosystem placements" ON public.ecosystem_placements FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users read own special plant purchases" ON public.special_plant_purchases FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Authenticated read planting ledger" ON public.planting_fund_ledger FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated read challenges" ON public.community_challenges FOR SELECT TO authenticated USING (true);
CREATE POLICY "Users manage own challenge participation" ON public.challenge_participations FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- 10. Seed Catalog Data
INSERT INTO public.vouchers (id, title, partner, category, coin_cost, discount_label, description, stock)
VALUES
  ('v-coffee', 'Campus Eco Café Brew', 'GreenBean Roasters', 'Campus Food', 80, 'Free Reusable Cup Latte', 'Redeemable at the main campus zero-waste espresso bar.', 150),
  ('v-metro', 'Namma Metro Transit Pass Credit', 'City Metro Mobility', 'Transit', 140, '₹100 Metro Top-up', 'Sustainable multi-modal transit credit for last-mile commutes.', 200),
  ('v-bike', 'Campus E-Bike 5-Day Pass', 'VoltCycle Share', 'Micromobility', 110, '5 Free 30-Min Rides', 'Unlock electric campus bikes between lecture halls.', 120),
  ('v-book', 'Sustainable Stationery Pack', 'RePaper Studio', 'Campus Store', 95, '25% Off Recycled Kit', '100% post-consumer recycled notebooks and refills.', 90)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.achievements (id, title, description, category, metric, threshold, coin_bonus)
VALUES
  ('ach-first-ride', 'First Shared Kilometer', 'Complete your first carpool ride on REVERY.', 'Mobility', 'rides', 1, 30),
  ('ach-5-rides', 'Campus Carpool Regular', 'Complete 5 shared rides with fellow commuters.', 'Mobility', 'rides', 5, 75),
  ('ach-10kg-co2', 'Carbon Cutter 10kg', 'Save at least 10 kg of estimated CO₂ emissions.', 'Sustainability', 'co2_kg', 10, 60),
  ('ach-garden-3', 'Island Botanist', 'Unlock 3 unique plants or decorations for your 3D island.', 'Ecosystem', 'plants', 3, 40)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.plant_catalog (id, name, category, coin_cost, real_price_usd, contribution_percent, is_special, description, model_key)
VALUES
  ('pl-neem', 'Neem Shade Tree', 'tree', 0, 0, 0, false, 'Starter native canopy tree for your eco island.', 'tree_neem'),
  ('pl-banyan', 'Banyan Heritage Sapling', 'tree', 60, 0, 0, false, 'Broad-canopy banyan with aerial roots.', 'tree_banyan'),
  ('pl-sakura', 'Blossom Canopy Tree', 'tree', 90, 0, 0, false, 'Seasonal flowering tree with falling petals.', 'tree_blossom'),
  ('pl-sunflower', 'Sunflower Cluster', 'flower', 35, 0, 0, false, 'Bright pollinator-friendly flower patch.', 'flower_sunflower'),
  ('pl-lavender', 'Lavender Meadow Bed', 'flower', 40, 0, 0, false, 'Aromatic purple flower tuft.', 'flower_lavender'),
  ('pl-fern', 'Woodland Fern Bush', 'bush', 30, 0, 0, false, 'Lush layered fern shrub.', 'bush_fern'),
  ('pl-pond', 'Koi Stone Pond', 'pond', 85, 0, 0, false, 'Tranquil reflective water pond edged with river stones.', 'pond_koi'),
  ('pl-path', 'Stepping Stone Path', 'path', 25, 0, 0, false, 'Curved mossy stepping stones.', 'path_stones'),
  ('pl-lantern', 'Solar Bamboo Lantern', 'decoration', 50, 0, 0, false, 'Warm solar-powered garden lantern.', 'deco_lantern'),
  ('pl-bench', 'Cedar Eco Bench', 'decoration', 45, 0, 0, false, 'Handcrafted reclaimed timber garden bench.', 'deco_bench'),
  ('sp-mangrove', 'Mangrove Guardian Sapling', 'special', 0, 5.00, 80, true, 'Simulated contribution fund: 80% allocated to coastal mangrove restoration.', 'special_mangrove'),
  ('sp-shola', 'Western Ghats Shola Oak', 'special', 0, 12.00, 85, true, 'Simulated contribution fund: 85% allocated to highland shola forest corridors.', 'special_shola'),
  ('sp-miyawaki', 'Urban Miyawaki Mini-Grove', 'special', 0, 25.00, 90, true, 'Simulated contribution fund: 90% allocated to dense urban campus micro-forests.', 'special_miyawaki')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.community_challenges (id, title, description, challenge_type, target_value, reward_coins, is_collaborative, community_progress)
VALUES
  ('ch-weekly-carpool', 'Weekly 3-Ride Carpool Streak', 'Complete 3 shared rides this week to earn bonus REVERY coins.', 'rides', 3, 90, false, 0),
  ('ch-co2-saver', '15 kg CO₂ Commute Saver', 'Save 15 kg of estimated CO₂ through electric or shared rides.', 'co2_kg', 15, 110, false, 0),
  ('ch-campus-mission', 'Campus Zero-Single-Occupancy Mission', 'Collaborative goal: reach 250 kg community CO₂ saved together.', 'co2_kg', 250, 150, true, 142.5)
ON CONFLICT (id) DO NOTHING;

-- 11. Member 3 Secure Backend RPCs

-- 11a. Award coins & CO2 when a ride completes (idempotent, duplicate-safe)
CREATE OR REPLACE FUNCTION public.award_ride_completion(p_ride_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_ride public.rides%ROWTYPE;
  v_pax_count integer;
  v_dist_km numeric;
  v_factor_kg_per_km numeric;
  v_co2_saved numeric;
  v_driver_coins integer;
  v_pax_coins integer;
  v_req record;
  v_driver_awarded boolean := false;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO v_ride FROM public.rides WHERE id = p_ride_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Ride not found';
  END IF;

  IF v_ride.driver_id <> v_uid THEN
    RAISE EXCEPTION 'Only the driver can trigger ride completion rewards';
  END IF;

  IF v_ride.status <> 'completed' THEN
    RAISE EXCEPTION 'Ride must be marked completed before awarding rewards';
  END IF;

  SELECT COALESCE(SUM(seats_requested), 0) INTO v_pax_count
  FROM public.ride_requests
  WHERE ride_id = p_ride_id AND status = 'completed';

  v_dist_km := GREATEST(1.0, COALESCE(v_ride.distance_meters, 5000) / 1000.0);

  -- Disclosed baseline passenger-car displacement factors (kg CO2 per displaced km)
  v_factor_kg_per_km := CASE v_ride.vehicle_type
    WHEN 'ev' THEN 0.145
    WHEN 'hybrid' THEN 0.110
    WHEN 'petrol' THEN 0.085
    WHEN 'diesel' THEN 0.095
    ELSE 0.120
  END;

  v_co2_saved := ROUND((v_dist_km * GREATEST(1, v_pax_count) * v_factor_kg_per_km)::numeric, 3);

  UPDATE public.rides SET co2_saved_kg = v_co2_saved WHERE id = p_ride_id;

  -- Configurable demo coins: base 30 + 2/km + 20 shared-passenger bonus
  v_driver_coins := 30 + LEAST(60, ROUND(v_dist_km * 2)::integer) + (v_pax_count * 20);
  v_pax_coins := 25 + LEAST(45, ROUND(v_dist_km * 1.5)::integer);

  -- Ensure driver wallet exists
  INSERT INTO public.wallets (user_id, balance, lifetime_earned, lifetime_spent)
  VALUES (v_ride.driver_id, 150, 150, 0)
  ON CONFLICT (user_id) DO NOTHING;

  -- Award driver (unique index prevents duplicate reward for same ride)
  INSERT INTO public.coin_transactions (
    user_id, amount, tx_type, reference_type, reference_id, description, metadata
  )
  VALUES (
    v_ride.driver_id,
    v_driver_coins,
    'ride_reward',
    'ride',
    p_ride_id::text,
    'Completed shared ride reward',
    jsonb_build_object('distance_km', v_dist_km, 'passengers', v_pax_count, 'co2_saved_kg', v_co2_saved)
  )
  ON CONFLICT DO NOTHING;

  IF FOUND THEN
    v_driver_awarded := true;
    UPDATE public.wallets
    SET balance = balance + v_driver_coins,
        lifetime_earned = lifetime_earned + v_driver_coins,
        updated_at = now()
    WHERE user_id = v_ride.driver_id;

    UPDATE public.profiles
    SET total_co2_saved_kg = total_co2_saved_kg + v_co2_saved,
        completed_rides_count = completed_rides_count + 1
    WHERE id = v_ride.driver_id;
  END IF;

  -- Award each completed passenger
  FOR v_req IN
    SELECT DISTINCT passenger_id
    FROM public.ride_requests
    WHERE ride_id = p_ride_id AND status = 'completed'
  LOOP
    INSERT INTO public.wallets (user_id, balance, lifetime_earned, lifetime_spent)
    VALUES (v_req.passenger_id, 150, 150, 0)
    ON CONFLICT (user_id) DO NOTHING;

    INSERT INTO public.coin_transactions (
      user_id, amount, tx_type, reference_type, reference_id, description, metadata
    )
    VALUES (
      v_req.passenger_id,
      v_pax_coins,
      'shared_bonus',
      'ride',
      p_ride_id::text,
      'Shared passenger ride reward',
      jsonb_build_object('distance_km', v_dist_km, 'co2_saved_kg', ROUND((v_co2_saved / GREATEST(1, v_pax_count))::numeric, 3))
    )
    ON CONFLICT DO NOTHING;

    IF FOUND THEN
      UPDATE public.wallets
      SET balance = balance + v_pax_coins,
          lifetime_earned = lifetime_earned + v_pax_coins,
          updated_at = now()
      WHERE user_id = v_req.passenger_id;

      UPDATE public.profiles
      SET total_co2_saved_kg = total_co2_saved_kg + ROUND((v_co2_saved / GREATEST(1, v_pax_count))::numeric, 3),
          completed_rides_count = completed_rides_count + 1
      WHERE id = v_req.passenger_id;
    END IF;
  END LOOP;

  RETURN jsonb_build_object(
    'ride_id', p_ride_id,
    'co2_saved_kg', v_co2_saved,
    'driver_coins_awarded', CASE WHEN v_driver_awarded THEN v_driver_coins ELSE 0 END,
    'duplicate_prevented', NOT v_driver_awarded
  );
END;
$$;

-- 11b. Atomic voucher redemption
CREATE OR REPLACE FUNCTION public.redeem_voucher(p_voucher_id text)
RETURNS public.voucher_redemptions
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_voucher public.vouchers%ROWTYPE;
  v_wallet public.wallets%ROWTYPE;
  v_code text;
  v_redemption public.voucher_redemptions%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO v_voucher FROM public.vouchers WHERE id = p_voucher_id FOR UPDATE;
  IF NOT FOUND OR NOT v_voucher.active THEN
    RAISE EXCEPTION 'Voucher unavailable';
  END IF;

  IF v_voucher.stock <= 0 THEN
    RAISE EXCEPTION 'Voucher out of stock';
  END IF;

  SELECT * INTO v_wallet FROM public.wallets WHERE user_id = v_uid FOR UPDATE;
  IF NOT FOUND OR v_wallet.balance < v_voucher.coin_cost THEN
    RAISE EXCEPTION 'Insufficient REVERY coins';
  END IF;

  UPDATE public.wallets
  SET balance = balance - v_voucher.coin_cost,
      lifetime_spent = lifetime_spent + v_voucher.coin_cost,
      updated_at = now()
  WHERE user_id = v_uid;

  UPDATE public.vouchers SET stock = stock - 1 WHERE id = p_voucher_id;

  v_code := 'REV-' || UPPER(SUBSTRING(REPLACE(gen_random_uuid()::text, '-', ''), 1, 8));

  INSERT INTO public.voucher_redemptions (user_id, voucher_id, coin_cost, redemption_code)
  VALUES (v_uid, p_voucher_id, v_voucher.coin_cost, v_code)
  RETURNING * INTO v_redemption;

  INSERT INTO public.coin_transactions (user_id, amount, tx_type, reference_type, reference_id, description)
  VALUES (
    v_uid,
    -v_voucher.coin_cost,
    'voucher_redemption',
    'voucher_redemption',
    v_redemption.id::text,
    'Redeemed ' || v_voucher.title
  );

  RETURN v_redemption;
END;
$$;

-- 11c. Unlock ecosystem plant using REVERY coins
CREATE OR REPLACE FUNCTION public.unlock_ecosystem_plant(p_plant_id text)
RETURNS public.ecosystem_inventory
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_plant public.plant_catalog%ROWTYPE;
  v_wallet public.wallets%ROWTYPE;
  v_inv public.ecosystem_inventory%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO v_plant FROM public.plant_catalog WHERE id = p_plant_id AND active = true;
  IF NOT FOUND OR v_plant.is_special THEN
    RAISE EXCEPTION 'Coin-unlockable plant not found';
  END IF;

  IF EXISTS (SELECT 1 FROM public.ecosystem_inventory WHERE user_id = v_uid AND plant_id = p_plant_id) THEN
    RAISE EXCEPTION 'You already unlocked this plant';
  END IF;

  IF v_plant.coin_cost > 0 THEN
    SELECT * INTO v_wallet FROM public.wallets WHERE user_id = v_uid FOR UPDATE;
    IF NOT FOUND OR v_wallet.balance < v_plant.coin_cost THEN
      RAISE EXCEPTION 'Insufficient REVERY coins to unlock %', v_plant.name;
    END IF;

    UPDATE public.wallets
    SET balance = balance - v_plant.coin_cost,
        lifetime_spent = lifetime_spent + v_plant.coin_cost,
        updated_at = now()
    WHERE user_id = v_uid;

    INSERT INTO public.coin_transactions (user_id, amount, tx_type, reference_type, reference_id, description)
    VALUES (
      v_uid,
      -v_plant.coin_cost,
      'plant_unlock',
      'plant_catalog',
      p_plant_id,
      'Unlocked ' || v_plant.name || ' for 3D Ecosystem'
    )
    ON CONFLICT DO NOTHING;
  END IF;

  INSERT INTO public.ecosystem_inventory (user_id, plant_id, unlocked_via, quantity)
  VALUES (v_uid, p_plant_id, CASE WHEN v_plant.coin_cost = 0 THEN 'starter' ELSE 'coins' END, 1)
  RETURNING * INTO v_inv;

  RETURN v_inv;
END;
$$;

-- 11d. Simulated Special Plant Purchase + Planting Fund Ledger Entry
CREATE OR REPLACE FUNCTION public.purchase_special_plant_simulated(
  p_plant_id text,
  p_payment_reference text DEFAULT NULL
)
RETURNS public.planting_fund_ledger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_plant public.plant_catalog%ROWTYPE;
  v_contrib_usd numeric(8,2);
  v_purchase public.special_plant_purchases%ROWTYPE;
  v_ledger public.planting_fund_ledger%ROWTYPE;
  v_ref text;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO v_plant FROM public.plant_catalog WHERE id = p_plant_id AND is_special = true AND active = true;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Special contribution plant not found';
  END IF;

  v_contrib_usd := ROUND((v_plant.real_price_usd * v_plant.contribution_percent / 100.0)::numeric, 2);
  v_ref := COALESCE(p_payment_reference, 'SIM-PAY-' || UPPER(SUBSTRING(REPLACE(gen_random_uuid()::text, '-', ''), 1, 8)));

  INSERT INTO public.special_plant_purchases (
    user_id, plant_id, payment_amount_usd, contribution_percent, contribution_amount_usd, payment_mode, payment_reference
  )
  VALUES (
    v_uid, p_plant_id, v_plant.real_price_usd, v_plant.contribution_percent, v_contrib_usd, 'simulated', v_ref
  )
  RETURNING * INTO v_purchase;

  INSERT INTO public.ecosystem_inventory (user_id, plant_id, unlocked_via, quantity)
  VALUES (v_uid, p_plant_id, 'simulated_purchase', 1)
  ON CONFLICT (user_id, plant_id) DO UPDATE SET quantity = public.ecosystem_inventory.quantity + 1;

  INSERT INTO public.planting_fund_ledger (
    purchase_id, user_id, plant_name, contribution_received_usd, funds_allocated_usd,
    planting_partner, region, status, verified_note
  )
  VALUES (
    v_purchase.id,
    v_uid,
    v_plant.name,
    v_contrib_usd,
    v_contrib_usd,
    'REVERY Campus & Urban Reforestation Collective (Simulated)',
    'Bengaluru Urban Ecological Corridor',
    'planted_simulated',
    'Hackathon simulated payment & planting verification record (' || v_ref || ')'
  )
  RETURNING * INTO v_ledger;

  RETURN v_ledger;
END;
$$;
