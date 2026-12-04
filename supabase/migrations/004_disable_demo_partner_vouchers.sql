-- Revery 3D experience: hide seed/demo partner offers until genuine partner agreements,
-- stock, terms, and redemption endpoints have been configured.
-- This is additive and preserves old redemption history for audit purposes.
UPDATE public.vouchers
SET active = false
WHERE id IN ('v-coffee', 'v-metro', 'v-bike', 'v-book');

-- Old demo redemption codes are retained in the database for audit but are no longer
-- returned by the app because their parent voucher is inactive.


-- Extend the flora taxonomy for the new distinct shrubs and grass models.
ALTER TABLE public.plant_catalog DROP CONSTRAINT IF EXISTS plant_catalog_category_check;
ALTER TABLE public.plant_catalog ADD CONSTRAINT plant_catalog_category_check
  CHECK (category IN ('tree', 'flower', 'bush', 'shrub', 'grass', 'pond', 'path', 'decoration', 'special'));

INSERT INTO public.plant_catalog (id, name, category, coin_cost, real_price_usd, contribution_percent, is_special, description, model_key)
VALUES
  ('pl-flame-tree', 'Flame-of-the-Forest Tree', 'tree', 105, 0, 0, false, 'A broad canopy with vivid orange seasonal blooms.', 'tree_flame'),
  ('pl-jacaranda', 'Jacaranda Blossom Tree', 'tree', 115, 0, 0, false, 'Layered violet blossom canopy for a colourful garden corner.', 'tree_jacaranda'),
  ('pl-hibiscus', 'Hibiscus Flower Shrub', 'shrub', 48, 0, 0, false, 'Glossy leaves and bright red tropical flowers.', 'shrub_hibiscus'),
  ('pl-bougainvillea', 'Bougainvillea Arch Shrub', 'shrub', 58, 0, 0, false, 'A sculptural flowering shrub with pink bracts.', 'shrub_bougainvillea'),
  ('pl-bluebell', 'Bluebell Flower Patch', 'flower', 32, 0, 0, false, 'A cluster of tiny blue bell-shaped blooms.', 'flower_bluebell'),
  ('pl-wildgrass', 'Wild Meadow Grass', 'grass', 20, 0, 0, false, 'Soft tufts of native meadow grass to fill empty spaces.', 'grass_meadow'),
  ('pl-pampas', 'Pampas Grass Clump', 'grass', 28, 0, 0, false, 'Tall feathery grass plumes that sway in the breeze.', 'grass_pampas')
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name, category = EXCLUDED.category, coin_cost = EXCLUDED.coin_cost,
  description = EXCLUDED.description, model_key = EXCLUDED.model_key;

-- Friend-to-friend grove challenges. This stores invitations and lifecycle state,
-- not a claim that trees have been planted in the physical world.
CREATE TABLE IF NOT EXISTS public.ecosystem_battles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  challenger_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  opponent_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'active', 'declined', 'completed')),
  challenge_type text NOT NULL DEFAULT 'biodiversity' CHECK (challenge_type IN ('biodiversity', 'garden_care')),
  target_species integer NOT NULL DEFAULT 5 CHECK (target_species > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  ends_at timestamptz NOT NULL DEFAULT (now() + interval '7 days'),
  CHECK (challenger_id <> opponent_id)
);
ALTER TABLE public.ecosystem_battles ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Participants read ecosystem battles" ON public.ecosystem_battles;
CREATE POLICY "Participants read ecosystem battles" ON public.ecosystem_battles
  FOR SELECT TO authenticated USING (auth.uid() = challenger_id OR auth.uid() = opponent_id);
DROP POLICY IF EXISTS "Users invite friends to ecosystem battles" ON public.ecosystem_battles;
CREATE POLICY "Users invite friends to ecosystem battles" ON public.ecosystem_battles
  FOR INSERT TO authenticated WITH CHECK (
    auth.uid() = challenger_id AND EXISTS (
      SELECT 1 FROM public.friendships f
      WHERE f.status = 'accepted'
        AND ((f.requester_id = auth.uid() AND f.addressee_id = opponent_id)
          OR (f.addressee_id = auth.uid() AND f.requester_id = opponent_id))
    )
  );
DROP POLICY IF EXISTS "Opponent responds to ecosystem battle" ON public.ecosystem_battles;
CREATE OR REPLACE FUNCTION public.respond_ecosystem_battle(p_battle_id uuid, p_accept boolean)
RETURNS public.ecosystem_battles
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_battle public.ecosystem_battles%ROWTYPE;
BEGIN
  UPDATE public.ecosystem_battles
  SET status = CASE WHEN p_accept THEN 'active' ELSE 'declined' END
  WHERE id = p_battle_id AND opponent_id = auth.uid() AND status = 'pending'
  RETURNING * INTO v_battle;
  IF NOT FOUND THEN RAISE EXCEPTION 'Battle invitation not found or no longer pending'; END IF;
  RETURN v_battle;
END;
$$;
GRANT EXECUTE ON FUNCTION public.respond_ecosystem_battle(uuid, boolean) TO authenticated;

-- Friends can see the public appearance of connected avatars and the inventory
-- species needed to compare grove biodiversity. Placement details remain private.
DROP POLICY IF EXISTS "Authenticated read avatar loadouts" ON public.avatar_loadouts;
CREATE POLICY "Authenticated read avatar loadouts" ON public.avatar_loadouts
  FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "Friends read ecosystem inventory for grove duels" ON public.ecosystem_inventory;
CREATE POLICY "Friends read ecosystem inventory for grove duels" ON public.ecosystem_inventory
  FOR SELECT TO authenticated USING (
    auth.uid() = user_id OR EXISTS (
      SELECT 1 FROM public.friendships f
      WHERE f.status = 'accepted'
        AND ((f.requester_id = auth.uid() AND f.addressee_id = user_id)
          OR (f.addressee_id = auth.uid() AND f.requester_id = user_id))
    )
  );

-- Require explicit provider-backed redemption before an offer can be listed.
ALTER TABLE public.vouchers
  ADD COLUMN IF NOT EXISTS redemption_enabled boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS partner_offer_ref text,
  ADD COLUMN IF NOT EXISTS terms_url text,
  ADD COLUMN IF NOT EXISTS expires_at timestamptz;
UPDATE public.vouchers SET redemption_enabled = false;

-- Fail closed: never deduct coins or generate a made-up redemption code.
CREATE OR REPLACE FUNCTION public.redeem_voucher(p_voucher_id text)
RETURNS public.voucher_redemptions
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RAISE EXCEPTION 'Partner voucher redemption is not connected. No coins were deducted and no code was created.';
END;
$$;
DROP POLICY IF EXISTS "Friends read ecosystem placements" ON public.ecosystem_placements;
CREATE POLICY "Friends read ecosystem placements" ON public.ecosystem_placements
  FOR SELECT TO authenticated USING (
    auth.uid() = user_id OR EXISTS (
      SELECT 1 FROM public.friendships f
      WHERE f.status = 'accepted'
        AND ((f.requester_id = auth.uid() AND f.addressee_id = user_id)
          OR (f.addressee_id = auth.uid() AND f.requester_id = user_id))
    )
  );
