import type { Flown } from './before.mjs';

export interface Flight extends Flown {
  readonly airline: string;
  readonly turnedAway: boolean;
  /** The minutes by reason: the airline, extreme weather, the air traffic system, security, and a plane that came in late. */
  readonly why: readonly number[] | null;
}
export type FlightRow = readonly [plane: string, from: string, to: string, day: number, planned: string, late: number, why: readonly number[] | 'turned away' | null, before: number | 'none' | { readonly part: number } | null, stood: number | null];
export function flightOf(of: (column: string) => string): Flight;
export function dayOf(flights: readonly Flight[], date: number): {
  readonly planned: number;
  readonly cancelled: number;
  readonly turnedAway: number;
  readonly airlines: number;
  readonly airports: readonly { readonly airport: string; readonly flew: number }[];
  readonly flights: readonly FlightRow[];
};
