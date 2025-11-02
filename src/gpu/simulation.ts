import type { WorldConfig } from '../types';
import { TerrainAlgorithm } from '../types';
import { createNoiseGenerator, createRNG } from '../utils/random';

export interface SimulationResult {
  heightmap: Float32Array;
  moisture: Float32Array;
  temperature: Float32Array;
  width: number;
  height: number;
}

export async function initWebGPU(): Promise<GPUDevice | null> {
  if (!navigator.gpu) {
    return null;
  }

  const adapter = await navigator.gpu.requestAdapter();
  if (!adapter) {
    return null;
  }

  const device = await adapter.requestDevice();
  return device;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function generateDomainWarping(
  config: WorldConfig,
  width: number,
  height: number,
  noise: (x: number, y: number) => number,
  _random: () => number
): Float32Array {
  const heightmap = new Float32Array(width * height);
  
  const warpScale1 = 0.08;
  const warpScale2 = 0.04;
  
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      
      const nx = x / width;
      const ny = y / height;
      
      const warp1X = noise(nx * 0.5 + 100, ny * 0.5 + 100) * warpScale1;
      const warp1Y = noise(nx * 0.5 + 200, ny * 0.5 + 200) * warpScale1;
      const warp2X = noise(nx * 0.8 + 300, ny * 0.8 + 300) * warpScale2;
      const warp2Y = noise(nx * 0.8 + 400, ny * 0.8 + 400) * warpScale2;
      
      const warpedX = nx + warp1X + warp2X;
      const warpedY = ny + warp1Y + warp2Y;
      
      const angle = warpedX * 2 * Math.PI;
      const torusX = 0.5 * Math.cos(angle);
      const torusZ = 0.5 * Math.sin(angle);
      
      const continentNoise = noise(torusX * 1.2 + 2000, warpedY * 1.2 + 2000);
      const continentMask = Math.pow((continentNoise + 1) / 2, 1.2) * 0.6 + 0.4;
      
      let elevation = 0;
      let amplitude = 1;
      let frequency = 1;
      const octaves = 3;
      const scale = 1.5 * (config.mountainDensity / 5);
      
      for (let i = 0; i < octaves; i++) {
        const fx = frequency * scale;
        const fy = frequency * scale * 2;
        
        const sampleX = torusX * fx;
        const sampleZ = torusZ * fx;
        const sampleY = warpedY * fy;
        
        const noiseValue = noise(sampleX, sampleY) * 0.5 + noise(sampleZ + 100, sampleY) * 0.5;
        elevation += noiseValue * amplitude;
        amplitude *= 0.6;
        frequency *= 2;
      }
      
      elevation = (elevation + 1) / 2;
      
      elevation = elevation * continentMask;
      
      elevation = elevation * 0.65 - 0.15 - (config.waterLevel - 5) / 12;
      
      elevation = Math.pow(Math.max(0, elevation), 1.15);
      
      const waterLevel = 0.42;
      const dist = elevation - waterLevel;
      if (Math.abs(dist) < 0.04) {
        elevation = waterLevel + dist * smoothstep(0, 1, Math.abs(dist) / 0.04);
      }
      
      heightmap[idx] = Math.max(0, Math.min(1, elevation));
    }
  }
  
  return heightmap;
}

