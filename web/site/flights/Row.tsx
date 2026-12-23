/** One flight in the day of a plane: when and where, how late, and a bar for the minutes, each with the colour of its reason. */
import { newMinutes } from './chain';
import { LEFT, lettersOf, RIGHT, SMALL, WIDE, type Line, type PlaneRow } from './rows';

/** A line of words. One that is longer than the row gets smaller letters. */
export function Words({ line, x, y, size, long, className }: { readonly line: Line; readonly x: number; readonly y: number; readonly size: number; readonly long: number; readonly className?: string }) {
  return <text className={className} x={x} y={y} fontSize={Math.min(size, long / (lettersOf(line) * WIDE))}>
    {line.map(({ word, reason }, i) => <tspan key={i}>{i > 0 && ' '}{reason && <tspan className={`key ${reason}`}>■ </tspan>}{word}</tspan>)}
  </text>;
}

export function Row({ row, nth, look, width, text, most }: { readonly row: PlaneRow; readonly nth: number; readonly look: string; readonly width: number; readonly text: number; readonly most: number }) {
  const { one, when, late, way } = row, height = row.height * text, [left, right, top] = [-width / 2, width / 2 - RIGHT * text, -height / 2], start = left + LEFT * text, long = right - start;
  let x = start;
  const part = (className: string, minutes: number) => { const from = x, wide = (minutes / most) * long; x += wide; return <rect key={className} className={className} fill={className === 'handed' ? 'url(#handed)' : undefined} x={from} y={top + row.bar * text} width={Math.max(0, wide - 1)} height={0.75 * text} />; };
  return <g className={`flight ${look}`}>
    <rect className="tile" x={left} y={top} width={width} height={height} rx={0.6 * text} />
    <circle className="disc" cx={left + 1.35 * text} cy={top + 1.35 * text} r={0.85 * text} />
    <text className="nth" x={left + 1.35 * text} y={top + 1.35 * text} textAnchor="middle" fontSize={0.9 * text}>{nth}</text>
    <text x={start} y={top + 1.35 * text} fontSize={text}><tspan className="when">{when}</tspan>{way !== undefined && ` ${way}`}</text>
    <text className="late" x={row.together ? right : start} y={top + row.lateAt * text} textAnchor={row.together ? 'end' : 'start'} fontSize={text}>{late}</text>
    {row.ways.map(({ line, at }) => <Words key={at} line={line} x={start} y={top + at * text} size={text} long={long} />)}
    {one.handed === null ? part('unknown', one.late) : <>{one.handed > 0 && part('handed', one.handed)}{newMinutes(one).map(({ reason, minutes }) => part(reason, minutes))}</>}
    {row.notes.map(({ line, at }) => <Words key={at} className="note" line={line} x={start} y={top + at * text} size={SMALL * text} long={long} />)}
  </g>;
}
