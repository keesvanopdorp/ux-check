// The board of one project: columns say what was decided, rows how serious it is. Text goes in as text, never as HTML.
// Opened as a file it only shows; through "report.mjs open" every change is saved in board.json.
const columns = { open: 'To decide', chosen: 'Will be fixed', testing: 'To test', fixed: 'Fixed', declined: 'Left as it is' }
const choices = { open: 'Still to decide', chosen: 'Fix it', declined: 'Leave it as it is' }
const rows = ['Must', 'Should', 'Could']
const canSave = location.protocol === 'http:'
const $ = (id) => document.getElementById(id)
const board = $('cards'), filter = $('filter'), dialog = $('decide'), form = dialog.querySelector('form')
// The program answers with the findings of all projects.
const mine = (list) => list.filter((i) => i.project === window.project)
let items = window.items, dragged = null, picked = null
// Why something is left as it is does not explain why it is fixed, nor the other way round.
const sameReason = (a, b) => (a === 'declined') === (b === 'declined')
// What was typed but not saved, or taken away with the old decision, waits here until the page closes.
const reasons = new Map()
const key = (i, status = i.status) => `${i.id} ${status === 'declined'}`
const el = (tag, text, cls) => Object.assign(document.createElement(tag), { textContent: text ?? '', className: cls ?? '' })
const button = (text, onclick, cls) => Object.assign(el('button', text, cls), { type: 'button', onclick })
const fill = (node, ...content) => { node.append(...content); return node }
const inCell = (status, priority) => items.filter((i) => i.status === status && i.priority === priority)
const shown = (i) => !filter.value || `${i.project}/${i.folder}` === filter.value
const byId = (id) => items.find((i) => i.id === id)
const node = (id) => board.querySelector(`[data-id="${CSS.escape(id)}"]`)

let timer
function say(text, isError, ...more) {
  clearTimeout(timer)
  const close = () => { $('says').hidden = true }
  $('says').firstElementChild.textContent = text
  $('says').querySelectorAll('button').forEach((b) => b.remove())
  $('says').append(...more, button('Close', close))
  $('says').classList.toggle('must', Boolean(isError))
  $('says').hidden = false
  if (!isError) timer = setTimeout(close, more.length ? 12_000 : 6000)
}

async function save(change, done, ...more) {
  let answer
  try {
    const response = await fetch('/board', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(change) })
    answer = await response.json()
  } catch {
    answer = { error: 'the page has lost its connection. Type /ux-check open in Claude Code to open it again' }
  }
  if (answer.items) items = mine(answer.items)
  draw()
  say(answer.error ? `Not saved: ${answer.error}.` : done, answer.error, ...(answer.error ? [] : more))
  if (!answer.error) refresh()
  return !answer.error
}

// The rest of the page counts the same findings, so take that part from the page as it is now.
async function refresh() {
  try {
    const page = new DOMParser().parseFromString(await (await fetch(location.pathname)).text(), 'text/html')
    const unfolded = [...document.querySelectorAll('#features details[open]')].map((d) => d.id)
    for (const part of ['.lead', '#features']) document.querySelector(part).replaceChildren(...page.querySelector(part).childNodes)
    for (const id of unfolded) if ($(id)) $(id).open = true
    document.querySelectorAll('.views a').forEach((a, n) => { a.textContent = page.querySelectorAll('.views a')[n].textContent })
  } catch { /* The next save says that the connection is gone. */ }
}

const command = (text) => [fill(el('span', '', 'command'), el('code', `/ux-check ${text}`), ' ', button('Copy', null, 'copy'))]
const place = (i) => (i.key ? `${i.key} · ${i.feature}` : `${i.feature}, number ${i.nr}`)

