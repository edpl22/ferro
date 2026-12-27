import { S, weightStats, setWeight, change } from './store.js'
import { html, $, act, top, stats, chips, kg1, kgIn, num, signed, parse, iso, dayNum, today, shortDate, weekday, monthName, sheet } from './ui.js'
import { MEASURES } from './library.js'
import { line } from './charts.js'
import { render, sub } from './main.js'

let range, setting, measure = null, shown = 30
const TABS = () => (S.prefs.training ? [['grafico', 'Gráfico'], ['numeros', 'Números'], ['medidas', 'Medidas'], ['registros', 'Registros']] : [['registros', 'Registros'], ['numeros', 'Números']])
export const figure = (id, label, tall) => html`<figure class="chart ${tall ? 'tall' : ''}" id="${id}"><p class="readout"></p><svg role="img" aria-label="${label}"></svg></figure>`
const bmiLabel = (b) => (b < 18.5 ? 'abaixo do peso' : b < 25 ? 'faixa normal' : b < 30 ? 'sobrepeso' : 'obesidade')

// O período escolhido na tela vale até mudar o padrão em Ajustes.
const periods = () => {
  if (setting !== S.prefs.period) range = setting = S.prefs.period
  return chips('periodo', [['30', '30 dias'], ['90', '90 dias'], ['365', '1 ano'], ['0', 'Tudo']], range, 'Período')
}
export const noWeights = () => html`<section class="card"><h2>Nenhuma pesagem ainda</h2><p class="dim">Registre a primeira ou traga o histórico do app antigo.</p><button class="btn wide" data-do="pesar">Registrar peso</button><button class="btn alt wide" data-do="importar">Importar histórico</button></section>`

