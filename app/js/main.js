import { loadCore } from './core.js'
import { load, S, nextRoutine } from './store.js'
import { html, paint, $, $$, toast, act, menu } from './ui.js'
import { hoje, mountHoje } from './hoje.js'
import { peso, mountPeso } from './peso.js'
import { treino, mountTreino, tick, awake } from './treino.js'
import { evolucao, mountEvolucao } from './evolucao.js'

const VIEWS = { hoje: [hoje, mountHoje], peso: [peso, mountPeso], treino: [treino, mountTreino], evolucao: [evolucao, mountEvolucao] }
// Com a seção de treino ligada, Evolução mostra os treinos e os gráficos de peso ficam em Peso.
const WITH = { hoje: [''], peso: ['grafico', 'numeros', 'medidas', 'registros'], treino: ['rotinas', 'historico'], evolucao: ['resumo', 'forca', 'musculos', 'frequencia'] }
const WITHOUT = { hoje: [''], peso: ['registros', 'numeros'], evolucao: ['media', 'tendencia', 'medidas'] }
const MOVED = { 'peso/grafico': 'evolucao/media', 'peso/medidas': 'evolucao/medidas' }
const subs = () => (S.prefs.training ? WITH : WITHOUT)
const chosen = {}, scroll = {}
let current
/** Aba escolhida em cada seção; fica lembrada ao sair e voltar. */
export const sub = (name) => (subs()[name].includes(chosen[name]) ? chosen[name] : subs()[name][0])
function read(hash) {
  const path = hash.replace('#', ''), [name, tab] = ((!S.prefs.training && MOVED[path]) || path).split('/')
  return Object.hasOwn(subs(), name) ? [name, subs()[name].includes(tab) ? tab : null] : ['hoje', null]
}

/** Aplica cor, tema e tamanho, e guarda uma cópia que boot.js lê antes da primeira pintura. */
function look({ theme, accent, size, dense, training }) {
  const p = { theme, accent, size, dense, training }
  window.aparencia(p)
  try { localStorage.setItem('ferro-aparencia', JSON.stringify(p)) } catch { /* só atrasa a cor na abertura */ }
}

export function render() {
  look(S.prefs)
  const [name, tab] = read(location.hash)
  if (tab) chosen[name] = tab
  const key = name + '/' + sub(name), changed = key !== current, y = scrollY
  current = key
  const view = $('#view')
  paint(view, VIEWS[name][0]())
  VIEWS[name][1]?.(view)
  for (const a of $$('#tabs a')) a.hash === '#' + name ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')
  document.body.classList.toggle('training', !!S.active)
  scrollTo(0, changed ? scroll[key] || 0 : y)
}
// Sem entradas no histórico: o gesto de voltar do iOS não fica pulando entre abas.
export function go(hash) {
  const [name, tab] = read(hash)
  if (current === name + '/' + (tab || sub(name))) return scrollTo({ top: 0, behavior: 'smooth' })
  scroll[current] = scrollY
  history.replaceState(null, '', '#' + name + (tab ? '/' + tab : ''))
  render()
}
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href^="#"]')
  if (a) { e.preventDefault(); go(a.hash) }
})
addEventListener('hashchange', render)
act.mais = () => {
  if (!S.prefs.training) return act.pesar()
  const next = nextRoutine()
  menu('Registrar', [
    ['pesar', 'Peso'],
    S.active ? ['continuar', 'Continuar treino', S.active.name] : ['comecar', next ? 'Treino' : 'Treino livre', next?.name, next?.id],
    ['cardio', 'Cardio'], ['medir', 'Medidas do corpo'],
  ])
}
act.continuar = () => go('#treino')

let day = new Date().toDateString()
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return
  awake(); tick()
  // App reaberto no dia seguinte: a tela Hoje precisa virar a data.
  if (day !== new Date().toDateString()) { day = new Date().toDateString(); render() }
})

function offline() {
  if (!('serviceWorker' in navigator)) return
  const local = ['localhost', '127.0.0.1'].includes(location.hostname) && !new URLSearchParams(location.search).has('sw')
  if (local) return
  let asked = false
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (asked) location.reload() })
  navigator.serviceWorker.register('sw.js').then((reg) => {
    const offer = (w) => { if (w && navigator.serviceWorker.controller) toast('Nova versão disponível', 'Atualizar', () => { asked = true; w.postMessage('atualizar') }) }
    offer(reg.waiting)
    reg.addEventListener('updatefound', () => { const w = reg.installing; w.addEventListener('statechange', () => { if (w.state === 'installed') offer(w) }) })
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => {}) })
  }).catch(console.error)
}

try {
  await Promise.all([loadCore(), load()])
  if (!location.hash) history.replaceState(null, '', '#' + S.prefs.start)
  render()
  setInterval(tick, 250)
  if (S.active) awake()
  offline()
} catch (e) {
  console.error(e)
  paint($('#view'), html`<section class="card"><h1>Não abriu</h1><p>Seus registros não foram alterados. Feche o app e abra de novo. Se estiver em aba privada, o Safari não permite guardar dados.</p><p class="dim">${e?.message || e}</p></section>`)
}
