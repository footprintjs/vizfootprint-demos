import { select } from 'd3-selection'
import { themePresets, tokensToCSSVars } from 'vizfootprint/theme'
import { draw } from './plot.js'
import { filter, readPicture, replay } from './session.js'

function theme(dark) {
  const palette = dark ? themePresets.accessibleDark : themePresets.accessibleLight
  const page = select('body').attr('data-theme', dark ? 'dark' : 'light')
  for (const [name, value] of Object.entries(tokensToCSSVars(palette))) page.style(name, value)
}

async function render() {
  const picture = await readPicture()
  const { rows, steps, selected, cursor, filtered } = picture
  const snapshot = draw(picture, act)
  const chart = snapshot.charts[0]
  select('#revision').text(snapshot.revision)
  select('#marks').text(chart.marks)
  select('#visible').text(chart.channels.x.domain.join(', '))
  const hidden = selected && !rows.some(row => row.region === selected)
  select('#selected').text(selected ? selected + (hidden ? ' (filtered out)' : '') : 'None')
  select('#filter').property('checked', filtered)
  select('#step').text('Step ' + (steps.findIndex(step => step.id === cursor) + 1) + ' of ' + steps.length)
  select('#hint').property('hidden', steps.length > 0)
  select('#steps').selectAll('button').data(steps, step => step.id).join('button')
    .attr('type', 'button').attr('aria-current', step => step.id === cursor ? 'step' : null)
    .text((step, i) => (i + 1) + '. ' + step.label)
    .on('click', (_, step) => act(() => replay(step.id)))
  select('#packet').text(JSON.stringify(snapshot, null, 2))
}

// Read only accepted session state, including after a seek.
let pending = Promise.resolve()
function act(action) {
  pending = pending.then(async () => {
    select('#error').text('')
    await action()
    await render()
  }).catch(error => select('#error').text(error.message))
}

theme(false)
select('#night').on('change', event => theme(event.target.checked))
select('#filter').on('change', event => {
  const enabled = event.target.checked
  act(() => filter(enabled))
})
render().catch(error => select('#error').text(error.message))
