import type { WorldConfig } from '../types';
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

export async function generateHeightmap(
  _device: GPUDevice,
  config: WorldConfig,
  width: number,
  height: number
): Promise<SimulationResult> {
  const heightmap = new Float32Array(width * height);
  const moisture = new Float32Array(width * height);
  const temperature = new Float32Array(width * height);

  const noise = createNoiseGenerator(config.seed);
  const random = createRNG(config.seed + 1000);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      
      const nx = x / width;
      const ny = y / height;
      
      const angle = nx * 2 * Math.PI;
      const radius = 0.5;
      const torusX = radius * Math.cos(angle);
      const torusZ = radius * Math.sin(angle);
      
      let elevation = 0;
      let amplitude = 1;
      let frequency = 1;
      const octaves = 6;
      
      const scale = 2 * (config.mountainDensity / 5);
      
      for (let i = 0; i < octaves; i++) {
        const fx = frequency * scale;
        const fy = frequency * scale * 2;
        
        const sampleX = torusX * fx;
        const sampleZ = torusZ * fx;
        const sampleY = ny * fy;
        
        const noiseValue = noise(sampleX + 100, sampleY) * 0.5 + noise(sampleZ + 200, sampleY) * 0.5;
        
        elevation += noiseValue * amplitude;
        amplitude *= 0.5;
        frequency *= 2;
      }
      
      elevation /= 1.9;
      
      elevation += 0.1;
      
      elevation += (config.tectonicActivity / 10) * (random() - 0.5) * 0.12;
      elevation += (config.volcanism / 10) * (random() > 0.97 ? 0.15 : 0);
      
      elevation -= (config.waterLevel - 5) / 15;
      
      const erosion = config.erosionStrength / 10;
      elevation = elevation * (1 - erosion * 0.2);
      
      elevation = Math.pow(Math.max(0, elevation), 1.45);
      
      heightmap[idx] = Math.max(0, Math.min(1, elevation));
      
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
