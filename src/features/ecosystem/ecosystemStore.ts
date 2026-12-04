import { create } from 'zustand';
import {
  getEcosystemCatalogAndInventory,
  purchaseSpecialPlantSimulated,
  saveEcosystemPlacements,
  unlockEcosystemPlant,
} from '../sustainability/sustainabilityService';
import type {
  EcosystemInventoryItem,
  PlacedEcosystemItem,
  PlantCatalogItem,
  PlantingLedgerRecord,
} from '../sustainability/types';

interface EcosystemState {
  catalog: PlantCatalogItem[];
  inventory: EcosystemInventoryItem[];
  items: PlacedEcosystemItem[];
  islandTheme: string;
  ledger: PlantingLedgerRecord[];
  selectedInstanceId: string | null;
  activePlacementPlantId: string | null;
  loading: boolean;
  saving: boolean;
  dirty: boolean;
  loadedForUserId: string | null;
  loadForUser: (userId: string, force?: boolean) => Promise<void>;
  setIslandTheme: (theme: string) => void;
  selectInstance: (instanceId: string | null) => void;
  setActivePlacementPlantId: (plantId: string | null) => void;
  placeItemAt: (x: number, z: number) => void;
  moveItem: (instanceId: string, dx: number, dz: number) => void;
  rotateItem: (instanceId: string, deltaRad: number) => void;
  scaleItem: (instanceId: string, deltaScale: number) => void;
  removeItem: (instanceId: string) => void;
  saveLayout: (userId: string) => Promise<void>;
  unlockWithCoins: (userId: string, plantId: string) => Promise<void>;
  buySpecialPlantSimulated: (userId: string, plantId: string) => Promise<PlantingLedgerRecord>;
}

const clampRadius = (x: number, z: number): { x: number; z: number } => {
  const maxR = 4.2;
  const dist = Math.hypot(x, z);
  if (dist <= maxR) return { x: Number(x.toFixed(2)), z: Number(z.toFixed(2)) };
  const ratio = maxR / dist;
  return { x: Number((x * ratio).toFixed(2)), z: Number((z * ratio).toFixed(2)) };
};

export const useEcosystemStore = create<EcosystemState>((set, get) => ({
  catalog: [],
  inventory: [],
  items: [],
  islandTheme: 'emerald_terrace',
  ledger: [],
  selectedInstanceId: null,
  activePlacementPlantId: null,
  loading: false,
  saving: false,
  dirty: false,
  loadedForUserId: null,

  loadForUser: async (userId: string, force = false) => {
    if (!force && get().loadedForUserId === userId) return;
    set({ loading: true });
    try {
      const data = await getEcosystemCatalogAndInventory(userId);
      set({
        catalog: data.catalog,
        inventory: data.inventory,
        items: data.placements.items ?? [],
        islandTheme: data.placements.island_theme || 'emerald_terrace',
        ledger: data.ledger,
        loadedForUserId: userId,
        dirty: false,
      });
    } finally {
      set({ loading: false });
    }
  },

  setIslandTheme: (theme) => set({ islandTheme: theme, dirty: true }),
  selectInstance: (instanceId) => set({ selectedInstanceId: instanceId }),
  setActivePlacementPlantId: (plantId) => set({ activePlacementPlantId: plantId }),

  placeItemAt: (rawX, rawZ) => {
    const { activePlacementPlantId, catalog, items } = get();
    if (!activePlacementPlantId) return;
    const plant = catalog.find((p) => p.id === activePlacementPlantId);
    if (!plant) return;
    const { x, z } = clampRadius(rawX, rawZ);
    const created: PlacedEcosystemItem = {
      instanceId: `inst-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      plantId: plant.id,
      modelKey: plant.model_key,
      name: plant.name,
      x,
      z,
      rotationY: 0,
      scale: 1,
    };
    set({
      items: [...items, created],
      selectedInstanceId: created.instanceId,
      activePlacementPlantId: null,
      dirty: true,
    });
  },

  moveItem: (instanceId, dx, dz) =>
    set((state) => ({
      items: state.items.map((item) => {
        if (item.instanceId !== instanceId) return item;
        const clamped = clampRadius(item.x + dx, item.z + dz);
        return { ...item, ...clamped };
      }),
      dirty: true,
    })),

  rotateItem: (instanceId, deltaRad) =>
    set((state) => ({
      items: state.items.map((item) =>
        item.instanceId === instanceId ? { ...item, rotationY: item.rotationY + deltaRad } : item
      ),
      dirty: true,
    })),

  scaleItem: (instanceId, deltaScale) =>
    set((state) => ({
      items: state.items.map((item) =>
        item.instanceId === instanceId
          ? { ...item, scale: Math.max(0.65, Math.min(1.65, Number((item.scale + deltaScale).toFixed(2)))) }
          : item
      ),
      dirty: true,
    })),

  removeItem: (instanceId) =>
    set((state) => ({
      items: state.items.filter((i) => i.instanceId !== instanceId),
      selectedInstanceId: state.selectedInstanceId === instanceId ? null : state.selectedInstanceId,
      dirty: true,
    })),

  saveLayout: async (userId: string) => {
    set({ saving: true });
    try {
      await saveEcosystemPlacements(userId, get().islandTheme, get().items);
      set({ dirty: false });
    } finally {
      set({ saving: false });
    }
  },

  unlockWithCoins: async (userId: string, plantId: string) => {
    const unlocked = await unlockEcosystemPlant(userId, plantId);
    set((state) => ({
      inventory: [...state.inventory, unlocked],
      activePlacementPlantId: plantId,
    }));
  },

  buySpecialPlantSimulated: async (userId: string, plantId: string) => {
    const ledgerEntry = await purchaseSpecialPlantSimulated(userId, plantId);
    await get().loadForUser(userId, true);
    set({ activePlacementPlantId: plantId });
    return ledgerEntry;
  },
}));
