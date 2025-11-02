import { useConfigStore } from '../../state/configStore';
import { useWorldStore } from '../../state/worldStore';
import { BiomeType, TerrainAlgorithm } from '../../types';
import { Slider } from './Slider';
import { Checkbox } from './Checkbox';

const BIOME_LABELS: Record<string, string> = {
  [BiomeType.TUNDRA]: 'Tundra',
  [BiomeType.TAIGA]: 'Taiga',
  [BiomeType.TEMPERATE_FOREST]: 'Temperate Forest',
  [BiomeType.GRASSLAND]: 'Grassland',
  [BiomeType.TROPICAL_RAINFOREST]: 'Tropical Rainforest',
  [BiomeType.SAVANNA]: 'Savanna',
  [BiomeType.DESERT]: 'Desert',
  [BiomeType.COASTAL]: 'Coastal',
  [BiomeType.ALPINE]: 'Alpine',
};

const TERRAIN_ALGORITHM_LABELS: Record<string, string> = {
  [TerrainAlgorithm.DOMAIN_WARPING]: 'Domain Warping',
  [TerrainAlgorithm.CONTINENT_MASK]: 'Continent Mask',
  [TerrainAlgorithm.EROSION_BASIN]: 'Erosion & Basin Filling',
  [TerrainAlgorithm.TECTONIC_PLATES]: 'Tectonic Plates',
  [TerrainAlgorithm.LAYERED_BIOME]: 'Layered Biome Thresholds',
};

const TERRAIN_ALGORITHM_DESCRIPTIONS: Record<string, string> = {
  [TerrainAlgorithm.DOMAIN_WARPING]: 'Multi-scale fractal noise with coordinate warping for organic continents',
  [TerrainAlgorithm.CONTINENT_MASK]: 'Low-frequency mask with coastal falloff for smooth shorelines',
  [TerrainAlgorithm.EROSION_BASIN]: 'Post-processing with basin filling to remove small lakes',
  [TerrainAlgorithm.TECTONIC_PLATES]: 'Voronoi-based plates with collision zones forming mountains',
  [TerrainAlgorithm.LAYERED_BIOME]: 'Climate-modulated water levels for natural variation',
};

const BIOME_CATEGORIES = {
  Cold: [BiomeType.TUNDRA, BiomeType.TAIGA, BiomeType.ALPINE],
  Temperate: [BiomeType.TEMPERATE_FOREST, BiomeType.GRASSLAND],
  Tropical: [BiomeType.TROPICAL_RAINFOREST, BiomeType.SAVANNA],
  Arid: [BiomeType.DESERT],
  Coastal: [BiomeType.COASTAL],
};

export function ConfigPanel() {
  const { config, setConfig, resetConfig, generateNewSeed } = useConfigStore();
  const { status, progress, startGeneration } = useWorldStore();

  const handleBiomeToggle = (biome: string, checked: boolean) => {
    const newBiomes = checked
      ? [...config.enabledBiomes, biome as BiomeType]
      : config.enabledBiomes.filter((b) => b !== biome);
    setConfig({ enabledBiomes: newBiomes });
  };

  return (
    <div className="w-80 bg-white border-r border-gray-200 flex flex-col">
      <div className="p-6 border-b border-gray-200">
        <h1 className="text-2xl font-bold text-gray-800">Fantasy Map Generator</h1>
      </div>

      <div className="flex-1 overflow-y-auto p-6">
        <div className="mb-6">
          <h2 className="text-lg font-semibold mb-3 text-gray-700">Terrain Algorithm</h2>
        <select
          value={config.terrainAlgorithm}
          onChange={(e) => setConfig({ terrainAlgorithm: e.target.value as typeof config.terrainAlgorithm })}
          className="w-full px-3 py-2 border border-gray-300 rounded bg-white"
        >
          {Object.entries(TERRAIN_ALGORITHM_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        <p className="mt-2 text-xs text-gray-600">
          {TERRAIN_ALGORITHM_DESCRIPTIONS[config.terrainAlgorithm]}
        </p>
      </div>

      <div className="mb-6">
        <h2 className="text-lg font-semibold mb-3 text-gray-700">Seed</h2>
        <div className="flex gap-2">
          <input
            type="number"
            value={config.seed}
            onChange={(e) => setConfig({ seed: parseInt(e.target.value) || 0 })}
            className="flex-1 min-w-0 px-3 py-2 border border-gray-300 rounded"
          />
          <button
            onClick={generateNewSeed}
            className="px-3 py-2 bg-gray-200 hover:bg-gray-300 rounded whitespace-nowrap flex-shrink-0"
          >
            Random
          </button>
        </div>
      </div>

      <div className="mb-6">
        <h2 className="text-lg font-semibold mb-3 text-gray-700">Geology</h2>
        <Slider
          label="World Age"
          value={config.worldAge}
          onChange={(v) => setConfig({ worldAge: v })}
        />
        <Slider
          label="Water Level"
          value={config.waterLevel}
          onChange={(v) => setConfig({ waterLevel: v })}
        />
        <Slider
          label="Mountain Density"
          value={config.mountainDensity}
          onChange={(v) => setConfig({ mountainDensity: v })}
        />
        <Slider
          label="Erosion Strength"
          value={config.erosionStrength}
          onChange={(v) => setConfig({ erosionStrength: v })}
        />
        <Slider
          label="Tectonic Activity"
          value={config.tectonicActivity}
          onChange={(v) => setConfig({ tectonicActivity: v })}
        />
        <Slider
          label="Volcanism"
          value={config.volcanism}
          onChange={(v) => setConfig({ volcanism: v })}
        />
      </div>

      <div className="mb-6">
        <h2 className="text-lg font-semibold mb-3 text-gray-700">Climate</h2>
        <Slider
          label="Temperature"
          value={config.temperature}
          onChange={(v) => setConfig({ temperature: v })}
        />
        <Slider
          label="Rainfall"
          value={config.rainfall}
          onChange={(v) => setConfig({ rainfall: v })}
        />
        <Slider
          label="Climate Variation"
          value={config.climateVariation}
          onChange={(v) => setConfig({ climateVariation: v })}
        />
      </div>

      <div className="mb-6">
        <h2 className="text-lg font-semibold mb-3 text-gray-700">Biomes</h2>
        {Object.entries(BIOME_CATEGORIES).map(([category, biomes]) => (
          <div key={category} className="mb-3">
            <h3 className="text-sm font-medium text-gray-600 mb-2">{category}</h3>
            <div className="space-y-1">
              {biomes.map((biome) => (
                <Checkbox
                  key={biome}
                  label={BIOME_LABELS[biome]}
                  checked={config.enabledBiomes.includes(biome)}
                  onChange={(checked) => handleBiomeToggle(biome, checked)}
                />
              ))}
            </div>
          </div>
        ))}
      </div>
      </div>

      <div className="p-6 border-t border-gray-200 bg-white space-y-3">
        <button
          onClick={startGeneration}
          disabled={status === 'generating'}
          className="w-full px-4 py-3 bg-blue-600 text-white rounded hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed font-medium"
        >
          {status === 'generating' ? `Generating... ${progress}%` : 'Generate World'}
        </button>
        <button
          onClick={resetConfig}
          className="w-full px-4 py-3 bg-gray-200 text-gray-700 rounded hover:bg-gray-300 font-medium"
        >
          Reset
        </button>

        {status === 'error' && (
          <div className="p-3 bg-red-100 text-red-700 rounded">
            Error generating world
          </div>
        )}
      </div>
    </div>
  );
}
