/** Ink common to the survey maps. Keep their class breaks visible even after an edit. */
export const sea = ['#e1f3f3', '#acdbd8', '#67bebd', '#49a1a7', '#25668b', '#234572'] as const;
export const grid = '#dce4ef';
export const ink = '#172440';

export function Swatches({ width, title, labels }: { width: number; title: string; labels: readonly string[] }) {
  const spacing = Math.min((width - 100) / labels.length, 80);
  const left = (width - 80 - spacing * labels.length) / 2;
  return (
    <g fontSize={13} fill={ink}>
      <text x={left} y={26} fontWeight={600}>
        {title}
      </text>
      {labels.map((label, i) => (
        <g key={label} transform={`translate(${left + 80 + i * spacing} 0)`}>
          <rect y={14} width={14} height={14} rx={3} fill={sea[i]} stroke="#284c6840" />
          <text x={18} y={26}>
            {label}
          </text>
        </g>
      ))}
    </g>
  );
}
