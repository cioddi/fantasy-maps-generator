export interface TileInfo {
  z: number;
  x: number;
  y: number;
  data: Uint8ClampedArray;
  width: number;
  height: number;
}

export function encodeTerrainRGB(elevation: number): [number, number, number] {
  const value = Math.floor((elevation + 10000) * 10);
  const r = (value >> 16) & 255;
  const g = (value >> 8) & 255;
  const b = value & 255;
  return [r, g, b];
}

export function decodeTerrainRGB(r: number, g: number, b: number): number {
  return ((r << 16) + (g << 8) + b) / 10 - 10000;
}

export function createTerrainRGBTile(
  heightmap: Float32Array,
  width: number,
  height: number,
  tileX: number,
  tileY: number,
  tileSize: number,
  moisture?: Float32Array,
  temperature?: Float32Array
): TileInfo | null {
  const startX = tileX * tileSize;
  const startY = tileY * tileSize;

  if (startX >= width || startY >= height) {
    return null;
  }

  const tileData = new Uint8ClampedArray(tileSize * tileSize * 4);

  for (let y = 0; y < tileSize; y++) {
    for (let x = 0; x < tileSize; x++) {
      const srcX = startX + x;
      const srcY = startY + y;
      
      let elevation = 0;
      if (srcX < width && srcY < height) {
        elevation = heightmap[srcY * width + srcX];
      }

      const idx = (y * tileSize + x) * 4;
      
      const waterLevel = 0.42;
      
      if (elevation < waterLevel) {
        const depth = Math.pow(elevation / waterLevel, 1.5);
        tileData[idx] = Math.floor(20 + 30 * depth);
        tileData[idx + 1] = Math.floor(50 + 60 * depth);
        tileData[idx + 2] = Math.floor(100 + 80 * depth);
      } else {
        let temp = 0.5;
        let moist = 0.5;
        
        if (temperature && moisture && srcX < width && srcY < height) {
          temp = temperature[srcY * width + srcX];
          moist = moisture[srcY * width + srcX];
        }
        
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
        
        tileData[idx] = r;
        tileData[idx + 1] = g;
        tileData[idx + 2] = b;
      }
      
      tileData[idx + 3] = 255;
    }
  }

  return {
    z: 0,
    x: tileX,
    y: tileY,
    data: tileData,
    width: tileSize,
    height: tileSize,
  };
}

export async function tileToBlob(tile: TileInfo): Promise<Blob> {
  const canvas = new OffscreenCanvas(tile.width, tile.height);
  const ctx = canvas.getContext('2d');
  
  if (!ctx) {
    throw new Error('Could not get canvas context');
  }

  const imageData = ctx.createImageData(tile.width, tile.height);
  imageData.data.set(tile.data);
  ctx.putImageData(imageData, 0, 0);

  return await canvas.convertToBlob({ type: 'image/png' });
}
