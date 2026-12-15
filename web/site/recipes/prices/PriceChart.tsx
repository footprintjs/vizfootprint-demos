import { memo } from 'react';
import { VizCandlestick, type Candle } from 'vizfootprint-ui/candlestick';
import { ReferenceLine } from 'vizfootprint-ui/reference';
import type { Connection } from '../useScreen.js';
import { prices, periodRule, priceRule, labels, type Guide } from './week.js';

interface Props {
  data: readonly Candle[];
  selected: string | null;
  onSelect: (period: string | null) => void;
  guide: Guide;
  width: number;
  height: number;
  screen: Connection['screen'];
}

// The guides use the exact inner scales supplied by the chart, including every empty time slot.
export default memo(function PriceChart({ guide, screen, ...chart }: Props) {
  const price = guide === 'fixed' ? { value: 112 } : {
    statistic: guide, values: chart.data.map(row => row.close),
  };
  return <VizCandlestick {...chart} {...prices} domain={[90, 122]} screen={screen(prices.viewId)}
    guides={({ width, height, x, y }) => <>
      <ReferenceLine {...periodRule} width={width} height={height} domain={x} axis="x" value={5}
        screen={screen(periodRule.viewId)} />
      <ReferenceLine {...priceRule} width={width} height={height} domain={y} axis="y" label={labels[guide]}
        {...price} caption={{ x: 45, y: -13, width: width - 48 }} screen={screen(priceRule.viewId)} />
    </>} />;
});
