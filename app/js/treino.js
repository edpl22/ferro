import { S, save, change, uid, exercise, exercises, lastSets, nextRoutine, sessionTotals, records, effective, exHistory } from './store.js'
import * as core from './core.js'
import { html, paint, $, $$, act, top, stats, num, int, parse, iso, today, dayNum, shortDate, longDate, ago, clock, plural, sheet, toast } from './ui.js'
import { GROUPS, PRESETS, CARDIO } from './library.js'
import { render, sub, go } from './main.js'

let shown = 10, cur = 0
const unit = (ex) => (ex.k === 't' ? 's' : ex.k === 'c' ? '+kg' : 'kg')
const setText = (ex, t) => ex.k === 't' ? `${t.reps} s` : ex.k === 'c' && !t.kg ? `${t.reps}` : `${num(t.kg || 0)}×${t.reps}`
export const tons = (kg) => (kg >= 1000 ? num(Math.round(kg / 100) / 10) + ' t' : int(kg) + ' kg')

const TABS = [['rotinas', 'Rotinas'], ['historico', 'Histórico']]
export function treino() {
  if (S.active) return workout()
  const tab = sub('treino')
  return html`${top('Treino', { view: 'treino', tabs: TABS, sub: tab, right: tab === 'rotinas' ? html`<button class="link" data-do="rotina">Criar</button>` : html`<button class="link" data-do="cardio">Cardio</button>` })}${tab === 'rotinas' ? routines() : feed()}`
}
function routines() {
  const next = nextRoutine()
  if (!next) return html`${PRESETS.map((p, i) => html`<section class="card"><h2>${p.name}</h2><p class="dim">${p.note}</p><button class="btn alt wide" data-do="usarModelo" data-i="${i}">Usar esta divisão</button></section>`)}
    <section class="card"><button class="btn alt wide" data-do="comecar">Treino livre, sem rotina</button></section>`
  return html`${S.routines.map((r) => {
    const last = S.sessions.findLast((s) => s.rid === r.id)
    return html`<section class="card routine"><button class="what" data-do="rotina" data-id="${r.id}"><h2>${r.name}</h2><span class="dim">${plural(r.items.length, 'exercício', 'exercícios')}${last && `, ${ago(dayNum(last.d))}`}</span></button><button class="btn ${r === next ? '' : 'alt'}" data-do="comecar" data-id="${r.id}">Começar</button></section>`
  })}<section class="card"><button class="btn alt wide" data-do="comecar">Treino livre, sem rotina</button></section>`
}
function feed() {
  const all = [...S.sessions.map((s) => ({ d: s.d, s })), ...S.cardio.map((c) => ({ d: c.d, c }))].sort((a, b) => (a.d < b.d ? 1 : a.d > b.d ? -1 : 0))
  if (!all.length) return html`<section class="card"><h2>Nada por aqui ainda</h2><p class="dim">Cada treino encerrado aparece nesta lista.</p></section>`
  return html`${all.slice(0, shown).map(({ d, s, c }) => {
    if (c) return html`<button class="card act" data-do="cardio" data-id="${c.id}"><span class="dim">${longDate(dayNum(d))}</span><h2>${c.type}</h2>${stats([['Tempo', num(c.min) + ' min'], c.km && ['Distância', num(c.km) + ' km'], c.km && ['Ritmo', clock(c.min * 60 / c.km) + ' /km']])}</button>`
    const t = sessionTotals(s), rec = records(s)
    return html`<button class="card act" data-do="sessao" data-id="${s.id}"><span class="dim">${longDate(dayNum(d))}</span><h2>${s.name}</h2>${stats([['Séries', t.sets], ['Carga', tons(t.volume)], t.min > 0 && ['Tempo', t.min + ' min']])}${rec.length > 0 && html`<span class="badge">${rec.length === 1 ? `Recorde em ${rec[0].ex.name}` : `${rec.length} recordes`}</span>`}</button>`
  })}${all.length > shown && html`<section class="card"><button class="btn alt wide" data-do="maisTreinos">Mostrar mais</button></section>`}`
}
act.maisTreinos = () => { shown += 20; render() }
act.usarModelo = (el) => change('Rotinas criadas', () => { S.routines = PRESETS[el.dataset.i].routines.map((r) => ({ id: uid(), ...structuredClone(r) })) }, render)

