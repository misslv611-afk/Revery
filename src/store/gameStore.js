import { create } from 'zustand'

export const useGameStore = create((set) => ({
  activeView: 'explore',
  seeds: 12,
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
  worldInteraction: null,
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
  setWorldInteraction: (worldInteraction) => set({ worldInteraction }),
  collectSeed: () =>
    set((state) => ({
      seeds: state.seeds + 1,
    })),
}))