function generateContinentMask(
  config: WorldConfig,
  width: number,
  height: number,
  noise: (x: number, y: number) => number,
  _random: () => number
): Float32Array {
  const heightmap = new Float32Array(width * height);
  
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      
      const nx = x / width;
      const ny = y / height;
      
      const angle = nx * 2 * Math.PI;
      const torusX = 0.5 * Math.cos(angle);
      const torusZ = 0.5 * Math.sin(angle);
      
      const continentNoise = noise(torusX * 0.3, ny * 0.6) * 0.5 + 
                           noise(torusZ * 0.3 + 50, ny * 0.6) * 0.5;
      let continentMask = (continentNoise + 1) / 2;
      continentMask = Math.pow(continentMask, 1.8);
      
      const dx = nx - 0.5;
      const dy = ny - 0.5;
      const dist = Math.sqrt(dx * dx + dy * dy);
      continentMask *= clamp(1 - dist * 0.6, 0, 1);
      
      const continentCount = noise(torusX * 1.5 + 1000, ny * 1.5 + 1000);
      continentMask *= (continentCount + 1) / 2;
      
      let detailElevation = 0;
      let amplitude = 1;
      let frequency = 1;
      const octaves = 5;
      const scale = 2 * (config.mountainDensity / 5);
      
      for (let i = 0; i < octaves; i++) {
        const fx = frequency * scale;
        const fy = frequency * scale * 2;
        
        const sampleX = torusX * fx;
        const sampleZ = torusZ * fx;
        const sampleY = ny * fy;
        
        const noiseValue = noise(sampleX + 200, sampleY + 200) * 0.5 + 
                          noise(sampleZ + 300, sampleY + 200) * 0.5;
        detailElevation += noiseValue * amplitude;
        amplitude *= 0.5;
        frequency *= 2;
      }
      
      detailElevation = (detailElevation + 1) / 2;
      
      let elevation = detailElevation * 0.5 + continentMask * 0.5;
      
      elevation = elevation * 0.8 - 0.1 - (config.waterLevel - 5) / 15;
      
      elevation = Math.pow(Math.max(0, elevation), 1.05);
      
      const waterLevel = 0.42;
      const coastalFalloff = 0.13;
      if (Math.abs(elevation - waterLevel) < coastalFalloff) {
        const dist = Math.abs(elevation - waterLevel) / coastalFalloff;
        elevation = waterLevel + (elevation - waterLevel) * smoothstep(0, 1, dist);
      }
      
      heightmap[idx] = Math.max(0, Math.min(1, elevation));
    }
  }
  
  const waterLevel = 0.42;
  for (let y = 1; y < height - 1; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      const h = heightmap[idx];
      
      if (h >= waterLevel - 0.04 && h <= waterLevel + 0.04) {
        const x0 = (x - 1 + width) % width;
        const x1 = (x + 1) % width;
        const y0 = y - 1;
        const y1 = y + 1;
        
        const neighbors = [
          heightmap[y * width + x0],
          heightmap[y * width + x1],
          heightmap[y0 * width + x],
          heightmap[y1 * width + x]
        ];
        
        const avg = neighbors.reduce((a, b) => a + b, 0) / neighbors.length;
        heightmap[idx] = h * 0.6 + avg * 0.4;
      }
    }
  }
  
  return heightmap;
}

