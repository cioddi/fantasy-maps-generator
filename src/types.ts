export const TerrainAlgorithm = {
  DOMAIN_WARPING: 'domain_warping',
  CONTINENT_MASK: 'continent_mask',
  EROSION_BASIN: 'erosion_basin',
  TECTONIC_PLATES: 'tectonic_plates',
  LAYERED_BIOME: 'layered_biome',
} as const;

export type TerrainAlgorithm = typeof TerrainAlgorithm[keyof typeof TerrainAlgorithm];

export interface WorldConfig {
  seed: number;
  terrainAlgorithm: TerrainAlgorithm;
  worldAge: number;
  waterLevel: number;
  mountainDensity: number;
  erosionStrength: number;
  climateVariation: number;
  temperature: number;
  rainfall: number;
  volcanism: number;
  tectonicActivity: number;
  enabledBiomes: BiomeType[];
}

export interface WorldData {
  heightmap: Float32Array;
  moisture: Float32Array;
  temperature: Float32Array;
  width: number;
  height: number;
  seed: number;
}

export const BiomeType = {
  TUNDRA: 'tundra',
  TAIGA: 'taiga',
  TEMPERATE_FOREST: 'temperate_forest',
  GRASSLAND: 'grassland',
  TROPICAL_RAINFOREST: 'tropical_rainforest',
  SAVANNA: 'savanna',
  DESERT: 'desert',
  COASTAL: 'coastal',
  ALPINE: 'alpine',
} as const;

export type BiomeType = typeof BiomeType[keyof typeof BiomeType];

export interface TileData {
  z: number;
  x: number;
  y: number;
  blobURL: string;
}

export type GenerationStatus = 'idle' | 'generating' | 'ready' | 'error';

export interface WorkerMessage {
  type: 'progress' | 'tile' | 'complete' | 'error' | 'worldData';
  progress?: number;
  tile?: TileData;
  error?: string;
  worldData?: WorldData;
}
