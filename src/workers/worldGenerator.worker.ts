import type { WorldConfig, WorkerMessage } from '../types';
import { generateHeightmap } from '../gpu/simulation';
import { createTerrainRGBTile, tileToBlob } from '../gpu/terrainRGB';

const TILE_SIZE = 256;
const MAP_SIZE = 1024;

self.onmessage = async (e: MessageEvent) => {
  const { type, config } = e.data;

  if (type === 'generate') {
    try {
      await generateWorld(config);
    } catch (error) {
      const message: WorkerMessage = {
        type: 'error',
        error: error instanceof Error ? error.message : 'Unknown error',
      };
      self.postMessage(message);
    }
  }
};

async function generateWorld(config: WorldConfig) {
  postProgress(5);

  const device = null;
  
  postProgress(10);

  const result = await generateHeightmap(device!, config, MAP_SIZE, MAP_SIZE);
  
  postProgress(40);

  const worldDataMessage: WorkerMessage = {
    type: 'worldData',
    worldData: {
      heightmap: result.heightmap,
      moisture: result.moisture,
      temperature: result.temperature,
      width: result.width,
      height: result.height,
      seed: config.seed,
    },
  };
  self.postMessage(worldDataMessage);

  const tilesX = Math.ceil(MAP_SIZE / TILE_SIZE);
  const tilesY = Math.ceil(MAP_SIZE / TILE_SIZE);
  const totalTiles = tilesX * tilesY;

  for (let ty = 0; ty < tilesY; ty++) {
    for (let tx = 0; tx < tilesX; tx++) {
      const tile = createTerrainRGBTile(
        result.heightmap,
        MAP_SIZE,
        MAP_SIZE,
        tx,
        ty,
        TILE_SIZE,
        result.moisture,
        result.temperature
      );

      if (tile) {
        const blob = await tileToBlob(tile);
        const blobURL = URL.createObjectURL(blob);

        const message: WorkerMessage = {
          type: 'tile',
          tile: {
            z: 0,
            x: tx,
            y: ty,
            blobURL,
          },
        };
        self.postMessage(message);
      }

      const tilesProcessed = ty * tilesX + tx + 1;
      const progress = 40 + Math.floor((tilesProcessed / totalTiles) * 50);
      postProgress(progress);
    }
  }

  const completeMessage: WorkerMessage = {
    type: 'complete',
  };
  self.postMessage(completeMessage);
}

function postProgress(progress: number) {
  const message: WorkerMessage = {
    type: 'progress',
    progress,
  };
  self.postMessage(message);
}

export {};
