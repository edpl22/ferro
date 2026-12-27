import { S, weightStats, weekOf, weekStart, weeklySets, exHistory, exercise } from './store.js'
import { html, paint, $, act, top, stats, chips, kg1, num, int, iso, dayNum, fromNum, today, shortDate, plural, sheet } from './ui.js'
import { GROUPS } from './library.js'
import { line, bars } from './charts.js'
import { figure, trend, measures, noWeights, mountPeso } from './peso.js'
import { tons } from './treino.js'
import { render, sub } from './main.js'

const TABS = [['resumo', 'Resumo'], ['forca', 'Força'], ['musculos', 'Músculos'], ['frequencia', 'Frequência']]
const WEEKS = 12
let metric = 'carga', week = WEEKS - 1, group = '', span = '1'
const dm = (d) => shortDate(d).split(' ').slice(0, 2).join(' ')
const round = (v) => num(Math.round(v * 10) / 10)

const WEIGHT_TABS = [['media', 'Média móvel'], ['tendencia', 'Tendência'], ['medidas', 'Medidas']]
function weightCharts() {
  const tab = sub('evolucao'), w = weightStats()
  const right = tab === 'medidas' ? html`<button class="link" data-do="medir">Anotar</button>` : html`<button class="link" data-do="pesar">Registrar</button>`
  return html`${top('Evolução', { view: 'evolucao', tabs: WEIGHT_TABS, sub: tab, right })}${tab === 'medidas' ? measures() : w ? trend(w, tab) : noWeights()}`
}
export function evolucao() {
  if (!S.prefs.training) return weightCharts()
  const tab = sub('evolucao'), any = S.sessions.length + S.cardio.length > 0
  const right = tab === 'resumo' && any && html`<button class="link" data-do="tabela">Tabela</button>`
  const body = any ? { resumo: summary, forca: strength, musculos: muscles, frequencia: calendar }[tab]()
    : html`<section class="card"><h2>Ainda sem treinos</h2><p class="dim">Os gráficos aparecem depois do primeiro.</p><a class="btn wide" href="#treino/rotinas">Ir para Treino</a></section>`
  return html`${top('Evolução', { view: 'evolucao', tabs: TABS, sub: tab, right })}${body}`
}

// ---- resumo: uma métrica por vez, uma semana escolhida ----
function weekly() {
  const now = weekOf(today())
  const inWeek = (a, w) => a.filter((e) => weekOf(dayNum(e.d)) === w)
  return weeklySets(now - WEEKS + 1, WEEKS).map((f) => {
    const kg = inWeek(S.weights, f.week).map((e) => e.kg)
    return { ...f, kg: kg.length ? kg.reduce((a, b) => a + b) / kg.length : null, n: inWeek(S.sessions, f.week).length, cardio: inWeek(S.cardio, f.week).reduce((a, c) => a + c.min, 0) }
  })
}
const METRICS = { carga: ['Carga', (w) => w.volume, tons], series: ['Séries', (w) => w.count, int], treinos: ['Treinos', (w) => w.n, int], cardio: ['Cardio', (w) => w.cardio, (v) => int(v) + ' min'] }
const summary = () => html`<section class="card">${chips('metrica', Object.entries(METRICS).map(([k, m]) => [k, m[0]]), metric, 'O que mostrar')}
  <div id="week-head"></div>${figure('c-semanas', 'Totais por semana', true)}<p class="dim center">Toque em uma semana para ver os números.</p></section>`
function weekHead(w, i) {
  const [, get, fmt] = METRICS[metric], from = weekStart(w.week)
  paint($('#week-head'), html`<div class="hero"><span>${i === WEEKS - 1 ? 'Esta semana' : `${dm(from)} a ${dm(from + 6)}`}</span><b>${fmt(get(w))}</b></div>
    ${stats(Object.entries(METRICS).filter(([k]) => k !== metric).map(([, [l, g, f]]) => [l, f(g(w))]))}`)
}
act.metrica = (el) => { metric = el.dataset.v; render() }
act.tabela = () => {
  const rows = weekly().reverse().filter((r) => r.kg || r.n || r.cardio), now = weekOf(today()), dash = html`<span class="none">–</span>`
  sheet('Semana a semana', html`<table class="weeks"><thead><tr><th scope="col">Início</th><th scope="col">Peso</th><th scope="col">Treinos</th><th scope="col">Séries</th><th scope="col">Carga</th><th scope="col">Cardio</th></tr></thead>
  <tbody>${rows.map((r) => html`<tr class="${r.week === now ? 'now' : ''}"><th scope="row">${dm(weekStart(r.week))}</th><td>${r.kg ? kg1(r.kg) : dash}</td><td>${r.n || dash}</td><td>${r.count || dash}</td><td>${r.volume ? tons(r.volume) : dash}</td><td>${r.cardio ? int(r.cardio) + ' min' : dash}</td></tr>`)}</tbody></table>`)
}

