// Load this in the page that you check, with whatever browser tool you use.
// uxMeasure.contrast()  text and field edges that are too weak (WCAG 1.4.3 and 1.4.11)
// uxMeasure.focus()     call after every press of Tab: where you are, and whether you can see it (WCAG 2.4.7)
window.uxMeasure = (() => {
  const ctx = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true })
  // The canvas understands every colour notation, such as oklch.
  const rgba = (color) => {
    ctx.clearRect(0, 0, 1, 1)
    ctx.fillStyle = color
    ctx.fillRect(0, 0, 1, 1)
    const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data
    return [r, g, b, a / 255]
  }
  const over = (top, under) => [0, 1, 2].map((i) => top[i] * top[3] + under[i] * (1 - top[3])).concat(1)
  const light = (c) => {
    const [r, g, b] = c.map((v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }
  const ratio = (a, b) => (Math.max(light(a), light(b)) + 0.05) / (Math.min(light(a), light(b)) + 0.05)
  const round = (n) => Math.round(n * 100) / 100
  // What lies behind the element; null when a picture or gradient makes it unknown.
  const behind = (el) => {
    const layers = []
    for (let e = el; e; e = e.parentElement) {
      const s = getComputedStyle(e)
      if (s.backgroundImage !== 'none') return null
      layers.push(rgba(s.backgroundColor))
      if (layers.at(-1)[3] === 1) break
    }
    return layers.reduceRight((under, top) => over(top, under), rgba('Canvas'))
  }
  const faded = (el) => {
    let o = 1
    for (let e = el; e; e = e.parentElement) o *= getComputedStyle(e).opacity
    return o
  }
  const shown = (el) => el.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && el.getBoundingClientRect().width > 1
  const off = (el) => el.closest(':disabled, [aria-disabled="true"], [data-disabled]')
  const box = (el) => { const r = el.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map(Math.round) }
  const name = (el) => `${el.tagName.toLowerCase()} "${(el.getAttribute('aria-label') || el.innerText || el.labels?.[0]?.innerText || el.placeholder || el.id || '').trim().replace(/\s+/g, ' ').slice(0, 50)}"`

  function contrast() {
    const weak = [], unknown = []
    const texts = new Set()
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    while (walker.nextNode()) if (walker.currentNode.data.trim()) texts.add(walker.currentNode.parentElement)
    for (const el of texts) {
      if (!shown(el) || off(el) || /^(SCRIPT|STYLE|NOSCRIPT)$/.test(el.tagName)) continue
      const under = behind(el)
      if (!under) { unknown.push(name(el)); continue }
      const s = getComputedStyle(el), color = rgba(s.color), px = parseFloat(s.fontSize)
      color[3] *= faded(el)
      const need = px >= 24 || (px >= 18.66 && s.fontWeight >= 700) ? 3 : 4.5, got = ratio(over(color, under), under)
      if (got < need) weak.push({ what: 'text ' + name(el), got: round(got), need, box: box(el) })
    }
    for (const el of document.querySelectorAll('input, select, textarea, [role=checkbox], [role=radio], [role=switch], [role=combobox], [role=textbox]')) {
      if (!shown(el) || off(el)) continue
      const around = behind(el.parentElement), s = getComputedStyle(el)
      if (!around) { unknown.push(name(el)); continue }
      const fill = ratio(over(rgba(s.backgroundColor), around), around)
      const edge = parseFloat(s.borderBottomWidth) ? ratio(over(rgba(s.borderBottomColor), around), around) : 1
      // A ticked box is also recognised by its mark.
      const mark = el.matches('[aria-checked=true]') ? ratio(over(rgba(s.color), around), around) : 1
      const got = Math.max(fill, edge, mark)
      if (got < 3) weak.push({ what: 'edge of ' + name(el), got: round(got), need: 3, box: box(el) })
    }
    return { weak, unknown }
  }

  let last
  const looks = (el) => {
    const read = (e) => { const s = getComputedStyle(e); return [s.outlineStyle === 'none' ? '' : s.outline, s.boxShadow, s.borderColor, s.backgroundColor, s.color, s.textDecorationLine].join('|') }
    return read(el) + (el.parentElement ? read(el.parentElement) : '')
  }
  function focus() {
    const el = document.activeElement, before = last
    // Only once the focus has moved on can you tell what it changed.
    const previous = before && before.el !== el && before.el.isConnected
      ? { what: name(before.el), visible: looks(before.el) !== before.looks } : null
    if (!el || el === document.body) { last = null; return { now: 'nothing', previous } }
    const r = el.getBoundingClientRect(), at = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
    last = { el, looks: looks(el) }
    return { now: name(el), box: box(el), covered: !at || !(el.contains(at) || at.contains(el)), stuck: before?.el === el, previous }
  }
  return { contrast, focus }
})()
