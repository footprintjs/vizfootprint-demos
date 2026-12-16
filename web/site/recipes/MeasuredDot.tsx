import type { useCustomChart } from 'vizfootprint-ui/context';

interface Props {
  refs: ReturnType<typeof useCustomChart>;
  label: string;
  measure: number;
  formatted: string;
  x: number;
  y: number;
  color: string;
  selected: string;
  select: (label: string) => void;
}

/** Only the visible dot supplies evidence. The larger hit region and selection ring are decoration. */
export function MeasuredDot({ refs, label, measure, formatted, x, y, color, selected, select }: Props) {
  const active = selected === label;
  return <g role="button" aria-pressed={active} aria-label={label + ', ' + formatted}
    tabIndex={0} transform={`translate(${x} ${y})`} onClick={() => select(label)}
    onKeyDown={e => {
      if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); select(label); }
    }}>
    <circle r={12} fill="transparent"/>
    {active && <circle r={8} fill="none" stroke="#28272c" strokeWidth={2}/>}
    <circle ref={refs?.mark({ key: label, label, measure, outline: active ? 'selected' : 'none' })}
      data-measure={label} r={5} fill={color} stroke="white" strokeWidth={2}/>
  </g>;
}