export function peso() {
  const tab = sub('peso'), w = weightStats()
  const right = tab === 'medidas' ? html`<button class="link" data-do="medir">Anotar</button>` : html`<button class="link" data-do="pesar">Registrar</button>`
  const body = tab === 'medidas' ? measures()
    : !w ? noWeights()
    : { grafico: chart, numeros: numbers, registros: log }[tab](w)
  return html`${top('Peso', { view: 'peso', tabs: TABS(), sub: tab, right })}${body}`
}
function chart(w) {
  const week = w.perDay == null ? null : w.perDay * 7, there = w.missing != null && Math.abs(w.missing) < .05
  return html`<section class="card">
    <div class="hero"><span>Média de ${S.prefs.avg} dias</span><b>${kg1(w.mean)}<small>kg</small></b></div>
    ${stats([['Por semana', week == null ? '–' : signed(week) + ' kg'],
      ['Meta', S.profile.goal ? num(S.profile.goal) + ' kg' : html`<button class="link" data-do="ajuste" data-id="perfil">Definir</button>`],
      S.profile.goal && ['Previsão', there ? 'Na meta' : w.eta ? shortDate(w.lastDay + w.eta) : '–']])}
    ${week == null && html`<p class="dim">O ritmo aparece com 3 pesagens ao longo de uma semana.</p>`}
  </section><section class="card">
    ${periods()}
    ${figure('c-peso', 'Peso ao longo do tempo', true)}</section>`
}
/** Os dois gráficos dos programas originais: 'media' vem do Peso.html, 'tendencia' do app_peso.py. */
export function trend(w, kind) {
  const media = kind === 'media'
  return html`<section class="card">
    ${stats([['Último peso', kg1(w.last) + ' kg'], [`Média (${S.prefs.avg} dias)`, kg1(w.mean) + ' kg'], w.perDay != null && ['Por semana', signed(w.perDay * 7) + ' kg']])}</section>
  <section class="card">${periods()}<h2>${media ? 'Peso e média móvel' : 'Desempenho do peso e tendência'}</h2>
    ${figure(media ? 'c-peso' : 'c-tendencia', 'Peso diário e média móvel ao longo do tempo', true)}
    <p class="key">${(S.prefs.dots || !media) && html`<i class="k-dot ${media ? '' : 'joined'}"></i>Peso diário `}<i class="k-line"></i>Média móvel (${S.prefs.avg}d)</p></section>`
}
function numbers(w) {
  const d = (n) => { const v = w.delta(n); return v == null ? null : signed(v) + ' kg' }
  const many = S.weights.length > 1
  const block = (title, rows) => { const r = rows.filter((x) => x[1]); return r.length > 0 && html`<section class="card"><h2>${title}</h2><dl>${r.map(([a, b, c]) => html`<div><dt>${a}${c && html`<small>${c}</small>`}</dt><dd>${b}</dd></div>`)}</dl></section>` }
  const there = w.missing != null && Math.abs(w.missing) < .05
  return html`${!S.prefs.training && S.profile.goal && block('Meta', [['Meta', num(S.profile.goal) + ' kg'], ['Falta na média', there ? 'Na meta' : kg1(Math.abs(w.missing)) + ' kg'], ['Previsão', !there && w.eta && shortDate(w.lastDay + w.eta)]])}
  ${block('Variação da média', [['Em 7 dias', d(7)], ['Em 30 dias', d(30)], ['Em 90 dias', d(90)], [`Desde ${shortDate(w.days[0])}`, many && signed(w.last - w.first) + ' kg']])}
  ${block('Marcas', [['Última pesagem', kgIn(w.last) + ' kg', shortDate(w.lastDay)], ['Menor peso', many && kg1(w.min) + ' kg'], ['Maior peso', many && kg1(w.max) + ' kg'], ['IMC', w.bmi && num(Math.round(w.bmi * 10) / 10), w.bmi && bmiLabel(w.bmi)]])}
  ${!w.bmi && html`<section class="card"><p class="dim">Informe sua altura para ver o IMC.</p><button class="btn alt wide" data-do="ajuste" data-id="perfil">Informar altura</button></section>`}`
}
export function measures() {
  const have = MEASURES.filter(([k]) => S.measures.some((m) => m[k]))
  if (!have.length) return html`<section class="card"><h2>Medidas do corpo</h2><p class="dim">Cintura, braço, coxa ou gordura corporal. Uma vez por mês basta para ver diferença.</p><button class="btn wide" data-do="medir">Anotar medidas</button></section>`
  if (!have.some(([k]) => k === measure)) measure = have[0][0]
  const [k, , u] = have.find(([k]) => k === measure), all = S.measures.filter((m) => m[k]), last = all.at(-1)
  return html`<section class="card">${chips('qualMedida', have.map(([k, n]) => [k, n]), measure, 'Medida')}
    ${stats([['Atual', `${num(last[k])} ${u}`], all.length > 1 && [`Desde ${shortDate(dayNum(all[0].d))}`, `${signed(last[k] - all[0][k], num)} ${u}`]])}
    ${figure('c-medida', 'Medida ao longo do tempo')}
    <button class="btn alt wide" data-do="medidasAntigas">Ver registros</button></section>`
}
function log() {
  let month = ''
  const all = [...S.weights].reverse()
  return html`<section class="card"><ul class="log">${all.slice(0, shown).map((w, i) => {
    const n = dayNum(w.d), m = monthName(n), head = m !== month && html`<li class="month">${m}</li>`, prev = all[i + 1]
    month = m
    return html`${head}<li><button data-do="editarPeso" data-d="${w.d}"><span class="when">${w.d.slice(8)} <small>${weekday(n)}</small></span><span class="note">${w.note}</span><b>${kgIn(w.kg)}</b><small class="diff">${prev ? signed(w.kg - prev.kg) : ''}</small></button></li>`
  })}</ul>${all.length > shown && html`<button class="btn alt wide" data-do="maisPesos">Mostrar mais</button>`}</section>`
}
export function mountPeso() {
  const w = weightStats(), media = $('#c-peso'), fig = media || $('#c-tendencia')
  if (w && fig) {
    const days = Number(range)
    const from = days ? Math.max(w.days[0], today() - days) : w.days[0]
    let i = w.days.findIndex((d) => d >= from)
    if (i < 0) i = w.days.length - 1
    const x0 = w.days[i], last = w.lastDay
    // Como no Peso.html, sobram tantos dias à direita quanto os já vividos: o último ponto fica no centro.
    const x1 = media ? last + Math.max(6, last - x0) : last
    const reach = Math.min(x1, last + (w.eta || Infinity), last + Math.max(6, Math.round((last - x0) * .35)))
    line(fig, {
      pts: w.days.slice(i).map((d, j) => [d, w.kg[i + j]]), avg: w.days.slice(i).map((d, j) => [d, w.avg[i + j]]),
      goal: S.prefs.goalLine ? S.profile.goal : null, dots: S.prefs.dots || !media, joined: !media, x0, x1, fmt: (v) => num(v),
      proj: media && S.prefs.proj && w.perDay != null && today() - last < 21 ? [[last, w.mean], [reach, w.mean + w.perDay * (reach - last)]] : null,
      rest: S.prefs.training ? `Linha: média de ${S.prefs.avg} dias` : '', read: (j) => `${shortDate(w.days[i + j])}: ${kgIn(w.kg[i + j])} kg, média ${kg1(w.avg[i + j])}`,
    })
  }
  if (measure && $('#c-medida')) {
    const [, name, unit] = MEASURES.find(([k]) => k === measure)
    const pts = S.measures.filter((m) => m[measure]).map((m) => [dayNum(m.d), m[measure]])
    line($('#c-medida'), { pts, x0: pts[0][0], x1: pts.at(-1)[0], fmt: num, rest: `${name}: ${num(pts.at(-1)[1])} ${unit}`, read: (i) => `${shortDate(pts[i][0])}: ${num(pts[i][1])} ${unit}` })
  }
}
act.periodo = (el) => { range = el.dataset.v; render() }
act.maisPesos = () => { shown += 120; render() }
act.qualMedida = (el) => { measure = el.dataset.v; render() }
act.editarPeso = (el) => {
  const w = S.weights.find((e) => e.d === el.dataset.d)
  const { close } = sheet(shortDate(dayNum(w.d)), html`
    <label class="field">Peso (kg)<input name="kg" inputmode="decimal" value="${kgIn(w.kg)}"></label>
    <label class="field">Data<input name="d" type="date" value="${w.d}" max="${iso()}"></label>
    <label class="field">Anotação<input name="note" maxlength="200" value="${w.note}" placeholder="Depois de viagem, em jejum…"></label>
    <button type="button" class="btn danger wide" id="del">Apagar pesagem</button>`, {
    save: 'Salvar',
    onSave: (f) => {
      const kg = parse(f.kg.value), d = f.d.value
      if (kg == null || kg < 20 || kg > 400) return 'Digite um peso entre 20 e 400 kg.'
      if (!d || d > iso()) return 'Escolha uma data até hoje.'
      if (d !== w.d && S.weights.some((e) => e.d === d)) return 'Já existe uma pesagem nessa data.'
      change('Pesagem alterada', () => { S.weights = S.weights.filter((e) => e !== w); setWeight(d, kg, f.note.value.trim()) }, render)
    },
    onOpen: (dlg) => { $('#del', dlg).onclick = () => { close(); change('Pesagem apagada', () => { S.weights = S.weights.filter((e) => e.d !== w.d) }, render) } },
  })
}
function measureSheet(old) {
  const last = (k) => S.measures.findLast((m) => m[k])?.[k]
  const { close } = sheet(old ? shortDate(dayNum(old.d)) : 'Medidas', html`<p class="dim">Preencha só o que mediu.</p>
    <label class="field">Data<input name="d" type="date" value="${old?.d || iso()}" max="${iso()}"></label>
    ${MEASURES.map(([k, n, u]) => html`<label class="field">${n} (${u})<input name="${k}" inputmode="decimal" value="${old?.[k] ? num(old[k]) : ''}" placeholder="${last(k) ? num(last(k)) : ''}"></label>`)}
    ${old && html`<button type="button" class="btn danger wide" id="del">Apagar medidas do dia</button>`}`, {
    save: 'Salvar',
    onSave: (f) => {
      const d = f.d.value, m = { d }
      if (!d || d > iso()) return 'Escolha uma data até hoje.'
      for (const [k, n] of MEASURES) {
        if (!f[k].value.trim()) continue
        const v = parse(f[k].value)
        if (!v || v > (k === 'gordura' ? 75 : 300)) return `Confira o valor de ${n.toLowerCase()}.`
        m[k] = v
      }
      if (Object.keys(m).length === 1) return 'Preencha ao menos uma medida.'
      change('Medidas salvas', () => {
        const same = S.measures.find((e) => e.d === d && e !== old)
        S.measures = [...S.measures.filter((e) => e !== old && e !== same), { ...same, ...m }].sort((a, b) => (a.d < b.d ? -1 : 1))
      }, render)
    },
    onOpen: (dlg) => { if (old) $('#del', dlg).onclick = () => { close(); change('Medidas apagadas', () => { S.measures = S.measures.filter((e) => e.d !== old.d) }, render) } },
  })
}
act.medir = () => measureSheet()
act.medidasAntigas = () => {
  const s = sheet('Registros de medidas', html`<ul class="log">${[...S.measures].reverse().map((m) => html`<li><button type="button" data-m="${m.d}"><span>${shortDate(dayNum(m.d))}</span><small class="note">${MEASURES.filter(([k]) => m[k]).map(([k, n]) => `${n} ${num(m[k])}`).join(', ')}</small></button></li>`)}</ul>`)
  s.dlg.addEventListener('click', (e) => { const b = e.target.closest('[data-m]'); if (b) { s.close(); measureSheet(S.measures.find((m) => m.d === b.dataset.m)) } })
}
