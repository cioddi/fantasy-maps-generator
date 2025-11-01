import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { MapComponentsProvider } from '@mapcomponents/react-maplibre'
import './index.css'
import App from './App.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <MapComponentsProvider>
      <App />
    </MapComponentsProvider>
  </StrictMode>,
)
