import { useEffect } from 'react';
import { useMap } from '@mapcomponents/react-maplibre';
import { useWorldStore } from '../state/worldStore';
import { MapWrapper } from './MapWrapper';

function MapContent() {
  const mapHook = useMap({ mapId: 'main-map' });
  const { tiles, status } = useWorldStore();

  useEffect(() => {
    if (!mapHook.map || status !== 'ready' || tiles.size === 0) return;

    const map = mapHook.map;

    tiles.forEach((tile) => {
      const sourceId = `tile-${tile.z}-${tile.x}-${tile.y}`;
      const layerId = `layer-${tile.z}-${tile.x}-${tile.y}`;

      if (map.getSource(sourceId)) {
        if (map.getLayer(layerId)) {
          map.removeLayer(layerId);
        }
        map.removeSource(sourceId);
      }

      const tileSize = 256;
      const worldSize = 1024;
      
      const pixelToLng = (px: number) => (px / worldSize) * 360 - 180;
      const pixelToLat = (py: number) => {
        const y = py / worldSize;
        return 85.05113 - y * 170.10226;
      };
      
      const west = pixelToLng(tile.x * tileSize);
      const east = pixelToLng((tile.x + 1) * tileSize);
      const north = pixelToLat(tile.y * tileSize);
      const south = pixelToLat((tile.y + 1) * tileSize);

      map.addSource(sourceId, {
        type: 'image',
        url: tile.blobURL,
        coordinates: [
          [west, north],
          [east, north],
          [east, south],
          [west, south],
        ],
      });

      map.addLayer({
        id: layerId,
        type: 'raster',
        source: sourceId,
        paint: {
          'raster-opacity': 1.0,
        },
      });
    });

  }, [mapHook.map, tiles, status]);

  return null;
}

export function WorldMap() {
  const { initializeWorker } = useWorldStore();

  useEffect(() => {
    initializeWorker();
  }, [initializeWorker]);

  return (
    <div className="flex-1 h-full relative">
      <MapWrapper
        mapId="main-map"
        options={{
          style: {
            version: 8,
            sources: {},
            layers: [
              {
                id: 'background',
                type: 'background',
                paint: {
                  'background-color': '#1a1a1a',
                },
              },
            ],
          },
          center: [0, 0],
          zoom: 2,
          pitch: 45,
        }}
      />
      <MapContent />
    </div>
  );
}