function generateErosionBasin(
  config: WorldConfig,
  width: number,
  height: number,
  noise: (x: number, y: number) => number,
  _random: () => number
): Float32Array {
  const heightmap = new Float32Array(width * height);
  const halfWidth = width / 2;
  const halfHeight = height / 2;
  
  const quadrants = [
    { offsetX: 0, offsetY: 0, seedOffset: 0 },
    { offsetX: halfWidth, offsetY: 0, seedOffset: 1000 },
    { offsetX: 0, offsetY: halfHeight, seedOffset: 2000 },
    { offsetX: halfWidth, offsetY: halfHeight, seedOffset: 3000 }
  ];
  
  for (const quadrant of quadrants) {
    const startX = quadrant.offsetX;
    const startY = quadrant.offsetY;
    const endX = startX + halfWidth;
    const endY = startY + halfHeight;
    
    for (let y = startY; y < endY; y++) {
      for (let x = startX; x < endX; x++) {
        const idx = y * width + x;
        
        const globalNx = x / width;
        const globalAngle = globalNx * 2 * Math.PI;
        const globalTorusX = 0.5 * Math.cos(globalAngle);
        const globalTorusZ = 0.5 * Math.sin(globalAngle);
        
        const continentNoise = noise(globalTorusX * 1.8 + 3000 + quadrant.seedOffset, 
                                     (y / height) * 1.8 + 3000 + quadrant.seedOffset);
        const continentMask = Math.pow((continentNoise + 1) / 2, 1.3) * 0.65 + 0.35;
        
        let elevation = 0;
        let amplitude = 1;
        let frequency = 1;
        const octaves = 9;
        const scale = 3 * (config.mountainDensity / 5);
        
        for (let i = 0; i < octaves; i++) {
          const fx = frequency * scale;
          const fy = frequency * scale * 2;
          
          const sampleX = globalTorusX * fx;
          const sampleZ = globalTorusZ * fx;
          const sampleY = (y / height) * fy;
          
          const noiseValue = noise(sampleX + 400 + quadrant.seedOffset, sampleY + 400 + quadrant.seedOffset) * 0.5 + 
                            noise(sampleZ + 500 + quadrant.seedOffset, sampleY + 400 + quadrant.seedOffset) * 0.5;
          elevation += noiseValue * amplitude;
          amplitude *= 0.5;
          frequency *= 2;
        }
        
        elevation = (elevation + 1) / 2;
        elevation = elevation * continentMask;
        elevation = elevation * 0.65 - 0.15 - (config.waterLevel - 5) / 12;
        elevation = Math.pow(Math.max(0, elevation), 1.15);
        
        heightmap[idx] = Math.max(0, Math.min(1, elevation));
      }
    }
    
    const blendWidth = 8;
    if (quadrant.offsetX === halfWidth) {
      for (let y = startY; y < endY; y++) {
        for (let b = 0; b < blendWidth; b++) {
          const x = startX + b;
          const xLeft = x - 1;
          const t = b / blendWidth;
          const idx = y * width + x;
          const idxLeft = y * width + xLeft;
          heightmap[idx] = heightmap[idx] * t + heightmap[idxLeft] * (1 - t);
        }
      }
    }
    
    if (quadrant.offsetY === halfHeight) {
      for (let x = startX; x < endX; x++) {
        for (let b = 0; b < blendWidth; b++) {
          const y = startY + b;
          const yTop = y - 1;
          const t = b / blendWidth;
          const idx = y * width + x;
          const idxTop = yTop * width + x;
          heightmap[idx] = heightmap[idx] * t + heightmap[idxTop] * (1 - t);
        }
      }
    }
  }
  
  const waterLevel = 0.42;
  const erosionStrength = config.erosionStrength / 10;
  const iterations = Math.max(5, Math.ceil(6 * (1 - erosionStrength)));
  
  for (let iter = 0; iter < iterations; iter++) {
    for (let y = 1; y < height - 1; y++) {
      const baseLatitude = Math.abs(y / height - 0.5) * 2;
      const latitudeFactor = 1 + baseLatitude * 0.3;
      
      for (let x = 0; x < width; x++) {
        const idx = y * width + x;
        const h = heightmap[idx];
        
        if (h < waterLevel) {
          const x0 = (x - 1 + width) % width;
          const x1 = (x + 1) % width;
          const y0 = y - 1;
          const y1 = y + 1;
          
          const neighbors = [
            heightmap[y * width + x0],
            heightmap[y * width + x1],
            heightmap[y0 * width + x],
            heightmap[y1 * width + x]
          ];
          
          const minNeighbor = Math.min(...neighbors);
          const maxNeighbor = Math.max(...neighbors);
          const avgNeighbor = neighbors.reduce((a, b) => a + b, 0) / neighbors.length;
          
          if (h < minNeighbor) {
            heightmap[idx] = h + (minNeighbor - h) * erosionStrength * 0.4 * latitudeFactor;
          } else if (maxNeighbor < waterLevel) {
            heightmap[idx] = h * 0.6 + avgNeighbor * 0.4;
          } else if (neighbors.filter(n => n > waterLevel).length >= 2) {
            heightmap[idx] = h + (avgNeighbor - h) * erosionStrength * 0.3;
          }
        }
      }
    }
  }
  
  for (let y = 1; y < height - 1; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      const h = heightmap[idx];
      
      if (h >= waterLevel - 0.05 && h <= waterLevel + 0.05) {
        const x0 = (x - 1 + width) % width;
        const x1 = (x + 1) % width;
        const y0 = y - 1;
        const y1 = y + 1;
        
        const neighbors = [
          heightmap[y * width + x0],
          heightmap[y * width + x1],
          heightmap[y0 * width + x],
          heightmap[y1 * width + x]
        ];
        
        const avg = neighbors.reduce((a, b) => a + b, 0) / neighbors.length;
        heightmap[idx] = h * 0.5 + avg * 0.5;
      }
    }
  }
  
  return heightmap;
}

