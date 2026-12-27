// Estado do app: um único documento em IndexedDB. Nada sai do aparelho.
import * as core from './core.js'
import { LIBRARY, GROUPS, MEASURES } from './library.js'
import { dayNum, iso, toast } from './ui.js'

/** Preferências: o primeiro valor de cada lista é o padrão. */
export const OPTIONS = {
  training: [false, true], theme: ['auto', 'light', 'dark'], accent: ['laranja', 'vermelho', 'rosa', 'roxo', 'azul', 'verde', 'grafite'],
  size: ['normal', 'pequeno', 'grande', 'maior'], dense: [false, true], start: ['hoje', 'peso', 'treino', 'evolucao'],
  sunday: [false, true], weekGoal: [0, 1, 2, 3, 4, 5, 6, 7], spark: [true, false],
  period: ['90', '30', '365', '0'], avg: [7, 14, 30], dots: [true, false], goalLine: [true, false], proj: [true, false],
  targetSets: [10, 0, 12, 15, 20], sound: [true, false], awake: [true, false], advance: [true, false], prefill: [true, false], records: [true, false],
}
const CARDS = [['peso', true], ['treino', true], ['semana', true], ['meta', false], ['ultimo', false]]
/** Mantém só valores conhecidos; o que faltar volta ao padrão. */
export function cleanPrefs(p = {}) {
  const out = Object.fromEntries(Object.entries(OPTIONS).map(([k, v]) => [k, v.includes(p[k]) ? p[k] : v[0]]))
  const saved = (Array.isArray(p.cards) ? p.cards : []).filter((c, i, a) => CARDS.some(([id]) => id === c?.id) && a.findIndex((x) => x?.id === c.id) === i)
  out.cards = [...saved.map((c) => ({ id: c.id, on: !!c.on })), ...CARDS.filter(([id]) => !saved.some((c) => c.id === id)).map(([id, on]) => ({ id, on }))]
  return out
}
const blank = () => ({
  v: 1,
  profile: { height: null, goal: null, rest: 90, bar: 20, plates: [20, 15, 10, 5, 2.5, 1.25] },
  prefs: cleanPrefs(),
  weights: [], routines: [], custom: [], sessions: [], active: null, cardio: [], measures: [],
  lastBackup: null,
})
export let S = blank()
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7)

// ---- persistência ----
let db, queue = Promise.resolve()
const req = (r) => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error) })
export async function load() {
  const open = indexedDB.open('ferro', 1)
  open.onupgradeneeded = () => open.result.createObjectStore('doc')
  db = await req(open)
  const saved = await req(db.transaction('doc').objectStore('doc').get('state'))
  if (saved) S = normalize(saved)
  navigator.storage?.persist?.().catch(() => {})
}
export function save() {
  const copy = structuredClone(S)
  queue = queue.then(async () => {
    const tx = db.transaction('doc', 'readwrite')
    tx.objectStore('doc').put(copy, 'state')
    await new Promise((ok, no) => { tx.oncomplete = ok; tx.onabort = tx.onerror = () => no(tx.error) })
  }).catch((e) => { console.error(e); toast('Não consegui salvar. Verifique o espaço livre do iPhone.') })
  return queue
}
/** Altera, salva e oferece desfazer. */
export function change(msg, fn, rerender) {
  const before = structuredClone(S)
  fn(); save(); rerender()
  toast(msg, 'Desfazer', () => { S = before; save(); rerender() })
}
export const replaceAll = (next) => { S = next }
export const reset = () => { S = blank() }

// ---- leitura segura de backup: ignora o que não tiver o formato esperado ----
const DATE = /^\d{4}-\d{2}-\d{2}$/
const okDate = (d) => typeof d === 'string' && DATE.test(d) && iso(new Date(d + 'T12:00')) === d
const pos = (n, max = 1e4) => (typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= max ? n : null)
const list = (a) => (Array.isArray(a) ? a.filter((x) => x && typeof x === 'object') : [])
const text = (s, max = 80) => String(s ?? '').slice(0, max)
const byDate = (a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0)

