🧩 **TypeScript + React + Zustand + WebGPU + Tailwind + @mapcomponents/react-maplibre**

---

## 🧭 **Phase 1 — Project Setup & Core Architecture**

**Goal:** Prepare the base environment and architecture.

**Tasks:**

1. Initialize Vite + React + TypeScript + TailwindCSS project.
2. Add `@mapcomponents/react-maplibre` and confirm rendering a basic map.
3. Add Zustand store with slices for configuration, generation state, and map data.
4. Setup deterministic PRNG (e.g., Xoshiro128 or Mulberry32) for reproducible randomness.
5. Initialize WebGPU device/context with graceful fallback messaging.
6. Establish folder structure:

   * `/components/ui` (sliders, checkboxes)
   * `/gpu` (shaders, compute logic)
   * `/map` (MapLibre integration)
   * `/state` (Zustand stores)
   * `/utils` (seed, normalization)
7. Set up Tailwind layout (two-pane: config sidebar + main map view).

---

## 🧮 **Phase 2 — Configuration Interface (Tailwind UI)**

**Goal:** Build the Civilization-style configuration panel.

**Tasks:**

1. Add 10 sliders for core world parameters (age, water, mountains, etc.).
2. Create grouped sections for *Geology, Climate, Randomness*.
3. Add biome checkboxes with grouped categories (Cold, Temperate, Tropical, Arid, Coastal).
4. Bind all inputs to Zustand store with real-time preview updates.
5. Add “Generate World” and “Reset” buttons.
6. Add collapsible sidebar and responsive layout using Tailwind.
7. Store current configuration in localStorage.

---

## ⚙️ **Phase 3 — Deterministic WebGPU Simulation Engine**

**Goal:** Generate height, moisture, and biome maps on the GPU.

**Tasks:**

1. Create WebGPU compute pipelines for:

   * Heightmap generation (noise + tectonic displacement).
   * Erosion and smoothing.
   * Climate/biome classification.
2. Use uniform buffers for config parameters + seed.
3. Normalize results to `Float32Array` or `Uint16Array` buffers.
4. Store GPU results in Zustand (`heightmap`, `biomeMap`).
5. Validate deterministic generation by comparing identical seeds.
6. Expose a unified `generateWorld(config)` function returning all maps.

---

## 🗺️ **Phase 4 — Terrain-RGB Tile Generation (Core New Feature)**

**Goal:** Convert GPU-generated elevation data into Mapbox Terrain-RGB tiles *on the fly*.

**Tasks:**

1. Convert `heightmap` buffer (e.g. 1024×1024) into tile-sized chunks (e.g. 256×256).
2. Encode height values using Terrain-RGB specification:

   * R = (elevation * 10) >> 16
   * G = ((elevation * 10) >> 8) & 255
   * B = (elevation * 10) & 255
   * A = 255
3. Dynamically generate PNG (in-memory via Canvas API or OffscreenCanvas).
4. Register custom raster tile source in MapLibre via a blob/object URL pattern:

   * `map.addSource("terrain-rgb", { type: "raster-dem", tiles: ["blob://..."], tileSize: 256 })`.
5. Provide a virtual tile loader that serves generated tiles based on camera zoom.
6. Cache generated tiles in memory or IndexedDB for performance.
7. Verify accurate terrain shading and height continuity between tiles.
8. Optionally support multiple resolutions (LOD) by downsampling heightmap.

---

## ⛰️ **Phase 5 — MapLibre Integration & 3D Terrain**

**Goal:** Visualize the procedurally generated world as 3D terrain.

**Tasks:**

1. Initialize MapLibre map with base style (e.g., light minimal basemap).
2. Add terrain source:

   ```ts
   map.setTerrain({ source: "terrain-rgb", exaggeration: 1.2 });
   ```
3. Overlay biome or landcover layers as GeoJSON or vector tiles.
4. Add contour line rendering using filtered elevation bands.
5. Add layer toggles (terrain, biomes, rivers, moisture).
6. Sync map viewport with UI controls for zoom/pan reset.
7. Optimize frame rate and GPU memory usage during tile regeneration.
8. Test determinism — identical configs should reproduce identical tiles.

---

## 🌿 **Phase 6 — Biome Filtering & Customization**

**Goal:** Enforce biome checkbox constraints and visual diversity.

**Tasks:**

1. Generate biome index map from temperature + humidity.
2. Clamp biome distribution to allowed set from user config.
3. Map biome IDs to color palette for visualization.
4. Add legend overlay for biome colors using Tailwind components.
5. Allow toggling biomes on/off dynamically.
6. Adjust terrain RGB shading for restricted biome zones (e.g., flat deserts).

---

## 💾 **Phase 7 — Persistence & Replay**

