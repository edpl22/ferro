// Utilitários de interface: HTML com escape, formatos pt-BR, folhas, avisos e ações.
class Raw { constructor(s) { this.s = s } toString() { return this.s } }
const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }
const put = (v) => v instanceof Raw ? v.s : Array.isArray(v) ? v.map(put).join('')
  : v == null || v === false ? '' : String(v).replace(/[&<>"']/g, (c) => ESC[c])
/** Tudo que é interpolado sai escapado, exceto outro html`` */
export const html = (s, ...v) => new Raw(s.reduce((a, p, i) => a + put(v[i - 1]) + p))
export const $ = (q, el = document) => el.querySelector(q)
export const $$ = (q, el = document) => [...el.querySelectorAll(q)]
export const paint = (el, h) => { el.innerHTML = put(h) }

// ---- números e datas ----
const nf = (min, max) => new Intl.NumberFormat('pt-BR', { minimumFractionDigits: min, maximumFractionDigits: max })
const F1 = nf(1, 1), F12 = nf(1, 2), F0 = nf(0, 0), FX = nf(0, 2)
export const kg1 = (n) => F1.format(n)
export const kgIn = (n) => F12.format(n)
export const int = (n) => F0.format(n)
export const num = (n) => FX.format(n)
export const signed = (n, f = kg1) => (f(Math.abs(n)) === f(0) ? f(0) : (n > 0 ? '+' : '−') + f(Math.abs(n)))
/** Aceita vírgula ou ponto. Devolve null se não for número. */
export const parse = (s) => {
  const t = String(s ?? '').trim().replace(',', '.')
  return /^\d*\.?\d+$|^\d+\.$/.test(t) ? Number(t) : null
}

export const iso = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
export const dayNum = (s) => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d) / 864e5 }
export const fromNum = (n) => new Date(n * 864e5).toISOString().slice(0, 10)
export const today = () => dayNum(iso())
const df = (o) => new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC', ...o })
const D = { long: df({ weekday: 'long', day: 'numeric', month: 'long' }), month: df({ month: 'long', year: 'numeric' }), wd: df({ weekday: 'short' }) }
const MON = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
const at = (n) => new Date(n * 864e5)
const cap = (s) => s[0].toUpperCase() + s.slice(1)
export const longDate = (n) => cap(D.long.format(at(n)))
export const monthName = (n) => cap(D.month.format(at(n)))
export const weekday = (n) => D.wd.format(at(n)).replace('.', '')
export const shortDate = (n) => {
  const d = at(n), y = d.getUTCFullYear()
  return `${d.getUTCDate()} ${MON[d.getUTCMonth()]}${y === new Date().getFullYear() ? '' : ' ' + y}`
}
export const ago = (n) => {
  const d = today() - n
  return d <= 0 ? 'hoje' : d === 1 ? 'ontem' : d < 14 ? `há ${d} dias` : d < 60 ? `há ${Math.round(d / 7)} semanas` : shortDate(n)
}
export const clock = (sec) => {
  sec = Math.max(0, Math.round(sec))
  const h = Math.floor(sec / 3600), m = Math.floor(sec / 60) % 60, s = String(sec % 60).padStart(2, '0')
  return h ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`
}
export const plural = (n, one, many) => `${int(n)} ${n === 1 ? one : many}`

// ---- ações: <button data-do="nome"> chama act.nome(botão, evento) ----
export const act = {}
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-do]')
  if (el && el.tagName !== 'SELECT' && el.tagName !== 'INPUT') act[el.dataset.do]?.(el, e)
})
document.addEventListener('change', (e) => {
  const name = e.target.dataset?.do
  if (name && /SELECT|INPUT/.test(e.target.tagName)) act[name]?.(e.target, e)
})
document.addEventListener('focusin', (e) => {
  if (e.target.matches?.('input[inputmode]')) setTimeout(() => e.target.select?.(), 0)
})

// ---- peças que se repetem ----
export const GEAR = html`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.6"/><circle cx="8" cy="17" r="2.6"/></svg>`
/** Barra do topo com título, ação à direita e abas. tabs: [[id, rótulo]] */
export const top = (title, { view, tabs, sub, right } = {}) => html`<div class="top"><div class="bar"><h1>${title}</h1>${right}</div>
  ${tabs && html`<div class="tabs">${tabs.map(([id, label]) => html`<a href="#${view}/${id}" ${id === sub ? html`aria-current="true"` : ''}>${label}</a>`)}</div>`}</div>`
/** Números lado a lado. rows: [[rótulo, valor]] */
export const stats = (rows) => html`<div class="stats">${rows.filter(Boolean).map(([l, v]) => html`<div><span>${l}</span><b>${v}</b></div>`)}</div>`
/** Filtros em pílula. rows: [[valor, rótulo]] */
export const chips = (name, rows, now, label) => html`<div class="chips" role="group" aria-label="${label}">${rows.map(([v, l]) => html`<button type="button" data-do="${name}" data-v="${v}" aria-pressed="${String(v === now)}">${l}</button>`)}</div>`

function discard(dlg) {
  // O aviso pode estar morando nesta folha: sai antes de ela ser removida.
  const t = $('#toast', dlg)
  if (t) ($$('dialog[open]').at(-1) || document.body).append(t)
  dlg.remove()
  if (!$('dialog')) document.documentElement.classList.remove('locked')
}
/** Menu que sobe da borda de baixo; cada opção fecha o menu e executa sua ação. */
export function menu(title, rows) {
  const dlg = document.createElement('dialog')
  dlg.className = 'menu'
  dlg.setAttribute('aria-label', title)
  paint(dlg, html`<h2>${title}</h2>${rows.map(([name, label, note, id]) => html`<button type="button" data-do="${name}" data-id="${id || ''}"><strong>${label}</strong>${note && html`<small>${note}</small>`}</button>`)}`)
  dlg.addEventListener('click', () => { dlg.close(); discard(dlg) })
  dlg.onclose = () => discard(dlg)
  document.body.append(dlg)
  document.documentElement.classList.add('locked')
  dlg.showModal()
  document.activeElement?.blur()
}

// ---- folha em tela cheia, com os campos no topo para o teclado não cobrir ----
/** onSave(form) devolve uma mensagem de erro para manter aberta, ou nada para fechar. */
export function sheet(title, body, { save = null, back = 'Fechar', onSave, onOpen } = {}) {
  const dlg = document.createElement('dialog')
  dlg.className = 'sheet'
  dlg.setAttribute('aria-label', title)
  paint(dlg, html`<form novalidate autocomplete="off">
    <header><button type="button" class="link" data-close>${save ? 'Cancelar' : back}</button>
      <h2>${title}</h2>${save ? html`<button class="link strong">${save}</button>` : html`<span></span>`}</header>
    <p class="error" role="alert" hidden></p>
    <div class="sheet-body">${body}</div></form>`)
  const form = $('form', dlg)
  const close = () => { dlg.close(); discard(dlg) }
  $('[data-close]', dlg).onclick = close
  form.onsubmit = (e) => {
    e.preventDefault()
    if (!save) return document.activeElement?.blur()
    const err = onSave?.(form)
    if (err) { const p = $('.error', dlg); p.textContent = err; p.hidden = false; dlg.scrollTo(0, 0) } else close()
  }
  dlg.onclose = () => discard(dlg)
  document.body.append(dlg)
  document.documentElement.classList.add('locked')
  dlg.showModal()
  // Sem isto o Safari foca o primeiro campo e sobe o teclado sem ninguém pedir.
  document.activeElement?.blur()
  onOpen?.(dlg, close)
  return { dlg, close }
}

let toastTimer
export function toast(msg, action, fn) {
  const el = $('#toast')
  // Dentro de uma folha modal o aviso precisa morar nela para aparecer por cima.
  ;($$('dialog[open]').at(-1) || document.body).append(el)
  paint(el, html`<span>${msg}</span>${action && html`<button type="button">${action}</button>`}`)
  if (action) $('button', el).onclick = () => { hide(); fn() }
  const hide = () => el.classList.remove('on')
  el.classList.add('on')
  clearTimeout(toastTimer)
  toastTimer = setTimeout(hide, action ? 6000 : 2600)
}