function generateTectonicPlates(
  config: WorldConfig,
  width: number,
  height: number,
  noise: (x: number, y: number) => number,
  random: () => number
): Float32Array {
  const heightmap = new Float32Array(width * height);
  
  const numPlates = 14;
  const plates: Array<{ 
    x: number; 
    y: number; 
    elevation: number; 
    isOceanic: boolean;
    velocityX: number;
    velocityY: number;
  }> = [];
  
  for (let i = 0; i < numPlates; i++) {
    const isOceanic = random() < 0.55;
    plates.push({
      x: random(),
      y: random(),
      elevation: isOceanic ? 0.18 + random() * 0.18 : 0.48 + random() * 0.32,
      isOceanic,
      velocityX: (random() - 0.5) * 0.3,
      velocityY: (random() - 0.5) * 0.3
    });
  }
  
  const plateIdMap = new Uint8Array(width * height);
  
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      const nx = x / width;
      const ny = y / height;
      
      const angle = nx * 2 * Math.PI;
      const torusX = 0.5 * Math.cos(angle);
      const torusZ = 0.5 * Math.sin(angle);
      
      const warpX = noise(torusX * 2 + 4000, ny * 2 + 4000) * 0.15;
      const warpY = noise(torusZ * 2 + 4100, ny * 2 + 4100) * 0.15;
      
      const warpedNx = nx + warpX;
      const warpedNy = ny + warpY;
      
      let minDist = Infinity;
      let closestPlate = 0;
      
      for (let i = 0; i < plates.length; i++) {
        const plate = plates[i];
        let dx = Math.abs(warpedNx - plate.x);
        dx = Math.min(dx, 1 - dx);
        const dy = warpedNy - plate.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        
        if (dist < minDist) {
          minDist = dist;
          closestPlate = i;
        }
      }
      
      plateIdMap[idx] = closestPlate;
    }
  }
  
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      const nx = x / width;
      const ny = y / height;
      
      const plateId = plateIdMap[idx];
      const plate = plates[plateId];
      
      const x0 = (x - 1 + width) % width;
      const x1 = (x + 1) % width;
      const y0 = Math.max(0, y - 1);
      const y1 = Math.min(height - 1, y + 1);
      
      const neighbors = [
        plateIdMap[y * width + x0],
        plateIdMap[y * width + x1],
        plateIdMap[y0 * width + x],
        plateIdMap[y1 * width + x]
      ];
      
      const differentNeighbors = neighbors.filter(n => n !== plateId).length;
      const isEdge = differentNeighbors > 0;
      
      const angle = nx * 2 * Math.PI;
      const torusX = 0.5 * Math.cos(angle);
      const torusZ = 0.5 * Math.sin(angle);
      
      let baseElevation = plate.elevation;
      
      if (isEdge) {
        const edgeNoise = noise(torusX * 8 + 5000, ny * 8 + 5000);
        const edgeRoughness = (edgeNoise + 1) / 2;
        
        const neighborPlates = [...new Set(neighbors.filter(n => n !== plateId))];
        let convergence = 0;
        
        for (const neighborId of neighborPlates) {
          const neighbor = plates[neighborId];
          const dvx = plate.velocityX - neighbor.velocityX;
          const dvy = plate.velocityY - neighbor.velocityY;
          const relativeVelocity = Math.sqrt(dvx * dvx + dvy * dvy);
          
          if (!plate.isOceanic && !neighbor.isOceanic) {
            convergence += relativeVelocity * 0.4;
          } else if (!plate.isOceanic && neighbor.isOceanic) {
            convergence += relativeVelocity * 0.25;
          } else if (plate.isOceanic && !neighbor.isOceanic) {
            convergence -= relativeVelocity * 0.15;
          } else {
            convergence += relativeVelocity * 0.1;
          }
        }
        
        const mountainHeight = convergence * (config.tectonicActivity / 5) * edgeRoughness;
        baseElevation += mountainHeight;
        
        const edgeBlend = differentNeighbors / 4.0;
        const avgNeighborElev = neighborPlates.reduce((sum, nId) => sum + plates[nId].elevation, 0) / neighborPlates.length;
        baseElevation = baseElevation * (1 - edgeBlend * 0.3) + avgNeighborElev * edgeBlend * 0.3;
      }
      
      let detailNoise = 0;
      let amplitude = 1;
      let frequency = 1;
      const octaves = 5;
      const scale = 2 * (config.mountainDensity / 5);
      
      for (let i = 0; i < octaves; i++) {
        const fx = frequency * scale;
        const fy = frequency * scale * 2;
        
        const sampleX = torusX * fx;
        const sampleZ = torusZ * fx;
        const sampleY = ny * fy;
        
        const noiseValue = noise(sampleX + 600, sampleY + 600) * 0.5 + 
                          noise(sampleZ + 700, sampleY + 600) * 0.5;
        detailNoise += noiseValue * amplitude;
        amplitude *= 0.5;
        frequency *= 2;
      }
      
      detailNoise = (detailNoise + 1) / 2 * (plate.isOceanic ? 0.05 : 0.12);
      
      let elevation = baseElevation + detailNoise;
      
      elevation = elevation * 0.8 - 0.1 - (config.waterLevel - 5) / 15;
      elevation = Math.pow(Math.max(0, elevation), 1.05);
      
      heightmap[idx] = Math.max(0, Math.min(1, elevation));
    }
  }
  
  for (let pass = 0; pass < 2; pass++) {
    for (let y = 1; y < height - 1; y++) {
      for (let x = 0; x < width; x++) {
        const idx = y * width + x;
        const h = heightmap[idx];
        
        const x0 = (x - 1 + width) % width;
        const x1 = (x + 1) % width;
        const y0 = y - 1;
        const y1 = y + 1;
        
        const neighbors = [
          heightmap[y * width + x0],
          heightmap[y * width + x1],
          heightmap[y0 * width + x],
          heightmap[y1 * width + x]
        ];
        
        const avg = neighbors.reduce((a, b) => a + b, 0) / neighbors.length;
        const variance = neighbors.reduce((sum, n) => sum + Math.abs(n - avg), 0) / neighbors.length;
        
        if (variance < 0.1) {
          heightmap[idx] = h * 0.7 + avg * 0.3;
        }
      }
    }
  }
  
  return heightmap;
}

