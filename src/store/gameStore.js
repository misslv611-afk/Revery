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
  worldFollowGps: true,
  selectedRegion: null,
  mapOpen: false,
  destination: null,
  route: null,
  routeStatus: 'idle',
  routeError: null,
  worldInteraction: null,
  journeyActive: false,
  journeyProgress: 0,
  journeyCoins: 0,
  journeyCollectedCoins: [],
  journeyVehicleType: 'car',
  journeyStatus: 'idle',
  journeyMode: 'demo',
  journeyCheckpoints: [],
  setView: (activeView) => set({ activeView }),
  closeView: () => set({ activeView: 'explore' }),
  requestLocation: () =>
    set({ gpsStatus: 'requesting', gpsError: null, trackingEnabled: true, worldFollowGps: true }),
  stopLocation: () =>
    set({ gpsStatus: 'stopped', trackingEnabled: false }),
  setGpsState: (gpsStatus, locationLabel, gpsError = null, osmSummary = null) =>
    set({ gpsStatus, locationLabel, gpsError, osmSummary }),
  setGpsReading: (gpsReading) => set({ gpsReading }),
  setWorldData: (worldData, worldOrigin) => set({ worldData, worldOrigin }),
  setWorldFollowGps: (worldFollowGps) => set({ worldFollowGps }),
  setSelectedRegion: (selectedRegion) => set({ selectedRegion }),
  setMapOpen: (mapOpen) => set({ mapOpen }),
  setDestination: (destination) =>
    set({ destination, route: null, routeStatus: destination ? 'idle' : 'idle', routeError: null }),
  setRouteState: (routeStatus, route = null, routeError = null) =>
    set({ routeStatus, route, routeError }),
  setWorldInteraction: (worldInteraction) => set({ worldInteraction }),
  setJourneyVehicleType: (journeyVehicleType) => set({ journeyVehicleType }),
  startJourney: (journeyVehicleType = 'car', journeyMode = 'demo') => set({
    journeyActive: true,
    journeyProgress: 0,
    journeyCoins: 0,
  journeyCollectedCoins: [],
    journeyVehicleType,
    journeyStatus: journeyMode === 'live' ? 'live-tracking' : 'previewing',
    journeyMode,
    journeyCheckpoints: [],
  }),
  stopJourney: () => set((state) => ({
    journeyActive: false,
    journeyStatus: state.journeyProgress >= 1 ? 'completed' : 'stopped',
  })),
  completeJourney: () => set({ journeyActive: false, journeyProgress: 1, journeyStatus: 'completed' }),
  setJourneyProgress: (journeyProgress) => set({ journeyProgress }),
  completeJourneyCheckpoint: (checkpointIndex) => set((state) => ({
    journeyCheckpoints: state.journeyCheckpoints.includes(checkpointIndex)
      ? state.journeyCheckpoints
      : [...state.journeyCheckpoints, checkpointIndex],
  })),
  collectJourneyCoin: (coinIndex, amount = 1) => set((state) => {
    if (state.journeyCollectedCoins.includes(coinIndex)) return state
    return { journeyCoins: state.journeyCoins + amount, journeyCollectedCoins: [...state.journeyCollectedCoins, coinIndex] }
  }),
  collectSeed: () =>
    set((state) => ({
      seeds: state.seeds + 1,
    })),
}))
