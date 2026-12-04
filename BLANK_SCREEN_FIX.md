# Revery blank-screen startup fix

This patch addresses two common startup failures found in the project source:

1. Supabase session restoration could leave the app in its startup state forever if the auth request stalled or rejected. Startup now has an 8-second failsafe, catches session errors, and does not wait for the profile query before rendering the app shell.
2. React render failures now show an on-screen recovery panel with the error message and a Reload button instead of silently leaving a black screen.
3. The 3D scene's Suspense fallback now shows a visible `Preparing your Revery world…` indicator rather than rendering nothing while lazy resources resolve.

## Run

From the extracted project folder:

```powershell
npm ci
npm run dev
```

Open the localhost URL printed by Vite. Do not open `index.html` directly.

## If it still fails

1. Open the app in Chrome.
2. Press `F12` and select **Console**.
3. Reload the page (`Ctrl+R`).
4. Copy the first red error and send it with the terminal output from `npm run dev`.

The project dependencies could not be installed in the packaging environment because `npm ci` timed out, so this patch has not been build-tested here. The ZIP archive itself is checked for integrity.