function generateLayeredBiome(
  config: WorldConfig,
  width: number,
  height: number,
  noise: (x: number, y: number) => number,
  _random: () => number
): Float32Array {
  const heightmap = new Float32Array(width * height);
  
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      
      const nx = x / width;
      const ny = y / height;
      
      const angle = nx * 2 * Math.PI;
      const torusX = 0.5 * Math.cos(angle);
      const torusZ = 0.5 * Math.sin(angle);
      
      const baseLatitude = Math.abs(ny - 0.5) * 2;
      const climateNoise = noise(nx * 2 + 800, ny * 2 + 800) * (config.climateVariation / 10);
      const localClimate = baseLatitude + climateNoise;
      
      const baseWaterLevel = 0.42;
      const localWaterLevel = clamp(
        baseWaterLevel + localClimate * 0.05 - 0.025,
        baseWaterLevel - 0.02,
        baseWaterLevel + 0.02
      );
      
      let elevation = 0;
      let amplitude = 1;
      let frequency = 1;
      const octaves = 5;
      const scale = 2 * (config.mountainDensity / 5);
      
      for (let i = 0; i < octaves; i++) {
        const fx = frequency * scale;
        const fy = frequency * scale * 2;
        
        const sampleX = torusX * fx;
        const sampleZ = torusZ * fx;
        const sampleY = ny * fy;
        
        const noiseValue = noise(sampleX + 800, sampleY + 800) * 0.5 + 
                          noise(sampleZ + 900, sampleY + 800) * 0.5;
        elevation += noiseValue * amplitude;
        amplitude *= 0.5;
        frequency *= 2;
      }
      
      elevation = (elevation + 1) / 2;
      
      elevation = elevation * 0.8 - 0.1 - (config.waterLevel - 5) / 15;
      
      const distToThreshold = Math.abs(elevation - localWaterLevel);
      
      if (distToThreshold < 0.07) {
        const t = distToThreshold / 0.07;
        const smoothing = t * t * t * (t * (t * 6 - 15) + 10);
        elevation = localWaterLevel + (elevation - localWaterLevel) * smoothing;
      }
      
      elevation = Math.pow(Math.max(0, elevation), 1.1);
      
      heightmap[idx] = Math.max(0, Math.min(1, elevation));
    }
  }
  
  const baseWaterLevel = 0.42;
  for (let y = 1; y < height - 1; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      const h = heightmap[idx];
      
      if (h >= baseWaterLevel - 0.05 && h <= baseWaterLevel + 0.05) {
        const x0 = (x - 1 + width) % width;
        const x1 = (x + 1) % width;
        const y0 = y - 1;
        const y1 = y + 1;
        
        const neighbors = [
          heightmap[y * width + x0],
          heightmap[y * width + x1],
          heightmap[y0 * width + x],
          heightmap[y1 * width + x],
          heightmap[y0 * width + x0],
          heightmap[y0 * width + x1],
          heightmap[y1 * width + x0],
          heightmap[y1 * width + x1]
        ];
        
        neighbors.sort((a, b) => a - b);
        const median = neighbors[Math.floor(neighbors.length / 2)];
        heightmap[idx] = h * 0.5 + median * 0.5;
      }
    }
  }
  
  return heightmap;
}

