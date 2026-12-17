import { buildDashboard } from 'vizfootprint/def'
import { createPointIndex } from 'vizfootprint/interaction'
import { bindMarkPicker } from 'vizfootprint/session'

const rows = [
  { region: 'North', orders: 42 }, { region: 'East', orders: 26 },
  { region: 'South', orders: 35 }, { region: 'West', orders: 15 },
]
const cause = { requestedBy: 'user', computedBy: 'user' }
const session = buildDashboard({
  data: { orders: { rows, key: 'region' } },
  actors: { plot: { actor: 'user' }, minimum: { actor: 'user' } },
}).createSession()

export function bindBars(read) {
  const pick = bindMarkPicker(session, { viewId: 'plot', field: 'region', createIndex: createPointIndex, read })
  return async id => {
    const reply = await pick(id, cause)
    if (reply.kind !== 'dispatched' || !reply.result.ok) throw Error('The selection was not accepted.')
  }
}

export async function filter(enabled) {
  const response = await session.dispatch({
    verb: 'filter', viewId: 'minimum', field: 'orders', range: enabled ? [30, 50] : null,
    cause: { ...cause, intent: enabled ? 'At least 30 orders' : 'All order counts' },
  })
  if (!response.ok) throw Error('The filter was not accepted.')
}

export function replay(id) {
  if (!session.seek(id, 'user').ok) throw Error('This step is no longer available.')
}

export async function readPicture() {
  const view = await session.viewQuery({ viewId: 'plot' })
  if (!view.ok) throw Error('The current rows are unavailable.')
  const { activeSelections } = await session.overview()
  const selected = activeSelections.find(s => s.viewId === 'plot')?.value.values[0]
  return {
    rows: view.rows,
    selected,
    filtered: activeSelections.some(s => s.viewId === 'minimum'),
    cursor: session.cursor(),
    steps: session.log.records.map(record => ({
      id: record.id,
      label: record.viewId === 'plot' ? record.value.values.join(', ') : record.cause.intent,
    })),
  }
}
