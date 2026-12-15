import type { ReactNode } from 'react';

export type Sale = { readonly label: string; readonly value: number; readonly color: string };

/** Every example draws in the local SVG box and identifies the actual visible data point. */
export interface Draw {
  width: number;
  height: number;
  rows: readonly Sale[];
  target: (index: number, x: number, y: number) => ReactNode;
}
