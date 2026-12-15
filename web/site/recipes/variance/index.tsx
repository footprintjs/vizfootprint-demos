import { Glyph, Layer, Plot, Rule, Stem, type GlyphProps } from 'vizfootprint-ui/compose';
import { colors, type Month, type RecipeProps } from '../contract.js';

function difference({ id, label, actual, goal }: Month) {
  const delta = actual === null || goal === null ? NaN : actual - goal;
  // Plot counts missing observations. A measured zero gets its own marker.
  return { id, label, variance: Number.isFinite(delta) ? delta : null };
}

const endpoint: GlyphProps['children'] = ({ value, selected }) => {
  const fill = value > 0 ? colors.positive : value < 0 ? colors.negative : '#52637a';
  return <path fill={fill} stroke={selected ? 'currentColor' : 'none'} strokeWidth={2}
    transform={value < 0 ? 'scale(-1 1)' : undefined}
    d={value === 0 ? 'M0 -7 L7 0 0 7 -7 0 Z' : 'M-7 -5 H1 L7 0 1 5 H-7 Z'} />;
};

export default function Variance({ rows, width, height, screen, selected, onSelect, threshold = 0 }: RecipeProps) {
  const data = rows.map(difference);
  const extent = data.reduce((max, row) => row.variance === null ? max : Math.max(max, Math.abs(row.variance)), Math.max(threshold, 1));
  return <Plot id="sales" title="Sales variance" keyField="id" data={data}
    width={width} height={height} domain={[-extent, extent]} screen={screen}>
    <Layer id="variance" category="label" value="variance" unit="USD thousands"
      selectedKey={selected} onSelect={key => onSelect(key === null ? null : String(key))}>
      <Stem from={0} />
      <Glyph name="variance">{endpoint}</Glyph>
    </Layer>
    <Rule value={threshold} label={threshold ? 'Threshold' : 'Goal'} />
  </Plot>;
}
