import {createContext, useContext, useMemo, type ReactNode} from 'react';
import {activate, type ActiveTheme, type Surface} from './active.js';
import type {Theme} from './define.js';
import type {Density} from './roles.js';

interface Chosen {
  theme: Theme;
  surface: Surface;
  active: ActiveTheme;
}

const ThemeContext = createContext<Chosen | undefined>(undefined);

/** Colours, marks and frames for this terminal. */
export function useTheme(): ActiveTheme {
  return useChosen().active;
}

function useChosen(): Chosen {
  const chosen = useContext(ThemeContext);
  if (!chosen) throw new Error('Start your app with renderApp() from @slashtui/core.');
  return chosen;
}

export function ThemeRoot({theme, surface, children}: {theme: Theme; surface: Surface; children: ReactNode}) {
  const chosen = useMemo(() => ({theme, surface, active: activate(theme, surface)}), [theme, surface]);
  return <ThemeContext value={chosen}>{children}</ThemeContext>;
}

export interface ThemeProviderProps {
  theme?: Theme;
  density?: Density;
  children: ReactNode;
}

/** Another theme or density for one part of the app. The app itself gets its theme from renderApp(). */
export function ThemeProvider({theme, density, children}: ThemeProviderProps): ReactNode {
  const outer = useChosen();
  const surface = useMemo(() => ({...outer.surface, ...(density && {density})}), [outer.surface, density]);
  return (
    <ThemeRoot theme={theme ?? outer.theme} surface={surface}>
      {children}
    </ThemeRoot>
  );
}
