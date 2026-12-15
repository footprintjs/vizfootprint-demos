import type { PlotProps } from 'vizfootprint-ui/compose';

export interface Month {
  readonly id: string;
  readonly label: string;
  readonly actual: number | null;
  readonly goal: number | null;
  readonly prior: number | null;
}

export type Guide = 'off' | 'mean' | 'median';

export interface RecipeProps {
  readonly rows: readonly Month[];
  readonly guide?: Guide;
  readonly threshold?: 0 | 5;
  readonly width: number;
  readonly height: number;
  readonly screen: NonNullable<PlotProps['screen']>;
  readonly selected: string | null;
  readonly onSelect: (id: string | null) => void;
}

export const colors = {
  actual: '#3452c5', trend: '#ce4b18', prior: '#098575', positive: '#098575', negative: '#c04424',
};
