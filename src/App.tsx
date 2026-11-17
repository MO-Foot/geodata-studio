import { lazy, Suspense } from 'react';
import { HashRouter, Route, Routes } from 'react-router-dom';
import { Loading } from './components/Feedback';
import { Layout } from './components/Layout';
import { AuthProvider, useAuth } from './firebase/auth';
import { Account } from './pages/Account';
import { Admin } from './pages/Admin';
import { Archive } from './pages/Archive';
import { Charts } from './pages/Charts';
import { Compare } from './pages/Compare';
import { CountryProfile } from './pages/CountryProfile';
import { Dashboard } from './pages/Dashboard';
import { Explore } from './pages/Explore';
import { Login } from './pages/Login';
import { MapLab } from './pages/MapLab';
import { Settings } from './pages/Settings';
import { Sources } from './pages/Sources';
import { TimeEvolution } from './pages/TimeEvolution';
import { SettingsProvider } from './store/settings';

const AtlasPage = lazy(() => import('./atlas/AtlasPage'));

function Gate() {
  const auth = useAuth();
  if (auth.status === 'loading') return <div className="login-page"><Loading label="Verifica dell'accesso…" /></div>;
  if (auth.status === 'signedOut') return <Login />;
  if (auth.status === 'inactive') return <Login inactiveEmail={auth.email} />;
  if (auth.status === 'error') return <Login error={auth.message} />;
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Dashboard />} />
        <Route path="esplora" element={<Explore />} />
        <Route path="carte" element={<MapLab />} />
        <Route path="atlante" element={<Suspense fallback={<Loading label="Caricamento dell'atlante…" />}><AtlasPage /></Suspense>} />
        <Route path="evoluzione" element={<TimeEvolution />} />
        <Route path="grafici" element={<Charts />} />
        <Route path="grafici/confronto" element={<Compare />} />
        <Route path="profilo" element={<CountryProfile />} />
        <Route path="archivio" element={<Archive />} />
        <Route path="fonti" element={<Sources />} />
        <Route path="impostazioni" element={<Settings />} />
        <Route path="account" element={<Account />} />
        <Route path="amministrazione" element={<Admin />} />
        <Route path="*" element={<Dashboard />} />
      </Route>
    </Routes>
  );
}

// HashRouter: compatibile con GitHub Pages senza configurazioni lato server.
export default function App() {
  return (
    <SettingsProvider>
      <AuthProvider>
        <HashRouter>
          <Gate />
        </HashRouter>
      </AuthProvider>
    </SettingsProvider>
  );
}
