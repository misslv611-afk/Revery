# Revery

Revery is a sustainable-transport prototype. Supabase Auth owns identity and
PostgreSQL is the source of truth for profiles, rides, rewards, vouchers,
achievements, ecosystem inventory, planting contributions, and challenges.

## Backend setup

1. Create a Supabase project and apply
   `supabase/migrations/20261204000100_revery_sustainability.sql`.
2. Copy `.env.example` to `.env.local` and set `VITE_SUPABASE_URL` and
   `VITE_SUPABASE_ANON_KEY`.
3. Run `npm run dev`.

Find the Project URL and anon/publishable key in Supabase Dashboard →
Project Settings → API. A publishable key is safe to use in the browser; never
use or share the service-role/secret key in frontend code.
The anon/publishable key is intended for the browser. Never put a Supabase
service-role key in the frontend.

## Verify the migration

After running the migration once in Supabase SQL Editor, confirm the required
tables exist:

```sql
select tablename
from pg_tables
where schemaname = 'public'
  and tablename in (
    'profiles', 'rides', 'ride_members', 'wallets', 'coin_transactions',
    'vouchers', 'voucher_redemptions', 'achievements', 'friendships',
    'avatar_loadouts', 'plant_catalog', 'user_ecosystem_items',
    'plant_purchases', 'planting_fund', 'community_challenges',
    'community_challenge_members', 'reward_rules', 'user_achievements'
  )
order by tablename;
```

Confirm RLS is enabled on all public tables and inspect the policies:

```sql
select c.relname as table_name, c.relrowsecurity as rls_enabled
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind = 'r'
order by c.relname;

select tablename, policyname, cmd
from pg_policies
where schemaname = 'public'
order by tablename, policyname;
```

## Shared integration contract

Use `src/lib/auth.js` for `signUp({ email, password, username, displayName })`,
`signIn({ email, password })`, `signOut()`, `getCurrentUser()`, and
`onAuthStateChange(callback)`. New Auth users receive a profile and zero-balance
wallet from the database trigger.

Use `src/features/sustainability/api.js` for frontend data access. The canonical
database tables are `profiles`, `rides`, `ride_members`, `wallets`,
`coin_transactions`, `vouchers`, `voucher_redemptions`, `achievements`,
`friendships`, `avatar_loadouts`, `plant_catalog`, `user_ecosystem_items`,
`plant_purchases`, `planting_fund`, and `community_challenges`. Supporting
tables are `reward_rules`, `user_achievements`, and
`community_challenge_members`. Reward and purchase actions must use these RPCs
rather than editing balances or inventory directly:

- `complete_ride(p_ride_id, p_distance_km, p_travel_mode, p_route_efficiency, p_mission_completed)`
- `join_ride(p_ride_id)`
- `respond_to_ride_request(p_ride_id, p_member_id, p_status)` (ride creator only)
- `award_ride_rewards(p_ride_id)` (safe to retry; only the ride creator may request it)
- `refresh_community_challenge_progress(p_challenge_id)`
- `redeem_voucher(p_voucher_id, p_request_id)`
- `mark_voucher_redeemed(p_redemption_id)` (administrator/merchant confirmation)
- `purchase_plant(p_plant_id, p_request_id)`
- `refresh_user_achievements()`
- `respond_to_friend_request(p_requester_id, p_status)`

Call `createRequestId()` once per user purchase/redemption attempt and pass that
same ID to `redeemVoucher()` or `purchasePlant()` again if retrying a network
request. Coin changes are ledger-backed, transactional, and idempotent. Browser
clients have no wallet or ledger write permission.

`sendFriendRequest(friendId)` creates a request and
`respondToFriendRequest(requesterId, status)` accepts, rejects, or blocks one.
Ride joins remain pending until the ride creator accepts them; accepted members
alone are reward-eligible. `member_limit` is optional, includes the creator, and
counts pending requests to prevent overbooking.
Achievement requirements use `{"metric":"rides|sustainable_km|co2_kg","threshold":N}`;
refresh calls update progress and unlock/reward qualifying achievements once.

Reward values are seeded as demo defaults in `reward_rules`, not hard-coded
business policy. `getRewardRules()` reads them and `updateRewardRule()` can
change them for administrators. Administrator role is read from the Supabase JWT
`app_metadata.role = "admin"`. Plant purchases create simulated contributions.
Only `record_planting_fund_received(p_fund_id, p_payment_reference)` can record
actual receipts, and it requires an administrator-provided payment reference.
Then use the admin-only functions `allocate_planting_fund(p_fund_id, p_reference)` and
`verify_planting_fund(p_fund_id, p_reference)` for audited status transitions.
The `planting_fund_totals` view reports simulated, received, allocated, and
verified amounts separately. The prototype does not transfer money or
independently verify real-world planting.
Challenge goals aggregate the recorded progress of all participants. A
challenge's `reward_code` chooses its configured reward rule; once the goal is
reached, each participant with recorded progress receives that reward once.
Special-plant purchases copy the configured contribution amount into a
simulated fund record until a real payment is confirmed.

## CO2 estimation assumptions

Avoided emissions compare each recorded sustainable passenger-kilometre with an
assumed single-occupancy gasoline-car baseline of 0.192 kg CO2/km. Walking and
cycling are treated as 0 kg/km, public transit as 0.041 kg/km, and carpooling as
0.096 kg/km. The estimated avoided amount is the non-negative difference from
the baseline multiplied by ride distance, rounded to 0.001 kg. These are
disclosed demo assumptions, not a lifecycle analysis or a guarantee of actual
emissions.


## MVP handoff and merge notes

See [`MVP_HANDOFF.md`](./MVP_HANDOFF.md) for the implemented exploration, GPS, pedestrian-routing, avatar, wallet, voucher and merge workflow. Copy `.env.example` to `.env.local` before running.
