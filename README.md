# Revery — Living 3D World (separate test project)

This is a separate working copy of the supplied Revery source project. It does not overwrite the original folder or change its Git remote. Existing ride, GPS, OSM, Supabase, avatar, ecosystem, wallet and community modules have been retained and extended.

## Enhancements in this build

- App entry opens directly into the persistent React Three Fiber world, with no separate “3D world” landing page.
- The Ecosystem route opens as its own full-screen island portal rather than a small dashboard overlay.
- Added distinct 3D flora: Flame-of-the-Forest and Jacaranda trees, Hibiscus and Bougainvillea shrubs, Bluebell flowers, meadow grass and Pampas grass. The database catalog migration seeds these species.
- Added a road-following snap for GPS drift: when the GPS point is close to a mapped road, the avatar is gently moved onto the road surface rather than appearing inside a building footprint.
- Rebuilt miniature roads as flat asphalt ribbons with pale shoulders, road-class widths and yellow lane markings, closer to the supplied diorama references. Existing Overpass/OpenStreetMap buildings, parks, landmarks and OSRM route data are retained.
- Added car and bike route-preview choices. The avatar is seated/riding on the animated preview vehicle, and the camera follows the route preview. Preview coins are visual-only and never enter the wallet.
- Community friend cards now render the friend's saved avatar loadout. Friends can visit one another's saved 3D grove and send/accept biodiversity Grove Duel invitations. Grove scores compare unique unlocked plant species.
- Added a game-style rewards shelf, coin balance, trophy/achievement count and a visual Gem currency state. Gems are marked locked; no fake gem balance is created. When there are no verified commercial offers, the shelf shows original Revery cosmetic reward-skin previews (Trail Pass, Diamond Drop, Duo Trophy) clearly labelled as visual-only rather than fabricated vouchers.
- Added reference images supplied for this enhancement under `design-references/`.

## 3D mobility implementation update

- The main world remains the persistent dashboard. The accepted-sample-ride action in **My Rides** can now load an OSRM route, fetch OSM geography around its pickup when available, and launch a clearly labelled simulated car or bike journey in that world, using the current vehicle selection.
- Car and bike wheels rotate while the vehicle travels. The existing avatar rig now has a seated riding pose, and the vehicle turns to follow each route segment.
- The route is rendered as a continuous highlighted road ribbon. Route coordinates are no longer discarded just because they fall outside the initial small local-world window; the world ground and camera follow range were expanded for longer routes.
- Four animated checkpoints are placed along the route and are marked reached as the journey progresses. The completed vehicle remains at the destination and the journey state becomes `completed`.
- The map route panel offers two distinct actions: **Animate demo ride** (accelerated visual simulation) and **Follow live GPS**. Live GPS is enabled only when tracking is active and the device is within 100 m of the route start. In live mode the 3D vehicle follows the device's own `watchPosition` coordinates, and route progress is advanced only while the device remains reasonably close to the route.
- Live GPS mode is a device-location visualisation. It is not a remote driver feed, a confirmed ride, or a substitute for a real-time driver-location backend. Sample-ride launch is also a demonstration and does not create a driver booking or payment.

## Verification status for this ZIP

- The modified JavaScript/TypeScript JSX files passed a TypeScript transpilation syntax check.
- A full `npm run build` could not be completed in this environment: `npm ci` timed out twice and left an incomplete `node_modules` directory, after which TypeScript reported missing dependency type packages. This is an environment/dependency-install limitation, not a successful build.
- Browser rendering, desktop/mobile interaction, external OSM/OSRM availability, and actual device GPS movement have not been end-to-end tested here. Re-run `npm ci`, `npm run build`, and `npm test` on a machine with working npm registry access before merging.

## Voucher and sponsorship honesty fixes

- Removed the locally generated demo partner voucher catalogue from the fallback UI. The app no longer displays invented partner names, offers, discounts, stock, partner balances or locally generated redemption codes as commercial vouchers. Local preview wallet coins are labelled Preview RC; they are not commercial partner balances.
- Migration `004_disable_demo_partner_vouchers.sql` disables the seeded sample partner offers and adds a `redemption_enabled` provider gate. Voucher offers appear only when that gate is explicitly enabled by a real integration.
- The voucher redemption RPC now fails closed. It will not deduct coins or generate a fake code while commercial partner redemption is not connected.
- Ecosystem sponsorship is displayed in INR preview amounts (₹5, ₹8, ₹10). Clicking a sponsorship preview explains that no payment was taken. There is no payment gateway or verified planting partner configured in this project, so it does not create a real contribution or planting claim.
- Old USD planting-ledger rows are labelled legacy demo records; they are not proof of a real payment or tree planting.

## Figma design companion

Editable Figma Design file with Explore, Active Ride, Ecosystem portal and arcade-style Rewards screens:

https://www.figma.com/design/0OlIqVa0dBNchbFmsQKcnu

The original Figma Make file was not overwritten.

## Run locally

Requirements: Node.js 20+ and npm.

```bash
npm ci
cp .env.example .env.local
npm run dev
```

On Windows PowerShell:

```powershell
Copy-Item .env.example .env.local
npm ci
npm run dev
```

Open the local URL printed by Vite. For phone testing, connect the phone and laptop to the same Wi-Fi. Browser GPS requires HTTPS or localhost and explicit location permission; a plain LAN URL may not be treated as a secure context by every browser.

## Supabase setup

