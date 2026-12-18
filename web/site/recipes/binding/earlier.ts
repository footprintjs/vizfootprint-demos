import { openHistoryPages, type HistoryPageGrant, type HistoryPages, type InteractionSession } from 'vizfootprint/session'
import { stepWriter, type SessionView } from 'vizfootprint/ui/history'

// Only mount when the reader opens. Navigation still belongs to the session.
export function mountEarlier(panel: HTMLDivElement, view: SessionView, session: InteractionSession) {
  const drawer = panel.closest('details')!
  const grant: HistoryPageGrant = {
    source: session,
    revision: 'sample-orders',
    allows: step => step.viewId === 'sales' && ['region', 'orders'].includes(step.field),
  }
  const list = document.createElement('ol')
  const more = document.createElement('button')
  more.textContent = 'Load two earlier steps'
  const status = document.createElement('small')
  status.setAttribute('role', 'status')
  panel.append(status, list, more)

  let active: HistoryPages | undefined
  function update() {
    active?.close()
    active = undefined
    more.onclick = null
    list.replaceChildren()
    more.hidden = true
    status.textContent = ''
    if (!drawer.open) return
    const pages = openHistoryPages(session, () => grant)
    active = pages
    async function load() {
      more.disabled = true
      const result = await pages.page(2)
      if (active !== pages) return
      if (!result.ok || !pages.current()) {
        list.replaceChildren()
        more.hidden = true
        status.textContent = 'History unavailable. Reopen to try again.'
        return
      }
      for (const step of result.steps) {
        const item = document.createElement('li')
        item.textContent = step.id + ' · ' + stepWriter(step.actor) + ' · ' + step.field
        list.append(item)
      }
      status.textContent = 'From the current step back · ' + list.childElementCount + ' loaded'
      more.disabled = more.hidden = !result.more
    }
    more.onclick = load
    void load()
  }
  view.subscribe(update)
  drawer.ontoggle = update
  update()
}
