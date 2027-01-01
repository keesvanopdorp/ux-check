// One picture of a finding with the spot marked, for the report and for the board.
function framed(s, src, alt) {
  const frame = Object.assign(document.createElement('button'), { type: 'button', className: 'frame' })
  const img = Object.assign(document.createElement('img'), { src, alt })
  frame.onclick = () => enlarge(img)
  frame.append(img)
  if (s.box) {
    const [x, y, w, h] = s.box, m = document.createElement('i'), pct = (n, of) => (100 * n) / of + '%'
    Object.assign(m.style, { left: pct(x, s.size[0]), top: pct(y, s.size[1]), width: pct(w, s.size[0]), height: pct(h, s.size[1]) })
    frame.append(m)
  }
  return frame
}
// The story of a finding, in the same order everywhere. Text goes in as text, never as HTML.
function story(f) {
  const el = (tag, text) => Object.assign(document.createElement(tag), { textContent: text ?? '' })
  const line = (label, text) => { const p = el('p'); p.append(el('strong', label + ' '), text); return p }
  const parts = []
  if (f.situation) parts.push(line('Situation:', f.situation))
  if (f.steps?.length) { const ol = el('ol'); ol.append(...f.steps.map((step) => el('li', step))); parts.push(line('Steps:', ''), ol) }
  parts.push(line(f.steps?.length ? 'What happened:' : 'How we know:', f.evidence))
  if (f.expected) parts.push(line('What you would expect:', f.expected))
  if (f.why) parts.push(line('Why it matters:', f.why))
  if (f.back) parts.push(line('Not fixed yet, the tester says:', f.backWhy))
  if (f.question) parts.push(line('Still unclear:', f.question))
  if (f.sketch) {
    const { path, thought, really, doubt, because, by } = f.sketch, paper = el('figure'), row = el('div'), ends = el('div')
    const box = (text, cls, label) => { const b = Object.assign(el('div'), { className: cls }); if (label) b.append(el('small', label)); b.append(text); return b }
    ends.append(box(thought, 'thought', 'I thought'), box(really, 'really', 'Really'))
    ends.className = 'ends'
    row.append(...path.map((step) => box(step, 'step')), ends)
    row.className = 'way'
    paper.className = 'sketch'
    paper.append(el('figcaption', `Sketch of the ${by === 'user' ? 'first-time user' : 'tester'}, to work out how this goes`), row)
    if (doubt) paper.append(Object.assign(el('p', doubt), { className: 'doubt' }))
    if (because) paper.append(line('Why I drew this:', because))
    parts.push(paper)
  }
  return parts
}
