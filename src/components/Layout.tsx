import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../firebase/auth';
import { useSettings } from '../store/settings';
import {
  IconArchive, IconChart, IconRank, IconDashboard, IconMap, IconSearch, IconSettings, IconSources, IconTime, IconUsers,
} from './Icons';

const NAV = [
  { to: '/', label: 'Dashboard', icon: IconDashboard, end: true },
  { to: '/esplora', label: 'Esplora dati', icon: IconSearch },
  { to: '/carte', label: 'Laboratorio cartografico', icon: IconMap },
  { to: '/atlante', label: 'Atlante Svizzera', icon: IconMap },
  { to: '/evoluzione', label: 'Evoluzione temporale', icon: IconTime },
  { to: '/grafici', label: 'Grafici', icon: IconChart },
  { to: '/profilo', label: 'Profilo paese', icon: IconRank },
  { to: '/archivio', label: 'Archivio', icon: IconArchive },
  { to: '/fonti', label: 'Fonti', icon: IconSources },
  { to: '/impostazioni', label: 'Impostazioni', icon: IconSettings },
];

export function Layout() {
  const { settings } = useSettings();
  const auth = useAuth();
  const member = auth.status === 'ready' ? auth.member : null;
  const nav = member?.isAdmin ? [...NAV, { to: '/amministrazione', label: 'Amministrazione', icon: IconUsers, end: false }] : NAV;
  return (
    <div className={`app theme-${settings.theme}`}>
      <aside className="sidebar">
        <div className="brand">
          <svg width="26" height="26" viewBox="0 0 32 32" aria-hidden>
            <circle cx="16" cy="16" r="13" fill="none" stroke="currentColor" strokeWidth="1.6" />
            <ellipse cx="16" cy="16" rx="6" ry="13" fill="none" stroke="currentColor" strokeWidth="1.2" />
            <path d="M3 16h26M5 9.5h22M5 22.5h22" stroke="currentColor" strokeWidth="1.2" />
          </svg>
          <div>
            <div className="brand-name">GeoData Studio</div>
            <div className="brand-sub">Laboratorio di dati geografici</div>
          </div>
        </div>
        <nav>
          {nav.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end} className={({ isActive }) => 'nav-item' + (isActive ? ' active' : '')}>
              <Icon />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-foot">
          {member ? (
            <NavLink to="/account" className="account-link">
              <span className="account-name">{member.name}</span>
              <span>Il mio account</span>
            </NavLink>
          ) : (
            <span>Versione 0.2, archivio locale</span>
          )}
        </div>
      </aside>
      <main className="main">
        <Outlet />
      </main>
    </div>
  );
}

export function PageHeader({ title, intro, actions }: { title: string; intro?: string; actions?: React.ReactNode }) {
  return (
    <header className="page-header">
      <div>
        <h1>{title}</h1>
        {intro && <p className="intro">{intro}</p>}
      </div>
      {actions && <div className="page-actions">{actions}</div>}
    </header>
  );
}
