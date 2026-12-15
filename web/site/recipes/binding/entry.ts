import 'vizfootprint-ui/styles.css'
import './style.css'
import { bindChartContext, expectDashboardCharts, setDashboardPosition } from 'vizfootprint-ui/binding'
import { connectScreen, type Read } from '../screenConnection'
import type { Renderer, Row } from './model'

const embedded = window.self !== window.top
if (embedded) document.body.classList.add('embedded')

const engines = {
  d3: async () => (await import('./d3')).mount,
  visx: async () => (await import('./visx')).mount,
  echarts: async () => (await import('./echarts')).mount,
  highcharts: async () => (await import('./highcharts')).load(),
}
type Engine = keyof typeof engines
const el = (id: string) => document.getElementById(id)!
const region = el('region') as HTMLSelectElement
const status = el('screen-status')
const point = el('point') as HTMLButtonElement
const orders = ['East', 'West', 'South', 'North'].map((name, i) => ({ name, value: [19, 34, 23, 42][i]! }))
let north = true
let replay: { rows: readonly Row[]; cursor: string | null } | undefined
const rows = () => replay?.rows ?? (north ? orders : orders.slice(0, 3))

const connection = connectScreen('sample-orders', [
  { viewId: 'goal', title: 'Regional goal', field: 'goal', unit: 'orders' },
  { viewId: 'sales', title: 'Orders by region', field: 'region', unit: 'orders' },
])
const { context, screen: marks } = connection
expectDashboardCharts(context, connection.expected)
// This ordinary SVG stays unchanged. A data edit in the other panel need only send its differences.
const goal = bindChartContext(context, { viewId: 'goal', marks })
goal.commit({
  title: 'Regional goal', kind: 'bar', channels: { x: { field: 'goal', domain: [0, 50] } }, marks: 1, omitted: 0,
}, () => ({
  element: el('goal').querySelector('svg')!, omitted: 0,
  marks: [{ key: 'goal', label: 'Target', measure: 40, outline: 'none', element: el('target') }],
}))

let chart: ReturnType<Renderer> | undefined
let read: Read | undefined
let drawing = false
let needsFull = false
// Availability alone misses redraws that only change a value or an axis.
// Observe the same committed frames the assistant receives, including recovery.
function watchMarks(viewId: string) {
  const screen = marks(viewId)
  return {
    attach: screen.attach,
    changed() {
      screen.changed?.()
      if (chart && !drawing) {
        connection.invalidate()
        void refresh()
      }
    },
  }
}
connection.onBindings(() => { if (read) void refresh() })
let ticket = 0
let selectedEngine: Engine
function retire() {
  read = undefined
  point.disabled = true
  region.disabled = true
  delete status.dataset.pointed
  delete status.dataset.count
  el('facts').replaceChildren()
  el('packet').textContent = ''
  el('structure').textContent = el('values').textContent = 'Waiting'
  status.textContent = 'Reading the chart…'
}

const buttons = document.querySelectorAll<HTMLButtonElement>('button[data-engine]')
const tick = () => new Promise<void>(resolve => requestAnimationFrame(() => resolve()))
async function refresh(draw?: () => void, fresh = false) {
  const current = ++ticket
  needsFull ||= fresh
  retire()
  if (draw) {
    connection.invalidate()
    drawing = true
    try {
      draw()
      if (replay) setDashboardPosition(context, { dataVersion: 'sample-orders-v1', cursor: replay.cursor })
    } finally { drawing = false }
  }
  await tick()
  await tick()
  if (current !== ticket) return
  const result = context.read().omittedCharts ? undefined : await connection.receive(needsFull).catch(() => undefined)
  if (current !== ticket) return
  if (!result) {
    region.replaceChildren()
    status.textContent = 'Chart unavailable. Read again after it finishes drawing.'
    return
  }
  needsFull = false
  read = result
  const { picture, structure, packet } = result
  el('structure').textContent = structure.kind === 'full' ? 'Full' : structure.changed.length + ' changed'
  el('values').textContent = packet.kind === 'full' ? 'Full' : packet.changes.length + ' changed'
  el('packet').textContent = JSON.stringify({ descriptions: structure, measurements: packet }, null, 2)
  const selected = region.value
  region.replaceChildren()
  for (const mark of picture.marks) {
    if (mark.label === 'Target') continue
    region.add(new Option(mark.label, mark.label, false, mark.label === selected))
    const fact = document.createElement('span')
    fact.textContent = mark.label + ' · ' + mark.measure
    el('facts').append(fact)
  }
  status.dataset.count = String(region.length)
  status.textContent = 'Choose a region to check the pointer.'
  point.disabled = region.disabled = !region.length
}