1. Use a separate Supabase project for isolated testing, or deliberately point this variant to your existing Revery project if you want to reuse its current data. The ZIP does not create a database automatically.
2. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` to `.env.local`. Never put a service-role key in a `VITE_` variable or browser code.
3. Review the existing migration history before applying migrations. If migrations 001–003 are already applied, apply only `004_disable_demo_partner_vouchers.sql` after reviewing it. If using a new database, apply migrations in order.
4. Migration 004 adds new flora catalog entries, the Grove Duel table and RLS policies, friend-readable avatar/grove data, disables demo vouchers and prevents unbacked voucher redemption.

## Live vs preview boundaries

- GPS, OpenStreetMap/Overpass roads/buildings/landmarks, geocoding and OSRM route geometry are live external data when services respond and the user grants location permission.
- The animated car/bike follows an OSRM route in demo mode, and an accepted sample ride can launch that demo in the main world. Live mode follows the device's own GPS position. Neither mode is a real driver vehicle feed; a real in-progress driver location must still come from an authenticated backend/driver device.
- Preview coins are not wallet transactions. The current 2× efficient-route calculation is a visual estimate based on route geometry, not a verified comparison against alternative routes. Do not advertise it as a live earning rule until the backend calculates and awards it after a verified ride.
- Commercial partner vouchers are intentionally hidden until real partner catalogue and redemption endpoints exist.
- Sponsorship buttons show rupee amounts for UX preview only. Connect a payment provider and verified planting partner before collecting money or claiming a physical tree was planted.
- Grove Duel invitations, accept/decline state and unlocked-species counts use Supabase. They compare virtual inventory only, not real-world biodiversity.

## Before merging

- Test auth, ride creation/request/acceptance, wallet ledger, GPS, routing, friend avatar visibility, friend grove access and Grove Duel RLS with two test accounts.
- Confirm the selected route uses the right travel profile (pedestrian vs vehicle) and that live ride progress comes from the actual ride record/driver GPS before connecting wallet rewards.
- Implement server-side route-efficiency scoring and idempotent 2× rewards before awarding coins.
- Integrate a real voucher partner and redemption adapter before enabling any `redemption_enabled` offer.
- Integrate a payment provider and independently verifiable planting partner before converting the rupee sponsorship preview into checkout.
- Merge selectively after reviewing the diff; do not replace the original `.env`, Supabase project or Git remote automatically.

## Project checks

```bash
npm run build
npm test
```

Run these locally after `npm ci`. Dependency installation timed out in the build environment, so the modified source has not been build-verified here. No production credentials are included.

## Offer Ride → 3D Driver Journey (added)

The Offer a Ride portal now includes a **Drive this offered route in Revery 3D** control. After choosing pickup and destination and waiting for the OSRM route, select a car or bike and launch the route into the existing main 3D world. The launcher sets the same world origin and route state consumed by `GameWorld`, attempts to load nearby OpenStreetMap surroundings, and starts the existing animated vehicle/rider journey.

Five glowing coin pickups are rendered along the route. The vehicle journey collects each pickup once, updates the in-world preview coin count, and removes collected pickups from the scene. The same collection logic applies to demo and live-device-GPS journeys. These route pickups are **preview coins only** and do not credit the authenticated Revery wallet; wallet rewards require a trusted backend reward transaction.

To use it: open **Offer a Ride**, choose pickup and destination, wait for the calculated road route, choose **Car** or **Bike**, then select **Launch car journey** or **Launch bike journey**. The trip is explicitly a simulation, not a real driver booking or remote driver GPS feed.

## Multi-region real-world explorer

The existing `MobilityMap` is MapLibre-based and now supports remote browsing without requiring GPS permission. It starts at the last explored region, the current GPS location, or a Bengaluru overview fallback; users can search OpenStreetMap places, pan globally, zoom from country/city to street level, and load the selected region into the existing 3D world. GPS tracking remains separate from remote map exploration so selecting another city does not move the player's avatar to an unrelated GPS coordinate or erase game progress.

Geographic map tiles are streamed by MapLibre from the configurable `VITE_MAPLIBRE_STYLE_URL` style (default: OpenFreeMap Liberty, using OpenStreetMap data). Building extrusion, route overlays, map attribution, and layer visibility are attached to the active style. The selected map center is also used to request a small nearby OSM extract through the existing Overpass-based 3D world loader; the browser does not download a country's full road/building dataset. The OSM/Nominatim and public Overpass endpoints are community services with usage limits; production deployments should use suitable hosted providers or a rate-limited backend proxy and follow each provider's terms.

The map labels the basemap as static geographic data. Live traffic is **not** fabricated: it remains unavailable unless `VITE_TRAFFIC_TILE_URL` points to a genuine traffic raster tile endpoint. For providers requiring credentials, configure a same-origin backend proxy URL instead of putting private API keys in any `VITE_*` variable. `VITE_TRAFFIC_ATTRIBUTION` and `VITE_TRAFFIC_UPDATED_AT` are optional provider attribution and provider-supplied update time. Without a provider, live traffic, incidents, closures, live transit feeds, and bike-share availability are explicitly reported as unavailable; transit/parking/POI information visible in the basemap is static OSM mapping data.

## Friendships, avatar meetups and direct chat

The Community portal now includes a **Hang out** action on each accepted-friend card. It opens a shared social-space scene showing both saved 3D avatar loadouts. Friends can trigger synchronized Wave, Celebrate, Walk and Relax animations, and use the direct-message panel.

For persistent one-to-one chat, apply `supabase/migrations/20261205000100_revery_friend_chat.sql` to the same Supabase project used by Revery. The migration creates `friend_messages`, indexes conversation lookups, and enables row-level security so only the two participants can read a conversation and only accepted friends can send messages. The client refreshes the open conversation every five seconds. In Preview Mode, avatar emotes remain interactive, but messages are not delivered or persisted; connect Supabase and apply the migration to enable real chat between accounts.

Friend chat requires the existing `friendships` table with `requester_id`, `addressee_id`, and `status` columns, matching the `002_member3_full_platform.sql` schema used by the current community service.
