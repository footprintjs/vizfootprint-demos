import { useState, type ReactNode } from 'react';
import { VizTheme, themePresets, accentColors, mergeTokens } from 'vizfootprint/ui';

const themes = {
  slateLight: 'Light',
  slateDark: 'Dark',
  accessibleLight: 'High contrast · light',
  accessibleDark: 'High contrast · dark',
  copper: 'Copper',
};
const copper = mergeTokens(themePresets.slateLight, {
  colors: { ...accentColors('brand', '#a33911'), groupBlue: '#ac3d0c' },
});

/** Keep the dashboard mounted. Style changes never enter the session. */
export function Palette({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<keyof typeof themes>('slateLight');
  const [scale, setScale] = useState('1');
  const preset = theme === 'copper' ? copper : themePresets[theme];
  return (
    <VizTheme tokens={mergeTokens(preset, { typography: { scale } })}>
      <div className="lab" style={{ colorScheme: theme.endsWith('Dark') ? 'dark' : 'light' }}>
        <main>
          <header>
            <strong>VizFootprint <span>/</span> Chart lab</strong>
            <div className="options">
              <label>Theme
                <select value={theme} onChange={(e) => setTheme(e.target.value as keyof typeof themes)}>
                  {Object.entries(themes).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </label>
              <label>Text
                <select value={scale} onChange={(e) => setScale(e.target.value)}>
                  <option value="1">100%</option>
                  <option value="1.25">125%</option>
                </select>
              </label>
            </div>
          </header>
          {children}
          <footer>Interactive example · Synthetic samples</footer>
        </main>
      </div>
    </VizTheme>
  );
}