async function choose(engine: Engine) {
  selectedEngine = engine
  const id = ++ticket
  retire()
  const previous = chart
  chart = undefined
  previous?.dispose()
  for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.engine === engine))
  try {
    const mount = await engines[engine]()
    if (ticket !== id) return
    await refresh(() => {
      chart = mount(el('chart') as HTMLDivElement, adapter =>
        bindChartContext(context, { viewId: 'sales', marks: watchMarks, adapter }), rows())
    }, true)
  } catch {
    if (selectedEngine === engine) {
      status.textContent = 'Could not load this renderer. Choose another or try again.'
    }
  }
}

for (const button of buttons) button.onclick = () => choose(button.dataset.engine as Engine)
el('change').onclick = () => {
  if (!chart) return
  const east = orders[0]!
  east.value = east.value === 19 ? 27 : 19
  el('change').textContent = 'Change East to ' + (east.value === 19 ? 27 : 19)
  void refresh(() => chart!.update(rows()))
}
el('filter').onclick = () => {
  if (!chart) return
  north = !north
  el('filter').textContent = north ? 'Hide North' : 'Show North'
  void refresh(() => chart!.update(rows()))
}
el('same').onclick = () => chart && refresh()
el('forget').onclick = () => chart && refresh(undefined, true)
point.onclick = async () => {
  const current = read
  if (!current) return
  delete status.dataset.pointed
  const name = region.value
  point.disabled = true
  region.disabled = true
  // On phones the control can be a full viewport below the plot.
  // Bring the actual chart back before asking the assistant to verify the mark.
  const panel = el('chart')
  const bounds = panel.getBoundingClientRect()
  if (embedded || bounds.top < 0 || bounds.bottom > innerHeight) {
    panel.scrollIntoView({ block: 'center', behavior: 'instant' })
    await tick()
    if (read !== current) return
  }
  const shown = await current.point(name).catch(() => 0)
  if (read !== current) return
  status.textContent = shown ? 'Pointed to ' + name + '.' : 'Could not verify this mark. Read again.'
  status.dataset.pointed = String(shown)
  point.disabled = region.disabled = false
}

async function startReplay() {
  const mode = el('mode') as HTMLAnchorElement
  mode.href = './'
  mode.textContent = 'Try Context Binding →'
  const guide = el('guide') as HTMLAnchorElement
  guide.href = 'https://github.com/footprintjs/vizfootprint/tree/main/ui/src/history'
  guide.textContent = 'History guide ↗'
  document.title = 'History Binding · VizFootprint'
  document.querySelector('h1')!.textContent = 'History Binding'
  document.querySelector('p')!.textContent = 'Choose East & West, then ask the scripted agent to show regions below goal. Go back and choose West & South to explore a second path.'
  el('filter').hidden = el('change').hidden = true
  el('forget').textContent = 'Read full context'
  for (const button of buttons) button.disabled = true
  try {
    const { followOrders } = await import('./historyPanel')
    await followOrders(orders, async (next, cursor) => {
      replay = { rows: next, cursor }
      if (chart) await refresh(() => chart!.update(next, { resetZoom: true }))
      else if (!selectedEngine) await choose('d3')
    })
    for (const button of buttons) button.disabled = false
  } catch {
    status.textContent = 'Could not open the local session. Reload this page to try again.'
  }
}
if (new URLSearchParams(location.search).has('history')) void startReplay()
else void choose('d3')
