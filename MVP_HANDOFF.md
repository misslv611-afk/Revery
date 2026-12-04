# Revery MVP handoff

This is a separate, merge-ready copy of the existing Figma Make export. It does not change the original Figma Make file or your main Git repository.

## Included working MVP flows

- 3D exploration scene built with React Three Fiber / Three.js.
- Browser foreground GPS using `watchPosition`; the avatar follows the device's real coordinates.
- Nearby real-world roads, building footprints, green spaces, water and named landmarks from OpenStreetMap Overpass.
- 2D mobility map using MapLibre with 3D building extrusions, live position marker, destination search and route overlay.
- Pedestrian route requests using Valhalla's pedestrian costing (not a driving route mislabeled as a walk).
- Avatar customizer with preview-mode local persistence or Supabase persistence.
- Wallet, coin transaction history, voucher catalogue/redemption, achievements, ecosystem inventory and community screens.
- New explicit walk session action. It accumulates GPS distance and, when Supabase is configured, creates/completes a `walking` ride through the database reward RPC. In preview mode it records a clearly labelled local preview reward.
- Existing SQL migrations are included under `supabase/migrations/`.

## Run locally

1. Install Node.js 20+.
2. Copy `.env.example` to `.env.local`.
3. For a no-backend demo, leave Supabase values blank. The app uses local preview data for the wallet, vouchers, avatar and profile.
4. For shared live accounts, configure `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` with the project's URL and publishable/anon key. Never put a service-role key in a browser app.
5. Install dependencies with `npm install`.
6. Start with `npm run dev`.
7. Run `npm test` and `npm run build` before merging.

## Supabase setup

Apply the migrations in order in a fresh Supabase project. Check `README.md` for the expected tables, RPC contract, RLS notes and preview-vs-live behavior. Do not blindly rerun schema migrations on a database that already has these objects; inspect the current schema first.

## Live mobility notes

- Browser GPS requires the user to grant location permission and a secure context (HTTPS; localhost is allowed for development). Location tracking is foreground-only; this is not background tracking when the browser is closed.
- MapLibre renders the basemap and 3D building extrusions. Nearby feature geometry comes from OpenStreetMap. OSM attribution must remain visible in production.
- Public Overpass, Nominatim and Valhalla endpoints are suitable for an MVP/demo only. They have capacity and usage limits and may throttle requests. For a public launch, use hosted/managed providers or self-hosted services and comply with each provider's policy.
- Pedestrian routing requires the configured Valhalla endpoint. A route failure is surfaced rather than silently falling back to a car route.
- GPS accuracy and device sampling vary. The walk tracker filters poor-accuracy fixes and implausible jumps; it is not anti-cheat or a safety-critical navigation system.

## Merge strategy

1. Create a new branch in the main repository, e.g. `feature/revery-mvp-integration`.
2. Compare the `src/` tree and `supabase/migrations/` with main before copying; preserve any newer work in main.
3. Merge feature folders first (`features/avatar`, `features/ecosystem`, `features/map`, `features/rewards`, `features/sustainability`, `features/rides`).
4. Merge shared app shell files (`App.tsx`, `App.css`, `index.css`, `store/gameStore.js`, `hooks/useMobilityController.js`, `services/`) carefully because they may conflict with your teammates' changes.
5. Apply database migrations only after checking which have already been applied.
6. Configure `.env.local` locally; do not commit it.
7. Run `npm test`, `npm run build`, and test GPS on a real phone over HTTPS before merging to main.

## Verification status in this handoff

The source tree and project configuration were inspected and targeted fixes were applied. A full dependency install/build could not be completed in this environment because npm registry downloads timed out and the required packages were not cached. Therefore this archive is a prepared MVP source handoff, not a claim that the final build was executed successfully here.
