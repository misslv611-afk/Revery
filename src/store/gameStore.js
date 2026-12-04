import { create } from 'zustand'

export const useGameStore = create((set) => ({
  activeView: 'explore',
  coins: 1280,
  xp: 68,
  seeds: 12,
  trees: 18,
  gpsStatus: 'idle',
  gpsError: null,
  gpsReading: null,
  trackingEnabled: false,
  locationLabel: 'Location not enabled',
  osmSummary: null,
  worldData: null,
  worldOrigin: null,
  mapOpen: false,
  destination: null,
  route: null,
  routeStatus: 'idle',
  routeError: null,
  setView: (activeView) => set({ activeView }),
  closeView: () => set({ activeView: 'explore' }),
  requestLocation: () =>
    set({ gpsStatus: 'requesting', gpsError: null, trackingEnabled: true }),
  stopLocation: () =>
    set({ gpsStatus: 'stopped', trackingEnabled: false }),
  setGpsState: (gpsStatus, locationLabel, gpsError = null, osmSummary = null) =>
    set({ gpsStatus, locationLabel, gpsError, osmSummary }),
  setGpsReading: (gpsReading) => set({ gpsReading }),
  setWorldData: (worldData, worldOrigin) => set({ worldData, worldOrigin }),
  setMapOpen: (mapOpen) => set({ mapOpen }),
  setDestination: (destination) =>
    set({ destination, route: null, routeStatus: destination ? 'idle' : 'idle', routeError: null }),
  setRouteState: (routeStatus, route = null, routeError = null) =>
    set({ routeStatus, route, routeError }),
  collectSeed: () =>
    set((state) => ({
      seeds: state.seeds + 1,
      coins: state.coins + 8,
      xp: Math.min(100, state.xp + 3),
    })),
}))
