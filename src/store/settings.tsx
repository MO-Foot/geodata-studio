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
  palette: 'Blues',
  classes: 5,
  method: 'quantili',
  projection: 'equalEarth',
  pngScale: 2,
  author: '',
  theme: 'cartografico',
};

const KEY = 'geodata-studio:settings:v1';

function load(): Settings {
  try {
    return { ...DEFAULT_SETTINGS, ...(JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Settings>) };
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
