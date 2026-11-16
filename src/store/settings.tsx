import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import type { ClassMethod, PaletteId } from '../lib/classify';
import type { Projection } from './projects';

export interface Settings {
  palette: PaletteId;
  classes: number;
  method: ClassMethod;
  projection: Projection;
  pngScale: 1 | 2 | 3 | 4;
  author: string;
  theme: 'sobrio' | 'cartografico';
}

export const DEFAULT_SETTINGS: Settings = {
  palette: 'Reds',
  classes: 7,
  method: 'naturali',
  projection: 'equalEarth',
  pngScale: 2,
  author: '',
  theme: 'cartografico',
};

const KEY = 'geodata-studio:settings:v1';

function load(): Settings {
  try {
    const stored = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Settings> & { mapDefaults?: number };
    // 16.11.2026: nuove impostazioni predefinite delle carte (Jenks, 7 classi, Rossi) applicate una volta a tutti
    if ((stored.mapDefaults ?? 1) < 2) {
      delete stored.palette; delete stored.classes; delete stored.method; delete stored.projection;
      stored.mapDefaults = 2;
      localStorage.setItem(KEY, JSON.stringify(stored));
    }
    return { ...DEFAULT_SETTINGS, ...stored };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

const Ctx = createContext<{ settings: Settings; update: (p: Partial<Settings>) => void } | null>(null);

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Settings>(load);
  const update = useCallback((p: Partial<Settings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...p };
      localStorage.setItem(KEY, JSON.stringify(next));
      return next;
    });
  }, []);
  return <Ctx.Provider value={{ settings, update }}>{children}</Ctx.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useSettings() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useSettings fuori da SettingsProvider');
  return c;
}
