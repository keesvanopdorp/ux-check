// The Share button of a report (path: project/feature) and of a whole project (path: project). It makes one file, after
// a look at what the other person will see. Text goes in as text, never as HTML.
function shareButton(path) {
  const el = (tag, text, cls) => Object.assign(document.createElement(tag), { textContent: text ?? '', className: cls ?? '' })
  const fill = (node, ...content) => { node.append(...content); return node }
  const button = (text, onclick, cls) => Object.assign(el('button', text, cls), { type: 'button', onclick })
  const line = (label, ...text) => fill(el('p'), el('strong', label + ' '), ...text)
  const list = (items) => fill(el('ul'), ...items.map((text) => el('li', text)))
  const tick = (text) => { const box = Object.assign(el('input'), { type: 'checkbox', checked: true }); return { box, label: fill(el('label', '', 'check'), box, ' ' + text) } }
  const address = '/share/' + path.split('/').map(encodeURIComponent).join('/')
  const ask = async (options) => {
    try {
      return await (await fetch(address, options)).json()
    } catch {
      return { error: 'the page has lost its connection. Type /ux-check open in Claude Code to open it again' }
    }
  }
  const box = el('dialog', '', 'form')
  document.body.append(box)

  // These names are reserved for examples and tests: nobody can have a real address there.
  const madeUp = (text) => (/^[^/]*@([\w-]+\.)*(example\.(com|net|org)|[\w-]+\.(test|example|invalid))\.?$/i.test(text) ? `${text} (made up for the test, not a real person)` : text)

  function show({ name, whole, reports, error }) {
    const close = button('Close', () => box.close())
    if (error) return box.replaceChildren(el('h2', 'Share'), el('p', `This cannot be shared: ${error}.`), fill(el('div', '', 'buttons'), close))
    const says = Object.assign(el('p'), { role: 'status' }), counted = Object.assign(el('span', '', 'soft'), { role: 'status' })
    const withReasons = tick('Send the reasons along'), withAddresses = tick('Send the addresses along')
    const parts = reports.map((r) => {
      // What a picture shows of a person or customer: "" is nothing, missing is that nobody looked. Those with something come first.
      const files = [...r.pictures].sort((a, b) => Boolean(b.shows) - Boolean(a.shows))
      const pictures = files.map(({ file, shows }, i) => {
        const img = Object.assign(el('img'), { src: `/${[path.split('/')[0], r.folder, 'shots', file].map(encodeURIComponent).join('/')}`, alt: `${r.name}, picture ${i + 1} of ${files.length}`, loading: 'lazy' }), { box, label } = tick('Send along')
        box.setAttribute('aria-label', `Send picture ${i + 1} of ${r.name} along`)
        return { id: `${r.folder}/${file}`, box, shows, node: fill(el('div'), fill(button('', () => enlarge(img), 'frame'), img), ...(shows ? [el('span', `Shows ${shows}`, 'tag should')] : []), label) }
      })
      return { ...r, pictures, along: tick(r.name), marked: pictures.filter((p) => p.shows).length }
    })
    const going = () => parts.filter((r) => r.along.box.checked)
    const every = parts.flatMap((r) => r.pictures), marked = every.filter((p) => p.shows), unseen = every.filter((p) => p.shows === undefined).length
    const reasons = el('div'), addresses = el('div'), all = button('', () => { const on = !every.some((p) => p.box.checked); for (const p of every) p.box.checked = on; update() })
    const save = button('Download the file', async () => {
      save.disabled = true
      const leaveOut = { features: parts.filter((r) => !r.along.box.checked).map((r) => r.folder), pictures: every.filter((p) => !p.box.checked).map((p) => p.id), reasons: !withReasons.box.checked, addresses: !withAddresses.box.checked }
      const answer = await ask({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(leaveOut) })
      if (!answer.error) {
        const file = new Blob([answer.page], { type: 'text/html' }), url = URL.createObjectURL(file)
        Object.assign(el('a'), { href: url, download: answer.name }).click()
        setTimeout(() => URL.revokeObjectURL(url), 60_000)
        says.textContent = `"${answer.name}" (${(file.size / 1e6).toFixed(1)} MB) is in your downloads. Send it from there.`
      } else says.textContent = `No file made: ${answer.error}.`
      says.className = answer.error ? 'must' : 'done'
      save.disabled = !going().length
    }, 'main')
    function update() {
      const some = going(), pictures = some.flatMap((r) => r.pictures), found = [...new Set(some.flatMap((r) => r.addresses))], given = some.flatMap((r) => r.reasons.map((text) => (whole ? `${r.name}, ${text}` : text)))
      addresses.replaceChildren(...(found.length ? [line('May they see these addresses?', 'They are in the text of the findings. Check the pictures for them too.'), list(found.map(madeUp)), withAddresses.label] : []))
      reasons.replaceChildren(...(given.length ? [line('May they see these reasons?', 'You gave them on the board.'), list(given), withReasons.label] : []))
      counted.textContent = `${pictures.filter((p) => p.box.checked).length} of ${every.length} pictures go along`
      all.textContent = every.some((p) => p.box.checked) ? 'Leave out all pictures' : 'Send all pictures along'
      for (const r of parts) if (r.more) r.more.hidden = !r.along.box.checked
      save.disabled = !some.length
    }
    const thumbs = (r) => fill(el('div', '', 'thumbs'), ...r.pictures.map((p) => p.node))
    const partOf = (r) => {
      r.more = fill(el('details'), el('summary', `${r.pictures.length} pictures${r.marked ? `, ${r.marked} marked` : ''}`), fill(el('div'), thumbs(r)))
      return [r.along.label, ...(r.pictures.length ? [r.more] : [])]
    }
    // The file that was made no longer fits the choices.
    box.onchange = () => { update(); says.textContent = ''; says.className = '' }
    box.replaceChildren(el('h2', whole ? `Share ${name}` : 'Share this report'),
      el('p', `You get one file${whole ? ' with all checked features' : ''} to send yourself, by mail or Teams for example. Whoever has it can read everything in it, but cannot change anything. Untick what they should not see.`),
      addresses, reasons,
      ...(every.length ? [line('May they see these pictures?', `Claude marked ${marked.length || 'none'} with a name, address or code${unseen ? ` and did not look at ${unseen} of the ${every.length}` : ''}. Look yourself too; press one to enlarge it.`),
        fill(el('div', '', 'choose'), ...(marked.length ? [button(`Leave out the ${marked.length} marked`, () => { for (const p of marked) p.box.checked = false; update() })] : []), all, counted)] : []),
      ...(whole ? [line('Which features go along?'), ...parts.flatMap(partOf)] : [thumbs(parts[0])]),
      fill(el('div', '', 'buttons'), says, close, save))
    update()
  }
  // Asked again every time, so that a decision of a moment ago is in the list too.
  return button('Share', async () => { show(await ask()); box.showModal(); box.scrollTop = 0 }, 'main')
}
