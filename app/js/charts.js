// Gráficos em SVG desenhados na largura real do aparelho. Arrastar o dedo lê os valores.
import { fromNum, shortDate, $ } from './ui.js'

const NS = 'http://www.w3.org/2000/svg'
const add = (parent, tag, attrs, text) => {
  const el = document.createElementNS(NS, tag)
  for (const k in attrs) el.setAttribute(k, attrs[k])
  if (text != null) el.textContent = text
  parent.append(el)
  return el
}
function ticks(lo, hi, count) {
  const raw = (hi - lo) / count, mag = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw * .999)
  const out = []
  for (let v = Math.ceil(lo / step - 1e-9) * step; v <= hi + 1e-9; v += step) out.push(Math.round(v * 1e6) / 1e6 + 0)
  return out
}
function dateTicks(x0, x1, max) {
  const span = x1 - x0
  if (span <= 75) {
    const step = Math.max(1, Math.ceil(span / max)), out = []
    for (let d = Math.ceil(x0); d <= x1; d += step) out.push([d, shortDate(d).split(' ').slice(0, 2).join(' ')])
    return out
  }
  const step = [1, 2, 3, 6, 12, 24].find((s) => span / 30.4 / s <= max) || 36, out = []
  let [y, m] = fromNum(x0).split('-').map(Number)
  for (m = Math.ceil((m - 1) / step) * step; ; m += step) {
    const d = Date.UTC(y, m, 1) / 864e5
    if (d > x1) return out
    if (d >= x0) out.push([d, new Date(d * 864e5).getUTCMonth() ? shortDate(d).split(' ')[1] : fromNum(d).slice(0, 4)])
  }
}

const watch = new ResizeObserver((es) => es.forEach((e) => {
  const w = Math.round(e.contentRect.width)
  if (w && e.target._w !== w) { e.target._w = w; e.target._draw() }
}))
function mount(fig, draw) {
  const svg = $('svg', fig)
  svg._draw = () => { svg.replaceChildren(); draw(svg, svg.clientWidth, svg.clientHeight) }
  svg._w = Math.round(svg.clientWidth)
  if (svg._w) svg._draw()
  watch.observe(svg)
}
/** Liga o dedo ao ponto mais próximo; ao soltar volta para a leitura padrão. */
function scrub(svg, xs, show, clear) {
  const move = (e) => {
    const x = e.clientX - svg.getBoundingClientRect().left
    let best = 0
    xs.forEach((v, i) => { if (Math.abs(v - x) < Math.abs(xs[best] - x)) best = i })
    show(best)
  }
  svg.onpointerdown = svg.onpointermove = move
  svg.onpointerleave = svg.onpointercancel = clear
  svg.onpointerup = (e) => { if (e.pointerType !== 'mouse') clear() }
}

/**
 * Linha no tempo. pts: [[dia, valor]]; avg: segunda linha nos mesmos dias;
 * goal: meta horizontal; proj: [[dia, valor],[dia, valor]] pontilhado no futuro.
 */
