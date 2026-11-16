import { HashRouter, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { Archive } from './pages/Archive';
import { Charts } from './pages/Charts';
import { Compare } from './pages/Compare';
import { Dashboard } from './pages/Dashboard';
import { Explore } from './pages/Explore';
import { MapLab } from './pages/MapLab';
import { Settings } from './pages/Settings';
import { Sources } from './pages/Sources';
import { TimeEvolution } from './pages/TimeEvolution';
import { SettingsProvider } from './store/settings';

// HashRouter: compatibile con GitHub Pages senza configurazioni lato server.
export default function App() {
  return (
    <SettingsProvider>
      <HashRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<Dashboard />} />
            <Route path="esplora" element={<Explore />} />
            <Route path="carte" element={<MapLab />} />
            <Route path="evoluzione" element={<TimeEvolution />} />
            <Route path="grafici" element={<Charts />} />
            <Route path="grafici/confronto" element={<Compare />} />
            <Route path="archivio" element={<Archive />} />
            <Route path="fonti" element={<Sources />} />
            <Route path="impostazioni" element={<Settings />} />
            <Route path="*" element={<Dashboard />} />
          </Route>
        </Routes>
      </HashRouter>
    </SettingsProvider>
  );
}
