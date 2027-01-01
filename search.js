// The search on every page: a key such as SEM-48, or words, in all projects; the one you are in comes first.
// Not in a shared file: that must not tell about other projects.
{
  const base = document.currentScript.src.replace(/search\.js.*$/, ''), here = window.project ?? window.here?.split('/')[0]
  const make = (tag, text, cls) => Object.assign(document.createElement(tag), { textContent: text ?? '', className: cls ?? '' })
  const words = { open: 'to decide', chosen: 'will be fixed', testing: 'to test', fixed: 'fixed', declined: 'left as it is' }
  const box = make('dialog', '', 'search'), field = Object.assign(make('input'), { type: 'search', placeholder: 'SEM-48, or words', autocomplete: 'off' })
  const label = make('label', 'Search in all projects'), told = make('p', '', 'soft'), found = make('ul', '', 'lines'), close = Object.assign(make('button', 'Close'), { type: 'button', onclick: () => box.close() })
  told.setAttribute('role', 'status')
  label.append(field)
  box.append(label, told, found, close)
  document.body.append(box)

  const show = () => {
    const said = field.value.trim().toLowerCase(), all = window.findable ?? []
    // "sem48", "SEM 48" and "48" mean the key too.
    const [, code, nr] = /^(?:([a-z][a-z0-9]*?)[\s-]*)?(\d+)$/.exec(said) ?? []
    const isKey = (i) => nr && i.key && (code ? i.key.toLowerCase() === `${code}-${nr}` : i.key.endsWith(`-${nr}`))
    const byKey = all.filter(isKey), parts = said.split(/\s+/)
    const some = !said ? [] : byKey.length ? byKey : all.filter((i) => { const text = [i.key, i.problem, i.where, i.feature, i.app].join(' ').toLowerCase(); return parts.every((part) => text.includes(part)) })
    const closed = (i) => ['fixed', 'declined'].includes(i.status)
    some.sort((a, b) => (b.project === here) - (a.project === here) || Boolean(a.key) - Boolean(b.key) || closed(a) - closed(b))
    told.textContent = !said ? '' : !some.length ? 'Nothing found.' : some.length > 20 ? `${some.length} found, the first 20 are here.` : `${some.length} found.`
    found.replaceChildren(...some.slice(0, 20).map((i) => {
      const li = make('li'), text = make('div'), title = make('h3')
      const a = Object.assign(make('a', i.key ? `${i.key}. ${i.problem}` : i.feature), { href: `${base}report.html?${encodeURIComponent(i.project)}/${encodeURIComponent(i.folder)}${i.key ? `#f${i.nr}` : ''}`, onclick: () => box.close() })
      title.append(a)
      text.append(title, make('p', i.key ? `${i.app}: ${i.feature}` : `${i.app}: the whole feature`, 'soft'))
      li.append(text)
      if (i.key) li.append(make('span', words[i.status] ?? i.status, 'tag'))
      return li
    }))
    found.hidden = !some.length
  }
  field.oninput = show
  field.onkeydown = (event) => { if (event.key === 'Enter') found.querySelector('a')?.click() }

  const open = () => {
    // Loaded again each time: Claude can have added findings since.
    const load = make('script')
    load.src = `${base}findable.js?${Date.now()}`
    load.onload = () => { load.remove(); show() }
    load.onerror = () => { told.textContent = 'The list could not be loaded. Type /ux-check open in Claude Code.' }
    document.head.append(load)
    show()
    box.showModal()
    field.select()
  }
  const start = Object.assign(make('button', 'Search', 'find'), { type: 'button', title: 'Or press /', onclick: open })
  const bar = document.querySelector('.bar')
  if (bar) bar.append(start)
  else document.querySelector('h1')?.after(start)
  addEventListener('keydown', (event) => {
    if (event.key !== '/' || event.ctrlKey || event.metaKey || document.querySelector('dialog[open]') || event.target.matches?.('input, textarea, select')) return
    event.preventDefault()
    open()
  })
}