export function line(fig, { pts, avg, dots = true, joined, goal, proj, x0, x1, fmt, read, rest }) {
  const out = $('.readout', fig)
  const base = () => { out.textContent = rest || '' }
  base()
  mount(fig, (svg, W, H) => {
    const L = 38, R = 14, T = 12, B = 24
    const ys = [...(avg && !dots ? [] : pts), ...(avg || []), ...(proj || [])].map((p) => p[1])
    if (goal != null) ys.push(goal)
    let lo = Math.min(...ys), hi = Math.max(...ys)
    const pad = Math.max((hi - lo) * .1, hi * .004, .2)
    lo -= pad; hi += pad
    if (x1 - x0 < 1) { x0 -= 1; x1 += 1 }
    const X = (d) => L + (d - x0) / (x1 - x0) * (W - L - R), Y = (v) => T + (hi - v) / (hi - lo) * (H - T - B)
    const path = (a) => a.map((p, i) => (i ? 'L' : 'M') + X(p[0]).toFixed(1) + ' ' + Y(p[1]).toFixed(1)).join('')
    for (const v of ticks(lo, hi, 4)) {
      add(svg, 'line', { class: 'grid', x1: L, x2: W - R, y1: Y(v), y2: Y(v) })
      add(svg, 'text', { class: 'tick', x: 0, y: Y(v) + 4 }, fmt(v))
    }
    for (const [d, label] of dateTicks(x0, x1, W > 500 ? 7 : 4)) {
      const x = X(d)
      if (x < W - 24) add(svg, 'text', { class: 'tick', x, y: H - 5, 'text-anchor': x < L + 14 ? 'start' : 'middle' }, label)
    }
    if (goal != null) {
      add(svg, 'line', { class: 'goal', x1: L, x2: W - R, y1: Y(goal), y2: Y(goal) })
      add(svg, 'text', { class: 'mark', x: L + 4, y: Y(goal) + (Y(goal) > H - B - 18 ? -6 : 15) }, 'meta ' + fmt(goal))
    }
    if (proj) {
      add(svg, 'path', { class: 'proj', d: path(proj) })
      // Ao lado da ponta quando cabe; senão, encostado na borda, fora da linha.
      const end = X(proj[1][0]), y = Y(proj[1][1]), fits = W - R - end > 72
      add(svg, 'text', { class: 'mark', x: fits ? end + 7 : W - R, y: y + (fits ? 4 : proj[1][1] < proj[0][1] ? 18 : -10), 'text-anchor': fits ? 'start' : 'end' }, 'projeção')
    }
    if (avg && joined) add(svg, 'path', { class: 'daily', d: path(pts) })
    if (avg && dots) for (const [d, v] of pts) add(svg, 'circle', { class: 'dot', cx: X(d), cy: Y(v), r: pts.length > 120 ? 1.8 : 3.2 })
    const main = avg || pts
    if (main.length > 1) add(svg, 'path', { class: 'area', d: `${path(main)}L${X(main.at(-1)[0])} ${H - B}L${X(main[0][0])} ${H - B}Z` })
    add(svg, 'path', { class: 'main', d: path(main) })
    if (!avg && pts.length < 40) for (const [d, v] of pts) add(svg, 'circle', { class: 'point', cx: X(d), cy: Y(v), r: 4 })
    const end = main.at(-1)
    add(svg, 'circle', { class: 'end', cx: X(end[0]), cy: Y(end[1]), r: 5 })
    const cur = add(svg, 'g', { class: 'cursor', visibility: 'hidden' })
    const rule = add(cur, 'line', { y1: T, y2: H - B }), knob = add(cur, 'circle', { r: 6 })
    scrub(svg, pts.map((p) => X(p[0])), (i) => {
      const x = X(pts[i][0])
      rule.setAttribute('x1', x); rule.setAttribute('x2', x)
      knob.setAttribute('cx', x); knob.setAttribute('cy', Y(pts[i][1]))
      cur.setAttribute('visibility', 'visible')
      out.textContent = read(i)
    }, () => { cur.setAttribute('visibility', 'hidden'); base() })
  })
}

/** Colunas por semana. Tocar escolhe uma e ela continua escolhida. data: [{label, value}] */
export function bars(fig, { data, fmt, selected, onSelect }) {
  mount(fig, (svg, W, H) => {
    const L = 38, T = 10, B = 24, max = Math.max(...data.map((d) => d.value)) || 1
    const Y = (v) => T + (1 - v / (max * 1.05)) * (H - T - B), slot = (W - L) / data.length
    for (const v of ticks(0, max * 1.05, 3)) {
      add(svg, 'line', { class: 'grid', x1: L, x2: W, y1: Y(v), y2: Y(v) })
      add(svg, 'text', { class: 'tick', x: 0, y: Y(v) + 4 }, fmt(v))
    }
    const every = Math.ceil(56 / slot)
    const rects = data.map((d, i) => {
      const last = i === data.length - 1
      if ((data.length - 1 - i) % every === 0) add(svg, 'text', { class: 'tick', x: last ? W : L + slot * (i + .5), y: H - 5, 'text-anchor': last ? 'end' : 'middle' }, d.label)
      const h = Math.max(3, Y(0) - Y(d.value))
      return add(svg, 'rect', { class: 'column', x: L + slot * i + slot * .16, y: Y(0) - h, width: slot * .68, height: h, rx: 3 })
    })
    const pick = (i) => { selected = i; rects.forEach((r, j) => r.classList.toggle('now', j === i)); onSelect(i) }
    pick(selected)
    scrub(svg, data.map((_, i) => L + slot * (i + .5)), (i) => { if (i !== selected) pick(i) }, () => {})
  })
}

/** Linha pequena sem eixos, só para mostrar a direção. */
export function spark(svg, values) {
  if (values.length < 2) return
  const W = svg.clientWidth, H = svg.clientHeight, lo = Math.min(...values), hi = Math.max(...values)
  const p = values.map((v, i) => [5 + i / (values.length - 1) * (W - 10), 6 + (hi - v) / (hi - lo || 1) * (H - 12)])
  const d = p.map((q, i) => (i ? 'L' : 'M') + q.map((n) => n.toFixed(1)).join(' ')).join('')
  add(svg, 'path', { class: 'area', d: `${d}L${W - 5} ${H}L5 ${H}Z` })
  add(svg, 'path', { class: 'main', d })
  add(svg, 'circle', { class: 'end', cx: p.at(-1)[0], cy: p.at(-1)[1], r: 4 })
}