function card(i) {
  const b = Object.assign(el('button', '', 'card'), { draggable: canSave && !['fixed', 'testing'].includes(i.status) && !picked })
  b.dataset.id = i.id
  const tags = el('div', '', 'tags')
  if (i.harm) tags.append(el('span', i.harm, 'tag must'))
  if (i.back) tags.append(el('span', `Not fixed yet${i.back > 1 ? `, tested ${i.back} times` : ''}`, 'tag should'))
  if (i.proposed !== i.priority) tags.append(el('span', `Claude proposed ${i.proposed}`, 'tag'))
  fill(b, el('strong', i.problem), tags, el('span', place(i), 'soft'))
  if (i.note) b.append(el('span', `Reason: ${i.note}`, 'soft'))
  if (picked && i.status !== 'fixed') {
    b.setAttribute('aria-pressed', picked.has(i.id))
    b.onclick = () => {
      if (!picked.delete(i.id)) picked.add(i.id)
      b.setAttribute('aria-pressed', picked.has(i.id))
      showPicked()
    }
  } else b.onclick = () => ask([i])
  b.ondragstart = (event) => { dragged = i.id; event.dataTransfer.effectAllowed = 'move'; event.dataTransfer.setData('text/plain', i.problem) }
  b.ondragend = () => { dragged = null; mark() }
  return b
}

const mark = (cell, before) => {
  for (const marked of board.querySelectorAll('.over, .before')) marked.classList.remove('over', 'before')
  cell?.classList.add('over')
  before?.classList.add('before')
}

function cell(status, priority) {
  const box = el('div', '', 'cell'), list = inCell(status, priority).filter(shown)
  box.dataset.column = columns[status]
  if (status === 'fixed') {
    if (list.length) box.append(fill(el('details'), el('summary', `${list.length} fixed`), ...list.map(card)))
    return box
  }
  box.append(...list.map(card))
  // Only the team puts a card there, when it is built.
  if (!canSave || status === 'testing') return box
  const below = (y) => [...box.querySelectorAll('.card')].filter((c) => c.dataset.id !== dragged).find((c) => { const r = c.getBoundingClientRect(); return y < r.top + r.height / 2 })
  box.ondragover = (event) => { if (dragged) { event.preventDefault(); mark(box, below(event.clientY)) } }
  box.ondragleave = (event) => { if (!box.contains(event.relatedTarget)) mark() }
  box.ondrop = (event) => {
    event.preventDefault()
    if (!dragged) return
    const i = byId(dragged), next = below(event.clientY)?.dataset.id
    // Cards hidden by the filter keep their place.
    const order = inCell(status, priority).map((other) => other.id).filter((other) => other !== i.id)
    order.splice(next ? order.indexOf(next) : order.length, 0, i.id)
    dragged = null
    const change = { ids: [i.id], status, priority, order }
    const old = sameReason(status, i.status) ? '' : i.note
    if (!sameReason(status, i.status)) {
      if (i.note) reasons.set(key(i), i.note)
      change.note = reasons.get(key(i, status)) ?? ''
      reasons.delete(key(i, status))
    }
    const add = status === 'declined' && !change.note && status !== i.status ? [button('Add a reason', () => { ask([byId(i.id)]); form.note.focus() })] : []
    save(change, `Saved: "${i.problem}" is now in ${columns[status]}, ${priority}.${old ? ` The reason "${old}" was taken away; it comes back when you move the card back.` : ''}`, ...add)
  }
  return box
}

function draw() {
  const focused = document.activeElement?.dataset?.id
  const unfolded = [...board.querySelectorAll('details')].map((d) => d.open), scrolled = [...board.querySelectorAll('.cell')].map((c) => c.scrollTop)
  board.replaceChildren(el('div', '', 'corner'), ...Object.entries(columns).map(([status, name]) => el('h3', `${name} (${items.filter((i) => i.status === status && shown(i)).length})`)),
    ...rows.flatMap((priority) => [fill(el('div', '', 'side'), el('h3', priority)), ...Object.keys(columns).map((status) => cell(status, priority))]))
  board.querySelectorAll('details').forEach((d, n) => { d.open = unfolded[n] ?? false })
  board.querySelectorAll('.cell').forEach((c, n) => { c.scrollTop = scrolled[n] ?? 0 })
  if (focused) node(focused)?.focus({ preventScroll: true })
  // The command fixes everything of the project, whatever the filter shows, so count it like that.
  const apps = [items.filter((i) => i.status === 'chosen')].filter((list) => list.length)
  $('start').hidden = !apps.length
  $('start').replaceChildren(...apps.flatMap((list) => {
    const { app, project } = list[0], musts = list.filter((i) => i.priority === 'Must').length
    const line = fill(el('p'), el('strong', app), `: ${list.length} will be fixed. To start ${list.length > 1 ? 'them all, in the order of the board' : 'it'}, type in Claude Code, in the folder ${project}: `, ...command(`fix ${app}`))
    if (musts && musts < list.length) line.append(` Only the ${musts} in Must: `, ...command(`fix ${app} Must`))
    return [line, fill(el('p'), 'Does someone else build it? Send them the report with Share. When it is repaired: ', ...command(`test ${app}`))]
  }))
}

