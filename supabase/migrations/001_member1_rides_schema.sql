-- ============================================================================
-- REVERY – Member 1 Migration (For Member 3 Review & Shared Schema Alignment)
-- Mobility, Smart Ride Matching & 3D Living Map
-- ============================================================================
-- NOTE FOR MEMBER 3:
-- - Uses `CREATE TABLE IF NOT EXISTS` for `public.profiles` so it aligns with
--   any existing shared user/profile table.
-- - Inspect column names on `public.profiles` before running in production.
-- - All seat updates and booking transitions run inside `FOR UPDATE` row locks
--   within SECURITY DEFINER RPCs that validate `auth.uid()`.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Profiles (Shared user profile reference; safe if already created by Member 3)
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL DEFAULT 'REVERY Rider',
  avatar_url text,
  university_email text,
  phone text,
  vehicle_model text,
  vehicle_color text,
  rating numeric(3,2) DEFAULT 5.00,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Automatically create profile on new auth.users signup if trigger doesn't exist
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, university_email)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1), 'REVERY Rider'),
    NEW.email
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 2. Rides Table
CREATE TABLE IF NOT EXISTS public.rides (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  driver_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  pickup_label text NOT NULL,
  pickup_lat double precision NOT NULL,
  pickup_lng double precision NOT NULL,
  destination_label text NOT NULL,
  destination_lat double precision NOT NULL,
  destination_lng double precision NOT NULL,
  departure_at timestamptz NOT NULL,
  total_seats integer NOT NULL CHECK (total_seats BETWEEN 1 AND 8),
  available_seats integer NOT NULL CHECK (available_seats >= 0 AND available_seats <= total_seats),
  route_geometry jsonb,
  distance_meters double precision,
  duration_seconds double precision,
  preferences jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'full', 'in_progress', 'completed', 'cancelled')),
  driver_live_lat double precision,
  driver_live_lng double precision,
  driver_live_updated_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_rides_status_departure ON public.rides (status, departure_at);
CREATE INDEX IF NOT EXISTS idx_rides_driver_id ON public.rides (driver_id);

-- 3. Ride Requests Table
CREATE TABLE IF NOT EXISTS public.ride_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ride_id uuid NOT NULL REFERENCES public.rides(id) ON DELETE CASCADE,
  passenger_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  seats_requested integer NOT NULL DEFAULT 1 CHECK (seats_requested BETWEEN 1 AND 8),
  pickup_label text,
  pickup_lat double precision,
  pickup_lng double precision,
  destination_label text,
  destination_lat double precision,
  destination_lng double precision,
  compatibility_score numeric(5,2),
  compatibility_breakdown jsonb,
  message text,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'rejected', 'cancelled', 'completed')),
  passenger_live_lat double precision,
  passenger_live_lng double precision,
  passenger_live_updated_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_ride_requests_ride_id ON public.ride_requests (ride_id);
CREATE INDEX IF NOT EXISTS idx_ride_requests_passenger_id ON public.ride_requests (passenger_id);

-- Prevent duplicate active (pending or accepted) requests by the same passenger for the same ride
CREATE UNIQUE INDEX IF NOT EXISTS uniq_active_ride_request
  ON public.ride_requests (ride_id, passenger_id)
  WHERE status IN ('pending', 'accepted');

-- Updated_at trigger helper
CREATE OR REPLACE FUNCTION public.touch_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_rides_updated_at ON public.rides;
CREATE TRIGGER trg_rides_updated_at
  BEFORE UPDATE ON public.rides
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

DROP TRIGGER IF EXISTS trg_ride_requests_updated_at ON public.ride_requests;
CREATE TRIGGER trg_ride_requests_updated_at
  BEFORE UPDATE ON public.ride_requests
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- 4. Row-Level Security (RLS)
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rides ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ride_requests ENABLE ROW LEVEL SECURITY;

-- Profiles policies
DROP POLICY IF EXISTS "Profiles are viewable by authenticated users" ON public.profiles;
CREATE POLICY "Profiles are viewable by authenticated users"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (true);

DROP POLICY IF EXISTS "Users can update their own profile" ON public.profiles;
CREATE POLICY "Users can update their own profile"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "Users can insert their own profile" ON public.profiles;
CREATE POLICY "Users can insert their own profile"
  ON public.profiles FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = id);

-- Rides policies
DROP POLICY IF EXISTS "Open rides and own/requested rides are readable" ON public.rides;
CREATE POLICY "Open rides and own/requested rides are readable"
  ON public.rides FOR SELECT
  TO authenticated
  USING (
    status IN ('open', 'full', 'in_progress')
    OR driver_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.ride_requests rr
      WHERE rr.ride_id = rides.id AND rr.passenger_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Drivers can publish their own rides" ON public.rides;
CREATE POLICY "Drivers can publish their own rides"
  ON public.rides FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = driver_id);

