import { useEffect } from 'react';
import { ConfigPanel } from './components/ui/ConfigPanel';
import { WorldMap } from './map/WorldMap';
import { useWorldStore } from './state/worldStore';
import { useConfigStore } from './state/configStore';

function App() {
  const { initializeWorker } = useWorldStore();
  const { config } = useConfigStore();

  useEffect(() => {
    initializeWorker();
  }, [initializeWorker]);

  useEffect(() => {
    (window as any).__worldConfig = config;
  }, [config]);

  return (
    <div className="flex h-screen">
      <ConfigPanel />
      <div className="flex-1">
        <WorldMap />
      </div>
    </div>
  );
}

export default App;
