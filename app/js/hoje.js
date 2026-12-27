import { S, setWeight, weightStats, nextRoutine, sessionTotals, weekOf, weekStart, change } from './store.js'
import { html, $, act, top, stats, GEAR, kgIn, num, signed, parse, iso, today, dayNum, fromNum, weekday, ago, shortDate, plural, sheet } from './ui.js'
import { rulerHtml, mountRuler } from './ruler.js'
import { spark } from './charts.js'
import { openSettings, backupLine } from './ajustes.js'
import { tons } from './treino.js'
import { render } from './main.js'

const standalone = () => navigator.standalone || matchMedia('(display-mode: standalone)').matches
const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
const CHECK = html`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12.5 10.5 17 18.5 8"/></svg>`

export function hoje() {
  const on = S.prefs.cards.filter((c) => c.on && (S.prefs.training || !TRAINING_CARDS.includes(c.id)))
  return html`${top('Hoje', { right: html`<button class="icon" data-do="ajustes" aria-label="Ajustes">${GEAR}</button>` })}
  ${isIOS && !standalone() && html`<section class="card"><h2>Instale antes de começar</h2><p class="dim">No Safari, toque em Compartilhar e em Adicionar à Tela de Início. O que for registrado aqui não passa para o app instalado.</p></section>`}
  ${on.map((c) => CARDS[c.id]())}
  ${!on.length && html`<section class="card"><p class="dim">Você escondeu todos os cartões.</p><button class="btn alt wide" data-do="ajuste" data-id="hoje">Escolher cartões</button></section>`}
  ${backupLine()}`
}
const week = (days, t, note, href) => html`<a class="card" href="${href}"><header><h2>Esta semana</h2><span class="dim">${note}</span></header>
  <div class="days">${days.map((e) => html`<div class="${e.d === t ? 'now' : ''}"><span>${weekday(e.d)[0].toUpperCase()}</span><i class="${e.lift ? 'full' : e.run ? 'half' : ''}">${e.lift || e.run ? CHECK : fromNum(e.d).slice(8).replace(/^0/, '')}</i></div>`)}</div></a>`