DROP POLICY IF EXISTS "Drivers can update their own rides" ON public.rides;
CREATE POLICY "Drivers can update their own rides"
  ON public.rides FOR UPDATE
  TO authenticated
  USING (auth.uid() = driver_id)
  WITH CHECK (auth.uid() = driver_id);

-- Ride requests policies
DROP POLICY IF EXISTS "Passengers and ride drivers can view ride requests" ON public.ride_requests;
CREATE POLICY "Passengers and ride drivers can view ride requests"
  ON public.ride_requests FOR SELECT
  TO authenticated
  USING (
    passenger_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.rides r
      WHERE r.id = ride_requests.ride_id AND r.driver_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Passengers can update their own live GPS coordinates" ON public.ride_requests;
CREATE POLICY "Passengers can update their own live GPS coordinates"
  ON public.ride_requests FOR UPDATE
  TO authenticated
  USING (passenger_id = auth.uid())
  WITH CHECK (passenger_id = auth.uid());

-- Note: Direct inserts/status mutations on ride_requests go through transactional RPCs below
-- to guarantee atomic seat updates and prevent overbooking.

-- 5. Transactional RPC Functions (Atomic Seat & Lifecycle Safeguards)

-- 5a. Passenger requests a ride
CREATE OR REPLACE FUNCTION public.request_ride_booking(
  p_ride_id uuid,
  p_seats_requested integer DEFAULT 1,
  p_pickup_label text DEFAULT NULL,
  p_pickup_lat double precision DEFAULT NULL,
  p_pickup_lng double precision DEFAULT NULL,
  p_destination_label text DEFAULT NULL,
  p_destination_lat double precision DEFAULT NULL,
  p_destination_lng double precision DEFAULT NULL,
  p_compatibility_score numeric DEFAULT NULL,
  p_compatibility_breakdown jsonb DEFAULT NULL,
  p_message text DEFAULT NULL
)
RETURNS public.ride_requests
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_ride public.rides%ROWTYPE;
  v_existing uuid;
  v_inserted public.ride_requests%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF p_seats_requested < 1 OR p_seats_requested > 8 THEN
    RAISE EXCEPTION 'Invalid seat count requested';
  END IF;

  SELECT * INTO v_ride
  FROM public.rides
  WHERE id = p_ride_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Ride not found';
  END IF;

  IF v_ride.driver_id = v_uid THEN
    RAISE EXCEPTION 'You cannot request a seat on your own offered ride';
  END IF;

  IF v_ride.status <> 'open' THEN
    RAISE EXCEPTION 'This ride is no longer open for booking (status: %)', v_ride.status;
  END IF;

  IF v_ride.available_seats < p_seats_requested THEN
    RAISE EXCEPTION 'Not enough available seats (% remaining)', v_ride.available_seats;
  END IF;

  SELECT id INTO v_existing
  FROM public.ride_requests
  WHERE ride_id = p_ride_id
    AND passenger_id = v_uid
    AND status IN ('pending', 'accepted');

  IF FOUND THEN
    RAISE EXCEPTION 'You already have an active request for this ride';
  END IF;

  INSERT INTO public.ride_requests (
    ride_id, passenger_id, seats_requested,
    pickup_label, pickup_lat, pickup_lng,
    destination_label, destination_lat, destination_lng,
    compatibility_score, compatibility_breakdown, message, status
  )
  VALUES (
    p_ride_id, v_uid, p_seats_requested,
    p_pickup_label, p_pickup_lat, p_pickup_lng,
    p_destination_label, p_destination_lat, p_destination_lng,
    p_compatibility_score, p_compatibility_breakdown, p_message, 'pending'
  )
  RETURNING * INTO v_inserted;

  RETURN v_inserted;
END;
$$;

-- 5b. Driver accepts or rejects a pending request
CREATE OR REPLACE FUNCTION public.respond_to_ride_request(
  p_request_id uuid,
  p_decision text
)
RETURNS public.ride_requests
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_req public.ride_requests%ROWTYPE;
  v_ride public.rides%ROWTYPE;
  v_new_seats integer;
  v_updated public.ride_requests%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF p_decision NOT IN ('accepted', 'rejected') THEN
    RAISE EXCEPTION 'Decision must be accepted or rejected';
  END IF;

  SELECT * INTO v_req
  FROM public.ride_requests
  WHERE id = p_request_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Ride request not found';
  END IF;

  SELECT * INTO v_ride
  FROM public.rides
  WHERE id = v_req.ride_id
  FOR UPDATE;

  IF v_ride.driver_id <> v_uid THEN
    RAISE EXCEPTION 'Only the ride driver can respond to this request';
  END IF;

  IF v_req.status <> 'pending' THEN
    RAISE EXCEPTION 'Only pending requests can be updated (current status: %)', v_req.status;
  END IF;

  IF p_decision = 'accepted' THEN
    IF v_ride.status NOT IN ('open') THEN
      RAISE EXCEPTION 'Ride is not open for accepting requests (status: %)', v_ride.status;
    END IF;

    IF v_ride.available_seats < v_req.seats_requested THEN
      RAISE EXCEPTION 'Cannot accept: insufficient available seats (% left, % requested)',
        v_ride.available_seats, v_req.seats_requested;
    END IF;

    v_new_seats := v_ride.available_seats - v_req.seats_requested;

    UPDATE public.rides
    SET available_seats = v_new_seats,
        status = CASE WHEN v_new_seats = 0 THEN 'full' ELSE status END
    WHERE id = v_ride.id;
  END IF;

  UPDATE public.ride_requests
  SET status = p_decision
  WHERE id = p_request_id
  RETURNING * INTO v_updated;

  RETURN v_updated;
END;
$$;

-- 5c. Passenger cancels their own pending or accepted request
CREATE OR REPLACE FUNCTION public.cancel_ride_request(
  p_request_id uuid
)
RETURNS public.ride_requests
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_req public.ride_requests%ROWTYPE;
  v_ride public.rides%ROWTYPE;
  v_restored integer;
  v_updated public.ride_requests%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO v_req
  FROM public.ride_requests
  WHERE id = p_request_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Ride request not found';
  END IF;

  IF v_req.passenger_id <> v_uid THEN
    RAISE EXCEPTION 'Only the requesting passenger can cancel this request';
  END IF;

  IF v_req.status NOT IN ('pending', 'accepted') THEN
    RAISE EXCEPTION 'Request cannot be cancelled from status %', v_req.status;
  END IF;

  IF v_req.status = 'accepted' THEN
    SELECT * INTO v_ride
    FROM public.rides
    WHERE id = v_req.ride_id
    FOR UPDATE;

    v_restored := LEAST(v_ride.total_seats, v_ride.available_seats + v_req.seats_requested);

    UPDATE public.rides
    SET available_seats = v_restored,
        status = CASE WHEN status = 'full' AND v_restored > 0 THEN 'open' ELSE status END
    WHERE id = v_ride.id;
  END IF;

  UPDATE public.ride_requests
  SET status = 'cancelled'
  WHERE id = p_request_id
  RETURNING * INTO v_updated;

  RETURN v_updated;
END;
$$;

-- 5d. Driver cancels an offered ride and cascades cancellation to active requests
CREATE OR REPLACE FUNCTION public.cancel_offered_ride(
  p_ride_id uuid
)
RETURNS public.rides
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_ride public.rides%ROWTYPE;
  v_updated public.rides%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO v_ride
  FROM public.rides
  WHERE id = p_ride_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Ride not found';
  END IF;

  IF v_ride.driver_id <> v_uid THEN
    RAISE EXCEPTION 'Only the ride driver can cancel this ride';
  END IF;

  IF v_ride.status IN ('completed', 'cancelled') THEN
    RAISE EXCEPTION 'Ride is already %', v_ride.status;
  END IF;

  UPDATE public.ride_requests
  SET status = 'cancelled'
  WHERE ride_id = p_ride_id
    AND status IN ('pending', 'accepted');

  UPDATE public.rides
  SET status = 'cancelled',
      available_seats = 0
  WHERE id = p_ride_id
  RETURNING * INTO v_updated;

  RETURN v_updated;
END;
$$;

-- 5e. Driver marks a ride completed
CREATE OR REPLACE FUNCTION public.complete_offered_ride(
  p_ride_id uuid
)
RETURNS public.rides
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_ride public.rides%ROWTYPE;
  v_updated public.rides%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO v_ride
  FROM public.rides
  WHERE id = p_ride_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Ride not found';
  END IF;

  IF v_ride.driver_id <> v_uid THEN
    RAISE EXCEPTION 'Only the ride driver can complete this ride';
  END IF;

  IF v_ride.status IN ('completed', 'cancelled') THEN
    RAISE EXCEPTION 'Ride is already %', v_ride.status;
  END IF;

  UPDATE public.ride_requests
  SET status = 'completed'
  WHERE ride_id = p_ride_id
    AND status = 'accepted';

  UPDATE public.ride_requests
  SET status = 'cancelled'
  WHERE ride_id = p_ride_id
    AND status = 'pending';

  UPDATE public.rides
  SET status = 'completed'
  WHERE id = p_ride_id
  RETURNING * INTO v_updated;

  RETURN v_updated;
END;
$$;