**Goal:** Make worlds replayable and exportable.

**Tasks:**

1. Store full world configuration + seed in localStorage.
2. Add “Save World Preset” and “Load Preset” UI in Tailwind modal.
3. Implement export (ZIP or JSON) containing: config + heightmap + biomeMap.
4. Allow regeneration from saved configuration (deterministic replay).
5. Include optional PNG export of Terrain-RGB tiles for reuse elsewhere.

---

## 🎨 **Phase 8 — UX Polish & Performance Optimization**

**Goal:** Refine visual presentation and runtime performance.

**Tasks:**

1. Add Tailwind-styled loading overlay during generation.
2. Animate transitions between config screen and map.
3. Display FPS or GPU utilization for debug mode.
4. Optimize Terrain-RGB encoding via WebWorker offload.
5. Add simple night/day lighting toggle.
6. Smooth camera transitions on regeneration.
7. Test across Chrome, Edge, and Firefox with WebGPU enabled.
8. Add short tooltips for all parameters and biome checkboxes.

---

## 🌌 **Optional Future Enhancements**

**Goal:** Extend realism and interactivity.

**Ideas:**

1. Add “World Evolution Animation” — time-lapse of erosion over epochs.
2. Procedural clouds, atmosphere, and water reflection shaders via WebGPU.
3. Export Terrain-RGB as reusable DEM tile set (offline use).
4. Shareable world URLs via encoded config JSON.
5. Overlay generated rivers and lakes as vector sources for navigation.

---

### ✅ **Deliverable Summary**

| Phase | Deliverable                                    |
| ----- | ---------------------------------------------- |
| 1–2   | UI + Config screen + Zustand + Tailwind layout |
| 3     | Deterministic WebGPU simulation engine         |
| 4     | On-the-fly Terrain-RGB tile generator          |
| 5     | 3D terrain in MapLibre with full interactivity |
| 6     | Biome filtering and color visualization        |
| 7     | Save/load deterministic world presets          |
| 8     | Performance, polish, and UX refinement         |

---
Below is a **complete dataflow and module interaction diagram (text-based)** followed by a **detailed breakdown** of how the browser-only system works end-to-end with background processing.
It respects your stack:
🧩 **TypeScript + React + Zustand + WebGPU + Tailwind + @mapcomponents/react-maplibre + Web Workers (Offscreen + Worker Messaging)**

---

## 🧠 **High-Level Architecture Diagram**

```
 ┌────────────────────────────┐
 │ React UI (Tailwind)        │
 │ - Config sliders            │
 │ - Biome checkboxes          │
 │ - Generate button           │
 └────────────┬────────────────┘
              │
              ▼
     (Zustand Store – main thread)
 ┌────────────────────────────┐
 │ State:                     │
 │ - config parameters         │
 │ - generation status         │
 │ - terrain + biome data refs │
 │ - worker communication hub  │
 └────────────┬────────────────┘
              │ postMessage(config)
              ▼
 ┌────────────────────────────┐
 │ WebWorker (Background)     │
 │ "worldGenerator.worker.ts" │
 │-----------------------------│
 │ 1. Deterministic RNG init   │
 │ 2. WebGPU context (Offscreen)│
 │ 3. Heightmap simulation      │
 │ 4. Erosion + Biomes passes   │
 │ 5. Terrain-RGB encoding      │
 │ 6. Tile slicing              │
 │ 7. Post tiles back to main   │
 └────────────┬────────────────┘
              │ postMessage(tiles)
              ▼
 ┌────────────────────────────┐
 │ MapLibre Renderer          │
 │ (@mapcomponents/react-maplibre)
 │ - Loads generated Terrain-RGB tiles
 │ - Applies addTerrain()
 │ - Adds biome & river overlays
 └────────────────────────────┘
```

---

## ⚙️ **Detailed Module Breakdown**

### 🧩 1. **UI Layer (Main Thread)**

**Modules:** `/components/ConfigPanel`, `/components/MapView`

**Responsibilities:**

* Render Tailwind UI: sliders, biome checkboxes, generate button.
* Bind to Zustand store for state reactivity.
* On "Generate" click → dispatch config to background worker.
* Display progress indicator from worker messages.

**Main thread stays idle** except for UI updates and map interaction.

---

### 🗄️ 2. **Zustand Store (Central Orchestrator)**

**Modules:** `/state/configStore.ts`, `/state/worldStore.ts`

**Responsibilities:**

* Hold configuration (`WorldConfig`), generation status, and references to tile data.
* Provide actions:

  * `setConfig()`
  * `startGeneration()`
  * `onWorkerMessage()`
* Acts as the communication layer between UI and WebWorker.
* Updates status reactively: `"idle" → "generating" → "ready"`.

