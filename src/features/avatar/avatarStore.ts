import { create } from 'zustand';
import {
  DEFAULT_AVATAR_LOADOUT,
  getAvatarLoadout,
  saveAvatarLoadout,
  type AvatarLoadout,
} from '../sustainability/sustainabilityService';
import {
  ACCESSORIES,
  ANIMATIONS,
  HAIR_COLORS,
  HAIRSTYLES,
  OUTFIT_COLORS,
  OUTFITS,
  SHOES,
  SKIN_TONES,
} from './avatarCatalog';

interface AvatarState {
  loadout: AvatarLoadout;
  loading: boolean;
  saving: boolean;
  loadedForUserId: string | null;
  dirty: boolean;
  loadForUser: (userId: string) => Promise<void>;
  updateField: <K extends keyof AvatarLoadout>(key: K, value: AvatarLoadout[K]) => void;
  randomize: () => void;
  saveForUser: (userId: string) => Promise<void>;
}

const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];

export const useAvatarStore = create<AvatarState>((set, get) => ({
  loadout: DEFAULT_AVATAR_LOADOUT,
  loading: false,
  saving: false,
  loadedForUserId: null,
  dirty: false,

  loadForUser: async (userId: string) => {
    if (get().loadedForUserId === userId) return;
    set({ loading: true });
    try {
      const loadout = await getAvatarLoadout(userId);
      set({ loadout, loadedForUserId: userId, dirty: false });
    } finally {
      set({ loading: false });
    }
  },

  updateField: (key, value) =>
    set((state) => ({
      loadout: { ...state.loadout, [key]: value },
      dirty: true,
    })),

  randomize: () =>
    set({
      loadout: {
        gender: Math.random() > 0.5 ? 'female' : 'male',
        skin_tone: pick(SKIN_TONES).hex,
        hairstyle: pick(HAIRSTYLES).id,
        hair_color: pick(HAIR_COLORS).hex,
        outfit: pick(OUTFITS).id,
        outfit_color: pick(OUTFIT_COLORS).hex,
        shoes: pick(SHOES).id,
        accessory: pick(ACCESSORIES).id,
        animation: pick(ANIMATIONS).id,
      },
      dirty: true,
    }),

  saveForUser: async (userId: string) => {
    set({ saving: true });
    try {
      await saveAvatarLoadout(userId, get().loadout);
      set({ dirty: false, loadedForUserId: userId });
    } finally {
      set({ saving: false });
    }
  },
}));
