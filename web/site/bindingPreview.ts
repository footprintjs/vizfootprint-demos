// Keep the gallery light. Mount the full example only while it is open.
const button = document.querySelector<HTMLButtonElement>('#binding button')!
const preview = document.getElementById('live-binding')!
const link = document.querySelector<HTMLAnchorElement>('#binding .binding-links a')!
let observer: ResizeObserver | undefined

button.onclick = () => {
  const opening = !preview.firstChild
  button.setAttribute('aria-expanded', String(opening))
  button.textContent = opening ? 'Close example' : 'Try it here'
  observer?.disconnect()
  preview.replaceChildren()
  if (!opening) return

  const frame = document.createElement('iframe')
  frame.title = 'Context Binding with four chart renderers'
  frame.src = link.href
  frame.onload = () => {
    const main = frame.contentDocument?.querySelector('main')
    if (!frame.isConnected || !main) return
    observer = new ResizeObserver(() => {
      frame.style.height = Math.ceil(main.getBoundingClientRect().height) + 'px'
    })
    observer.observe(main)
  }
  preview.appendChild(frame)
  frame.scrollIntoView({ block: 'nearest' })
}
