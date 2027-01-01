// Makes the folder of a UX report, checks it, and rebuilds the pages: ~/ux-checks/index.html lists the projects, and
// .app holds everything else that is made. The folder of a feature holds only findings.js, board.json and shots.
// node report.mjs <project>/<feature>   make or check that report
// node report.mjs <project>             list its features, their runs and what is still open, in the order of the board
// node report.mjs set <project>/<feature> 3 5 [status=chosen|declined|open] [priority=Must|Should|Could] [note="why"] [top]
//   write a decision in board.json; "top" puts them first, in the order you name them
// Every finding has one short key in its whole project, such as SEM-47. It is given here, once, and never used again.
// node report.mjs set SEM-47 SEM-52 status=chosen   the same, over several features; also: open SEM-47
// node report.mjs SEM-47 SEM-52         the whole bug report of each, and in which file it is
// node report.mjs code <project> SEM    change the letters in front, for the whole project
// node report.mjs send <project>/<feature> R5 <message.md>   put a message of the team in work/R5, see agents/chat.md
// node report.mjs chat <project>/<feature> [R5]   read the messages of a run, the last one if you name none, and who still has to answer
// node report.mjs init <project> <list.json>   add features that are not checked yet; existing ones stay as they are
//   list.json: [{ "folder", "feature", "project", "users", "scope": [], "risk" }], see findings.js
// node report.mjs share <project>[/<feature>]   make one file of that report, or of all checked ones, to give to someone
// node report.mjs import <project> <file.html>   put a shared file of someone else in this project; again later: brings it up to date
// node report.mjs open [<project>[/<feature>]]   show the projects, one project with its board, or one report
import { spawn } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { basename, dirname, extname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { serve } from './server.mjs'

const skill = dirname(fileURLToPath(import.meta.url))
const root = process.env.UX_CHECKS ?? join(homedir(), 'ux-checks')
// Settings of this computer (see server.mjs); a variable that is already set wins.
if (existsSync(join(root, '.env'))) process.loadEnvFile(join(root, '.env'))
const made = join(root, '.app')
const verb = ['open', 'init', 'share', 'set', 'serve', 'code', 'send', 'chat', 'import'].find((word) => word === process.argv[2])
const [show, init, share, set] = ['open', 'init', 'share', 'set'].map((word) => verb === word)
const words = process.argv.slice(verb ? 3 : 2)
const isKey = (word) => /^[a-z][a-z0-9]*-\d+$/i.test(word ?? '') && !existsSync(join(root, word))
const keys = [undefined, 'open', 'set'].includes(verb) && isKey(words[0]) ? words.filter(isKey).map((word) => word.toUpperCase()) : []
const target = keys.length ? undefined : words[0]
const [project, feature, ...rest] = (target ?? '').split('/')
const wantsIndex = verb === 'serve' || (show && !target && !keys.length)
const isName = (part) => /^[\w-][\w .-]*$/.test(part)
if (!wantsIndex && !keys.length && (rest.length || ((set || verb === 'send' || verb === 'chat') && !feature) || (init && (feature !== undefined || !process.argv[4])) || ![project, feature ?? 'x'].every(isName) || (['code', 'import'].includes(verb) && (feature !== undefined || !words[1])))) {
  console.error('Usage: node report.mjs <project>[/<feature>] or node report.mjs open [<project>[/<feature>]] or node report.mjs share <project>[/<feature>] or node report.mjs set <project>/<feature> <numbers> [status=] [priority=] [note=] [top] or node report.mjs init <project> <list.json> or node report.mjs code <project> <letters>; <project>/<feature> <numbers> can also be keys such as SEM-47')
  process.exit(1)
}

const read = (folder, file = 'findings.js') => {
  const text = readFileSync(join(folder, file), 'utf8')
  // The comments above it can hold the same words, so only at the start of a line.
  return JSON.parse(text.split(/^window\.\w+ =/m).at(-1).trim().replace(/;$/, ''))
}
const sources = read(skill, 'sources.js')
const isClosed = (finding) => ['fixed', 'declined'].includes(finding.status)
const priorities = ['Must', 'Should', 'Could']

// The letters and the counter of a project. The number itself is in findings.js, so that it goes along with the finding.
const writeSafely = (file, text) => { writeFileSync(`${file}.new`, text); renameSync(`${file}.new`, file) }
const readProject = (p) => { const file = join(root, p, 'project.json'); return existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {} }
const writeProject = (p, value) => writeSafely(join(root, p, 'project.json'), `${JSON.stringify(value, null, 2)}\n`)
const codeOf = (p) => { try { return readProject(p).code } catch { return undefined } }
// "Sem" is SEM, "Web shop" is WS, "Payments" is PAY.
function newCode(name) {
  const parts = name.normalize('NFD').replace(/[^a-z0-9 ]/gi, '').toUpperCase().split(' ').filter(Boolean)
  const short = (parts.length > 1 ? parts.map((part) => part[0]).join('') : (parts[0] ?? '')).slice(0, parts.length > 1 ? 5 : 3)
  const base = /^[A-Z]/.test(short) ? short : `P${short}`, used = new Set(folders(root).map(codeOf))
  let code = base
  for (let n = 2; used.has(code); n++) code = `${base}${n}`
  return code
}
// Gives every finding without a key the next one of its project, the oldest finding first, and a "uid": that one stays the
// same in the files that people send each other, also when the key is already taken there.
function giveKeys() {
  for (const p of folders(root).filter((name) => !name.startsWith('.'))) {
    const all = folders(join(root, p)).flatMap((folder) => {
      const file = join(root, p, folder, 'findings.js')
      try { return existsSync(file) ? [{ file, folder, report: read(join(root, p, folder)) }] : [] } catch { return [] } // Reported elsewhere.
    })
    const findings = all.flatMap((r) => (r.report.findings ?? []).map((f) => ({ r, f, date: r.report.runs?.find((run) => run.id === f.foundIn)?.date ?? '9999' })))
    if (!findings.length) continue
    try {
      const old = readProject(p), code = old.code ?? newCode(all.find((r) => r.report.project)?.report.project ?? p)
      let next = Math.max(old.next ?? 1, ...findings.map(({ f }) => (Number.isInteger(f.key) ? f.key + 1 : 1)))
      const without = findings.filter(({ f }) => (f.key === undefined || f.uid === undefined) && Number.isInteger(f.nr)).sort((a, b) => a.date.localeCompare(b.date))
      for (const item of without) { item.key = item.f.key ?? next++; item.uid = item.f.uid ?? randomUUID() }
      // First the counter: when something fails after this, a number is skipped, never used twice.
      if (old.code !== code || old.next !== next) writeProject(p, { ...old, code, next })
      for (const [file, some] of Map.groupBy(without, ({ r }) => r.file)) {
        const text = readFileSync(file, 'utf8'), at = text.search(/^window\.report =/m)
        const body = some.reduce((all, { f, key, uid }) => all.replace(new RegExp(`"nr":\\s*${f.nr}(?=\\s*[,}])`), `$&${f.key === undefined ? `, "key": ${key}` : ''}${f.uid === undefined ? `, "uid": "${uid}"` : ''}`), text.slice(at))
        // Only when nothing else changed.
        const after = JSON.parse(body.replace(/^window\.report =/, '').trim().replace(/;$/, ''))
        const same = after.findings.every((f) => { const one = some.find((s) => s.f.nr === f.nr); return !one || (f.key === one.key && f.uid === one.uid) })
        for (const f of after.findings) { const one = some.find((s) => s.f.nr === f.nr); for (const id of ['key', 'uid']) if (one && one.f[id] === undefined) delete f[id] }
        if (same && JSON.stringify(after) === JSON.stringify(some[0].r.report)) writeSafely(file, text.slice(0, at) + body)
        else console.log(`No keys given in ${file}: every finding needs a number of its own.`)
      }
    } catch (error) {
      console.log(`No keys given in ${p}: ${error.message}`)
    }
  }
}

// findings.js is what Claude found, board.json what people decided about it. Only this puts the two together.
const readBoard = (folder) => (existsSync(join(folder, 'board.json')) ? JSON.parse(readFileSync(join(folder, 'board.json'), 'utf8')) : {})
// What the team wrote to each other: work/R5/03-tester.md. Files are only added, so the whole conversation stays.
const team = ['lead', 'user', 'tester', 'reader', 'builder', 'you']
const headers = ['From', 'To', 'About', 'Answers', 'Ready', 'Fixed', 'Not fixed']
function parseMessage(text) {
  const [head, ...body] = text.replaceAll('\r', '').trim().split('\n\n'), message = { text: body.join('\n\n').trim() }
  for (const line of head.split('\n')) {
    const at = line.indexOf(':'), name = line.slice(0, at).trim()
    if (!headers.includes(name)) throw new Error(`"${line}" is not understood; first the lines ${headers.join(', ')}, then an empty line and the text`)
    message[name] = line.slice(at + 1).trim()
  }
  for (const name of ['About', 'Ready', 'Fixed', 'Not fixed']) message[name] = (message[name] ?? '').toUpperCase().split(',').map((key) => key.trim()).filter(Boolean)
  message.From = message.From?.toLowerCase()
  message.To = message.To?.toLowerCase()
  message.Answers = message.Answers ? Number(message.Answers) : undefined
  return message
}
const runNumber = (run) => Number(run.slice(1))
function readChat(folder) {
  const work = join(folder, 'work')
  return folders(work).filter((run) => /^R\d+$/.test(run)).sort((a, b) => runNumber(a) - runNumber(b)).flatMap((run) =>
    readdirSync(join(work, run)).filter((file) => /^\d+-\w+\.md$/.test(file)).sort((a, b) => parseInt(a) - parseInt(b)).flatMap((file) => {
      const path = join(work, run, file)
      try { return [{ run, nr: parseInt(file), at: statSync(path).mtime.toISOString(), ...parseMessage(readFileSync(path, 'utf8')) }] } catch { return [] }
    }))
}
// Someone in the team still has to answer it: work from the lead, something to test or repair, or a question. The lead reads
// everything; a question to "you" waits in the chat of Claude.
const asks = (m) => (m.From === 'lead' && m.Answers === undefined) || m.Ready.length || m['Not fixed'].length || m.text.includes('?')
const isWaiting = (message, chat) => !['lead', 'you'].includes(message.To) && asks(message) && !chat.some((m) => m.run === message.run && m.Answers === message.nr)
// How far the repair is: ready to test, or how often the tester sent it back since it was last fixed.
function progress(chat, key, closed) {
  let testing = false, back = 0, why
  for (const m of chat) {
    // In a run that is finished, nothing waits for a test any more.
    if (m.Ready.includes(key)) testing = !closed.includes(m.run)
    if (m['Not fixed'].includes(key)) { testing = false; back++; why = m.text }
    if (m.Fixed.includes(key)) { back = 0; why = undefined }
  }
  return { testing, back, why }
}
function sendMessage(run, file) {
  const fail = (text) => { throw new Error(text) }
  const folder = join(root, project, feature), report = load(folder), chat = readChat(folder), message = parseMessage(readFileSync(file, 'utf8'))
  const last = report.runs?.length ?? 0, { From: from, To: to } = message
  if (![`R${last}`, `R${last + 1}`].includes(run) || run === 'R0') fail(`the run is R${last + 1}${last ? `, or R${last} while you work on that one` : ''}`)
  if (!team.includes(from) || !team.includes(to) || from === to) fail(`"From" and "To" are two of ${team.join(', ')}`)
  if (from === 'you') fail('nobody writes in the name of the person who asked for this')
  if (!message.text || message.text.length > 2500) fail('the text is empty, or longer than 2500 characters')
  const mine = chat.filter((m) => m.run === run)
  if (message.Answers !== undefined && mine.find((m) => m.nr === message.Answers)?.To !== from) fail(`"Answers" needs the number of a message in ${run} to ${from}`)
  for (const [name, who] of [['Ready', ['builder', 'lead']], ['Fixed', ['tester']], ['Not fixed', ['tester']]]) if (message[name].length && !who.includes(from)) fail(`only the ${who.join(' or the ')} writes "${name}"`)
  message.About = [...new Set([...message.About, ...message.Ready, ...message.Fixed, ...message['Not fixed']])]
  for (const key of message.About) {
    const finding = report.findings.find((f) => f.key === key) ?? fail(`${key} is not in this report`)
    if ((to === 'builder' || message.Ready.includes(key)) && !['chosen', 'testing'].includes(finding.status) && !message.Fixed.includes(key)) fail(`${key} is not under "Will be fixed", so the builder does not work on it`)
    if ([...message.Fixed, ...message['Not fixed']].includes(key) && !progress(chat, key, []).testing) fail(`nobody said that ${key} is ready to test`)
    if (to !== 'you' && mine.filter((m) => m.From === from && m.To === to && m.About.includes(key)).length >= 3) fail(`${from} and ${to} already went back and forth about ${key} twice; write to "you" what is still open`)
  }
  const nr = Math.max(0, ...mine.map((m) => m.nr)) + 1, path = join(folder, 'work', run, `${String(nr).padStart(2, '0')}-${from}.md`)
  mkdirSync(dirname(path), { recursive: true })
  const value = (name) => (Array.isArray(message[name]) ? message[name].join(', ') : message[name] ?? '')
  writeFileSync(path, `${headers.filter((name) => value(name) !== '').map((name) => `${name}: ${value(name)}`).join('\n')}\n\n${message.text}\n`, { flag: 'wx' })
  return `Sent: message ${nr} of ${run}, from ${from} to ${to}.`
}

function load(folder) {
  const report = read(folder), board = readBoard(folder), code = codeOf(basename(dirname(folder))), chat = readChat(folder)
  report.findings = (report.findings ?? []).map((f) => {
    const { status = 'open', priority = f.priority, note, order } = board[f.nr] ?? {}
    const key = code && f.key ? `${code}-${f.key}` : undefined, { testing, back, why } = progress(chat, key, (report.runs ?? []).map((one) => one.id))
    return { ...f, key, proposed: f.priority, priority, status: f.fixedIn ? 'fixed' : status === 'chosen' && testing ? 'testing' : status, reason: note, order, ...(back && !f.fixedIn ? { back, backWhy: why } : {}) }
  })
  return report
}

// Why something is a Must, worst first.
const harms = ['gives access', 'costs money', 'cannot be undone', 'loses work', 'looks done but is not', 'stuck']
const risks = ['High', 'Medium', 'Low']
const riskOf = (report) => risks.indexOf(/^\w+/.exec(report?.risk)?.[0])

function addFeatures(file) {
  const list = JSON.parse(readFileSync(file, 'utf8'))
  const known = reports().filter((r) => r.project === project)
  const same = (a, b) => a.toLowerCase() === b.toLowerCase()
  const problems = list.flatMap((item, i) => {
    const wrong = []
    if (!isName(item.folder ?? '')) wrong.push('"folder" is missing or has strange characters')
    for (const field of ['feature', 'project', 'users']) if (!item[field]) wrong.push(`"${field}" is empty`)
    if (!Array.isArray(item.scope) || !item.scope.length) wrong.push('"scope" needs the screens')
    if (riskOf(item) < 0) wrong.push('"risk" starts with High, Medium or Low, and then says why')
    if (list.findIndex((other) => same(other.folder ?? '', item.folder ?? '')) !== i) wrong.push('is in the list twice')
    return wrong.map((text) => `${item.folder ?? `number ${i + 1}`}: ${text}`)
  })
  if (problems.length) {
    console.log(`Nothing added. To repair:\n- ${problems.join('\n- ')}`)
    process.exitCode = 1
    return
  }
  const [comments] = readFileSync(join(skill, 'findings.js'), 'utf8').split(/^window\.report =/m)
  for (const { folder, ...item } of list) {
    const there = known.find((r) => same(r.folder, folder) || same(r.report?.feature ?? '', item.feature))
    if (there) {
      console.log(`Already there: ${item.feature} (${there.folder})`)
      continue
    }
    const { feature: name, project: app, users, scope, risk } = item
    const path = join(root, project, folder)
    mkdirSync(join(path, 'shots'), { recursive: true })
    writeFileSync(join(path, 'findings.js'), `${comments}window.report = ${JSON.stringify({ ...read(skill), feature: name, project: app, users, scope, risk }, null, 2)}\n`)
    console.log(`Added: ${name} (${folder})`)
  }
}

// Mail and web addresses in the text, to look at before a report is shared.
const addresses = (report) => [...new Set(JSON.stringify(report).match(/[\w.+-]+@[\w-]+\.[\w.]+|https?:\/\/[^\s"\\)]+/g) ?? [])]

// What the one report page shows of this feature.
function writeData({ project: p, folder }) {
  let report
  try {
    report = load(join(root, p, folder))
  } catch {
    return // A mistake in the file, which is reported elsewhere.
  }
  mkdirSync(join(made, 'data', p), { recursive: true })
  writeFileSync(join(made, 'data', p, `${folder}.js`), `window.report = ${JSON.stringify({ ...report, chat: readChat(join(root, p, folder)) })}\n`)
}

// "before" and "after" are one picture, a list of them, or words.
const shotsIn = (value) => [value ?? []].flat()
const pictures = (f) => ['before', 'after'].flatMap((when) => shotsIn(f[when])).filter((s) => s.file)

function mistakes(folder, report) {
  const board = readBoard(folder), chat = readChat(folder), code = codeOf(basename(dirname(folder)))
  const found = []
  const say = (nr, text) => found.push(`finding ${nr}: ${text}`)
  for (const field of ['feature', 'project', 'verdict']) if (!report[field]) found.push(`"${field}" is empty`)
  if (riskOf(report) < 0) found.push('"risk" starts with High, Medium or Low, and then says why')
  for (const field of ['scope', 'runs', 'controls'])
    if (!report[field]?.length) found.push(`"${field}" is empty`)
  const runs = report.runs ?? []
  runs.forEach((run, i) => {
    const at = `run ${run.id}`
    if (run.id !== `R${i + 1}`) found.push(`${at}: should be R${i + 1}, oldest first`)
    if (!['check', 'look again'].includes(run.kind)) found.push(`${at}: "kind" is check or look again`)
    if (!/^\d{4}-\d\d-\d\d$/.test(run.date) || Number.isNaN(Date.parse(run.date))) found.push(`${at}: "date" needs a day like 2027-01-31`)
    for (const field of ['version', 'what']) if (!run[field]) found.push(`${at}: "${field}" is empty`)
  })
  const order = (id) => runs.findIndex((run) => run.id === id)
  const seen = new Set()
  const others = reports().filter((r) => r.report && r.project === basename(dirname(folder))).flatMap((r) => r.report.findings.map((f) => f.key))
  for (const f of report.findings ?? []) {
    if (f.key !== undefined && others.filter((key) => key?.endsWith(`-${f.key}`)).length > 1) say(f.nr, `"key" ${f.key} is used twice in this project; take it out of the newest finding, then that one gets a new key`)
    if (!Number.isInteger(f.nr) || seen.has(f.nr)) say(f.nr, 'needs a number of its own')
    seen.add(f.nr)
    if (!['Must', 'Should', 'Could'].includes(f.priority)) say(f.nr, `unknown priority "${f.priority}"`)
    if (f.priority === 'Must' ? !harms.includes(f.harm) : f.harm) say(f.nr, `a Must, and only a Must, has a "harm": ${harms.join(', ')}`)
    if ('status' in f) say(f.nr, 'has a "status"; that is decided with "report.mjs set", and "fixedIn" says that it is fixed')
    for (const field of ['where', 'problem', 'evidence', 'fix', 'foundBy']) if (!f[field]) say(f.nr, `"${field}" is empty`)
    if (order(f.foundIn) < 0) say(f.nr, `"foundIn" needs a run, not "${f.foundIn}"`)
    if ('fixedIn' in f && (order(f.fixedIn) < 0 || order(f.fixedIn) < order(f.foundIn))) say(f.nr, `"fixedIn" needs the run where it was seen fixed, not "${f.fixedIn}"`)
    if (!Array.isArray(f.sources)) say(f.nr, '"sources" needs ids from sources.js, or [] when none really fits')
    for (const id of f.sources ?? []) if (!Object.hasOwn(sources, id)) say(f.nr, `unknown source "${id}", see sources.js`)
    if (!shotsIn(f.before).length) say(f.nr, 'no "before": a picture, or in words what there is to see')
    // What still has to be decided or fixed must be clear to someone who was not there. Older ones that are closed stay as they were.
    if (!f.fixedIn && board[f.nr]?.status !== 'declined') {
      for (const field of ['situation', 'expected', 'why']) if (!f[field]) say(f.nr, `"${field}" is empty`)
      if (!Array.isArray(f.steps) || !f.steps.length) say(f.nr, '"steps" needs what a person does, one action each')
      if (!shotsIn(f.before).some((s) => s.file) && !f.noPicture) say(f.nr, 'no picture; take one, or say in "noPicture" why it cannot be shown')
    }
    if (chat.some((m) => m.run === f.fixedIn && m.Ready.length) && !chat.some((m) => m.run === f.fixedIn && m.Fixed.includes(`${code}-${f.key}`))) say(f.nr, `"fixedIn" is ${f.fixedIn}, but the tester did not say there that it is fixed`)
    if (f.sketch && !(f.sketch.path?.length >= 1 && f.sketch.path.length <= 4 && f.sketch.thought && f.sketch.really && f.sketch.because && ['user', 'tester'].includes(f.sketch.by))) say(f.nr, '"sketch" needs a "path" of one to four steps, "thought", "really", "because": why it was drawn, and "by": user or tester')
    if (f.fixedIn && !f.after) say(f.nr, 'fixed, but no "after" shows it')
    for (const when of ['before', 'after']) {
     if (shotsIn(f[when]).length > 3) say(f.nr, `${when}: at most three pictures`)
     for (const shot of shotsIn(f[when])) {
      if (typeof shot === 'string') continue
      if (!shot.file || !existsSync(join(folder, 'shots', shot.file))) say(f.nr, `${when}: no picture shots/${shot.file}`)
      if (typeof shot.shows !== 'string') say(f.nr, `${when}: "shows" needs the name, address or code in the picture, or ""`)
      const numbers = (list, count) => list?.length === count && list.every(Number.isFinite)
      if (!numbers(shot.size, 2)) say(f.nr, `${when}: "size" needs [width, height]`)
      else if (shot.box) {
        const [x, y, w, h] = shot.box
        if (!numbers(shot.box, 4) || x < 0 || y < 0 || w <= 0 || h <= 0 || x + w > shot.size[0] + 1 || y + h > shot.size[1] + 1)
          say(f.nr, `${when}: "box" [x, y, width, height] falls outside the picture`)
      }
     }
    }
  }
  return found
}

const folders = (path) =>
  existsSync(path) ? readdirSync(path, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort() : []

function reports() {
  return folders(root).filter((p) => !p.startsWith('.')).flatMap((p) =>
    folders(join(root, p))
      .filter((f) => existsSync(join(root, p, f, 'findings.js')))
      .map((f) => {
        try {
          return { project: p, folder: f, report: load(join(root, p, f)) }
        } catch (error) {
          return { project: p, folder: f, error: error.message }
        }
      }),
  )
}

const safe = (text) => String(text ?? '').replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`)

const day = (date) => new Date(`${date}T12:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
const count = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`

// "4 to decide, 1 will be fixed, 12 fixed", in the words of the board.
const tally = (findings) => Object.entries({ open: 'to decide', chosen: 'will be fixed', testing: 'to test', fixed: 'fixed', declined: 'left as it is' })
  .map(([status, words]) => [findings.filter((f) => f.status === status).length, words]).filter(([n]) => n).map((part) => part.join(' ')).join(', ')
const harm = (f) => (harms.includes(f.harm) ? harms.indexOf(f.harm) : harms.length)
const riskPlace = (report) => (riskOf(report) < 0 ? risks.length : riskOf(report))

// Seen from the page of a project. Without a "=", which the Explorer of Windows does not open.
const reportUrl = (r) => `../report.html?${encodeURIComponent(r.project)}/${encodeURIComponent(r.folder)}`

// Every finding, in the order of the board: what people put in order first, then the worst.
function boardItems(all = reports()) {
  return all.flatMap((r) => (r.report?.findings ?? []).map((f) => ({
    id: `${r.project}/${r.folder}/${f.nr}`, project: r.project, folder: r.folder, app: r.report.project || r.project, feature: r.report.feature || r.folder,
    url: reportUrl(r), risk: riskPlace(r.report), nr: f.nr, key: f.key, problem: f.problem, where: f.where,
    situation: f.situation, steps: f.steps, sketch: f.sketch, expected: f.expected, why: f.why, question: f.question, back: f.back, backWhy: f.backWhy, fix: f.fix, before: f.before,
    evidence: f.evidence, harm: f.harm, priority: f.priority, proposed: f.proposed, status: f.status, note: f.reason, order: f.order, fixedIn: f.fixedIn,
  }))).sort((a, b) => priorities.indexOf(a.priority) - priorities.indexOf(b.priority) || (a.order ?? Infinity) - (b.order ?? Infinity) || harm(a) - harm(b) || a.risk - b.risk || 0)
}

// The only place that writes a decision, for the board in the browser and for Claude. Nobody can decide that something is fixed.
function decide({ ids, status, priority, note, order, top }) {
  const items = boardItems(), byId = new Map(items.map((i) => [i.id, i]))
  const fail = (text) => { throw new Error(text) }
  if (!Array.isArray(ids) || !ids.length) fail('no finding was named')
  if (status !== undefined && !['open', 'chosen', 'declined'].includes(status)) fail('that is not a decision you can take')
  if (priority !== undefined && !priorities.includes(priority)) fail('priority is Must, Should or Could')
  if (note !== undefined && (typeof note !== 'string' || note.length > 500)) fail('a reason has at most 500 characters')
  if (order !== undefined && !Array.isArray(order)) fail('the order is not a list')
  for (const id of ids) {
    const item = byId.get(id) ?? fail(`${id} does not exist`)
    if (item.status === 'fixed') fail(`${item.key ?? `number ${item.nr}`} has already been seen fixed`)
    // Why something is left as it is does not explain why it is fixed, nor the other way round.
    if (status && (status === 'declined') !== (item.status === 'declined')) delete item.note
    const same = status === item.status || (status === 'chosen' && item.status === 'testing')
    if ((status && !same) || (priority && priority !== item.priority)) delete item.order
    Object.assign(item, status && !same && { status }, priority && { priority }, note !== undefined && { note: note.trim() || undefined })
  }
  const sameCell = (a) => (b) => a.project === b.project && a.status === b.status && a.priority === b.priority
  const first = byId.get(ids[0])
  const lists = order ? [order.map((id) => byId.get(id)).filter((i) => i && sameCell(first)(i))]
    : top ? Object.values(Object.groupBy(ids.map((id) => byId.get(id)), (i) => i.project + i.priority + i.status)).map((moved) => [...moved, ...items.filter((i) => sameCell(moved[0])(i) && !moved.includes(i))]) : []
  for (const list of lists) list.forEach((item, i) => { item.order = i + 1 })
  const changed = new Set([...ids.map((id) => byId.get(id)), ...lists.flat()].map((i) => `${i.project}/${i.folder}`))
  for (const path of changed) {
    const folder = join(root, path), old = readBoard(folder)
    for (const i of items.filter((item) => `${item.project}/${item.folder}` === path && item.status !== 'fixed')) {
      const entry = { status: i.status === 'open' ? undefined : i.status === 'testing' ? 'chosen' : i.status, priority: i.priority === i.proposed ? undefined : i.priority, note: i.note, order: i.order }
      if (Object.values(entry).some((value) => value !== undefined)) old[i.nr] = entry
      else delete old[i.nr]
    }
    writeFileSync(join(folder, 'board.json.new'), `${JSON.stringify(old, null, 2)}\n`)
    renameSync(join(folder, 'board.json.new'), join(folder, 'board.json'))
  }
  writeIndex(reports())
}

const tag = (text, kind = '') => `<span class="tag ${kind}">${safe(text)}</span>`
const inline = (value) => JSON.stringify(value).replaceAll('<', '\\u003c')
const page = (title, folder, body) => `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${safe(title)}</title><link rel="icon" href="data:,"><link rel="stylesheet" href="${folder}style.css">
${body}<script src="${folder}search.js"></script></html>\n`

// One project: its features, its board and its history.
function projectPage({ folder, app, list, findings }) {
  const worst = (r) => Math.min(...r.open.map((f) => priorities.indexOf(f.priority)), priorities.length)
  const line = (r) => {
    if (r.error) return `<li><div><h3>${safe(r.name)}</h3><p class="soft">This report cannot be read: ${safe(r.error)}</p></div></li>`
    const last = r.report.runs?.at(-1)
    const tags = priorities.flatMap((priority) => {
      const n = r.open.filter((f) => f.priority === priority).length
      return n ? [tag(`${n} ${priority}`, priority.toLowerCase())] : []
    })
    if (r.fresh) tags.push(...(risks[r.risk] ? [tag(`${risks[r.risk]} risk`)] : []))
    else if (!tags.length) tags.push(tag('Nothing left to do', 'done'))
    const facts = r.fresh ? r.report.risk?.replace(/^\w+: */, '').replace(/^./, (c) => c.toUpperCase()) : tally(r.open)
    return `<li><div><h3><a href="${r.url}${r.fresh ? '&amp;from=new' : ''}">${safe(r.name)}</a></h3><p class="soft">${safe(facts)}</p></div><div class="tags">${tags.join('')}</div><span class="soft when">${last ? safe(day(last.date)) : ''}</span></li>`
  }
  const lines = (some) => `<ul class="lines">${some.map(line).join('')}</ul>`
  const fresh = list.filter((r) => r.fresh).sort((a, b) => a.risk - b.risk)
  const checked = list.filter((r) => !r.fresh).sort((a, b) => worst(a) - worst(b) || b.open.length - a.open.length)
  const high = fresh.filter((r) => r.risk === 0).length
  const features = `${checked.length ? lines(checked) : ''}${fresh.length ? `<details class="more" id="new"${checked.length ? '' : ' open'}><summary>${fresh.length} not checked yet${high ? `, ${high} with a high risk` : ''}</summary><p class="soft">The highest risk comes first. Within the same risk any order is fine: start with what most people use.</p>${lines(fresh)}</details>` : ''}`

  const runs = list.flatMap((r) => (r.report?.runs ?? []).map((run, i) => ({ r, run, i })))
    .sort((a, b) => String(b.run.date).localeCompare(String(a.run.date)) || b.i - a.i)
  const did = ({ r, run }, field) => (r.report.findings ?? []).filter((f) => f[field] === run.id).length
  const row = (x) => `<a class="row" href="${x.r.url}&amp;from=runs#${x.run.id}"><h3>${safe(`${x.r.name}, ${x.run.id}`)}</h3><p class="soft">${[x.run.kind === 'check' ? 'checked' : 'looked again after fixing', `${did(x, 'foundIn')} found`, `${did(x, 'fixedIn')} seen fixed`].join(' · ')}</p></a>`
  const days = Object.entries(Object.groupBy(runs, ({ run }) => run.date)).map(([date, some]) => `<h2>${safe(day(date))}</h2>${some.map(row).join('')}`)

  const left = findings.filter((f) => !isClosed(f)), undecided = left.filter((f) => f.status === 'open').length
  const lead = `${count(list.length, 'feature')}, ${fresh.length ? `${fresh.length} not checked yet, ` : ''}${left.length ? `findings: ${tally(left)}` : 'no open findings'}.`
  return page(`UX checks: ${app}`, '../', `<header class="bar"><a href="../../index.html?all">← All projects</a><span>UX checks</span></header>
<h1>${safe(app)}${app.toLowerCase() === folder.toLowerCase() ? '' : ` <small>${safe(folder)}</small>`}</h1><p class="lead soft">${lead}</p>
<nav class="views"><a href="#features">Features (${list.length})</a><a href="#board">Board (${undecided})</a><a href="#runs">History (${runs.length})</a></nav>
<section class="view" id="features">${features}</section>
<section class="view" id="board"><p class="soft"><span id="how"><span class="wide">Drag a card sideways to decide, or up and down to change how serious it is. Or press it.</span><span class="narrow">Press a card to decide what happens with it and how serious it is.</span></span> <strong>Must</strong>: people get stuck or lose something. <strong>Should</strong>: it works, but costs effort. <strong>Could</strong>: polish. A card only moves to Fixed when a check has seen it.</p>
<div class="ask" id="start" hidden></div><div class="tools"><label>Show <select id="filter"><option value="">All features</option></select></label><button type="button" id="several" hidden>Select several</button><a id="back" hidden></a></div><div id="cards"></div>
<div id="says" class="float" role="status" hidden><span></span></div><div id="picking" class="float" role="group" aria-label="Selected cards" hidden><span role="status"></span></div>
<dialog id="decide" class="form"><form method="dialog"><h2 tabindex="-1" autofocus></h2><p class="soft where"></p><div class="about"></div><p class="locked"></p><fieldset>
<label>What do you want? <select name="status"></select></label>
<label>How serious is it? <select name="priority"></select></label>
<label>Reason, if you want <textarea name="note" rows="2" maxlength="500"></textarea></label><p class="soft draft" role="status"></p>
<label class="check"><input type="checkbox" name="top"> <span class="first"></span></label><p class="soft only"></p></fieldset>
<p class="buttons"><a href="">Open it in the report</a><button value="cancel">Close</button><button value="save" class="main">Save</button></p></form></dialog></section>
<section class="view" id="runs">${days.length ? `<p class="soft">Every check of a feature has a number: R1 is the first one.</p>${days.join('')}` : '<p class="soft">No checks yet.</p>'}</section>
<script>window.project = ${inline(folder)}; window.items = ${inline(findings)}; try { localStorage.setItem('ux-project', window.project) } catch {}</script><script src="../views.js"></script><script src="../shot.js"></script><script src="../board.js"></script>${checked.length ? `<script src="../share.js"></script><script>if (canSave) document.querySelector('.bar').append(shareButton(window.project))</script>` : ''}`)
}

// All projects, one line each: the ones that wait for a decision first.
function projectsPage(projects) {
  const cell = (label, text) => `<td data-label="${label}">${text}</td>`
  const rows = projects.map(({ folder, app, list, findings }) => {
    const of = (status) => findings.filter((f) => f.status === status)
    const musts = (some) => { const n = some.filter((f) => f.priority === 'Must').length; return n ? ` ${tag(`${n} Must`, 'must')}` : '' }
    const broken = list.filter((r) => r.error).length, last = list.flatMap((r) => (r.report?.runs ?? []).map((run) => run.date)).sort().at(-1)
    const open = of('open'), chosen = [...of('chosen'), ...of('testing')]
    return `<tr><th scope="row"><a href=".app/projects/${encodeURIComponent(folder)}.html" data-project="${safe(folder)}">${safe(app)}</a>${app.toLowerCase() === folder.toLowerCase() ? '' : ` <small>${safe(folder)}</small>`}${broken ? ` ${tag(`${broken} cannot be read`, 'must')}` : ''}</th>${cell('To decide', open.length + musts(open))}${cell('Will be fixed', chosen.length + musts(chosen))}${cell('Checked', `${list.filter((r) => !r.fresh && !r.error).length} of ${list.length}`)}${cell('Last check', last ? safe(day(last)) : 'Never')}</tr>`
  })
  return page('UX checks', '.app/', `<h1>UX checks</h1>${rows.length ? `<p class="lead soft">Choose a project. The one you had open last opens by itself next time.</p>
<table class="projects"><thead><tr><th scope="col">Project</th><th scope="col">To decide</th><th scope="col">Will be fixed</th><th scope="col">Checked</th><th scope="col">Last check</th></tr></thead><tbody>${rows.join('')}</tbody></table>
<script>
  // Straight to the last project, unless they came here to choose another one.
  try {
    const last = [...document.querySelectorAll('[data-project]')].find((a) => a.dataset.project === localStorage.getItem('ux-project'))
    if (last && location.search !== '?all') location.replace(last.href)
  } catch { /* This browser remembers nothing. */ }
</script>` : '<p class="lead soft">No reports yet. Ask Claude for a UX check to make the first one.</p>'}`)
}

function writeIndex(all) {
  const items = all.map((r) => ({ ...r, open: (r.report?.findings ?? []).filter((f) => !isClosed(f)), risk: riskPlace(r.report), name: r.report?.feature || r.folder, app: r.report?.project || r.project, url: reportUrl(r), fresh: r.report && !r.report.runs?.length }))
  const board = boardItems(all), waiting = (p, status) => p.findings.filter((f) => f.status === status).length
  const projects = Object.entries(Object.groupBy(items, (r) => r.project))
    .map(([folder, list]) => ({ folder, list, app: list.find((r) => r.report?.project)?.app ?? folder, findings: board.filter((i) => i.project === folder) }))
    .sort((a, b) => waiting(b, 'open') - waiting(a, 'open') || waiting(b, 'chosen') - waiting(a, 'chosen') || a.app.localeCompare(b.app))

  mkdirSync(join(made, 'projects'), { recursive: true })
  for (const file of ['report.html', 'data.js', 'sources.js', 'style.css', 'views.js', 'share.js', 'shot.js', 'board.js', 'search.js']) copyFileSync(join(skill, file), join(made, file))
  for (const r of all) writeData(r)
  for (const p of projects) writeFileSync(join(made, 'projects', `${p.folder}.html`), projectPage(p))
  // What search.js looks through: every finding, and the features by name.
  const findable = [...items.map(({ project, folder, app, name }) => ({ project, folder, app, feature: name })), ...board.map(({ key, project, folder, app, feature, nr, problem, where, status }) => ({ key, project, folder, app, feature, nr, problem, where, status }))]
  writeFileSync(join(made, 'findable.js'), `window.findable = ${JSON.stringify(findable)}\n`)
  // Pages of a feature or project that is gone.
  for (const p of folders(join(made, 'data'))) for (const file of readdirSync(join(made, 'data', p))) if (!all.some((r) => r.project === p && `${r.folder}.js` === file)) rmSync(join(made, 'data', p, file))
  for (const file of readdirSync(join(made, 'projects'))) if (!projects.some((p) => `${p.folder}.html` === file)) rmSync(join(made, 'projects', file))

  // For other dashboards, see dashboard.md. Change "format" when a field they use goes away or gets another meaning.
  const features = items.map((r) => ({ project: r.project, folder: r.folder, app: r.app, feature: r.name, risk: risks[r.risk], ...(r.error ? { error: r.error } : { lastRun: r.report.runs?.length ? { id: r.report.runs.at(-1).id, date: r.report.runs.at(-1).date } : null }) }))
  const findings = board.map(({ id, key, project, folder, app, feature, nr, priority, status, problem, where, evidence, note }) => ({ id, key, project, folder, app, feature, nr, priority, status: status === 'testing' ? 'chosen' : status, ...(status === 'testing' ? { testing: true } : {}), problem, where, evidence, note }))
  writeFileSync(join(root, 'items.json'), `${JSON.stringify({ format: 1, command: ['node', fileURLToPath(import.meta.url)], features, items: findings }, null, 1)}\n`)
  writeFileSync(join(root, 'index.html'), projectsPage(projects))
}

// What goes along when this project, or one feature of it, is shared.
function toShare(p, only) {
  const some = reports().filter((r) => r.project === p && (!only || r.folder === only))
  if (!some.length) throw new Error('it does not exist')
  const broken = some.find((r) => r.error)
  if (broken) throw new Error(`the report ${broken.folder} cannot be read`)
  const checked = some.filter((r) => r.report.runs?.length)
  if (!checked.length) throw new Error('nothing is checked yet')
  return checked
}
const shotsOf = (report) => [...new Map(report.findings.flatMap(pictures).map((s) => [s.file, { file: s.file, shows: s.shows }])).values()]
function shareList(p, only) {
  const list = toShare(p, only)
  return { whole: !only, name: list[0].report.project || p, reports: list.map(({ folder, report }) => ({
    folder, name: report.feature || folder, addresses: addresses(report), pictures: shotsOf(report), reasons: report.findings.filter((f) => f.reason).map((f) => `${f.key ?? f.nr}. ${f.reason}`),
  })) }
}

// One report, or all of a project, as one page that works anywhere, with the pictures inside, except what the sender
// leaves out: folders of features, "folder/file" of pictures, the reasons, the addresses.
function sharePage(p, only, { features = [], pictures: without = [], reasons, addresses: noAddresses } = {}) {
  const list = toShare(p, only).filter((r) => !features.includes(r.folder))
  if (!list.length) throw new Error('every feature is left out')
  const parts = Object.fromEntries(list.map(({ folder, report }) => {
    for (const f of report.findings) {
      for (const when of ['before', 'after']) if (f[when]) f[when] = shotsIn(f[when]).map((s) => (s.file && without.includes(`${folder}/${s.file}`) ? 'Left out by the sender.' : s))
      if (reasons) delete f.reason
    }
    // The longest first: one address can be the start of another.
    if (noAddresses) report = JSON.parse(addresses(report).sort((a, b) => b.length - a.length).reduce((text, one) => text.replaceAll(one, '(left out)'), JSON.stringify(report)))
    const shots = Object.fromEntries(shotsOf(report).map(({ file }) => {
      const path = join(root, p, folder, 'shots', file)
      if (!existsSync(path)) throw new Error(`the picture ${folder}/${file} is missing`)
      return [file, `data:image/${extname(file).slice(1).replace('jpg', 'jpeg')};base64,${readFileSync(path, 'base64')}`]
    }))
    return [folder, { report, shots }]
  }))
  const all = Object.values(parts).map((part) => part.report), name = all[0].project || p
  const used = Object.fromEntries(all.flatMap((r) => r.findings.flatMap((f) => f.sources ?? [])).map((id) => [id, sources[id]]))
  const script = (key, value) => `<script>window.${key} = ${JSON.stringify(value).replaceAll('<', '\\u003c')}</script>`
  const replace = {
    '<link rel="stylesheet" href="style.css">': `<style>${readFileSync(join(skill, 'style.css'), 'utf8')}</style>`,
    '<script src="sources.js"></script>': script('sources', used),
    // With several, the name behind the "?" says which one to show; without it the page lists them.
    '<script src="data.js"></script>': only ? script('report', parts[only].report) + script('shots', parts[only].shots)
      : `${script('app', { name, reports: parts })}<script>{ const one = app.reports[decodeURIComponent(location.search.slice(1))]; window.report = one?.report; window.shots = one?.shots ?? {} }</script>`,
    '<script src="share.js"></script>': '',
    '<script src="search.js"></script>': '',
    '<script src="shot.js"></script>': `<script>${readFileSync(join(skill, 'shot.js'), 'utf8')}</script>`,
    '<script src="views.js"></script>': `<script>${readFileSync(join(skill, 'views.js'), 'utf8')}</script>`,
  }
  let page = readFileSync(join(skill, 'report.html'), 'utf8')
  for (const [from, to] of Object.entries(replace)) {
    if (!page.includes(from)) throw new Error(`report.html has no ${from}`)
    page = page.replace(from, () => to)
  }
  // So that "import" knows where it belongs.
  page = page.replace('<script>window.sources', () => `${script('from', { project: p, folder: only })}<script>window.sources`)
  const title = only ? `${all[0].feature || only} ${all[0].runs.at(-1).id}` : `${name} ${all.flatMap((r) => r.runs.map((run) => run.date)).sort().at(-1)}`
  return { name: `UX check ${title.replace(/[\\/:*?"<>|]/g, ' ')}.html`, page, pictures: Object.values(parts).flatMap((part) => Object.keys(part.shots)).length, found: [...new Set(all.flatMap(addresses))] }
}

// Takes in a file of "share". It comes from someone else: only known fields go in, as text, and nothing in it is run.
function importFile(p, file) {
  const fail = (text) => { throw new Error(text) }
  if (!existsSync(file)) fail(`${file} does not exist`)
  const data = {}
  for (const [, name, json] of readFileSync(file, 'utf8').matchAll(/<script>window\.(from|report|shots|app) = (.*?)<\/script>/gs)) data[name] ??= JSON.parse(json)
  const slug = (name) => String(name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
  const parts = data.app ? Object.entries(data.app.reports ?? {}).map(([folder, part]) => ({ folder, ...part })) : data.report ? [{ folder: data.from?.folder ?? slug(data.report.feature), report: data.report, shots: data.shots }] : []
  if (!parts.length) fail('this is no shared file of ux-check')

  const text = (value) => (typeof value === 'string' && value ? value.slice(0, 5000) : undefined)
  const texts = (list) => (Array.isArray(list) ? list.map(text).filter(Boolean) : [])
  const numbers = (list, count) => (Array.isArray(list) && list.length === count && list.every(Number.isFinite) ? list : undefined)
  const isPicture = (name) => typeof name === 'string' && /^[\w-][\w .-]*\.(png|jpe?g|webp)$/i.test(name)
  const only = (object) => Object.fromEntries(Object.entries(object).filter(([, value]) => value !== undefined))
  const cleanPictures = (value) => shotsIn(value).flatMap((s) => {
    if (typeof s === 'string') return [s.slice(0, 5000)]
    if (!isPicture(s?.file) || !numbers(s.size, 2)) return ['This picture could not be taken in.']
    return [only({ file: s.file, size: s.size, box: numbers(s.box, 4), caption: text(s.caption), shows: typeof s.shows === 'string' ? s.shows.slice(0, 5000) : undefined })]
  }).slice(0, 3)
  const single = (list) => (list.length > 1 ? list : list[0])
  const run = (r) => only({ id: text(r?.id), kind: text(r?.kind), date: text(r?.date), version: text(r?.version), what: text(r?.what) })
  const finding = (f) => {
    const before = cleanPictures(f.before), sketch = f.sketch && { path: texts(f.sketch.path).slice(0, 4), thought: text(f.sketch.thought), really: text(f.sketch.really), doubt: text(f.sketch.doubt), because: text(f.sketch.because), by: f.sketch.by === 'user' ? 'user' : 'tester' }
    const proposed = priorities.includes(f.proposed) ? f.proposed : priorities.includes(f.priority) ? f.priority : 'Should'
    return only({
      uid: /^[\da-f-]{36}$/.test(f.uid) ? f.uid : undefined, priority: proposed, harm: proposed === 'Must' && harms.includes(f.harm) ? f.harm : undefined,
      where: text(f.where), problem: text(f.problem), situation: text(f.situation), steps: Array.isArray(f.steps) ? texts(f.steps) : undefined, evidence: text(f.evidence), expected: text(f.expected), why: text(f.why),
      question: text(f.question), sketch: sketch?.path.length && sketch.thought && sketch.really ? only(sketch) : undefined, fix: text(f.fix), foundIn: text(f.foundIn), fixedIn: text(f.fixedIn), foundBy: text(f.foundBy),
      sources: texts(f.sources).filter((id) => Object.hasOwn(sources, id)).slice(0, 2), note: typeof f.note === 'string' ? f.note.slice(0, 5000) : '',
      noPicture: text(f.noPicture) ?? (before.some((s) => s.file) ? undefined : 'the sender left it out, or there was none'), before: single(before), after: f.after ? single(cleanPictures(f.after)) : undefined,
    })
  }

  // First look at everything, then write: a file that is not right changes nothing.
  const local = reports().filter((r) => r.project === p), same = (a, b) => String(a ?? '').toLowerCase() === String(b ?? '').toLowerCase()
  if (local.some((r) => r.error)) fail(`${local.find((r) => r.error).folder} here cannot be read; repair that first`)
  const work = parts.map(({ folder: name, report, shots }) => {
    if (!isName(name) || !text(report?.feature) || !Array.isArray(report.findings) || !Array.isArray(report.runs)) fail(`the report "${name}" is not complete`)
    for (const s of report.findings.flatMap(pictures)) if (!/^data:image\/(?:png|jpeg|webp);base64,[\w+/=]+$/.test(shots?.[s.file])) fail(`the picture ${s.file} is missing in the file`)
    const there = local.find((r) => same(r.folder, name)) ?? local.find((r) => same(r.report.feature, report.feature))
    const folder = there?.folder ?? name, mine = there ? read(join(root, p, folder)) : { ...read(skill), findings: [], runs: [] }
    return { folder, there, mine, report, shots: shots ?? {}, runs: report.runs.map(run) }
  })
  const theirCode = /^([A-Z][A-Z0-9]{1,9})-\d+$/.exec(work.flatMap((w) => w.report.findings).find((f) => f.key)?.key)?.[1]
  mkdirSync(join(root, p), { recursive: true })
  if (!codeOf(p) && theirCode && !folders(root).some((other) => codeOf(other) === theirCode)) writeProject(p, { ...readProject(p), code: theirCode, next: 1 })
  const keepsKeys = codeOf(p) === theirCode, taken = new Set(work.flatMap((w) => w.mine.findings.map((f) => f.key)).concat(local.flatMap((r) => r.report.findings.map((f) => Number(f.key?.split('-').at(-1))))))
  const arrived = []
  for (const { folder, mine, report, shots, runs } of work) {
    const path = join(root, p, folder), isStart = (a, b) => a.every((one, i) => one.date === b[i]?.date && one.version === b[i]?.version)
    // Their history goes on from ours, ours goes on from theirs, or both went their own way.
    const ahead = isStart(mine.runs ?? [], runs), behind = !ahead && isStart(runs, mine.runs)
    const last = `R${(mine.runs ?? []).length + 1}`
    mkdirSync(join(path, 'shots'), { recursive: true })
    const names = new Map()
    const save = (value) => {
      for (const s of shotsIn(value)) if (s.file) {
        const bytes = /^data:image\/(?:png|jpeg|webp);base64,([\w+/=]+)$/.exec(shots[s.file])?.[1]
        if (!bytes) fail(`the picture ${s.file} is missing in the file`)
        if (!names.has(s.file)) {
          const picture = Buffer.from(bytes, 'base64')
          let name = s.file
          for (let n = 2; existsSync(join(path, 'shots', name)) && !readFileSync(join(path, 'shots', name)).equals(picture); n++) name = `${basename(s.file, extname(s.file))}-${n}${extname(s.file)}`
          writeFileSync(join(path, 'shots', name), picture)
          names.set(s.file, name)
        }
        s.file = names.get(s.file)
      }
    }
    const decisions = readBoard(path), count = { added: 0, updated: 0 }
    let isOther = false
    for (const theirs of report.findings) {
      const f = finding(theirs), old = mine.findings.find((one) => (f.uid && one.uid ? one.uid === f.uid : one.problem === f.problem))
      if (old && !ahead) continue
      save(f.before)
      save(f.after)
      if (old) {
        // Ours stays ours: number, key and what was decided here.
        const { nr, key, uid = f.uid } = old, sorted = (one) => JSON.stringify(Object.entries(one).sort()), before = sorted(old)
        for (const name of Object.keys(old)) delete old[name]
        Object.assign(old, { nr, key, uid }, f, { uid })
        if (sorted(old) !== before) count.updated++
        continue
      }
      if (!ahead && !behind) { isOther = true; f.foundIn = last; if (f.fixedIn) f.fixedIn = last }
      const number = Number(theirs.key?.split('-').at(-1)), nr = Number.isInteger(theirs.nr) && !mine.findings.some((one) => one.nr === theirs.nr) ? theirs.nr : Math.max(0, ...mine.findings.map((one) => one.nr)) + 1
      const key = keepsKeys && Number.isInteger(number) && !taken.has(number) ? number : undefined
      if (key) taken.add(key)
      mine.findings.push(only({ nr, key, ...f }))
      arrived.push({ folder, nr, theirs: theirs.key })
      count.added++
      const status = { chosen: 'chosen', testing: 'chosen', declined: 'declined' }[theirs.status], priority = priorities.includes(theirs.priority) && theirs.priority !== f.priority ? theirs.priority : undefined
      if (!f.fixedIn && (status || priority || text(theirs.reason))) decisions[nr] = only({ status, priority, note: text(theirs.reason)?.slice(0, 500) })
    }
    if (ahead) {
      for (const field of ['feature', 'project', 'users', 'risk', 'verdict']) mine[field] = text(report[field]) ?? mine[field] ?? ''
      for (const field of ['scope', 'keep', 'notChecked', 'realUser', 'controls']) mine[field] = texts(report[field])
      mine.runs = runs
    } else if (isOther) mine.runs.push({ id: last, kind: 'check', date: runs.at(-1).date, version: runs.at(-1).version, what: `Taken in from the report of someone else, who checked it separately (${runs.map((one) => one.id).join(', ')} there).` })
    const [comments] = readFileSync(join(skill, 'findings.js'), 'utf8').split(/^window\.report =/m)
    writeSafely(join(path, 'findings.js'), `${comments}window.report = ${JSON.stringify(mine, null, 2)}\n`)
    if (Object.keys(decisions).length) writeSafely(join(path, 'board.json'), `${JSON.stringify(decisions, null, 2)}\n`)
    console.log(`${mine.feature}: ${count.added} new, ${count.updated} brought up to date${behind ? '; this file is older than what is here' : ''}.`)
  }
  giveKeys()
  const items = boardItems()
  for (const { folder, nr, theirs } of arrived) {
    const item = items.find((i) => i.project === p && i.folder === folder && i.nr === nr)
    if (theirs && item?.key !== theirs) console.log(`${theirs} of the sender is ${item?.key} here.`)
  }
}

function shareReport(p, only) {
  const { name, page, pictures, found } = sharePage(p, only), file = join(root, p, only ?? '', name)
  writeFileSync(file, page)
  console.log(`To share: ${file} (${(page.length / 1e6).toFixed(1)} MB, ${count(pictures, 'picture')})`)
  if (found.length) console.log(`Look first whether these may be seen: ${found.join(', ')}`)
  console.log('Look at every picture too: names, addresses and customers in a picture are not found by this script.')
}

const version = ['report.mjs', 'server.mjs'].map((file) => statSync(join(skill, file)).mtimeMs).concat(process.env.UX_CHECK_BIND ?? '', process.env.UX_CHECK_ORIGINS ?? '').join()
const firstPort = Number(process.env.UX_PORT ?? 4739)

// The address of the running program for this folder; starts it when needed. Undefined: it does not work here.
async function address() {
  const wait = (ms) => new Promise((done) => setTimeout(done, ms))
  for (let port = firstPort; port < firstPort + 5; port++) {
    const url = `http://127.0.0.1:${port}`
    const who = () => fetch(`${url}/version`, { signal: AbortSignal.timeout(1000) }).then((r) => r.json()).catch((error) => (error.cause?.code === 'ECONNREFUSED' ? null : {}))
    let running = await who()
    if (running?.root === root && running.version === version) return url
    if (running?.root === root) {
      // It still runs an older version of this skill.
      await fetch(`${url}/stop`, { method: 'POST', headers: { Origin: url, 'Content-Type': 'application/json' } }).catch(() => {})
      await wait(300)
      running = await who()
    }
    if (running) continue
    spawn(process.execPath, [fileURLToPath(import.meta.url), 'serve', String(port)], { detached: true, stdio: 'ignore', windowsHide: true }).unref()
    for (let i = 0; i < 20; i++) {
      await wait(150)
      if ((await who())?.root === root) return url
    }
  }
}

// The findings behind these keys, in the order they were named.
function byKeys() {
  const items = new Map(boardItems().map((i) => [i.key, i]))
  return keys.map((key) => items.get(key) ?? (() => { throw new Error(`${key} does not exist`) })())
}
const line = (i) => `${i.key ?? i.nr}. ${i.priority}, ${i.status}${i.note ? `, because: ${i.note}` : ''}: ${i.problem}`

if (verb !== 'serve' && existsSync(root)) giveKeys()
if (verb === 'serve') {
  serve({ root, port: Number(process.argv[3] ?? firstPort), version, items: () => boardItems(), decide, share: (path, leaveOut) => {
    const [p, only] = path.split('/')
    return leaveOut ? sharePage(p, only, leaveOut) : shareList(p, only)
  } })
} else if (show) {
  if (existsSync(root)) writeIndex(reports())
  const one = keys.length ? boardItems().find((i) => i.key === keys[0]) : undefined
  const [p, f] = one ? [one.project, one.folder] : [project, feature]
  const file = wantsIndex ? 'index.html' : `.app/projects/${encodeURIComponent(p)}.html`
  if ((one || !keys.length) && existsSync(f ? join(root, p, f, 'findings.js') : join(root, decodeURIComponent(file)))) {
    const site = await address()
    // Without the program a file cannot be opened with the name of a report behind it, so show its project.
    const page = site ? `${site}/${f ? `.app/report.html?${encodeURIComponent(p)}/${encodeURIComponent(f)}${one ? `#f${one.nr}` : ''}` : file}` : pathToFileURL(join(root, decodeURIComponent(file))).href
    const opener = { win32: 'explorer', darwin: 'open' }[process.platform] ?? 'xdg-open'
    spawn(opener, [page], { detached: true, stdio: 'ignore' }).on('error', () => console.log('Could not open it by itself.')).unref()
    console.log(`Opened: ${page}${site ? '' : ' (only to look: the program that saves decisions did not start)'}`)
  } else {
    console.log(`Not there: ${keys[0] ?? target ?? join(root, 'index.html')}`)
    process.exitCode = 1
  }
} else if (set) {
  const said = words.slice(keys.length ? 0 : 1).filter((w) => !keys.length || !isKey(w)), values = Object.fromEntries(said.filter((w) => /^(status|priority|note)=/.test(w)).map((w) => [w.slice(0, w.indexOf('=')), w.slice(w.indexOf('=') + 1)]))
  const numbers = said.filter((w) => /^\d+$/.test(w)), other = said.filter((w) => !/^(\d+|top|(status|priority|note)=.*)$/s.test(w) || (keys.length && /^\d+$/.test(w)))
  try {
    if (other.length) throw new Error(`"${other[0]}" is not understood`)
    const ids = keys.length ? byKeys().map((i) => i.id) : numbers.map((nr) => `${project}/${feature}/${nr}`)
    decide({ ids, ...values, top: said.includes('top') })
    for (const i of boardItems().filter((item) => ids.includes(item.id))) console.log(line(i))
  } catch (error) {
    console.log(`Nothing changed: ${error.message}`)
    process.exitCode = 1
  }
} else if (keys.length) {
  try {
    for (const i of byKeys()) {
      const say = (label, text) => (text ? [`${label}: ${text}`] : [])
      console.log([line(i), `File: ${join(root, i.project, i.folder, 'findings.js')}, "nr": ${i.nr}`, `Where: ${i.where}`, ...say('Situation', i.situation), ...say('Steps', i.steps?.map((step, n) => `\n  ${n + 1}. ${step}`).join('')),
        `What happened: ${i.evidence}`, ...say('What you would expect', i.expected), ...say('Why it matters', i.why), ...say('Still unclear', i.question),
        ...(i.sketch ? [`Sketch: ${i.sketch.path.join(' -> ')} -> thought: ${i.sketch.thought} / really: ${i.sketch.really}${i.sketch.doubt ? ` (${i.sketch.doubt})` : ''}${i.sketch.because ? `. Drawn because: ${i.sketch.because}` : ''}`] : []),
        ...shotsIn(i.before).map((s) => (s.file ? `Picture: ${join(root, i.project, i.folder, 'shots', s.file)}${s.caption ? `, ${s.caption}` : ''}${s.box ? `, marked spot ${s.box.join(', ')}` : ''}` : `In words: ${s}`)), `Proposed fix: ${i.fix}`, ''].join('\n'))
    }
  } catch (error) {
    console.log(error.message)
    process.exitCode = 1
  }
} else if (verb === 'code') {
  const code = words[1].toUpperCase(), owner = folders(root).find((p) => p !== project && codeOf(p) === code)
  if (!/^[A-Z][A-Z0-9]{1,9}$/.test(code) || owner || !existsSync(join(root, project))) {
    console.log(`Nothing changed: ${owner ? `${code} is already used by ${owner}` : existsSync(join(root, project)) ? 'use 2 to 10 letters or digits, a letter first' : `${project} does not exist`}`)
    process.exitCode = 1
  } else {
    const { code: old, next = 1 } = readProject(project)
    writeProject(project, { ...readProject(project), code, next })
    console.log(`The findings of ${project} are now called ${code}-1 and so on${old && old !== code ? `, not ${old}-1. The old name no longer works` : ''}.`)
  }
} else if (verb === 'import') {
  try {
    importFile(project, words.slice(1).join(' '))
  } catch (error) {
    console.log(`Not taken in: ${error.message}`)
    process.exitCode = 1
  }
} else if (verb === 'send') {
  try {
    console.log(sendMessage(words[1] ?? '', words[2] ?? ''))
  } catch (error) {
    console.log(`Not sent: ${error.message}`)
    process.exitCode = 1
  }
} else if (verb === 'chat') {
  const chat = readChat(join(root, project, feature)), run = words[1] ?? chat.at(-1)?.run, mine = chat.filter((m) => m.run === run)
  for (const m of mine) console.log(`${m.nr}. ${m.From} to ${m.To}${m.About.length ? ` about ${m.About.join(', ')}` : ''}${m.Answers ? `, answers ${m.Answers}` : ''}${isWaiting(m, chat) ? ' [WAITING]' : ''}\n${m.text}\n`)
  console.log(mine.length ? `${run}: ${mine.filter((m) => isWaiting(m, chat)).map((m) => `${m.To} still has to answer ${m.nr}`).join(', ') || 'nobody has to answer anything'}.` : 'No messages yet.')
} else if (share) {
  try {
    shareReport(project, feature)
  } catch (error) {
    console.log(`Nothing made: ${error.message}`)
    process.exitCode = 1
  }
} else if (init) {
  addFeatures(process.argv[4])
} else if (feature) {
  const folder = join(root, project, feature)
  mkdirSync(join(folder, 'shots'), { recursive: true })
  const isNew = !existsSync(join(folder, 'findings.js'))
  if (isNew) copyFileSync(join(skill, 'findings.js'), join(folder, 'findings.js'))
  console.log(`${isNew ? 'New report, fill in' : 'Report'}: ${isNew ? join(folder, 'findings.js') : `${project}/${feature}`}`)
  if (isNew) console.log('This is run R1.')
  if (!isNew) {
    let found
    try {
      const report = read(folder)
      const runs = report.runs?.length ?? 0
      console.log(`Runs so far: ${runs}. The next check or look again is R${runs + 1}.`)
      found = mistakes(folder, report)
    } catch (error) {
      found = [`findings.js is not valid JSON: ${error.message}`]
    }
    console.log(found.length ? `To repair:\n- ${found.join('\n- ')}` : 'No mistakes found.')
    process.exitCode = found.length ? 1 : 0
  }
} else {
  const mine = reports().filter((r) => r.project === project).sort((a, b) => riskOf(a.report) - riskOf(b.report))
  for (const { project: p, folder, report, error } of mine) {
    const last = report?.runs?.at(-1)
    console.log(`${join(root, p, folder)}: ${error ? `cannot be read, ${error}` : `${report.feature}, ${last ? `last run ${last.id} on ${last.date}` : `not checked yet, ${report.risk || 'risk unknown'}`}`}`)
  }
  const open = boardItems(mine).filter((i) => !isClosed(i))
  for (const [status, title] of [['chosen', 'Will be fixed, in this order'], ['testing', 'Built, to test'], ['open', 'To decide']]) {
    const list = open.filter((i) => i.status === status)
    if (list.length) console.log(`\n${title}:\n${list.map((i) => `  ${i.key ?? ''} ${i.folder} ${i.nr}. ${i.priority}: ${i.problem} (${i.where})${i.note ? ` Reason: ${i.note}` : ''}`).join('\n')}`)
  }
}
if (!show && verb !== 'serve' && existsSync(root)) writeIndex(reports())
