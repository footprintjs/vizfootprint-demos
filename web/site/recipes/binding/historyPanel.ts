import { buildDashboard } from 'vizfootprint/def'
import { createSessionView, sessionSource } from 'vizfootprint/ui'
import { historyActions, timeTravelOf, type DescribeOutcome } from 'vizfootprint/ui/history'
import type { Row } from './model'
import './history.css'

const el = (id: string) => document.getElementById(id)!
const button = (id: string) => el(id) as HTMLButtonElement
type Move = () => Promise<DescribeOutcome | void>

export async function followOrders(orders: readonly Row[], draw: (rows: readonly Row[], cursor: string | null) => Promise<void>) {
  const rows = orders.map(({ name, value }) => ({ region: name, orders: value }))
  const session = buildDashboard({
    meta: { title: 'Orders by region' },
    data: { sales: { rows } }, defaultTable: 'sales',
    actors: { sales: { actor: 'user' } },
    encodings: [{ viewId: 'sales', chartKind: 'bar', channels: ['category', 'value'], initial: { category: 'region', value: 'orders' } }],
  }).createSession({ as: 'user' })

  // Make the starting picture a real, seekable selection owned by the demo.
  const regions = rows.map(row => row.region)
  const opening = await session.dispatch({
    verb: 'select', viewId: 'sales', field: 'region', values: regions,
    cause: { requestedBy: 'system', computedBy: 'system', intent: 'All regions' },
  }, { as: 'system' })
  if (!opening.ok) throw new Error(opening.rejection.detail)

  const source = sessionSource(session)
  const view = createSessionView(source)
  const agent = createSessionView(source, { as: 'agent', refreshOnAction: false })
  const { onStepBack, onStepForward, onSeek } = historyActions(view)
  const panel = el('history')
  const paths = el('paths') as HTMLSelectElement
  const steps = el('steps')
  const refusal = el('refusal')
  let rendering: Promise<void>
  function centerStep() {
    const step = steps.querySelector<HTMLElement>('[aria-current]')
    if (step) steps.scrollLeft = step.offsetLeft - (steps.clientWidth - step.offsetWidth) / 2
  }
  new ResizeObserver(centerStep).observe(steps)

  async function run(move: Move) {
    if (panel.ariaBusy === 'true') return
    panel.ariaBusy = 'true'
    refusal.textContent = ''
    try {
      const answer = await move()
      if (answer && !answer.ok) refusal.textContent = answer.sentence
      await rendering
    } catch {
      refusal.textContent = 'Could not refresh the dashboard. Try the step again.'
    } finally {
      panel.ariaBusy = 'false'
    }
  }

  function select(values: string[], intent: string) {
    return view.emit('sales', { encoding: { kind: 'match', field: 'region' }, rawValue: { values } }, intent)
  }
  const filters: Record<string, Move> = {
    all: () => select(regions, 'All regions'),
    'east-west': () => select(['East', 'West'], 'East & West'),
    'west-south': () => select(['West', 'South'], 'West & South'),
    agent: async () => {
      // One replacement filter over all regions. Order counts are whole numbers.
      const result = await agent.emit('sales', { encoding: { kind: 'interval', field: 'orders' }, rawValue: [0, 39] }, 'Below goal')
      await view.refresh()
      return result
    },
  }
  for (const [id, move] of Object.entries(filters)) button(id).onclick = () => run(move)
  button('back').onclick = () => run(onStepBack)
  button('forward').onclick = () => run(onStepForward)
  paths.onchange = () => run(() => view.switchPath(paths.value))

  async function paint() {
    const state = view.getState()
    const { explore } = timeTravelOf(state)
    // No viewId means every active clause applies, including the chart's own selection.
    const result = await session.viewQuery({})
    if (state !== view.getState()) return
    if (!result.ok) throw new Error(result.rejected)
    if (result.cursor !== state.cursor) return
    await draw(result.rows.map(row => ({ name: String(row.region), value: Number(row.orders) })), state.cursor)
    if (state !== view.getState()) return

    button('back').disabled = explore.back === null
    button('forward').disabled = explore.forward === null
    el('position').textContent = explore.at === null ? 'No visible step' : 'Step ' + explore.at + ' of ' + explore.bars.length + ' · ' + state.cursor
    paths.replaceChildren()
    if (!state.paths.current) paths.add(new Option('Choose a path', ''))
    for (const path of state.paths.list) paths.add(new Option(path.name, path.name, false, path.active))
    paths.disabled = paths.length <= 1
    el('hint').textContent = state.viewingPast
      ? 'Choose a different filter here to start a new path. The original will stay in the Path menu.'
      : 'Each choice replaces the filter. Switching renderers keeps your steps. Reloading starts over.'

    const focused = document.activeElement
    steps.replaceChildren()
    for (const bar of explore.bars) {
      const step = document.createElement('button')
      step.dataset.step = bar.id
      step.dataset.writer = bar.writer
      const byline = document.createElement('span')
      byline.textContent = bar.position + ' · ' + bar.writer
      step.append(byline, bar.intent || bar.label)
      step.onclick = () => run(() => onSeek(bar.id))
      steps.append(step)
      if (bar.cursor) step.setAttribute('aria-current', 'step')
      if (focused instanceof HTMLElement && focused.dataset.step === bar.id) step.focus({ preventScroll: true })
    }
    centerStep()
  }

  // Follow accepted session moves, including seeks from other controls.
  view.subscribe(() => { rendering = paint() })
  await run(() => view.refresh())
  panel.hidden = false
  const earlier = el('history-reader') as HTMLDetailsElement
  earlier.hidden = false
  earlier.ontoggle = async () => {
    if (!earlier.open) return
    earlier.ontoggle = null
    const { mountEarlier } = await import('./earlier')
    mountEarlier(el('history-page') as HTMLDivElement, view, session)
  }
}
