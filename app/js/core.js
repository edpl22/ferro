// Ponte para o núcleo em Rust (app/core.wasm). Entram e saem apenas vetores de f64.
let x

export async function loadCore() {
  const bytes = await (await fetch('core.wasm')).arrayBuffer()
  x = (await WebAssembly.instantiate(bytes, {})).instance.exports
}

// Copia os vetores para a memória do WASM, chama fn com os ponteiros e libera tudo no fim.
function withBuffers(arrays, fn) {
  const held = arrays.map((a) => {
    const len = Math.max(1, a.length)
    const ptr = x.alloc(len)
    new Float64Array(x.memory.buffer, ptr, a.length).set(a)
    return [ptr, len]
  })
  try { return fn(...held.map((h) => h[0])) } finally { for (const [p, l] of held) x.dealloc(p, l) }
}
const read = (ptr, len) => Array.from(new Float64Array(x.memory.buffer, ptr, len))
const orNull = (n) => (Number.isNaN(n) ? null : n)

export const average = (days, kg, window) =>
  withBuffers([days, kg, new Float64Array(days.length)], (d, v, o) => (x.w_average(d, v, days.length, window, o), read(o, days.length)))

/** kg por dia, ou null se faltam dados */
export const slope = (days, kg, window = 28) =>
  withBuffers([days, kg], (d, v) => orNull(x.w_slope(d, v, days.length, window)))

export const daysToGoal = (now, goal, perDay) => orNull(x.w_days_to_goal(now, goal, perDay))
export const oneRepMax = (load, reps) => x.w_one_rep_max(load, reps)

/** sets: vetor plano [dia, exercício, grupo, carga, reps, ...] */
export const history = (sets, exercise) =>
  withBuffers([sets, new Float64Array(sets.length)], (s, o) => {
    const n = x.w_history(s, sets.length / 5, exercise, o)
    const flat = read(o, n * 5)
    return Array.from({ length: n }, (_, i) => {
      const [day, rm, top, volume, reps] = flat.slice(i * 5, i * 5 + 5)
      return { day, rm, top, volume, reps }
    })
  })

export const weekly = (sets, firstWeek, weeks, groups, shift) =>
  withBuffers([sets, new Float64Array(weeks * (2 + groups))], (s, o) => {
    x.w_weekly(s, sets.length / 5, firstWeek, weeks, groups, shift, o)
    const flat = read(o, weeks * (2 + groups))
    return Array.from({ length: weeks }, (_, i) => {
      const [count, volume, ...byGroup] = flat.slice(i * (2 + groups), (i + 1) * (2 + groups))
      return { week: firstWeek + i, count, volume, byGroup }
    })
  })

export const plates = (target, bar, sizes) =>
  withBuffers([sizes, new Float64Array(sizes.length)], (s, o) => {
    const total = x.w_plates(target, bar, s, sizes.length, o)
    return { total, counts: read(o, sizes.length) }
  })
