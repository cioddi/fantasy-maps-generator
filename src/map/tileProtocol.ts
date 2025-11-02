import type { RequestParameters } from 'maplibre-gl';
import type { WorldData } from '../types';

let worldDataCache: WorldData | null = null;

export function setWorldData(data: WorldData) {
  worldDataCache = data;
}

export function clearWorldData() {
  worldDataCache = null;
}

export async function tileProtocolHandler(
  params: RequestParameters,
  _abortController: AbortController
): Promise<{ data: ArrayBuffer }> {
  if (!worldDataCache) {
    throw new Error('World data not available');
  }

  const url = params.url.replace('fantasy://', '');
  const match = url.match(/(\d+)\/(\d+)\/(\d+)/);
  
  if (!match) {
    throw new Error('Invalid tile URL format');
  }

  const [, zStr, xStr, yStr] = match;
  const z = parseInt(zStr);
  const x = parseInt(xStr);
  const y = parseInt(yStr);

  const tileSize = 256;
  const worldSize = 1024;
  
  const tilesAtZoom = Math.pow(2, z) * 4;
  
  const startX = Math.floor((x / tilesAtZoom) * worldSize);
  const startY = Math.floor((y / tilesAtZoom) * worldSize);
  const endX = Math.floor(((x + 1) / tilesAtZoom) * worldSize);
  const endY = Math.floor(((y + 1) / tilesAtZoom) * worldSize);
  
  const width = endX - startX;
  const height = endY - startY;
  
  const tileData = new Uint8ClampedArray(tileSize * tileSize * 4);
  
  for (let ty = 0; ty < tileSize; ty++) {
    for (let tx = 0; tx < tileSize; tx++) {
      let worldX = startX + (tx / tileSize) * width;
      const worldY = startY + (ty / tileSize) * height;
      
      worldX = worldX % worldSize;
      if (worldX < 0) worldX += worldSize;
      
      const x0 = Math.floor(worldX);
      const y0 = Math.floor(worldY);
      const x1 = (x0 + 1) % worldSize;
      const y1 = Math.min(y0 + 1, worldSize - 1);
      
      const fx = worldX - x0;
      const fy = worldY - y0;
      
      const idx00 = y0 * worldSize + x0;
      const idx10 = y0 * worldSize + x1;
      const idx01 = y1 * worldSize + x0;
      const idx11 = y1 * worldSize + x1;
      
      const waterLevel = 0.42;
      
      const elevation = 
        worldDataCache.heightmap[idx00] * (1 - fx) * (1 - fy) +
        worldDataCache.heightmap[idx10] * fx * (1 - fy) +
        worldDataCache.heightmap[idx01] * (1 - fx) * fy +
        worldDataCache.heightmap[idx11] * fx * fy;
      
      const temp = 
        worldDataCache.temperature[idx00] * (1 - fx) * (1 - fy) +
        worldDataCache.temperature[idx10] * fx * (1 - fy) +
        worldDataCache.temperature[idx01] * (1 - fx) * fy +
        worldDataCache.temperature[idx11] * fx * fy;
      
      const moist = 
        worldDataCache.moisture[idx00] * (1 - fx) * (1 - fy) +
        worldDataCache.moisture[idx10] * fx * (1 - fy) +
        worldDataCache.moisture[idx01] * (1 - fx) * fy +
        worldDataCache.moisture[idx11] * fx * fy;
      
      const pixelIdx = (ty * tileSize + tx) * 4;
      
      if (elevation < waterLevel) {
        const depth = Math.pow(elevation / waterLevel, 1.5);
        tileData[pixelIdx] = Math.floor(20 + 30 * depth);
        tileData[pixelIdx + 1] = Math.floor(50 + 60 * depth);
        tileData[pixelIdx + 2] = Math.floor(100 + 80 * depth);
      } else {
        const landHeight = (elevation - waterLevel) / (1 - waterLevel);
        
        let r = 0, g = 0, b = 0;
        
        if (landHeight > 0.7) {
          const snowLine = 0.7 + (1 - temp) * 0.2;
          if (landHeight > snowLine) {
            const t = (landHeight - snowLine) / (1 - snowLine);
            r = Math.floor(200 + 55 * t);
            g = Math.floor(200 + 55 * t);
            b = Math.floor(210 + 45 * t);
          } else {
            const t = (landHeight - 0.7) / (snowLine - 0.7);
            r = Math.floor(100 + (200 - 100) * t);
            g = Math.floor(100 + (200 - 100) * t);
            b = Math.floor(80 + (210 - 80) * t);
          }
        } else {
          const tempThreshold = temp < 0.3 ? 0 : (temp < 0.6 ? 1 : 2);
          const moistThreshold = moist < 0.35 ? 0 : (moist < 0.65 ? 1 : 2);
          
          if (tempThreshold === 0) {
            if (moistThreshold === 0) {
              r = 180; g = 180; b = 160;
            } else if (moistThreshold === 1) {
              r = 60; g = 100; b = 70;
            } else {
              r = 50; g = 90; b = 65;
            }
          } else if (tempThreshold === 1) {
            if (moistThreshold === 0) {
              r = 210; g = 190; b = 140;
            } else if (moistThreshold === 1) {
              r = 80; g = 140; b = 60;
            } else {
              r = 40; g = 120; b = 50;
            }
          } else {
            if (moistThreshold === 0) {
              r = 220; g = 190; b = 120;
            } else if (moistThreshold === 1) {
              r = 120; g = 160; b = 70;
            } else {
              r = 30; g = 100; b = 40;
            }
          }
        }
        
        tileData[pixelIdx] = r;
        tileData[pixelIdx + 1] = g;
        tileData[pixelIdx + 2] = b;
      }
      
      tileData[pixelIdx + 3] = 255;
    }
  }
  
  const canvas = new OffscreenCanvas(tileSize, tileSize);
  const ctx = canvas.getContext('2d');
  
  if (!ctx) {
    throw new Error('Could not get canvas context');
  }

  const imageData = ctx.createImageData(tileSize, tileSize);
  imageData.data.set(tileData);
  ctx.putImageData(imageData, 0, 0);
  
  const blob = await canvas.convertToBlob({ type: 'image/png' });
  const arrayBuffer = await blob.arrayBuffer();

  return { data: arrayBuffer };
}
