import type { ThemeTokens } from 'vizfootprint-ui';
import type { Sdk } from './port.js';

type Ramp = readonly [string, string, string, string, string];

// Each demo palette has a separate, ordered scale for counts. The chart and
// its legend consume the same tokens. Missing values keep a neutral swatch.
function palette(brand: string, brandDeep: string, brandTint: string, ramp: Ramp, onBrand = '#ffffff'): ThemeTokens {
  const [rampLowest, rampLow, rampMiddle, rampHigh, rampHighest] = ramp;
  return { colors: {
    paper: '#fbfaf8', surface: '#ffffff', surfaceRaised: '#f6f5f1', surfaceSunken: '#ecece8',
    line: '#e7e7e4', lineSoft: '#efefec', ink: '#18181b', inkSoft: '#52525b', inkFaint: '#68686f',
    brand, brandDeep, brandTint, onBrand, mapEmpty: '#ebebed',
    rampLowest, rampLow, rampMiddle, rampHigh, rampHighest,
  } };
}

// Demo themes. These are illustrative palettes, not vendor design standards.
export const themes: Record<Sdk, ThemeTokens> = {
  native: palette('#ffc700', '#755300', '#fff5ce',
    ['#fff0ac', '#ffd34e', '#e99f0a', '#ae660a', '#65330b'], '#18181b'),
  strands: palette('#2956d5', '#183990', '#eaf0ff',
    ['#dbeaff', '#a2c7ff', '#5c96fa', '#2d59cf', '#182f78']),
  langchain: palette('#164861', '#0d384c', '#e7f4fb',
    ['#d6effc', '#93d3f5', '#53acdf', '#2379ac', '#103e5d']),
  langgraph: palette('#6740bd', '#502d96', '#f3eeff',
    ['#eee5ff', '#d0b6fc', '#a582ed', '#7750ce', '#422472']),
  mistral: palette('#ff721d', '#9b3309', '#fff0df',
    ['#ffeab2', '#ffbf58', '#fb7a20', '#d64313', '#811d12'], '#221510'),
};
