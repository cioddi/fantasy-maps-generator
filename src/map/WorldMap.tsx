import { useEffect } from 'react';
import { useMap } from '@mapcomponents/react-maplibre';
import { useAddProtocol } from '@mapcomponents/react-maplibre';
import { MlNavigationTools } from '@mapcomponents/react-maplibre';
import { useWorldStore } from '../state/worldStore';
import { MapWrapper } from './MapWrapper';
import { tileProtocolHandler, setWorldData, clearWorldData } from './tileProtocol';

function MapContent() {
  const mapHook = useMap({ mapId: 'main-map' });
  const { worldData, status } = useWorldStore();

  useAddProtocol({
    protocol: 'fantasy',
    handler: tileProtocolHandler,
  });

  useEffect(() => {
    if (!mapHook.map || !worldData || status !== 'ready') return;

    const map = mapHook.map;
    
    setWorldData(worldData);

    if (map.getSource('terrain-tiles')) {
      if (map.getLayer('terrain-layer')) {
        map.removeLayer('terrain-layer');
      }
      map.removeSource('terrain-tiles');
    }

    map.addSource('terrain-tiles', {
      type: 'raster',
      tiles: ['fantasy://tiles/{z}/{x}/{y}'],
      tileSize: 256,
      minzoom: 0,
      maxzoom: 6,
    });

    map.addLayer({
      id: 'terrain-layer',
      type: 'raster',
      source: 'terrain-tiles',
      paint: {
        'raster-opacity': 1.0,
      },
    });

    return () => {
      clearWorldData();
    };
  }, [mapHook.map, worldData, status]);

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
      <MlNavigationTools
        mapId="main-map"
        show3DButton={true}
        showGlobeButton={true}
        showZoomButtons={true}
        showFollowGpsButton={false}
        showCenterLocationButton={false}
      />
    </div>
  );
}
