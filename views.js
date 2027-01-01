// Shows one view of the page at a time. The address says which one, so #runs, #f4 and #R2 can be linked to.
function showView() {
  const views = [...document.querySelectorAll('.view')]
  const target = document.getElementById(decodeURIComponent(location.hash.slice(1)))
  const view = target?.closest('.view') ?? views[0]
  for (const v of views) v.hidden = v !== view
  for (const a of document.querySelectorAll('.views a'))
    if (a.hash === `#${view?.id}`) a.setAttribute('aria-current', 'page')
    else a.removeAttribute('aria-current')
  if (!target || target === view) return
  if (target.tagName === 'DETAILS') target.open = true
  target.scrollIntoView()
}
addEventListener('hashchange', showView)
// A picture in its real size.
function enlarge({ src, alt }) {
  const large = document.createElement('dialog'), close = Object.assign(document.createElement('button'), { textContent: 'Close', onclick: () => large.close() })
  large.append(close, Object.assign(document.createElement('img'), { src, alt }))
  large.onclick = (event) => { if (event.target === large) large.close() }
  large.onclose = () => large.remove()
  document.body.append(large)
  large.showModal()
}
// Remember which list was unfolded, for when they come back from a report.
addEventListener('click', async ({ target }) => {
  const more = target.closest?.('.more > summary')?.parentElement
  if (more) history.replaceState(null, '', '#' + encodeURIComponent(more.open ? 'features' : more.id))
  // A Copy button copies the command in front of it.
  if (!target.matches?.('.copy')) return
  const command = target.previousElementSibling
  try {
    await navigator.clipboard.writeText(command.textContent)
    target.textContent = 'Copied'
  } catch {
    getSelection().selectAllChildren(command)
    target.textContent = 'Press Ctrl+C'
  }
  setTimeout(() => { target.textContent = 'Copy' }, 3000)
})
addEventListener('beforeprint', () => { for (const d of document.querySelectorAll('details')) d.open = true })
showView()
