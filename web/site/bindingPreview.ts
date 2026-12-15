// Give each example its own session and only load it when the visitor opens it.
for (const demo of document.querySelectorAll<HTMLElement>('.binding-demo')) {
  const button = demo.querySelector('button')!
  const preview = document.getElementById(button.getAttribute('aria-controls')!)!
  const link = demo.querySelector<HTMLAnchorElement>('.binding-links a')!
  const label = button.textContent
  let observer: ResizeObserver | undefined

  button.onclick = () => {
    const opening = !preview.firstChild
    button.setAttribute('aria-expanded', String(opening))
    button.textContent = opening ? 'Close example' : label
    observer?.disconnect()
    observer = undefined
    preview.replaceChildren()
    if (!opening) return

    const frame = document.createElement('iframe')
    frame.title = demo.querySelector('h2')!.textContent + ' with four chart renderers'
    frame.src = link.href
    frame.onload = () => {
      const main = frame.contentDocument?.querySelector('main')
      if (!frame.isConnected || !main) return
      observer?.disconnect()
      observer = new ResizeObserver(() => {
        frame.style.height = Math.ceil(main.getBoundingClientRect().height) + 'px'
      })
      observer.observe(main)
    }
    preview.appendChild(frame)
    frame.scrollIntoView({ block: 'nearest' })
  }
}
