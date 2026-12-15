import { useMemo, useState } from 'react';
import { DashboardContextProvider } from 'vizfootprint-ui/context';
import { usePlotFrame, usePlotActions } from '../useMeasuredPlot.js';
import { ScreenReadout } from '../ScreenReadout.js';
import type { Recipe } from './contract.js';
import type { Entry } from './registry.js';
import { Chart, format } from './chart.js';

interface Props {
  entry: Entry;
  recipe: Recipe;
}

export interface Access {
  sharing: boolean;
  share: (enabled: boolean) => void;
}

export function Exhibit({ entry, recipe, sharing, share }: Props & Access) {
  const [edited, edit] = useState(false);
  const [flat, project] = useState(false);
  const encoding = flat ? (recipe.flatEncoding ?? recipe.encoding) : recipe.encoding;
  const [selected, select] = useState('');
  return (
    <article data-example={entry.id}>
      <div className="eyebrow">
        {entry.section} <span>/</span> Synthetic data
      </div>
      <div className="heading">
        <h1>{recipe.title}</h1>
        <label className="sharing">
          <input type="checkbox" checked={sharing} onChange={(e) => share(e.target.checked)} />
          Share with screen tools
        </label>
      </div>
      <p className="encoding">{encoding}</p>
      <div className="controls">
        <button className="edit" aria-pressed={edited} onClick={() => edit(!edited)}>
          {edited ? 'Restore data' : recipe.edit}
        </button>
        {entry.perspective && (
          <button className="projection" aria-pressed={flat} onClick={() => project(!flat)}>
            {flat ? 'Show depth' : 'Show flat view'}
          </button>
        )}
        <span className="sample">{edited ? 'Edited sample' : 'Original sample'}</span>
      </div>
      {/* Retire the entire reader when access changes. A restored grant starts with a new full packet. */}
      <Inspector key={String(sharing)} {...{ entry, recipe, encoding, edited, flat, selected, select, sharing }} />
    </article>
  );
}

function Inspector({
  entry,
  recipe,
  encoding,
  edited,
  flat,
  selected,
  select,
  sharing,
}: Props & {
  encoding: string;
  edited: boolean;
  flat: boolean;
  selected: string;
  select: (label: string) => void;
  sharing: boolean;
}) {
  const { id } = entry;
  const { unit, title } = recipe;
  const frame = usePlotFrame({ viewId: id, title, field: 'label', unit });
  const { box, connection } = frame;
  const width = Math.max(360, Math.min(760, frame.width));
  const scene = useMemo(() => recipe.draw({ width, height: 350, edited, flat }), [recipe, width, edited, flat]);
  const rows = scene.points;
  const chosen = rows.find((p) => p.label === selected);
  const [aim, setAim] = useState('');
  const target = rows.find((p) => p.label === aim) ?? chosen ?? rows[0]!;
  const mode = flat ? 'flat' : id;
  const { read, missing, busy, ready, point, active, resetPoint } = usePlotActions(frame, rows, {
    style: mode,
    label: target.label,
    value: target.value,
    enabled: sharing,
    selection: selected,
  });
  const chart = (
    <Chart
      {...{ id, recipe, encoding, scene, width, flat, selected, select }}
      screen={sharing ? connection.screen(id) : undefined}
    />
  );
  return (
    <>
      <div className="workspace">
        <section className="paper">
          <div className="row">
            <b>Chart</b>
            <span className="subtle">{rows.length} measurements</span>
          </div>
          <div className="plot" ref={box}>
            {frame.width > 0 &&
              (sharing ? (
                <DashboardContextProvider
                  context={connection.context}
                  expectedCharts={connection.expected}
                  dataVersion={id}
                >
                  {chart}
                </DashboardContextProvider>
              ) : (
                chart
              ))}
          </div>
          <p className="explain">{scene.note}</p>
        </section>
        <aside className="paper">
          <div className="row">
            <b>Selection</b>
            <button id="clear" disabled={!chosen} onClick={() => select('')}>
              Clear
            </button>
          </div>
          <div className="selected" aria-live="polite">
            {chosen ? (
              <>
                <span>{chosen.label}</span>
                <strong>{format(chosen, unit)}</strong>
              </>
            ) : (
              <span>Choose a dot or focus one and press Enter.</span>
            )}
          </div>
          <div className="divider" />
          <b>Screen tool</b>
          <p className="subtle">Point to a different measurement while keeping your selection.</p>
          <label htmlFor="subject">Target</label>
          <select
            id="subject"
            value={target.label}
            onChange={(e) => {
              resetPoint();
              setAim(e.target.value);
            }}
            disabled={!sharing || busy}
          >
            {rows.map((p) => (
              <option key={p.label} value={p.label}>
                {p.label} · {format(p, unit)}
              </option>
            ))}
          </select>
          <button id="point" onClick={point} disabled={!ready || busy || !sharing}>
            <svg
              width={18}
              height={18}
              viewBox="0 0 20 20"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.6}
              aria-hidden="true"
            >
              <circle cx={10} cy={10} r={6} />
              <path d="M10 0v5m0 10v5M0 10h5m10 0h5" />
              <circle cx={10} cy={10} r={1} />
            </svg>
            Point on chart
          </button>
          <span id="screen-status" role="status" data-count={read?.picture.marks.length} data-pointed={active?.shown}>
            {!sharing
              ? 'Screen tools off'
              : missing
                ? 'Measurement unavailable'
                : busy
                  ? 'Pointing…'
                  : active?.shown === 1
                    ? 'Shown · ' + target.label
                    : active
                      ? 'Point unavailable'
                      : ready
                        ? 'Ready · ' + format(target, unit)
                        : 'Reading chart…'}
          </span>
        </aside>
      </div>
      {sharing ? (
        <ScreenReadout read={read} missing={missing} />
      ) : (
        <p className="off">
          You can still select dots. Screen tools stay off across the catalog until you turn them back on or reload the
          page.
        </p>
      )}
    </>
  );
}
