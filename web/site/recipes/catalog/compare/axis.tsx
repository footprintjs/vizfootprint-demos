/** The drawing and its measured targets use these same screen coordinates. */
export function scale(min: number, max: number, a: number, b: number) {
  return (value: number) => a + ((value - min) / (max - min)) * (b - a);
}

export function grid(ticks: number[], position: (n: number) => number, left: number, right: number, suffix = '') {
  return ticks.map((t) => (
    <g key={t}>
      <line x1={left} x2={right} y1={position(t)} y2={position(t)} stroke={t === 0 ? '#79859f' : '#e5e1f2'} />
      <text x={left - 9} y={position(t) + 5} textAnchor="end">
        {t}
        {suffix}
      </text>
    </g>
  ));
}