// Several at once: press cards to select them, then decide on all of them in the same window.
function showPicked() {
  $('several').hidden = !canSave || picked
  $('picking').hidden = !picked
  board.classList.toggle('selecting', Boolean(picked))
  if (!picked) return
  $('picking').firstElementChild.textContent = `${picked.size} selected`
  $('picking').querySelector('.main').disabled = !picked.size
}
function pick(next) {
  picked = next
  $('says').hidden = true
  draw()
  showPicked()
}
$('several').onclick = () => { pick(new Set()); board.querySelector('.card[aria-pressed]')?.focus({ preventScroll: true }) }
$('picking').append(
  button('All in "To decide"', () => pick(new Set([...picked, ...items.filter((i) => i.status === 'open' && shown(i)).map((i) => i.id)]))),
  button('Cancel', () => { pick(null); $('several').focus() }),
  button('Decide', () => ask(items.filter((i) => picked.has(i.id))), 'main'))

function ask(list) {
  const one = list.length === 1 ? list[0] : null, i = one ?? {}
  const locked = i.status === 'fixed' || !canSave
  const set = (part, text) => { dialog.querySelector(part).textContent = text }
  set('h2', one ? i.problem : `Decide on ${list.length} findings`)
  set('.where', one ? `${place(i)}: ${i.where}` : '')
  const pictures = [i.before ?? []].flat().filter((s) => s.file).map((s) => {
    const f = el('figure', '', s.size[0] < 600 ? 'phone' : '')
    return fill(f, el('figcaption', s.caption ?? 'Press to enlarge'), framed(s, ['../..', i.project, i.folder, 'shots', s.file].map((part, n) => (n ? encodeURIComponent(part) : part)).join('/'), s.caption ?? s.file))
  })
  dialog.querySelector('.about').replaceChildren(...(one ? [...story(i), fill(el('div', '', 'shots'), ...pictures), fill(el('p'), el('strong', 'Proposed fix: '), i.fix)] : []))
  set('.locked', i.status === 'testing' ? 'This is built. The tester still has to check it.' : i.status === 'fixed' ? `Seen fixed in ${i.fixedIn}. If it comes back, a new check opens it again.` : canSave ? '' : 'You can only look here. To decide, type /ux-check open in Claude Code.')
  dialog.querySelector('a').href = one ? `${i.url}&from=board#f${i.nr}` : ''
  dialog.querySelector('a').hidden = !one
  dialog.querySelector('fieldset').hidden = locked
  dialog.querySelector('[value=save]').hidden = locked
  form.reset()
  const options = (select, all) => select.replaceChildren(...[...(one ? [] : [['', 'Do not change']]), ...all].map(([value, text]) => Object.assign(el('option', text), { value })))
  options(form.status, Object.entries(choices))
  options(form.priority, rows.map((p) => [p, p + (p === i.proposed ? ' (proposed by Claude)' : '')]))
  form.status.value = i.status === 'testing' ? 'chosen' : i.status ?? ''
  form.priority.value = i.priority ?? ''
  // The reason in the field is the one of the decision that is chosen now.
  let status = form.status.value
  const saved = () => (one && sameReason(status, i.status) ? i.note ?? '' : '')
  // With several, an empty field leaves their reasons alone, except the ones that no longer fit.
  const losing = () => (one ? [] : list.filter((item) => item.note && (form.note.value.trim() || (status && !sameReason(status, item.status)))))
  const showReason = () => {
    form.note.value = (one && reasons.get(key(i, status))) ?? saved()
    set('.draft', one && form.note.value !== saved() ? 'This reason is not saved yet.' : one && i.note && !sameReason(status, i.status) ? `The reason "${i.note}" belongs to the old decision and goes away when you save.` : '')
  }
  const keep = () => {
    if (!one || locked) return
    if (form.note.value === saved()) reasons.delete(key(i, status))
    else reasons.set(key(i, status), form.note.value)
  }
  showReason()
  const showFix = () => {
    const willFix = status === 'chosen'
    dialog.querySelector('.check').hidden = !willFix
    if (!willFix) form.top.checked = false
    set('.first', one ? `Fix this one first (of all in ${form.priority.value})` : 'Fix these first')
    dialog.querySelector('.only').replaceChildren(...(one && willFix && !locked ? ['To start only this one, save it and type in Claude Code: ', ...command(`fix ${i.key ?? `${i.feature} ${i.nr}`}`)] : []))
  }
  showFix()
  form.priority.onchange = showFix
  const showLosing = () => { if (!one) set('.draft', losing().length ? `Goes away when you save: ${losing().map((item) => `"${item.note}" (${place(item)})`).join(', ')}.` : '') }
  form.status.onchange = () => {
    keep()
    status = form.status.value
    if (one) showReason()
    showLosing()
    showFix()
    if (status === 'chosen') dialog.querySelector('.check').scrollIntoView({ block: 'nearest' })
  }
  form.note.oninput = showLosing
  let isSaved = false
  dialog.onclose = () => { if (!isSaved) keep() }
  form.onsubmit = async (event) => {
    if (event.submitter?.value !== 'save') return
    event.preventDefault()
    const priority = form.priority.value, note = form.note.value.trim()
    isSaved = true
    dialog.close()
    if (!one && !status && !priority && !note && !form.top.checked) return say('Nothing was changed.')
    const change = { ids: list.map((item) => item.id), status: status || undefined, priority: priority || undefined, note: one || note ? note : undefined, top: form.top.checked }
    const lost = losing()
    for (const item of lost) reasons.set(key(item), item.note)
    const wasPicked = picked
    picked = null
    if (await save(change, one ? `Saved: "${i.problem}" is now in ${columns[status === 'chosen' && i.status === 'testing' ? 'testing' : status]}, ${priority}.` : `Saved for ${list.length} findings.${lost.length ? ` Reasons taken away: ${lost.length}.` : ''}`)) reasons.delete(key(i, status))
    else {
      if (one) reasons.set(key(i, status), note)
      picked = wasPicked
      draw()
    }
    showPicked()
    const target = node(list[0].id)
    target?.focus({ preventScroll: true })
    target?.scrollIntoView({ block: 'nearest' })
  }
  dialog.showModal()
}

