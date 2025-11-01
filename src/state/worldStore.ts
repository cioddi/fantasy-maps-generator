import { create } from 'zustand';
import type { TileData, GenerationStatus, WorkerMessage, WorldData } from '../types';

interface WorldState {
  status: GenerationStatus;
  progress: number;
  tiles: Map<string, TileData>;
  worldData: WorldData | null;
  error: string | null;
  worker: Worker | null;
  
  initializeWorker: () => void;
  startGeneration: () => void;
  handleWorkerMessage: (message: WorkerMessage) => void;
  clearWorld: () => void;
}

export const useWorldStore = create<WorldState>((set, get) => ({
  status: 'idle',
  progress: 0,
  tiles: new Map(),
  worldData: null,
  error: null,
  worker: null,

  initializeWorker: () => {
    const worker = new Worker(new URL('../workers/worldGenerator.worker.ts', import.meta.url), {
      type: 'module',
    });

    worker.onmessage = (e: MessageEvent<WorkerMessage>) => {
      get().handleWorkerMessage(e.data);
    };

    set({ worker });
  },

  startGeneration: () => {
    const { worker } = get();
    if (!worker) {
      set({ error: 'Worker not initialized' });
      return;
    }

    set({ status: 'generating', progress: 0, tiles: new Map(), error: null });
    
    const config = (window as any).__worldConfig;
    worker.postMessage({ type: 'generate', config });
  },

  handleWorkerMessage: (message) => {
    switch (message.type) {
      case 'progress':
        set({ progress: message.progress || 0 });
        break;
      case 'worldData':
        if (message.worldData) {
          set({ worldData: message.worldData });
        }
        break;
      case 'tile':
        if (message.tile) {
          const tiles = new Map(get().tiles);
          const key = `${message.tile.z}-${message.tile.x}-${message.tile.y}`;
          tiles.set(key, message.tile);
          set({ tiles });
        }
        break;
      case 'complete':
        set({ status: 'ready', progress: 100 });
        break;
      case 'error':
        set({ status: 'error', error: message.error || 'Unknown error' });
        break;
    }
  },

  clearWorld: () => {
    const { tiles } = get();
    tiles.forEach((tile) => URL.revokeObjectURL(tile.blobURL));
    set({ tiles: new Map(), worldData: null, status: 'idle', progress: 0, error: null });
  },
}));