export async function generateHeightmap(
  _device: GPUDevice,
  config: WorldConfig,
  width: number,
  height: number
): Promise<SimulationResult> {
  const moisture = new Float32Array(width * height);
  const temperature = new Float32Array(width * height);

  const noise = createNoiseGenerator(config.seed);
  const random = createRNG(config.seed + 1000);

  let heightmap: Float32Array;
  
  switch (config.terrainAlgorithm) {
    case TerrainAlgorithm.DOMAIN_WARPING:
      heightmap = generateDomainWarping(config, width, height, noise, random);
      break;
    case TerrainAlgorithm.CONTINENT_MASK:
      heightmap = generateContinentMask(config, width, height, noise, random);
      break;
    case TerrainAlgorithm.EROSION_BASIN:
      heightmap = generateErosionBasin(config, width, height, noise, random);
      break;
    case TerrainAlgorithm.TECTONIC_PLATES:
      heightmap = generateTectonicPlates(config, width, height, noise, random);
      break;
    case TerrainAlgorithm.LAYERED_BIOME:
      heightmap = generateLayeredBiome(config, width, height, noise, random);
      break;
    default:
      heightmap = generateDomainWarping(config, width, height, noise, random);
  }

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      
      const nx = x / width;
      const ny = y / height;
      
      const baseLatitude = Math.abs(ny - 0.5) * 2;
      const latitudeNoise = noise(nx * 8, ny * 8) * 0.3;
      const latitudeFactor = Math.pow(baseLatitude + latitudeNoise - 0.15, 1.8);
      
      let tempValue = (config.temperature / 10) - latitudeFactor * 0.5 + (random() - 0.5) * 0.2;
      tempValue -= heightmap[idx] * 0.3;
      temperature[idx] = Math.max(0, Math.min(1, tempValue));
      
      const rainfallBase = config.rainfall / 10;
      const elevationEffect = heightmap[idx] * 0.2;
      const moistureNoise = noise(nx * 6 + 500, ny * 6 + 500) * 0.3;
      let moistValue = rainfallBase + elevationEffect + moistureNoise + (random() - 0.5) * 0.15 - 0.1;
      moistValue = Math.pow(Math.max(0, moistValue), 1.15);
      moisture[idx] = Math.max(0, Math.min(1, moistValue));
    }
  }

  return { heightmap, moisture, temperature, width, height };
}