for (const [folder, [first]] of Object.entries(Object.groupBy(items, (i) => i.folder)).sort(([, [a]], [, [b]]) => a.feature.localeCompare(b.feature)))
  filter.append(Object.assign(el('option', first.feature), { value: `${first.project}/${folder}` }))
// Coming from a report: only that feature, and the way back.
const from = items.find((i) => `${i.project}/${i.folder}` === new URLSearchParams(location.search).get('show'))
if (from) {
  filter.value = `${from.project}/${from.folder}`
  Object.assign($('back'), { hidden: false, href: from.url, textContent: `← Back to the report "${from.feature}"` })
}
// Never change a card that is selected but out of sight.
filter.onchange = () => { if (picked) pick(new Set([...picked].filter((id) => shown(byId(id))))); else draw() }
draw()
showPicked()
if (!canSave) $('how').textContent = 'You can only look here. To decide, type /ux-check open in Claude Code.'
// A report links to one card: #card-project/feature/3
const openCard = () => { const i = byId(decodeURIComponent(location.hash).replace('#card-', '')); if (i) { location.replace('#board'); ask([i]) } }
openCard()
addEventListener('hashchange', openCard)
// Claude can change the same file; show that without a reload, but not under someone's hands.
if (canSave)
  setInterval(async () => {
    if (dragged || dialog.open) return
    try {
      const fresh = mine((await (await fetch('/items')).json()).items)
      if (dragged || dialog.open || JSON.stringify(fresh) === JSON.stringify(items)) return
      items = fresh
      if (picked) picked = new Set([...picked].filter((id) => byId(id) && byId(id).status !== 'fixed'))
      draw()
      showPicked()
      refresh()
    } catch { /* The next save says that the connection is gone. */ }
  }, 5000)
