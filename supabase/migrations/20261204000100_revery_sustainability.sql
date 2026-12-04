create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null unique check (username ~ '^[a-zA-Z0-9_]{3,30}$'),
  display_name text not null default '',
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.wallets (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  balance integer not null default 0 check (balance >= 0),
  updated_at timestamptz not null default now()
);

create table public.rides (
  id uuid primary key default gen_random_uuid(),
  created_by uuid not null references public.profiles (id) on delete cascade,
  title text not null default '',
  member_limit integer check (member_limit is null or member_limit > 0),
  status text not null default 'planned' check (status in ('planned', 'completed', 'cancelled')),
  travel_mode text not null default 'cycling' check (
    travel_mode in ('walking', 'cycling', 'public_transit', 'carpool')
  ),
  distance_km numeric(8, 3) check (distance_km is null or distance_km > 0),
  route_efficiency numeric(5, 4) check (
    route_efficiency is null or route_efficiency between 0 and 1
  ),
  mission_completed boolean not null default false,
  co2_avoided_kg numeric(10, 3) check (co2_avoided_kg is null or co2_avoided_kg >= 0),
  started_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.ride_members (
  ride_id uuid not null references public.rides (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  status text not null default 'pending' check (
    status in ('pending', 'accepted', 'rejected')
  ),
  eligible boolean not null default false,
  joined_at timestamptz not null default now(),
  primary key (ride_id, user_id),
  check ((status = 'accepted') = eligible)
);

create table public.coin_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  amount integer not null check (amount <> 0),
  transaction_type text not null,
  reference_type text,
  reference_id uuid,
  idempotency_key text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  unique (user_id, idempotency_key)
);

create table public.reward_rules (
  reward_code text primary key,
  coin_amount integer not null check (coin_amount >= 0),
  enabled boolean not null default true,
  settings jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

insert into public.reward_rules (reward_code, coin_amount, settings) values
  ('completed_ride', 50, '{}'::jsonb),
  ('shared_ride', 25, '{}'::jsonb),
  ('efficient_route', 15, '{"minimum_efficiency": 0.8}'::jsonb),
  ('collaborative_mission', 20, '{}'::jsonb),
  ('weekly_challenge', 100, '{}'::jsonb);

create table public.vouchers (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  title text not null,
  description text not null default '',
  coin_price integer not null check (coin_price > 0),
  stock_limit integer check (stock_limit is null or stock_limit >= 0),
  active boolean not null default false,
  expires_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.voucher_redemptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  voucher_id uuid not null references public.vouchers (id),
  request_id uuid not null,
  status text not null default 'issued' check (
    status in ('issued', 'redeemed', 'cancelled')
  ),
  redemption_code text not null unique default replace(gen_random_uuid()::text, '-', ''),
  created_at timestamptz not null default now(),
  redeemed_at timestamptz,
  unique (user_id, request_id)
);

create table public.achievements (
  id uuid primary key default gen_random_uuid(),
  achievement_key text not null unique,
  name text not null,
  description text not null default '',
  icon text,
  requirement jsonb not null check (
    jsonb_typeof(requirement) = 'object'
    and coalesce((requirement ->> 'metric') in ('rides', 'sustainable_km', 'co2_kg'), false)
    and coalesce((requirement ->> 'threshold') ~ '^[0-9]+([.][0-9]+)?$', false)
  ),
  reward_coins integer not null default 0 check (reward_coins >= 0),
  enabled boolean not null default true
);

create table public.user_achievements (
  user_id uuid not null references public.profiles (id) on delete cascade,
  achievement_id uuid not null references public.achievements (id) on delete cascade,
  progress numeric(12, 3) not null default 0,
  unlocked_at timestamptz,
  primary key (user_id, achievement_id)
);

create table public.friendships (
  user_id uuid not null references public.profiles (id) on delete cascade,
  friend_id uuid not null references public.profiles (id) on delete cascade,
  status text not null default 'pending' check (
    status in ('pending', 'accepted', 'rejected', 'blocked')
  ),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, friend_id),
  check (user_id <> friend_id)
);

create table public.avatar_loadouts (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  loadout jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table public.plant_catalog (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  description text not null default '',
  coin_cost integer not null default 0 check (coin_cost >= 0),
  contribution_amount numeric(10, 2) not null default 0 check (contribution_amount >= 0),
  is_special boolean not null default false,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  check (not is_special or contribution_amount > 0)
);

create table public.user_ecosystem_items (
  user_id uuid not null references public.profiles (id) on delete cascade,
  plant_id uuid not null references public.plant_catalog (id),
  quantity integer not null default 0 check (quantity >= 0),
  updated_at timestamptz not null default now(),
  primary key (user_id, plant_id)
);

create table public.plant_purchases (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  plant_id uuid not null references public.plant_catalog (id),
  request_id uuid not null,
  coin_cost integer not null check (coin_cost >= 0),
  contribution_amount numeric(10, 2) not null default 0 check (contribution_amount >= 0),
  created_at timestamptz not null default now(),
  unique (user_id, request_id)
);

create table public.planting_fund (
  id uuid primary key default gen_random_uuid(),
  plant_purchase_id uuid not null unique references public.plant_purchases (id),
  status text not null default 'simulated' check (
    status in ('simulated', 'received', 'allocated', 'verified')
  ),
  contribution_amount numeric(10, 2) not null check (contribution_amount > 0),
  simulated_amount numeric(10, 2) not null default 0,
  received_amount numeric(10, 2) not null default 0,
  allocated_amount numeric(10, 2) not null default 0,
  verified_amount numeric(10, 2) not null default 0,
  simulated_at timestamptz not null default now(),
  received_at timestamptz,
  allocated_at timestamptz,
  verified_at timestamptz,
  payment_reference text,
  allocation_reference text,
  verification_reference text,
  check (
    simulated_amount >= 0
    and simulated_amount <= contribution_amount
    and received_amount >= 0
    and allocated_amount >= 0
    and verified_amount >= 0
    and verified_amount <= allocated_amount
    and allocated_amount <= received_amount
    and received_amount <= contribution_amount
    and (
      (status = 'simulated'
        and simulated_amount = contribution_amount
        and received_amount = 0
        and allocated_amount = 0
        and verified_amount = 0)
      or (status = 'received'
        and simulated_amount = 0
        and received_amount = contribution_amount
        and allocated_amount = 0
        and verified_amount = 0)
      or (status = 'allocated'
        and simulated_amount = 0
        and received_amount = contribution_amount
        and allocated_amount = received_amount
        and verified_amount = 0)
      or (status = 'verified'
        and simulated_amount = 0
        and received_amount = contribution_amount
        and allocated_amount = received_amount
        and verified_amount = allocated_amount)
    )
    and (
      (status = 'simulated' and payment_reference is null and received_at is null)
      or (
        status in ('received', 'allocated', 'verified')
        and nullif(btrim(payment_reference), '') is not null
        and received_at is not null
      )
    )
  )
);

create table public.community_challenges (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null default '',
  metric text not null check (metric in ('rides', 'sustainable_km', 'co2_kg')),
  goal numeric(12, 3) not null check (goal > 0),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  reward_code text not null default 'weekly_challenge'
    references public.reward_rules (reward_code),
  current_progress numeric(12, 3) not null default 0 check (current_progress >= 0),
  completed_at timestamptz,
  active boolean not null default false,
  created_at timestamptz not null default now(),
  check (ends_at > starts_at)
);

create table public.community_challenge_members (
  challenge_id uuid not null references public.community_challenges (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  progress numeric(12, 3) not null default 0,
  completed_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (challenge_id, user_id)
);

create index rides_creator_created_at_idx on public.rides (created_by, created_at desc);
create index ride_members_user_ride_idx on public.ride_members (user_id, ride_id);
create index coin_transactions_user_created_at_idx
  on public.coin_transactions (user_id, created_at desc);
create index voucher_redemptions_voucher_status_idx
  on public.voucher_redemptions (voucher_id, status);
create index friendships_friend_status_idx on public.friendships (friend_id, status);
create index plant_purchases_user_created_at_idx
  on public.plant_purchases (user_id, created_at desc);
create index challenge_members_user_challenge_idx
  on public.community_challenge_members (user_id, challenge_id);

create view public.planting_fund_totals as
select
  coalesce(sum(simulated_amount), 0)::numeric(12, 2) as simulated_total,
  coalesce(sum(received_amount), 0)::numeric(12, 2) as received_total,
  coalesce(sum(allocated_amount), 0)::numeric(12, 2) as allocated_total,
  coalesce(sum(verified_amount), 0)::numeric(12, 2) as verified_total
from public.planting_fund;

create or replace function public.is_sustainability_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') = 'admin'
    or coalesce(current_setting('request.jwt.claim.role', true), '') = 'service_role';
$$;

create or replace function public.estimate_co2_avoided(
  p_distance_km numeric,
  p_travel_mode text
)
returns numeric
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_avoided_per_km numeric;
begin
  if p_distance_km is null or p_distance_km <= 0 then
    raise exception 'Distance must be greater than zero';
  end if;

  -- Savings against the documented 0.192 kg/km car baseline.
  v_avoided_per_km := case p_travel_mode
    when 'walking' then 0.192
    when 'cycling' then 0.192
    when 'public_transit' then 0.151
    when 'carpool' then 0.096
    else null
  end;
  if v_avoided_per_km is null then
    raise exception 'Unsupported sustainable travel mode';
  end if;

  return round(p_distance_km * v_avoided_per_km, 3);
end;
$$;

create or replace function public.create_profile_for_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_username text;
begin
  v_username := lower(regexp_replace(
    coalesce(new.raw_user_meta_data ->> 'username', ''),
    '[^a-zA-Z0-9_]',
    '',
    'g'
  ));
  if length(v_username) < 3 then
    v_username := 'user_' || substr(replace(new.id::text, '-', ''), 1, 12);
  end if;

  insert into public.profiles (id, username, display_name)
  values (
    new.id,
    v_username,
    coalesce(nullif(new.raw_user_meta_data ->> 'display_name', ''), '')
  );
  insert into public.wallets (user_id) values (new.id);
  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.create_profile_for_new_user();

create or replace function public.add_ride_creator_as_member()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.ride_members (ride_id, user_id, status, eligible)
  values (new.id, new.created_by, 'accepted', true);
  return new;
end;
$$;

create or replace function public.can_view_ride(p_ride_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.rides r
    where r.id = p_ride_id
      and (
        r.created_by = auth.uid()
        or exists (
          select 1
          from public.ride_members rm
          where rm.ride_id = r.id and rm.user_id = auth.uid()
        )
      )
  );
$$;

create trigger on_ride_created
after insert on public.rides
for each row execute function public.add_ride_creator_as_member();

create or replace function public.apply_coin_change(
  p_user_id uuid,
  p_amount integer,
  p_transaction_type text,
  p_reference_type text,
  p_reference_id uuid,
  p_idempotency_key text,
  p_metadata jsonb default '{}'::jsonb
)
returns public.coin_transactions
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_transaction public.coin_transactions%rowtype;
  v_inserted_id uuid;
begin
  if p_user_id is null or p_amount = 0 or p_idempotency_key is null or length(p_idempotency_key) = 0 then
    raise exception 'Invalid coin transaction request';
  end if;

  insert into public.coin_transactions (
    user_id, amount, transaction_type, reference_type, reference_id,
    idempotency_key, metadata
  )
  values (
    p_user_id, p_amount, p_transaction_type, p_reference_type, p_reference_id,
    p_idempotency_key, coalesce(p_metadata, '{}'::jsonb)
  )
  on conflict (user_id, idempotency_key) do nothing
  returning id into v_inserted_id;

  if v_inserted_id is null then
    select * into strict v_transaction
    from public.coin_transactions
    where user_id = p_user_id and idempotency_key = p_idempotency_key;
    if v_transaction.transaction_type <> p_transaction_type
      or v_transaction.reference_type is distinct from p_reference_type
      or v_transaction.reference_id is distinct from p_reference_id then
      raise exception 'Idempotency key was already used for a different transaction';
    end if;
    return v_transaction;
  end if;

  update public.wallets
  set balance = balance + p_amount, updated_at = now()
  where user_id = p_user_id and balance + p_amount >= 0;
  if not found then
    raise exception 'Insufficient coin balance';
  end if;

  select * into strict v_transaction
  from public.coin_transactions
  where id = v_inserted_id;
  return v_transaction;
end;
$$;

create or replace function public.get_reward_amount(p_reward_code text)
returns integer
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_amount integer;
begin
  select coin_amount into v_amount
  from public.reward_rules
  where reward_code = p_reward_code and enabled;
  return coalesce(v_amount, 0);
end;
$$;

create or replace function public.join_ride(p_ride_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_ride public.rides%rowtype;
  v_member_count integer;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;
  select * into v_ride
  from public.rides
  where id = p_ride_id
  for update;
  if not found or v_ride.status <> 'planned' then
    raise exception 'Ride is not available to join';
  end if;

  if v_ride.created_by = v_user_id then
    return;
  end if;
  if exists (
    select 1 from public.ride_members
    where ride_id = p_ride_id and user_id = v_user_id
      and status in ('pending', 'accepted')
  ) then
    return;
  end if;

  select count(*) into v_member_count
  from public.ride_members
  where ride_id = p_ride_id and status in ('pending', 'accepted');
  if v_ride.member_limit is not null and v_member_count >= v_ride.member_limit then
    raise exception 'Ride has reached its participant limit';
  end if;

  insert into public.ride_members (ride_id, user_id, status, eligible)
  values (p_ride_id, v_user_id, 'pending', false)
  on conflict (ride_id, user_id) do update
  set status = 'pending', eligible = false
  where public.ride_members.status = 'rejected';
end;
$$;

create or replace function public.respond_to_ride_request(
  p_ride_id uuid,
  p_member_id uuid,
  p_status text
)
returns public.ride_members
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_ride public.rides%rowtype;
  v_member_count integer;
  v_member public.ride_members%rowtype;
begin
  if v_user_id is null or p_status is null or p_status not in ('accepted', 'rejected') then
    raise exception 'Authentication and a valid response status are required';
  end if;

  select * into v_ride
  from public.rides
  where id = p_ride_id and created_by = v_user_id
  for update;
  if not found or v_ride.status <> 'planned' then
    raise exception 'Ride request is unavailable';
  end if;

  if p_status = 'accepted' and v_ride.member_limit is not null then
    select count(*) into v_member_count
    from public.ride_members
    where ride_id = p_ride_id and status = 'accepted';
    if v_member_count >= v_ride.member_limit then
      raise exception 'Ride has reached its participant limit';
    end if;
  end if;

  update public.ride_members
  set status = p_status, eligible = (p_status = 'accepted')
  where ride_id = p_ride_id and user_id = p_member_id and status = 'pending'
  returning * into v_member;
  if not found then
    raise exception 'Ride request is unavailable';
  end if;
  return v_member;
end;
$$;

create or replace function public.respond_to_friend_request(
  p_requester_id uuid,
  p_status text
)
returns public.friendships
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_friendship public.friendships%rowtype;
begin
  if v_user_id is null
    or p_status is null
    or p_status not in ('accepted', 'rejected', 'blocked') then
    raise exception 'Authentication and a valid response status are required';
  end if;
  update public.friendships
  set status = p_status, updated_at = now()
  where user_id = p_requester_id
    and friend_id = v_user_id
    and status = 'pending'
  returning * into v_friendship;
  if not found then
    raise exception 'Friend request is unavailable';
  end if;
  return v_friendship;
end;
$$;

create or replace function public.award_ride_rewards(p_ride_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_ride public.rides%rowtype;
  v_member record;
  v_member_count integer;
  v_total integer;
  v_awarded integer := 0;
  v_efficiency_threshold numeric;
  v_transaction public.coin_transactions%rowtype;
begin
  if v_actor is null then
    raise exception 'Authentication required';
  end if;
  perform 1
  from public.reward_rules
  where reward_code in (
    'completed_ride',
    'shared_ride',
    'efficient_route',
    'collaborative_mission'
  )
  for share;
  select * into strict v_ride
  from public.rides
  where id = p_ride_id and created_by = v_actor and status = 'completed';

  select count(*) into v_member_count
  from public.ride_members
  where ride_id = p_ride_id and eligible;

  select coalesce((settings ->> 'minimum_efficiency')::numeric, 0.8)
  into v_efficiency_threshold
  from public.reward_rules
  where reward_code = 'efficient_route';
  v_efficiency_threshold := coalesce(v_efficiency_threshold, 0.8);

  for v_member in
    select user_id from public.ride_members
    where ride_id = p_ride_id and eligible
    order by user_id
  loop
    v_total := public.get_reward_amount('completed_ride');
    if v_total > 0 then
      v_transaction := public.apply_coin_change(
        v_member.user_id, v_total, 'completed_ride', 'ride', p_ride_id,
        'ride:' || p_ride_id::text || ':completed_ride', '{}'::jsonb
      );
      v_awarded := v_awarded + v_transaction.amount;
    end if;

    if v_member_count > 1 then
      v_total := public.get_reward_amount('shared_ride');
      if v_total > 0 then
        v_transaction := public.apply_coin_change(
          v_member.user_id, v_total, 'shared_ride', 'ride', p_ride_id,
          'ride:' || p_ride_id::text || ':shared_ride', '{}'::jsonb
        );
        v_awarded := v_awarded + v_transaction.amount;
      end if;
    end if;

    if v_ride.route_efficiency is not null
      and v_ride.route_efficiency >= v_efficiency_threshold then
      v_total := public.get_reward_amount('efficient_route');
      if v_total > 0 then
        v_transaction := public.apply_coin_change(
          v_member.user_id, v_total, 'efficient_route', 'ride', p_ride_id,
          'ride:' || p_ride_id::text || ':efficient_route', '{}'::jsonb
        );
        v_awarded := v_awarded + v_transaction.amount;
      end if;
    end if;

    if v_ride.mission_completed and v_member_count > 1 then
      v_total := public.get_reward_amount('collaborative_mission');
      if v_total > 0 then
        v_transaction := public.apply_coin_change(
          v_member.user_id, v_total, 'collaborative_mission', 'ride', p_ride_id,
          'ride:' || p_ride_id::text || ':collaborative_mission', '{}'::jsonb
        );
        v_awarded := v_awarded + v_transaction.amount;
      end if;
    end if;
  end loop;

  return jsonb_build_object(
    'ride_id', p_ride_id,
    'eligible_participants', v_member_count,
    'coins_granted_or_previously_granted', v_awarded
  );
end;
$$;

create or replace function public.complete_ride(
  p_ride_id uuid,
  p_distance_km numeric,
  p_travel_mode text,
  p_route_efficiency numeric default null,
  p_mission_completed boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_ride public.rides%rowtype;
  v_rewards jsonb;
  v_challenge record;
  v_member record;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;
  select * into strict v_ride
  from public.rides
  where id = p_ride_id and created_by = v_user_id
  for update;

  if v_ride.status = 'planned' then
    update public.rides
    set status = 'completed',
        distance_km = p_distance_km,
        travel_mode = p_travel_mode,
        route_efficiency = p_route_efficiency,
        mission_completed = p_mission_completed,
        co2_avoided_kg = public.estimate_co2_avoided(p_distance_km, p_travel_mode),
        completed_at = now()
    where id = p_ride_id;
  elsif v_ride.status <> 'completed' then
    raise exception 'Only planned rides can be completed';
  end if;

  v_rewards := public.award_ride_rewards(p_ride_id);
  for v_member in
    select user_id from public.ride_members
    where ride_id = p_ride_id and eligible
  loop
    perform public.refresh_user_achievements_for(v_member.user_id);
  end loop;
  for v_challenge in
    select id
    from public.community_challenges
    where active and now() between starts_at and ends_at
  loop
    perform public.refresh_community_challenge_progress(v_challenge.id);
  end loop;
  return jsonb_build_object(
    'ride_id', p_ride_id,
    'co2_avoided_kg', (select co2_avoided_kg from public.rides where id = p_ride_id),
    'rewards', v_rewards
  );
end;
$$;

create or replace function public.refresh_community_challenge_progress(p_challenge_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_challenge public.community_challenges%rowtype;
  v_progress numeric(12, 3);
  v_community_progress numeric(12, 3);
  v_completed_at timestamptz;
  v_reward integer;
  v_participant record;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;
  select * into strict v_challenge
  from public.community_challenges
  where id = p_challenge_id and active
  for update;
  if now() < v_challenge.starts_at or now() > v_challenge.ends_at then
    raise exception 'Challenge is not currently active';
  end if;
  perform 1
  from public.reward_rules
  where reward_code = v_challenge.reward_code
  for share;

  with user_progress as (
    select
      rm.user_id,
      case v_challenge.metric
        when 'rides' then count(*)::numeric
        when 'sustainable_km' then coalesce(sum(r.distance_km), 0)
        when 'co2_kg' then coalesce(sum(r.co2_avoided_kg), 0)
      end as progress
    from public.ride_members rm
    join public.rides r on r.id = rm.ride_id
    where rm.eligible
      and r.status = 'completed'
      and r.completed_at >= v_challenge.starts_at
      and r.completed_at <= v_challenge.ends_at
    group by rm.user_id
  )
  insert into public.community_challenge_members (
    challenge_id, user_id, progress, completed_at
  )
  select
    p_challenge_id,
    user_id,
    progress,
    case when progress >= v_challenge.goal then now() else null end
  from user_progress
  where progress > 0
  on conflict (challenge_id, user_id) do update
  set progress = excluded.progress,
      completed_at = coalesce(
        public.community_challenge_members.completed_at,
        excluded.completed_at
      ),
      updated_at = now();

  select coalesce(sum(progress), 0)
  into v_community_progress
  from public.community_challenge_members
  where challenge_id = p_challenge_id;
  select coalesce(progress, 0)
  into v_progress
  from public.community_challenge_members
  where challenge_id = p_challenge_id and user_id = v_user_id;

  update public.community_challenges
  set current_progress = v_community_progress,
      completed_at = case
        when v_community_progress >= goal then coalesce(completed_at, now())
        else completed_at
      end
  where id = p_challenge_id
  returning completed_at into v_completed_at;

  if v_completed_at is not null then
    v_reward := public.get_reward_amount(v_challenge.reward_code);
    if v_reward > 0 then
      for v_participant in
        select user_id
        from public.community_challenge_members
        where challenge_id = p_challenge_id and progress > 0
      loop
        perform public.apply_coin_change(
          v_participant.user_id,
          v_reward,
          v_challenge.reward_code,
          'community_challenge',
          p_challenge_id,
          'challenge:' || p_challenge_id::text || ':' || v_challenge.reward_code,
          '{}'::jsonb
        );
      end loop;
    end if;
  end if;

  return jsonb_build_object(
    'challenge_id', p_challenge_id,
    'progress', v_community_progress,
    'personal_progress', coalesce(v_progress, 0),
    'goal', v_challenge.goal,
    'completed', v_completed_at is not null
  );
end;
$$;

create or replace function public.redeem_voucher(
  p_voucher_id uuid,
  p_request_id uuid
)
returns public.voucher_redemptions
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_voucher public.vouchers%rowtype;
  v_redemption public.voucher_redemptions%rowtype;
begin
  if v_user_id is null or p_request_id is null then
    raise exception 'Authentication and request ID are required';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(v_user_id::text || p_request_id::text, 0));
  select * into v_redemption
  from public.voucher_redemptions
  where user_id = v_user_id and request_id = p_request_id;
  if found then
    if v_redemption.voucher_id <> p_voucher_id then
      raise exception 'Request ID was already used for a different voucher';
    end if;
    return v_redemption;
  end if;

  select * into strict v_voucher
  from public.vouchers
  where id = p_voucher_id
  for update;
  if not v_voucher.active or (v_voucher.expires_at is not null and v_voucher.expires_at <= now()) then
    raise exception 'Voucher is not available';
  end if;
  if v_voucher.stock_limit is not null and (
    select count(*) from public.voucher_redemptions
    where voucher_id = p_voucher_id and status <> 'cancelled'
  ) >= v_voucher.stock_limit then
    raise exception 'Voucher is out of stock';
  end if;

  insert into public.voucher_redemptions (user_id, voucher_id, request_id)
  values (v_user_id, p_voucher_id, p_request_id)
  returning * into v_redemption;
  perform public.apply_coin_change(
    v_user_id, -v_voucher.coin_price, 'voucher_redemption', 'voucher_redemption',
    v_redemption.id, 'voucher:' || p_request_id::text,
    jsonb_build_object('voucher_id', p_voucher_id)
  );
  return v_redemption;
end;
$$;

create or replace function public.record_planting_fund_received(
  p_fund_id uuid,
  p_payment_reference text
)
returns public.planting_fund
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_fund public.planting_fund%rowtype;
begin
  if not public.is_sustainability_admin() then
    raise exception 'Administrator access required';
  end if;
  if nullif(btrim(p_payment_reference), '') is null then
    raise exception 'A verified payment reference is required';
  end if;

  update public.planting_fund
  set status = 'received',
      simulated_amount = 0,
      received_amount = contribution_amount,
      received_at = now(),
      payment_reference = p_payment_reference
  where id = p_fund_id and status = 'simulated'
  returning * into v_fund;
  if not found then
    raise exception 'Simulated contribution is missing or already confirmed';
  end if;
  return v_fund;
end;
$$;

create or replace function public.mark_voucher_redeemed(p_redemption_id uuid)
returns public.voucher_redemptions
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_redemption public.voucher_redemptions%rowtype;
begin
  if not public.is_sustainability_admin() then
    raise exception 'Administrator access required';
  end if;
  update public.voucher_redemptions
  set status = 'redeemed', redeemed_at = now()
  where id = p_redemption_id and status = 'issued'
  returning * into v_redemption;
  if not found then
    raise exception 'Voucher redemption is missing or already used';
  end if;
  return v_redemption;
end;
$$;

create or replace function public.purchase_plant(
  p_plant_id uuid,
  p_request_id uuid
)
returns public.plant_purchases
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_plant public.plant_catalog%rowtype;
  v_purchase public.plant_purchases%rowtype;
begin
  if v_user_id is null or p_request_id is null then
    raise exception 'Authentication and request ID are required';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(v_user_id::text || p_request_id::text, 0));
  select * into v_purchase
  from public.plant_purchases
  where user_id = v_user_id and request_id = p_request_id;
  if found then
    if v_purchase.plant_id <> p_plant_id then
      raise exception 'Request ID was already used for a different plant';
    end if;
    return v_purchase;
  end if;

  select * into strict v_plant
  from public.plant_catalog
  where id = p_plant_id and active
  for update;
  insert into public.plant_purchases (
    user_id, plant_id, request_id, coin_cost, contribution_amount
  )
  values (
    v_user_id, p_plant_id, p_request_id, v_plant.coin_cost, v_plant.contribution_amount
  )
  returning * into v_purchase;

  if v_plant.coin_cost > 0 then
    perform public.apply_coin_change(
      v_user_id, -v_plant.coin_cost, 'plant_purchase', 'plant_purchase',
      v_purchase.id, 'plant:' || p_request_id::text,
      jsonb_build_object('plant_id', p_plant_id)
    );
  end if;

  insert into public.user_ecosystem_items (user_id, plant_id, quantity)
  values (v_user_id, p_plant_id, 1)
  on conflict (user_id, plant_id) do update
  set quantity = public.user_ecosystem_items.quantity + 1,
      updated_at = now();

  if v_plant.contribution_amount > 0 then
    insert into public.planting_fund (
      plant_purchase_id, status, contribution_amount, simulated_amount
    )
    values (
      v_purchase.id,
      'simulated',
      v_plant.contribution_amount,
      v_plant.contribution_amount
    );
  end if;
  return v_purchase;
end;
$$;

create or replace function public.allocate_planting_fund(
  p_fund_id uuid,
  p_reference text
)
returns public.planting_fund
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_fund public.planting_fund%rowtype;
begin
  if not public.is_sustainability_admin() then
    raise exception 'Administrator access required';
  end if;
  if nullif(btrim(p_reference), '') is null then
    raise exception 'An allocation reference is required';
  end if;
  update public.planting_fund
  set allocated_amount = received_amount,
      status = 'allocated',
      allocated_at = now(),
      allocation_reference = p_reference
  where id = p_fund_id and status = 'received' and allocated_amount = 0
  returning * into v_fund;
  if not found then
    raise exception 'Fund contribution is missing or already allocated';
  end if;
  return v_fund;
end;
$$;

create or replace function public.verify_planting_fund(
  p_fund_id uuid,
  p_reference text
)
returns public.planting_fund
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_fund public.planting_fund%rowtype;
begin
  if not public.is_sustainability_admin() then
    raise exception 'Administrator access required';
  end if;
  if nullif(btrim(p_reference), '') is null then
    raise exception 'A planting verification reference is required';
  end if;
  update public.planting_fund
  set verified_amount = allocated_amount,
      status = 'verified',
      verified_at = now(),
      verification_reference = p_reference
  where id = p_fund_id
    and status = 'allocated'
    and allocated_amount > 0
    and verified_amount = 0
  returning * into v_fund;
  if not found then
    raise exception 'Fund contribution must be allocated before verification';
  end if;
  return v_fund;
end;
$$;

create or replace function public.refresh_user_achievements_for(p_user_id uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_achievement record;
  v_metric numeric(12, 3);
  v_unlocked integer := 0;
  v_threshold numeric;
begin
  if p_user_id is null then
    raise exception 'A user ID is required';
  end if;

  for v_achievement in
    select * from public.achievements where enabled
  loop
    v_metric := case v_achievement.requirement ->> 'metric'
      when 'rides' then (
        select count(*)::numeric from public.ride_members rm
        join public.rides r on r.id = rm.ride_id
        where rm.user_id = p_user_id and rm.eligible and r.status = 'completed'
      )
      when 'co2_kg' then (
        select coalesce(sum(r.co2_avoided_kg), 0) from public.ride_members rm
        join public.rides r on r.id = rm.ride_id
        where rm.user_id = p_user_id and rm.eligible and r.status = 'completed'
      )
      when 'sustainable_km' then (
        select coalesce(sum(r.distance_km), 0) from public.ride_members rm
        join public.rides r on r.id = rm.ride_id
        where rm.user_id = p_user_id and rm.eligible and r.status = 'completed'
      )
      else null
    end;

    if v_metric is not null then
      v_threshold := (v_achievement.requirement ->> 'threshold')::numeric;
      insert into public.user_achievements (
        user_id, achievement_id, progress, unlocked_at
      )
      values (
        p_user_id,
        v_achievement.id,
        v_metric,
        case when v_metric >= v_threshold then now() else null end
      )
      on conflict (user_id, achievement_id) do update
      set progress = excluded.progress,
          unlocked_at = coalesce(
            public.user_achievements.unlocked_at,
            excluded.unlocked_at
          );

      if v_metric >= v_threshold and v_achievement.reward_coins > 0 then
        perform public.apply_coin_change(
          p_user_id,
          v_achievement.reward_coins,
          'achievement',
          'achievement',
          v_achievement.id,
          'achievement:' || v_achievement.id::text,
          jsonb_build_object('achievement_key', v_achievement.achievement_key)
        );
      end if;
    end if;
  end loop;

  select count(*) into v_unlocked
  from public.user_achievements
  where user_id = p_user_id and unlocked_at is not null;
  return v_unlocked;
end;
$$;

create or replace function public.refresh_user_achievements()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;
  return public.refresh_user_achievements_for(v_user_id);
end;
$$;

create or replace function public.get_profile()
returns public.profiles
language sql
stable
security invoker
set search_path = ''
as $$
  select p from public.profiles p where p.id = auth.uid();
$$;

alter table public.profiles enable row level security;
alter table public.wallets enable row level security;
alter table public.rides enable row level security;
alter table public.ride_members enable row level security;
alter table public.coin_transactions enable row level security;
alter table public.reward_rules enable row level security;
alter table public.vouchers enable row level security;
alter table public.voucher_redemptions enable row level security;
alter table public.achievements enable row level security;
alter table public.user_achievements enable row level security;
alter table public.friendships enable row level security;
alter table public.avatar_loadouts enable row level security;
alter table public.plant_catalog enable row level security;
alter table public.user_ecosystem_items enable row level security;
alter table public.plant_purchases enable row level security;
alter table public.planting_fund enable row level security;
alter table public.community_challenges enable row level security;
alter table public.community_challenge_members enable row level security;

create policy "Profiles are visible to signed-in users"
on public.profiles for select to authenticated using (true);
create policy "Users update own profile"
on public.profiles for update to authenticated using (id = auth.uid())
with check (id = auth.uid());

create policy "Users read own wallet"
on public.wallets for select to authenticated using (user_id = auth.uid());
create policy "Users read own coin history"
on public.coin_transactions for select to authenticated using (user_id = auth.uid());

create policy "Users read rides they participate in"
on public.rides for select to authenticated using (
  created_by = auth.uid() or public.can_view_ride(id)
);
create policy "Users create own planned rides"
on public.rides for insert to authenticated with check (
  created_by = auth.uid() and status = 'planned'
);
create policy "Ride members and creator can read membership"
on public.ride_members for select to authenticated using (public.can_view_ride(ride_id));

create policy "Signed-in users read reward rules"
on public.reward_rules for select to authenticated using (true);
create policy "Administrators manage reward rules"
on public.reward_rules for all to authenticated
using (public.is_sustainability_admin()) with check (public.is_sustainability_admin());

create policy "Users read active vouchers"
on public.vouchers for select to authenticated using (active or public.is_sustainability_admin());
create policy "Users read own voucher redemptions"
on public.voucher_redemptions for select to authenticated using (user_id = auth.uid());

create policy "Users read enabled achievements"
on public.achievements for select to authenticated using (enabled or public.is_sustainability_admin());
create policy "Users read own achievements"
on public.user_achievements for select to authenticated using (user_id = auth.uid());

create policy "Users read friendships they participate in"
on public.friendships for select to authenticated using (
  user_id = auth.uid() or friend_id = auth.uid()
);
create policy "Users create own friend requests"
on public.friendships for insert to authenticated
with check (user_id = auth.uid() and friend_id <> auth.uid());
create policy "Users manage own avatar loadout"
on public.avatar_loadouts for all to authenticated
using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "Users read active plant catalog"
on public.plant_catalog for select to authenticated using (active or public.is_sustainability_admin());
create policy "Users read own ecosystem inventory"
on public.user_ecosystem_items for select to authenticated using (user_id = auth.uid());
create policy "Users read own plant purchases"
on public.plant_purchases for select to authenticated using (user_id = auth.uid());
create policy "Users read own planting contributions"
on public.planting_fund for select to authenticated using (
  public.is_sustainability_admin()
  or exists (
    select 1 from public.plant_purchases p
    where p.id = planting_fund.plant_purchase_id and p.user_id = auth.uid()
  )
);

create policy "Users read active community challenges"
on public.community_challenges for select to authenticated
using (active or public.is_sustainability_admin());
create policy "Users read own challenge progress"
on public.community_challenge_members for select to authenticated using (user_id = auth.uid());

grant usage on schema public to authenticated;
revoke all on public.profiles, public.wallets, public.rides, public.ride_members,
  public.coin_transactions, public.reward_rules, public.vouchers,
  public.voucher_redemptions, public.achievements, public.user_achievements,
  public.friendships, public.avatar_loadouts, public.plant_catalog,
  public.user_ecosystem_items, public.plant_purchases, public.planting_fund,
  public.planting_fund_totals, public.community_challenges,
  public.community_challenge_members
from public, anon, authenticated;

grant select, update on public.profiles to authenticated;
grant select on public.wallets, public.coin_transactions, public.ride_members,
  public.voucher_redemptions, public.achievements,
  public.user_achievements, public.plant_catalog, public.user_ecosystem_items,
  public.plant_purchases, public.planting_fund, public.planting_fund_totals,
  public.community_challenge_members, public.community_challenges to authenticated;
grant select, insert on public.rides to authenticated;
grant select, insert on public.friendships to authenticated;
grant select, insert, update on public.avatar_loadouts to authenticated;
grant select on public.vouchers to authenticated;
grant select, insert, update, delete on public.reward_rules to authenticated;

revoke all on function public.apply_coin_change(uuid, integer, text, text, uuid, text, jsonb)
  from public, anon, authenticated;
revoke all on function public.get_reward_amount(text) from public, anon, authenticated;
revoke all on function public.refresh_user_achievements_for(uuid) from public, anon, authenticated;
revoke all on function public.is_sustainability_admin() from public, anon;
revoke all on function public.create_profile_for_new_user() from public, anon, authenticated;
revoke all on function public.add_ride_creator_as_member() from public, anon, authenticated;
revoke all on function public.can_view_ride(uuid) from public, anon;
grant execute on function public.is_sustainability_admin() to authenticated;
grant execute on function public.can_view_ride(uuid) to authenticated;
grant execute on function public.estimate_co2_avoided(numeric, text) to authenticated;
grant execute on function public.get_profile() to authenticated;
grant execute on function public.join_ride(uuid) to authenticated;
grant execute on function public.respond_to_ride_request(uuid, uuid, text) to authenticated;
grant execute on function public.respond_to_friend_request(uuid, text) to authenticated;
grant execute on function public.award_ride_rewards(uuid) to authenticated;
grant execute on function public.complete_ride(uuid, numeric, text, numeric, boolean) to authenticated;
grant execute on function public.refresh_community_challenge_progress(uuid) to authenticated;
grant execute on function public.redeem_voucher(uuid, uuid) to authenticated;
grant execute on function public.record_planting_fund_received(uuid, text) to authenticated;
grant execute on function public.mark_voucher_redeemed(uuid) to authenticated;
grant execute on function public.purchase_plant(uuid, uuid) to authenticated;
grant execute on function public.refresh_user_achievements() to authenticated;
grant execute on function public.allocate_planting_fund(uuid, text) to authenticated;
grant execute on function public.verify_planting_fund(uuid, text) to authenticated;

revoke all on function public.estimate_co2_avoided(numeric, text) from public, anon;
revoke all on function public.get_profile() from public, anon;
revoke all on function public.join_ride(uuid) from public, anon;
revoke all on function public.respond_to_ride_request(uuid, uuid, text) from public, anon;
revoke all on function public.respond_to_friend_request(uuid, text) from public, anon;
revoke all on function public.award_ride_rewards(uuid) from public, anon;
revoke all on function public.complete_ride(uuid, numeric, text, numeric, boolean) from public, anon;
revoke all on function public.refresh_community_challenge_progress(uuid) from public, anon;
revoke all on function public.redeem_voucher(uuid, uuid) from public, anon;
revoke all on function public.record_planting_fund_received(uuid, text) from public, anon;
revoke all on function public.mark_voucher_redeemed(uuid) from public, anon;
revoke all on function public.purchase_plant(uuid, uuid) from public, anon;
revoke all on function public.refresh_user_achievements() from public, anon;
revoke all on function public.allocate_planting_fund(uuid, text) from public, anon;
revoke all on function public.verify_planting_fund(uuid, text) from public, anon;

grant execute on function public.estimate_co2_avoided(numeric, text) to authenticated;
grant execute on function public.get_profile() to authenticated;
grant execute on function public.join_ride(uuid) to authenticated;
grant execute on function public.respond_to_ride_request(uuid, uuid, text) to authenticated;
grant execute on function public.respond_to_friend_request(uuid, text) to authenticated;
grant execute on function public.award_ride_rewards(uuid) to authenticated;
grant execute on function public.complete_ride(uuid, numeric, text, numeric, boolean) to authenticated;
grant execute on function public.refresh_community_challenge_progress(uuid) to authenticated;
grant execute on function public.redeem_voucher(uuid, uuid) to authenticated;
grant execute on function public.record_planting_fund_received(uuid, text) to authenticated;
grant execute on function public.mark_voucher_redeemed(uuid) to authenticated;
grant execute on function public.purchase_plant(uuid, uuid) to authenticated;
grant execute on function public.refresh_user_achievements() to authenticated;
grant execute on function public.allocate_planting_fund(uuid, text) to authenticated;
grant execute on function public.verify_planting_fund(uuid, text) to authenticated;
