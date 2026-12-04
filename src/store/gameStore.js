import { create } from 'zustand'

export const useGameStore = create((set) => ({
  activeView: 'explore',
  coins: 1280,
  xp: 68,
  seeds: 12,
  trees: 18,
  gpsStatus: 'idle',
  locationLabel: 'Sanctuary preview',
  gpsRequest: 0,
  osmSummary: null,
  setView: (activeView) => set({ activeView }),
  closeView: () => set({ activeView: 'explore' }),
  requestLocation: () =>
    set((state) => ({ gpsStatus: 'locating', gpsRequest: state.gpsRequest + 1 })),
  setGpsState: (gpsStatus, locationLabel, osmSummary = null) =>
    set({ gpsStatus, locationLabel, osmSummary }),
  collectSeed: () =>
    set((state) => ({
      seeds: state.seeds + 1,
      coins: state.coins + 8,
      xp: Math.min(100, state.xp + 3),
    })),
}))