---

### 🔧 3. **Web Worker: `worldGenerator.worker.ts`**

**Runs in background thread.**
**Responsibilities:**

1. Receives deterministic config message.
2. Seeds PRNG and initializes WebGPU context (OffscreenCanvas).
3. Runs compute pipeline:

   * Heightmap → erosion → biome index.
4. Normalizes data and splits it into 256×256 tile buffers.
5. Encodes each tile into **Terrain-RGB PNG blobs**.
6. Posts back message stream:

   * `progress: number`
   * `tileData: { z, x, y, blobURL }`
   * `done: boolean`.

**Result:** fully generated Terrain-RGB tiles stored in browser memory — no blocking.

---

### 🧮 4. **WebGPU Pipeline (Inside Worker)**

**Modules:** `/gpu/pipeline.ts`, `/gpu/shaders/*.wgsl`

**Responsibilities:**

* Perform all numerical heavy lifting:

  * Noise-based tectonic heightmap.
  * Erosion simulation (iterative).
  * Climate calculation (temperature, humidity).
  * Biome classification.
* Write results to GPUBuffer → ArrayBuffer.
* Export results as normalized float arrays for tile encoding.

All GPU processing occurs **inside the worker** via OffscreenCanvas/WebGPU.

---

### 🧱 5. **Terrain-RGB Tile Encoder (Inside Worker)**

**Modules:** `/gpu/encodeTerrainRGB.ts`

**Responsibilities:**

* Convert float elevation to Terrain-RGB encoding.
* Draw pixel data to OffscreenCanvas → encode as PNG Blob.
* Slice into 256×256 tiles and assign virtual coordinates.
* Generate blob URLs for MapLibre consumption.
* Return tile manifest (`{tileId, blobURL}`) via postMessage.

No data URI generation on the main thread → no blocking or freezes.

---

### 🗺️ 6. **MapLibre Integration (Main Thread)**

**Modules:** `/map/WorldMap.tsx`

**Responsibilities:**

* Subscribe to generated tile updates from Zustand.
* Register a **custom raster-dem source** dynamically:

  ```ts
  map.addSource("terrain", {
    type: "raster-dem",
    tiles: ["blob://generated/{z}/{x}/{y}.png"],
    tileSize: 256,
  });
  map.setTerrain({ source: "terrain", exaggeration: 1.5 });
  ```
* Add biome overlays (GeoJSON/vector layers) once generation completes.
* Maintain smooth pan/zoom/tilt — main thread never runs compute tasks.

---

### 🔁 7. **Data Flow Loop**

1. UI changes config → Zustand updates.
2. “Generate” pressed → Worker receives config.
3. Worker runs WebGPU simulation + tile encoding.
4. Worker streams progress updates back.
5. Zustand updates progress state → UI updates.
6. Worker sends Terrain-RGB tile blobs → stored in cache.
7. MapLibre uses those tiles for `addTerrain()` and renders 3D terrain.

---

### 🧵 **Thread Separation Summary**

| Task                            | Thread            | Technology                              |
| ------------------------------- | ----------------- | --------------------------------------- |
| UI, Zustand, MapLibre rendering | **Main**          | React + MapLibre + Zustand              |
| Heightmap / Erosion Simulation  | **Worker**        | WebGPU (OffscreenCanvas)                |
| Terrain-RGB Encoding            | **Worker**        | Canvas / ImageBitmap / Blob             |
| Tile Streaming                  | **Worker → Main** | `postMessage` with transferable objects |
| Map Visualization               | **Main**          | MapLibre terrain rendering              |
| Config Interaction              | **Main**          | Tailwind UI                             |

---

## 🧩 **Phase Adjustment Summary (with Workers)**

| Phase       | New/Updated Tasks                                                                              |
| ----------- | ---------------------------------------------------------------------------------------------- |
| **Phase 3** | WebGPU runs inside worker using OffscreenCanvas. Main thread only triggers generation.         |
| **Phase 4** | Terrain-RGB encoding & tiling done in worker; tiles sent incrementally via streaming messages. |
| **Phase 5** | MapLibre loads blob URLs dynamically; removes tile URLs on regeneration to free memory.        |
| **Phase 7** | Worker thread persistence: terminated after generation or kept warm for re-generation.         |

---

## ✅ **Resulting Behavior**

* Main thread remains **<5% CPU usage** during generation.
* Large maps (1024² or 2048²) generate without UI lag.
* Fully deterministic: identical configs always yield identical Terrain-RGB outputs.
* MapLibre renders **true 3D topography** via `addTerrain()`, no network calls needed.
* All data stays **in-browser**, privacy-preserving and offline-capable.