// ---- força: lista, filtro por músculo e detalhe ----
function trained() {
  const count = new Map()
  for (const s of S.sessions) for (const id of new Set(s.items.map((i) => i.ex))) count.set(id, (count.get(id) || 0) + 1)
  return [...count].map(([id, n]) => ({ ...exercise(id), n })).sort((a, b) => b.n - a.n || a.name.localeCompare(b.name))
}
const main = (ex) => (ex.k === 't' ? ['reps', 's'] : ['rm', 'kg'])
const change = (h, k) => (h.length > 1 && h[0][k] > 0 ? (h.at(-1)[k] / h[0][k] - 1) * 100 : null)
const pct = (v) => `${v < 0 ? '−' : '+'}${int(Math.abs(v))}%`
function strength() {
  const all = trained()
  if (!all.length) return html`<section class="card"><p class="dim">Encerre um treino de musculação para acompanhar a força.</p></section>`
  const groups = [...new Set(all.map((e) => e.g))].sort((a, b) => a - b)
  if (group !== '' && !groups.includes(+group)) group = ''
  const list = all.filter((e) => group === '' || e.g === +group)
  return html`<section class="card">${chips('musculo', [['', 'Todos'], ...groups.map((g) => [String(g), GROUPS[g]])], group, 'Músculo')}
    <ul class="log">${list.map((e) => { const h = exHistory(e.id), [k, u] = main(e), d = h.length ? change(h, k) : null
      return h.length > 0 && html`<li><button data-do="detalhe" data-id="${e.id}"><span class="grow">${e.name}<small>${GROUPS[e.g]}</small></span><span class="end"><b>${round(h.at(-1)[k])} ${u}</b>${d != null && html`<small>${pct(d)}</small>`}</span></button></li>` })}</ul>
    <p class="dim">Força estimada: o peso que você levantaria uma única vez.</p></section>`
}
act.musculo = (el) => { group = el.dataset.v; render() }
act.detalhe = (el) => {
  const ex = exercise(el.dataset.id), h = exHistory(ex.id)
  const opts = ex.k === 't' ? { reps: ['Tempo', 's'] } : { rm: ['Força estimada', 'kg'], top: ['Maior carga', 'kg'], volume: ['Volume', 'kg'] }
  let k = Object.keys(opts)[0]
  const { dlg } = sheet(ex.name, html`<div id="d-head"></div>${figure('c-forca', `Evolução de ${ex.name}`, true)}`)
  const draw = () => {
    const [, u] = opts[k], best = h.reduce((a, b) => (b[k] > a[k] ? b : a)), d = change(h, k)
    paint($('#d-head', dlg), html`${Object.keys(opts).length > 1 && chips('', Object.entries(opts).map(([v, o]) => [v, o[0]]), k, 'Medida')}
      ${stats([['Último', `${round(h.at(-1)[k])} ${u}`], ['Melhor', `${round(best[k])} ${u}`], d != null && ['Desde o início', pct(d)]])}`)
    line($('#c-forca', dlg), { pts: h.map((e) => [e.day, e[k]]), x0: h[0].day, x1: h.at(-1).day, fmt: num, rest: plural(h.length, 'treino', 'treinos'), read: (i) => `${shortDate(h[i].day)}: ${round(h[i][k])} ${u}` })
  }
  dlg.addEventListener('click', (e) => { const b = e.target.closest('[data-v]'); if (b) { k = b.dataset.v; draw() } })
  draw()
}

// ---- músculos ----
function muscles() {
  const n = +span, now = weekOf(today()), data = weeklySets(now - (n === 1 ? 0 : 4), n)
  const sums = GROUPS.map((g, i) => ({ g, n: data.reduce((a, w) => a + w.byGroup[i], 0) / n })), goal = S.prefs.targetSets, max = Math.max(goal * 1.6, 10, ...sums.map((s) => s.n))
  return html`<section class="card">${chips('janela', [['1', 'Esta semana'], ['4', 'Média de 4 semanas']], span, 'Período')}
    <div class="hbars">${sums.map((s) => html`<span>${s.g}</span><div><i style="width:${s.n / max * 100}%"></i>${goal > 0 && html`<u style="left:${goal / max * 100}%"></u>`}</div><b>${round(s.n)}</b>`)}</div>
    <p class="dim">Séries por semana.${goal > 0 && ` O traço marca sua referência de ${goal}.`}</p></section>`
}
act.janela = (el) => { span = el.dataset.v; render() }

// ---- frequência ----
function calendar() {
  const t = today(), now = weekOf(t), N = 16, lift = new Set(S.sessions.map((s) => s.d)), run = new Set(S.cardio.map((c) => c.d))
  const year = iso().slice(0, 4), active = [...new Set([...lift, ...run])], n = active.filter((d) => d.startsWith(year)).length
  const recent = active.filter((d) => { const w = weekOf(dayNum(d)); return w < now && w >= now - 4 }).length / 4
  const has = new Set(active.map((d) => weekOf(dayNum(d))))
  let streak = 0
  for (let w = has.has(now) ? now : now - 1; has.has(w); w--) streak++
  return html`<section class="card"><div class="hero"><span>Sequência</span><b>${streak}<small>${streak === 1 ? 'semana' : 'semanas'}</small></b></div>
  ${stats([[`Dias em ${year}`, n], ['Média por semana', num(recent)]])}</section>
  <section class="card"><h2>Últimas ${N} semanas</h2><div class="cal" role="img" aria-label="${plural(n, 'dia', 'dias')} de treino em ${year}">${Array.from({ length: N * 7 }, (_, i) => {
    const d = weekStart(now - N + 1) + i, k = fromNum(d)
    return html`<i class="${d > t ? 'off' : lift.has(k) ? 'full' : run.has(k) ? 'half' : ''}"></i>`
  })}</div><p class="key"><i class="k-full"></i>musculação <i class="k-half"></i>só cardio</p></section>`
}

export function mountEvolucao() {
  if (!S.prefs.training) return mountPeso()
  if (!$('#c-semanas')) return
  const w = weekly(), [, get] = METRICS[metric], scale = metric === 'carga' ? 1000 : 1
  bars($('#c-semanas'), { data: w.map((e) => ({ label: dm(weekStart(e.week)), value: get(e) / scale })), fmt: num, selected: week, onSelect: (i) => { week = i; weekHead(w[i], i) } })
}
