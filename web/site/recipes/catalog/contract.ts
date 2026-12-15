import type { ReactNode } from 'react';

export interface Plot {
  /** Width in SVG units, from 360 through 760. Height is always 350. */
  width: number;
  height: number;
  /** Toggle from original data to the edited sample. */
  edited: boolean;
  /** Only for perspective charts, render a readable flat alternative. */
  flat: boolean;
}

export interface Point {
  /** Unique within a view. Stable between edits and sizes. Include quantity if more than one per item. */
  label: string;
  value: number;
  x: number;
  y: number;
  color?: string;
}

export interface Scene {
  /** SVG children only. The shared host draws accessible measured dots on top. */
  drawing: ReactNode;
  points: readonly Point[];
  /** One short, truthful note on current bounds, omissions, calculations or how to read the view. */
  note: string;
  omitted?: number;
}

export interface Recipe {
  title: string;
  /** Unit for every point. Use units in labels and 'see label' only for mixed units. */
  unit: string;
  /** Describe the field mappings and interpretation in plain language. */
  encoding: string;
  /** Describe the changed axes or marks when a perspective example switches to flat. */
  flatEncoding?: string;
  /** Button copy describing one deterministic input edit, e.g. 'Add 4 orders'. */
  edit: string;
  draw(plot: Plot): Scene;
}
export const colors = ['#3756ba', '#087a70', '#b64c21', '#8251b0', '#ae3c60', '#287398'] as const;