function cleanSession(s) {
  return { id: text(s.id) || uid(), d: s.d, start: pos(s.start, 1e14) ?? 0, end: pos(s.end, 1e14), rid: s.rid ? text(s.rid) : null, name: text(s.name), note: text(s.note, 500),
    items: list(s.items).map((i) => ({ ex: text(i.ex), reps: pos(i.reps), sets: list(i.sets).map((t) => ({ kg: pos(t.kg), reps: pos(t.reps), done: !!t.done })) })) }
}
export function normalize(o) {
  const b = blank(), p = o.profile || {}
  const sizes = Array.isArray(p.plates) ? p.plates.filter((n) => pos(n, 50)) : []
  return {
    v: 1,
    profile: { height: pos(p.height, 260) || null, goal: pos(p.goal, 400) || null, rest: pos(p.rest, 900) ?? 90, bar: pos(p.bar, 60) ?? 20, plates: sizes.length ? sizes : b.profile.plates },
    prefs: cleanPrefs(o.prefs || {}),
    weights: list(o.weights).filter((w) => okDate(w.d) && pos(w.kg, 500)).map((w) => ({ d: w.d, kg: w.kg, note: text(w.note, 200) })).sort(byDate),
    routines: list(o.routines).map((r) => ({ id: text(r.id) || uid(), name: text(r.name), items: list(r.items).map((i) => ({ ex: text(i.ex), sets: pos(i.sets, 20) || 3, reps: pos(i.reps) || 10 })) })),
    custom: list(o.custom).filter((c) => c.id && c.name).map((c) => ({ id: text(c.id), name: text(c.name), g: GROUPS[c.g] ? c.g : 0, k: ['c', 't'].includes(c.k) ? c.k : '' })),
    sessions: list(o.sessions).filter((s) => okDate(s.d)).map(cleanSession).sort((a, b) => byDate(a, b) || a.start - b.start),
    active: o.active && okDate(o.active.d) ? cleanSession(o.active) : null,
    cardio: list(o.cardio).filter((c) => okDate(c.d) && pos(c.min)).map((c) => ({ id: text(c.id) || uid(), d: c.d, type: text(c.type), min: c.min, km: pos(c.km) || null })).sort(byDate),
    measures: list(o.measures).filter((m) => okDate(m.d)).map((m) => Object.fromEntries([['d', m.d], ...MEASURES.filter(([k]) => pos(m[k], 400)).map(([k]) => [k, m[k]])])).sort(byDate),
    lastBackup: okDate(o.lastBackup) ? o.lastBackup : null,
  }
}