export const TRAINING_CARDS = ['treino', 'ultimo']
const CARDS = {
  peso() {
    const w = weightStats(), last = S.weights.at(-1), prev = S.weights.at(-2), done = w?.lastDay === today()
    const diff = prev && signed(last.kg - prev.kg)
    return html`<section class="card">
      ${w ? html`<a class="weight" href="#peso/grafico"><div><span>${done ? 'Peso de hoje' : `Peso, ${ago(w.lastDay)}`}</span><b>${kgIn(w.last)}<small>kg</small></b>${prev && html`<em>${diff === '0,0' ? 'Igual a' : `${diff} kg desde`} ${shortDate(dayNum(prev.d))}</em>`}</div>${S.prefs.spark && html`<svg id="spark" aria-hidden="true"></svg>`}</a>`
        : html`<h2>Comece pelo peso</h2><p class="dim">Leva cinco segundos por dia.</p>`}
      <button class="btn wide ${done ? 'alt' : ''}" data-do="pesar">${done ? 'Corrigir peso de hoje' : 'Registrar peso'}</button></section>`
  },
  treino() {
    const next = nextRoutine()
    return html`<section class="card">
      ${S.active ? html`<h2>${S.active.name}</h2><p class="dim">Treino em andamento</p><a class="btn wide" href="#treino">Continuar</a>`
        : next ? html`<h2>${next.name}</h2><p class="dim">Próximo treino, ${plural(next.items.length, 'exercício', 'exercícios')}</p><button class="btn wide" data-do="comecar" data-id="${next.id}">Começar</button>`
        : html`<h2>Monte seu treino</h2><p class="dim">Escolha uma divisão pronta ou crie a sua.</p><a class="btn wide alt" href="#treino/rotinas">Escolher</a>`}</section>`
  },
  semana() {
    const t = today(), first = weekStart(weekOf(t)), goal = S.prefs.weekGoal
    const days = Array.from({ length: 7 }, (_, i) => {
      const d = first + i, k = fromNum(d)
      return { d, lift: S.sessions.some((s) => s.d === k), run: S.cardio.some((c) => c.d === k) }
    })
    if (!S.prefs.training) {
      const has = new Set(S.weights.map((w) => w.d)), k = days.filter((e) => has.has(fromNum(e.d))).length
      return week(days.map((e) => ({ d: e.d, lift: has.has(fromNum(e.d)) })), t, k ? plural(k, 'pesagem', 'pesagens') : 'Nenhuma pesagem ainda', '#peso/registros')
    }
    const n = days.filter((d) => d.lift || d.run).length
    return week(days, t, goal ? (n >= goal ? `Meta cumprida, ${n} de ${goal}` : `${n} de ${goal} dias`) : n ? plural(n, 'dia de treino', 'dias de treino') : 'Nenhum treino ainda', '#evolucao/frequencia')
  },
  meta() {
    const w = weightStats(), goal = S.profile.goal
    if (!goal || !w) return html`<section class="card"><h2>Meta de peso</h2><p class="dim">${goal ? 'Registre o primeiro peso para acompanhar.' : 'Defina aonde quer chegar.'}</p>${!goal && html`<button class="btn alt wide" data-do="ajuste" data-id="perfil">Definir meta</button>`}</section>`
    const there = Math.abs(w.missing) < .05, all = goal - w.first, done = there ? 1 : all ? Math.max(0, Math.min(1, (w.mean - w.first) / all)) : 0
    return html`<a class="card" href="#peso/grafico"><header><h2>Meta de ${num(goal)} kg</h2><span class="dim">${Math.round(done * 100)}%</span></header><div class="meter thick"><i style="width:${done * 100}%"></i></div><p class="dim">${there ? 'Você está na meta.' : `Faltam ${num(Math.round(Math.abs(w.missing) * 10) / 10)} kg na média.`}</p></a>`
  },
  ultimo() {
    const s = S.sessions.at(-1)
    if (!s) return html`<section class="card"><h2>Último treino</h2><p class="dim">Aparece aqui quando você encerrar o primeiro.</p></section>`
    const t = sessionTotals(s)
    return html`<button class="card act" data-do="sessao" data-id="${s.id}"><span class="dim">Último treino, ${ago(dayNum(s.d))}</span><h2>${s.name}</h2>${stats([['Séries', t.sets], ['Carga', tons(t.volume)], t.min > 0 && ['Tempo', t.min + ' min']])}</button>`
  },
}
export function mountHoje() {
  const w = weightStats()
  if (w && $('#spark')) spark($('#spark'), w.avg.filter((_, i) => w.days[i] > w.lastDay - 45))
}

act.ajustes = () => openSettings()
// ---- registrar peso: régua de balança ----
act.pesar = () => {
  const cur = S.weights.find((e) => e.d === iso()) || S.weights.at(-1)
  sheet('Peso', html`<label class="reading"><input name="kg" id="kg" inputmode="decimal" autocomplete="off" enterkeyhint="done" aria-label="Peso em quilos"><span>kg</span></label>${rulerHtml()}
    <p class="dim center">Arraste a régua ou toque no número para digitar.</p>
    <label class="field">Data<input type="date" name="d" value="${iso()}" max="${iso()}"></label><button class="btn wide">Salvar</button>`, {
    save: 'Salvar',
    onOpen: (dlg) => {
      const input = $('#kg', dlg), go = mountRuler(dlg, input, cur ? cur.kg : 70)
      input.addEventListener('input', () => { const v = parse(input.value); if (v >= 30) go(v) })
      $('[name=d]', dlg).addEventListener('change', (e) => { const old = S.weights.find((w) => w.d === e.target.value); if (old) { input.value = kgIn(old.kg); go(old.kg) } })
    },
    onSave: (f) => {
      const v = parse(f.kg.value), d = f.d.value
      if (v == null || v < 20 || v > 400) return 'Digite um peso entre 20 e 400 kg.'
      if (!d || d > iso()) return 'Escolha uma data até hoje.'
      const kg = Math.round(v * 100) / 100, prev = S.weights.findLast((w) => w.d < d)
      change(`${kgIn(kg)} kg registrado${prev ? ` (${signed(kg - prev.kg)})` : ''}`, () => setWeight(d, kg), render)
    },
  })
}
