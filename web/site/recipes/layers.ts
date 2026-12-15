import { useMemo, useState } from 'react';
import { layerAddress } from 'vizfootprint/def';
import type { ChartEmission } from 'vizfootprint/selection';
import { hoverPort, selectionForView } from 'vizfootprint-ui';
import type { RecipeProps } from './contract.js';

type MarkScreen = NonNullable<ReturnType<RecipeProps['screen']>>;

// Grant access on attachment. A discarded React render never claims a screen reader.
function binding(screen: RecipeProps['screen'], field: string) {
  const viewId = layerAddress('sales', field);
  let port: MarkScreen | undefined;
  const marks: MarkScreen = {
    attach(read) {
      port = screen(viewId);
      return port?.attach(read) ?? (() => {});
    },
    changed() { port?.changed?.(); },
  };
  return { viewId, screen: marks };
}

/** One committed month, with a separate temporary row preview shared across both years or measures. */
export function useSalesLayers<T extends 'prior' | 'average'>(
  { rows, screen, selected, onSelect }: RecipeProps, second: T,
) {
  const actual = useMemo(() => binding(screen, 'actual'), [screen]);
  const other = useMemo(() => binding(screen, second), [screen, second]);
  const [hovered, setHovered] = useState<readonly string[] | null>(null);
  const [range, setRange] = useState(false);
  const hover = hoverPort(hovered, setHovered);
  const active = rows.find(row => row.id === selected);

  function onEmit({ rawValue }: ChartEmission) {
    const months = rawValue && typeof rawValue === 'object' && 'values' in rawValue && Array.isArray(rawValue.values)
      ? rawValue.values : [rawValue];
    setRange(months.length > 1);
    if (rawValue === null) return onSelect(null);
    if (months.length !== 1) return;
    const found = rows.filter(row => row.label === months[0]);
    const row = found.length === 1 ? found[0] : undefined;
    if (row && (Number.isFinite(row.actual) || (second === 'prior' && Number.isFinite(row.prior)))) onSelect(row.id);
  }

  function layer(field: 'actual' | T) {
    const entry = field === 'actual' ? actual : other;
    const { viewId } = entry;
    const selection = selectionForView(active
      ? [{ viewId, field: 'label', kind: 'point', value: active.label }] : [], viewId);
    return { ...entry, selection, hover, onEmit };
  }
  return { layer, range };
}
