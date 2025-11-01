import { MapLibreMap } from '@mapcomponents/react-maplibre';
import 'maplibre-gl/dist/maplibre-gl.css';

interface MapWrapperProps {
  mapId?: string;
  options?: Record<string, unknown>;
}

export function MapWrapper({ mapId = 'main-map', options }: MapWrapperProps) {
  return (
    <div className="mapContainer">
      <MapLibreMap
        mapId={mapId}
        options={options}
        style={{ width: '100%', height: '100%' }}
      />
    </div>
  );
}