// ---- importação ----
/** Entende o backup deste app, o localStorage do Peso.html e o CSV do app_peso.py. */
export function readImport(raw) {
  const s = raw.replace(/^\uFEFF/, '').trim()
  if (/^[[{]/.test(s)) {
    const o = JSON.parse(s)
    if (!Array.isArray(o)) {
      if (!Array.isArray(o.weights) || !Array.isArray(o.sessions)) throw new Error('formato')
      return { full: normalize(o) }
    }
    const year = new Date().getFullYear()
    return { weights: o.flatMap((e) => {
      const m = /^(\d{1,2})\/(\d{1,2})$/.exec(e?.date)
      return m ? entry(`${e.year || year}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`, Number(e.weight)) : []
    }) }
  }
  return { weights: s.split(/\r?\n/).flatMap((line) => {
    const y = /^"?(\d{4}-\d{2}-\d{2})[^,;\t]*"?[,;\t]\s*"?(\d+(?:[.,]\d+)?)/.exec(line)
    const b = /^"?(\d{2})\/(\d{2})\/(\d{4})[^,;\t]*"?[,;\t]\s*"?(\d+(?:[.,]\d+)?)/.exec(line)
    return y ? entry(y[1], Number(y[2].replace(',', '.'))) : b ? entry(`${b[3]}-${b[2]}-${b[1]}`, Number(b[4].replace(',', '.'))) : []
  }) }
}
const entry = (d, kg) => (okDate(d) && kg >= 20 && kg <= 400 ? [{ d, kg: Math.round(kg * 100) / 100, note: '' }] : [])
/** Junta pesagens sem trocar as que já existem no app. Devolve quantas entraram. */
export function mergeWeights(rows) {
  const have = new Set(S.weights.map((w) => w.d))
  const fresh = new Map(rows.filter((r) => !have.has(r.d)).map((r) => [r.d, r]))
  S.weights = [...S.weights, ...fresh.values()].sort(byDate)
  return fresh.size
}

// ---- peso ----
export function setWeight(d, kg, note) {
  const w = S.weights.find((e) => e.d === d)
  if (w) { w.kg = kg; if (note !== undefined) w.note = note } else { S.weights.push({ d, kg, note: note || '' }); S.weights.sort(byDate) }
}
/** Resumo de tudo que as telas mostram sobre peso, ou null sem pesagens. */
export function weightStats() {
  const n = S.weights.length
  if (!n) return null
  const days = S.weights.map((w) => dayNum(w.d)), kg = S.weights.map((w) => w.kg)
  const avg = core.average(days, kg, S.prefs.avg), perDay = core.slope(days, kg)
  const last = kg[n - 1], mean = avg[n - 1], { goal, height } = S.profile
  // diferença da média de 7 dias contra a de N dias atrás
  const delta = (back) => {
    const i = days.findLastIndex((d) => d <= days[n - 1] - back)
    return i < 0 || days[n - 1] - back - days[i] > back / 2 ? null : mean - avg[i]
  }
  return { days, kg, avg, perDay, last, mean, delta, lastDay: days[n - 1], first: kg[0],
    min: Math.min(...kg), max: Math.max(...kg),
    missing: goal ? goal - mean : null,
    eta: goal && perDay != null ? core.daysToGoal(mean, goal, perDay) : null,
    bmi: height ? last / (height / 100) ** 2 : null }
}

// ---- semana ----
const shift = () => Number(S.prefs.sunday)
export const weekOf = (d) => Math.floor((d + 3 + shift()) / 7)
export const weekStart = (w) => w * 7 - 3 - shift()
export const weeklySets = (first, weeks) => core.weekly(flatSets(), first, weeks, GROUPS.length, shift())

// ---- treino ----
export const exercises = () => [...LIBRARY, ...S.custom]
export const exercise = (id) => LIBRARY.find((e) => e.id === id) || S.custom.find((e) => e.id === id) || { id, name: id, g: 0, k: '' }
const bodyAt = (d) => (S.weights.findLast((w) => w.d <= d) || S.weights[0])?.kg || 0
/** Carga efetiva: soma o peso do corpo na barra fixa, paralelas etc. */
export const effective = (ex, kg, d) => (ex.k === 't' ? 0 : ex.k === 'c' ? bodyAt(d) + (kg || 0) : kg || 0)
let index = new Map()
/** Séries concluídas no formato do núcleo Rust. */
export function flatSets(sessions = S.sessions) {
  index = new Map()
  const out = []
  for (const s of sessions) for (const it of s.items) {
    const ex = exercise(it.ex)
    if (!index.has(it.ex)) index.set(it.ex, index.size)
    for (const t of it.sets) if (t.done && t.reps) out.push(dayNum(s.d), index.get(it.ex), ex.g, effective(ex, t.kg, s.d), t.reps)
  }
  return out
}
export function exHistory(id, sessions) {
  const flat = flatSets(sessions)
  return index.has(id) ? core.history(flat, index.get(id)) : []
}
export const lastSets = (id) => {
  const s = S.sessions.findLast((s) => s.items.some((i) => i.ex === id && i.sets.some((t) => t.done)))
  return s ? { d: s.d, sets: s.items.filter((i) => i.ex === id).flatMap((i) => i.sets.filter((t) => t.done)) } : null
}
export const sessionTotals = (s) => {
  let sets = 0, volume = 0
  for (const i of s.items) { const ex = exercise(i.ex); for (const t of i.sets) if (t.done) { sets++; volume += effective(ex, t.kg, s.d) * (t.reps || 0) } }
  return { sets, volume, min: s.end ? Math.round((s.end - s.start) / 6e4) : 0 }
}
export function nextRoutine() {
  if (!S.routines.length) return null
  const last = S.sessions.findLast((s) => S.routines.some((r) => r.id === s.rid))
  return S.routines[last ? (S.routines.findIndex((r) => r.id === last.rid) + 1) % S.routines.length : 0]
}
/** Recordes da sessão contra tudo que veio antes. A primeira vez de um exercício não conta. */
export function records(s) {
  const before = S.sessions.filter((o) => o.id !== s.id && (o.d < s.d || (o.d === s.d && o.start < s.start)))
  return [...new Set(s.items.map((i) => i.ex))].flatMap((id) => {
    const now = exHistory(id, [s])[0], old = exHistory(id, before), ex = exercise(id)
    if (!now || !old.length) return []
    const best = (k) => Math.max(...old.map((h) => h[k]))
    if (ex.k === 't') return now.reps > best('reps') ? [{ ex, kind: 'tempo', value: now.reps }] : []
    // No peso corporal, a oscilação normal da balança não é recorde.
    if (now.top > best('top') + (ex.k === 'c' ? 2 : 1e-9)) return [{ ex, kind: 'carga', value: now.top }]
    return now.rm > best('rm') + (ex.k === 'c' ? 3 : .05) ? [{ ex, kind: 'força', value: now.rm }] : []
  })
}
