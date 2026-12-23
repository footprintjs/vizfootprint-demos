export interface Flown {
  readonly plane: string;
  readonly from: string;
  readonly to: string;
  readonly day: number;
  readonly planned: string;
  readonly lands: string;
  readonly takes: number;
  readonly left: number;
  readonly late: number | null;
  readonly flew: boolean;
  readonly brought: string | null;
}
export function clocksOf(flights: readonly Flown[]): ReadonlyMap<string, number>;
export function timesOf(one: Flown, clocks: ReadonlyMap<string, number>): { readonly planned: number; readonly left: number; readonly came: number | null };
export function flightsBefore<One extends Flown>(flights: readonly One[], clocks: ReadonlyMap<string, number>): ReadonlyMap<One, One | { readonly part: One }>;