// ---- treino em andamento ----
const newSets = (id, count, reps) => {
  const prev = lastSets(id)?.sets || []
  return Array.from({ length: count || prev.length || 3 }, (_, i) => {
    const p = S.prefs.prefill ? prev[Math.min(i, prev.length - 1)] : null
    return { kg: p?.kg ?? null, reps: p?.reps ?? reps ?? null, done: false }
  })
}
act.comecar = (el) => {
  const r = S.routines.find((r) => r.id === el.dataset.id)
  const start = () => {
    S.active = { id: uid(), d: iso(), start: Date.now(), end: null, rid: r?.id || null, name: r?.name || 'Treino livre', note: '', items: (r?.items || []).map((i) => ({ ex: i.ex, reps: i.reps, sets: newSets(i.ex, i.sets, i.reps) })) }
    cur = 0; save(); go('#treino'); render(); scrollTo(0, 0); awake()
    if (!r) addExercise()
  }
  if (S.active) { go('#treino'); toast('Já existe um treino em andamento.') }
  else start()
}
const finished = (it) => it.sets.length > 0 && it.sets.every((t) => t.done)
const names = (it) => exercise(it.ex).name
/** Um exercício por vez; as abas do topo escolhem qual. */
function workout() {
  const a = S.active, sets = a.items.flatMap((i) => i.sets), done = sets.filter((t) => t.done).length
  cur = Math.max(0, Math.min(cur, a.items.length - 1))
  return html`<div class="top live"><div class="bar"><div><h1>${a.name}</h1><span class="dim"><b data-elapsed>${clock((Date.now() - a.start) / 1000)}</b>, ${done} de ${plural(sets.length, 'série', 'séries')}</span></div><button class="btn small" data-do="encerrar">Encerrar</button></div>
    <div class="meter"><i style="width:${sets.length ? done / sets.length * 100 : 0}%"></i></div>
    <div class="tabs scrolls" id="ex-tabs">${a.items.map((it, i) => html`<button type="button" data-do="verEx" data-i="${i}" ${i === cur ? html`aria-current="true"` : ''} class="${finished(it) ? 'ok' : ''}">${names(it)}</button>`)}<button type="button" data-do="maisExercicio" class="plus">+ Exercício</button></div></div>
  ${a.items.length ? panel(a.items[cur], cur) : html`<section class="card"><h2>Treino vazio</h2><p class="dim">Adicione o primeiro exercício.</p><button class="btn wide" data-do="maisExercicio">Adicionar exercício</button></section>`}
  <section class="card"><button class="link danger" data-do="descartar">Descartar treino</button></section>`
}
function panel(it, i) {
  const ex = exercise(it.ex), last = lastSets(it.ex)
  return html`<section class="card"><header><h2>${ex.name}</h2><button class="link" data-do="opcoes" data-i="${i}" aria-label="Opções de ${ex.name}">Opções</button></header>
    <p class="dim last">${last ? `Última vez: ${last.sets.map((t) => setText(ex, t)).join('  ')}` : 'Primeira vez neste exercício'}</p>
    <div class="sets"><span></span><span>${ex.k === 't' ? '' : unit(ex)}</span><span></span><span>${ex.k === 't' ? 'segundos' : 'repetições'}</span><span></span></div>
    ${it.sets.map((t, j) => html`<div class="sets row ${t.done ? 'done' : ''}" data-i="${i}" data-j="${j}">
      <span class="n">${j + 1}</span>
      ${ex.k === 't' ? html`<span></span><span></span>` : html`<input inputmode="decimal" data-do="serie" data-k="kg" value="${t.kg == null ? '' : num(t.kg)}" placeholder="${ex.k === 'c' ? '0' : '–'}" aria-label="Carga da série ${j + 1}"><span class="x">×</span>`}
      <input inputmode="numeric" data-do="serie" data-k="reps" value="${t.reps ?? ''}" placeholder="–" aria-label="${ex.k === 't' ? 'Segundos' : 'Repetições'} da série ${j + 1}">
      <button class="check" data-do="feita" aria-pressed="${String(t.done)}" aria-label="Série ${j + 1} feita"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5 10 17.5 19.5 7"/></svg></button></div>`)}
    <div class="under"><button class="link" data-do="maisSerie" data-i="${i}">Mais uma série</button>${it.sets.length > 1 && html`<button class="link" data-do="menosSerie" data-i="${i}">Tirar a última</button>`}</div></section>`
}
export function mountTreino() {
  const box = $('#ex-tabs'), on = box && $('[aria-current]', box)
  if (on) box.scrollLeft = on.offsetLeft - (box.clientWidth - on.offsetWidth) / 2
}
act.verEx = (el) => { cur = +el.dataset.i; render(); scrollTo(0, 0) }
const where = (el) => { const r = el.closest('.row'); const i = +r.dataset.i, j = +r.dataset.j; return { r, i, j, it: S.active.items[i], t: S.active.items[i].sets[j] } }
act.serie = (el) => {
  const { r, j, it, t } = where(el), k = el.dataset.k
  const v = el.value.trim() === '' ? null : parse(el.value)
  if (v === null && el.value.trim() !== '' || v > 2000) { el.value = t[k] == null ? '' : num(t[k]); return toast('Número inválido.') }
  const old = t[k]
  t[k] = k === 'reps' && v != null ? Math.round(v) : v
  // As séries seguintes que ainda tinham o mesmo valor acompanham a mudança.
  if (k === 'kg') it.sets.forEach((s, n) => {
    if (n > j && !s.done && (s.kg === old || s.kg == null)) { s.kg = v; $(`.row[data-i="${r.dataset.i}"][data-j="${n}"] [data-k=kg]`).value = v == null ? '' : num(v) }
  })
  save()
}
act.feita = (el) => {
  const { r, it, t } = where(el), ex = exercise(it.ex)
  if (!t.done) {
    if (!t.reps) { $('[data-k=reps]', r).focus(); return toast(ex.k === 't' ? 'Preencha os segundos.' : 'Preencha as repetições.') }
    if (t.kg == null && !ex.k) { $('[data-k=kg]', r).focus(); return toast('Preencha a carga.') }
    t.done = true
    unlockSound(); awake()
    if (S.active.items.some((i) => i.sets.some((s) => !s.done))) startRest(S.profile.rest)
    else stopRest()
    announce(ex, it, t)
    // Exercício completo: abre o próximo que ainda tem série por fazer.
    if (S.prefs.advance && finished(it)) {
      const items = S.active.items, order = [...items.keys()].slice(cur + 1).concat([...items.keys()].slice(0, cur))
      cur = order.find((i) => !finished(items[i])) ?? cur
    }
  } else { t.done = false; stopRest() }
  save(); render()
}
function announce(ex, it, t) {
  const old = exHistory(it.ex)
  if (!old.length || ex.k || !S.prefs.records) return
  const kg = effective(ex, t.kg, S.active.d), others = it.sets.filter((s) => s !== t && s.done)
  if (kg > Math.max(...old.map((h) => h.top), ...others.map((s) => s.kg || 0))) toast(`Recorde de carga: ${num(kg)} kg`)
  else if (core.oneRepMax(kg, t.reps) > Math.max(...old.map((h) => h.rm), ...others.map((s) => core.oneRepMax(s.kg || 0, s.reps))) + .05) toast(`Recorde de força: ${num(kg)} kg × ${t.reps}`)
}
act.maisSerie = (el) => { const s = S.active.items[el.dataset.i].sets; s.push({ ...(s.at(-1) || { kg: null, reps: null }), done: false }); save(); render() }
act.menosSerie = (el) => change('Série retirada', () => S.active.items[el.dataset.i].sets.pop(), render)
const addExercise = () => pick((id) => { S.active.items.push({ ex: id, reps: null, sets: newSets(id) }); cur = S.active.items.length - 1; save(); render() })
act.maisExercicio = addExercise
act.opcoes = (el) => {
  const i = +el.dataset.i, it = S.active.items[i], ex = exercise(it.ex)
  const { dlg, close } = sheet(ex.name, html`<div class="stack">
    ${!ex.k && html`<button type="button" class="btn alt wide" data-o="anilhas">Calcular anilhas</button>`}
    <button type="button" class="btn alt wide" data-o="trocar">Trocar exercício</button>
    ${i > 0 && html`<button type="button" class="btn alt wide" data-o="subir">Fazer antes do anterior</button>`}
    <button type="button" class="btn danger wide" data-o="tirar">Tirar do treino</button></div>`)
  dlg.addEventListener('click', (e) => {
    const o = e.target.closest('[data-o]')?.dataset.o
    if (!o) return
    close()
    if (o === 'anilhas') plateSheet((it.sets.find((t) => !t.done) || it.sets.at(-1))?.kg)
    if (o === 'trocar') pick((id) => change('Exercício trocado', () => { S.active.items[i] = { ex: id, reps: it.reps, sets: newSets(id, it.sets.length, it.reps) } }, render))
    if (o === 'subir') { const a = S.active.items; [a[i - 1], a[i]] = [a[i], a[i - 1]]; cur = i - 1; save(); render() }
    if (o === 'tirar') change('Exercício retirado', () => S.active.items.splice(i, 1), render)
  })
}
act.descartar = () => change('Treino descartado', () => { S.active = null; stopRest(); awake() }, render)
act.encerrar = () => {
  const a = S.active, t = sessionTotals(a), left = a.items.flatMap((i) => i.sets).filter((s) => !s.done).length
  if (!t.sets) return toast('Marque ao menos uma série, ou descarte o treino.')
  const rec = records(a)
  sheet('Encerrar', html`<dl><div><dt>Duração</dt><dd>${clock((Date.now() - a.start) / 1000)}</dd></div><div><dt>Séries feitas</dt><dd>${t.sets}</dd></div><div><dt>Carga total</dt><dd>${tons(t.volume)}</dd></div>
    ${rec.map((r) => html`<div class="record"><dt>${r.ex.name}<small>recorde de ${r.kind}${r.kind === 'força' ? ' (1RM estimada)' : ''}</small></dt><dd>${num(Math.round(r.value * 10) / 10)} ${r.ex.k === 't' ? 's' : 'kg'}</dd></div>`)}</dl>
    ${left > 0 && html`<p class="dim">${plural(left, 'série não marcada fica', 'séries não marcadas ficam')} de fora.</p>`}
    <label class="field">Anotação<input name="note" maxlength="500" value="${a.note}" placeholder="Como foi?"></label>`, {
    save: 'Salvar',
    onSave: (f) => {
      a.note = f.note.value.trim(); a.end = Date.now()
      a.items = a.items.map((i) => ({ ...i, sets: i.sets.filter((s) => s.done) })).filter((i) => i.sets.length)
      S.sessions.push(a); S.sessions.sort((x, y) => (x.d < y.d ? -1 : x.d > y.d ? 1 : x.start - y.start))
      S.active = null
      stopRest(); awake(); save(); go('#treino/historico'); render(); scrollTo(0, 0); toast('Treino salvo')
    },
  })
}

// ---- anilhas ----
function plateSheet(start) {
  const { dlg } = sheet('Anilhas', html`<label class="field">Carga total (kg)<input name="t" id="pl" inputmode="decimal" value="${num(start || S.profile.bar)}"></label>
    <label class="field">Barra (kg)<input id="plb" inputmode="decimal" value="${num(S.profile.bar)}"></label><div id="plates"></div>`)
  const draw = () => {
    const sizes = [...S.profile.plates].sort((a, b) => b - a), t = parse($('#pl', dlg).value), bar = parse($('#plb', dlg).value) || 0
    const { total, counts } = core.plates(t ?? NaN, bar, sizes), one = sizes.flatMap((s, i) => Array(counts[i]).fill(s))
    paint($('#plates', dlg), html`<div class="bar-side">${one.map((s) => html`<i class="p${String(s).replace('.', '_')}" style="height:${46 + Math.sqrt(Math.min(s, 25) / 25) * 104}px"></i>`)}</div>
      <p class="big">${one.length ? html`Cada lado: ${sizes.map((s, i) => counts[i] && `${counts[i]} de ${num(s)}`).filter(Boolean).join(', ')}` : 'Só a barra.'}</p>
      ${t != null && Math.abs(total - t) > .01 && html`<p class="dim">Com as suas anilhas, o mais próximo ${t < bar ? 'é' : 'sem passar é'} ${num(total)} kg.</p>`}`)
  }
  dlg.addEventListener('input', draw)
  draw()
}

// ---- escolher ou criar exercício ----
export function pick(onPick) {
  const { dlg, close } = sheet('Exercício', html`<input id="q" type="search" placeholder="Buscar" aria-label="Buscar exercício" enterkeyhint="search"><div id="hits"></div>`)
  const flat = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  const draw = () => {
    const q = $('#q', dlg).value.trim(), hits = exercises().filter((e) => flat(e.name + ' ' + GROUPS[e.g]).includes(flat(q)))
    paint($('#hits', dlg), html`${GROUPS.map((g, i) => { const l = hits.filter((e) => e.g === i); return l.length > 0 && html`<h3>${g}</h3><ul class="log">${l.map((e) => html`<li><button type="button" data-ex="${e.id}">${e.name}</button></li>`)}</ul>` })}
      <button type="button" class="btn alt wide" id="novo">${q ? `Criar “${q}”` : 'Criar exercício'}</button>`)
  }
  dlg.addEventListener('input', draw)
  dlg.addEventListener('click', (e) => {
    const b = e.target.closest('[data-ex]')
    if (b) { close(); onPick(b.dataset.ex) }
    if (e.target.id === 'novo') sheet('Novo exercício', html`<label class="field">Nome<input name="name" maxlength="60" value="${$('#q', dlg).value.trim()}"></label>
      <label class="field">Músculo principal<select name="g">${GROUPS.map((g, i) => html`<option value="${i}">${g}</option>`)}</select></label>
      <label class="field">Como medir<select name="k"><option value="">Carga e repetições</option><option value="c">Peso do corpo, com carga extra opcional</option><option value="t">Tempo</option></select></label>`, {
      save: 'Criar',
      onSave: (f) => {
        const name = f.name.value.trim()
        if (!name) return 'Dê um nome ao exercício.'
        if (exercises().some((x) => flat(x.name) === flat(name))) return 'Já existe um exercício com esse nome.'
        const id = 'x-' + uid()
        S.custom.push({ id, name, g: +f.g.value, k: f.k.value }); save(); close(); onPick(id)
      },
    })
  })
  draw()
}

// ---- editar rotina ----
act.rotina = (el) => {
  const orig = S.routines.find((r) => r.id === el.dataset.id)
  const draft = orig ? structuredClone(orig) : { id: uid(), name: '', items: [] }
  const { dlg, close } = sheet(orig ? 'Editar rotina' : 'Nova rotina', html`<label class="field">Nome<input name="name" maxlength="60" value="${draft.name}" placeholder="Treino A"></label><div id="items"></div>
    <button type="button" class="btn alt wide" id="add">Adicionar exercício</button>${orig && html`<button type="button" class="btn danger wide" id="del">Apagar rotina</button>`}`, {
    save: 'Salvar',
    onSave: (f) => {
      draft.name = f.name.value.trim()
      if (!draft.name) return 'Dê um nome à rotina.'
      if (!draft.items.length) return 'Adicione ao menos um exercício.'
      change('Rotina salva', () => { const i = S.routines.findIndex((r) => r.id === draft.id); i < 0 ? S.routines.push(draft) : (S.routines[i] = draft) }, render)
    },
  })
  const draw = () => paint($('#items', dlg), draft.items.map((it, i) => html`<div class="item"><strong>${exercise(it.ex).name}</strong>
    <div class="item-row"><input inputmode="numeric" data-i="${i}" data-f="sets" value="${it.sets}" aria-label="Séries"><span>séries de</span><input inputmode="numeric" data-i="${i}" data-f="reps" value="${it.reps}" aria-label="Repetições"><span>${exercise(it.ex).k === 't' ? 's' : 'reps'}</span>
    <button type="button" class="link" data-up="${i}" ${i ? '' : 'disabled'}>Subir</button><button type="button" class="link danger" data-rm="${i}">Tirar</button></div></div>`))
  dlg.addEventListener('change', (e) => {
    const { i, f } = e.target.dataset
    if (!f) return
    const v = Math.round(parse(e.target.value) || 0), max = f === 'sets' ? 20 : 600
    if (v >= 1 && v <= max) draft.items[i][f] = v
    e.target.value = draft.items[i][f]
  })
  dlg.addEventListener('click', (e) => {
    const { up, rm } = e.target.dataset, a = draft.items
    if (up) { [a[up - 1], a[up]] = [a[up], a[up - 1]]; draw() }
    if (rm) { a.splice(rm, 1); draw() }
    if (e.target.id === 'add') pick((id) => { const t = exercise(id).k === 't'; a.push({ ex: id, sets: 3, reps: t ? 40 : 10 }); draw() })
    if (e.target.id === 'del') { close(); change('Rotina apagada', () => { S.routines = S.routines.filter((r) => r.id !== draft.id) }, render) }
  })
  draw()
}

// ---- treino passado ----
act.sessao = (el) => {
  const s = S.sessions.find((x) => x.id === el.dataset.id), t = sessionTotals(s), rec = records(s)
  const { dlg, close } = sheet(s.name, html`<p class="big">${longDate(dayNum(s.d))}. ${t.min > 0 && `${plural(t.min, 'minuto', 'minutos')}, `}${tons(t.volume)} no total.</p>
    ${rec.length > 0 && html`<p class="badge">Recordes: ${rec.map((r) => `${r.ex.name} (${r.kind})`).join(', ')}</p>`}
    ${s.items.map((it, i) => { const ex = exercise(it.ex); return html`<h3>${ex.name}</h3>${it.sets.map((q, j) => html`<div class="sets row flat"><span class="n">${j + 1}</span>${ex.k === 't' ? html`<span></span><span></span>` : html`<input inputmode="decimal" name="kg-${i}-${j}" value="${q.kg == null ? '' : num(q.kg)}" aria-label="Carga"><span class="x">×</span>`}<input inputmode="numeric" name="reps-${i}-${j}" value="${q.reps ?? ''}" aria-label="Repetições"><span class="dim">${ex.k === 't' ? 's' : 'reps'}</span></div>`)}` })}
    <label class="field">Data<input name="d" type="date" value="${s.d}" max="${iso()}"></label>
    <label class="field">Anotação<input name="note" maxlength="500" value="${s.note}"></label>
    <button type="button" class="btn danger wide" id="del">Apagar treino</button>`, {
    save: 'Salvar',
    onSave: (f) => {
      if (!f.d.value || f.d.value > iso()) return 'Escolha uma data até hoje.'
      const items = structuredClone(s.items)
      for (const [i, it] of items.entries()) for (const [j, q] of it.sets.entries()) {
        const kg = f[`kg-${i}-${j}`], reps = parse(f[`reps-${i}-${j}`].value)
        if (kg) { q.kg = kg.value.trim() === '' ? null : parse(kg.value); if (q.kg === null && kg.value.trim() !== '') return `Confira a carga em ${exercise(it.ex).name}.` }
        if (!reps) return `Confira as repetições em ${exercise(it.ex).name}.`
        q.reps = Math.round(reps)
      }
      change('Treino alterado', () => { Object.assign(s, { d: f.d.value, note: f.note.value.trim(), items }); S.sessions.sort((x, y) => (x.d < y.d ? -1 : x.d > y.d ? 1 : x.start - y.start)) }, render)
    },
  })
  $('#del', dlg).onclick = () => { close(); change('Treino apagado', () => { S.sessions = S.sessions.filter((x) => x.id !== s.id) }, render) }
}

// ---- cardio ----
act.cardio = (el) => {
  const c = S.cardio.find((x) => x.id === el.dataset.id)
  const { dlg, close } = sheet('Cardio', html`<label class="field">Atividade<select name="type">${CARDIO.map((t) => html`<option ${t === (c?.type || S.cardio.at(-1)?.type) ? 'selected' : ''}>${t}</option>`)}</select></label>
    <label class="field">Minutos<input name="min" inputmode="decimal" value="${c ? num(c.min) : ''}"></label>
    <label class="field">Distância em km (opcional)<input name="km" inputmode="decimal" value="${c?.km ? num(c.km) : ''}"></label>
    <label class="field">Data<input name="d" type="date" value="${c?.d || iso()}" max="${iso()}"></label>
    ${c && html`<button type="button" class="btn danger wide" id="del">Apagar</button>`}`, {
    save: 'Salvar',
    onSave: (f) => {
      const min = parse(f.min.value), km = f.km.value.trim() ? parse(f.km.value) : null
      if (!min || min > 1440) return 'Digite a duração em minutos.'
      if (f.km.value.trim() && (km == null || km > 1000)) return 'Confira a distância.'
      if (!f.d.value || f.d.value > iso()) return 'Escolha uma data até hoje.'
      const row = { id: c?.id || uid(), d: f.d.value, type: f.type.value, min, km: km || null }
      change('Cardio salvo', () => { S.cardio = [...S.cardio.filter((x) => x.id !== row.id), row].sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0)) }, render)
    },
  })
  if (c) $('#del', dlg).onclick = () => { close(); change('Cardio apagado', () => { S.cardio = S.cardio.filter((x) => x.id !== c.id) }, render) }
}

// ---- descanso ----
let rest = null, audio
function unlockSound() {
  try { audio ||= new (window.AudioContext || window.webkitAudioContext)(); audio.resume() } catch { /* sem som */ }
}
function beep() {
  if (audio?.state !== 'running' || !S.prefs.sound) return
  for (const at of [0, .22, .44]) {
    const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + at
    o.frequency.value = at === .44 ? 1175 : 880
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.4, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + .17)
    o.connect(g).connect(audio.destination); o.start(t); o.stop(t + .18)
  }
}
function startRest(sec) { if (!sec) return; rest = { total: sec, end: Date.now() + sec * 1000 }; tick() }
function stopRest() { rest = null; tick() }
act.descanso = (el) => {
  if (!rest || el.dataset.n === '0') return stopRest()
  rest.end += el.dataset.n * 1000; rest.total = Math.max(1, rest.total + +el.dataset.n); tick()
}
// O fim é um horário, não uma contagem: continua certo depois de bloquear a tela.
export function tick() {
  const bar = $('#rest')
  if (S.active) $$('[data-elapsed]').forEach((e) => { e.textContent = clock((Date.now() - S.active.start) / 1000) })
  if (!rest) { bar.hidden = true; document.body.classList.remove('resting'); return }
  const left = (rest.end - Date.now()) / 1000
  if (left <= 0) {
    if (left > -3) { beep(); toast('Descanso encerrado') }
    return stopRest()
  }
  if (bar.hidden) {
    paint(bar, html`<i></i><b></b><span>descanso</span><button data-do="descanso" data-n="-15" aria-label="Menos 15 segundos">−15</button><button data-do="descanso" data-n="15" aria-label="Mais 15 segundos">+15</button><button data-do="descanso" data-n="0">Pular</button>`)
    bar.hidden = false; document.body.classList.add('resting')
  }
  $('b', bar).textContent = clock(Math.ceil(left))
  $('i', bar).style.transform = `scaleX(${Math.min(1, left / rest.total)})`
}

// Mantém a tela acesa durante o treino (iOS 18.4 ou mais novo no app instalado).
let lock
export async function awake() {
  try {
    if (S.active && S.prefs.training && S.prefs.awake && document.visibilityState === 'visible') { if (!lock || lock.released) lock = await navigator.wakeLock?.request('screen') }
    else { await lock?.release(); lock = null }
  } catch { /* bateria fraca ou sem suporte */ }
}
