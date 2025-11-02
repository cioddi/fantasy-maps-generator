import { create } from 'zustand';
import type { WorldConfig } from '../types';
import { BiomeType, TerrainAlgorithm } from '../types';

const DEFAULT_CONFIG: WorldConfig = {
  seed: Math.floor(Math.random() * 1000000),
  terrainAlgorithm: TerrainAlgorithm.DOMAIN_WARPING,
  worldAge: 5,
  waterLevel: 5,
  mountainDensity: 5,
  erosionStrength: 5,
  climateVariation: 5,
  temperature: 5,
  rainfall: 5,
  volcanism: 5,
  tectonicActivity: 5,
  enabledBiomes: Object.values(BiomeType),
};

interface ConfigState {
  config: WorldConfig;
  setConfig: (config: Partial<WorldConfig>) => void;
  resetConfig: () => void;
  generateNewSeed: () => void;
}

export const useConfigStore = create<ConfigState>((set) => ({
  config: DEFAULT_CONFIG,
  setConfig: (newConfig) =>
    set((state) => ({ config: { ...state.config, ...newConfig } })),
  resetConfig: () => set({ config: DEFAULT_CONFIG }),
  generateNewSeed: () =>
    set((state) => ({
      config: { ...state.config, seed: Math.floor(Math.random() * 1000000) },
    })),
}));
