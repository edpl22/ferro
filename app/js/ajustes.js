import { S, save, change, replaceAll, reset, readImport, mergeWeights, cleanPrefs } from './store.js'
import { html, paint, $, $$, act, num, parse, iso, dayNum, today, sheet, toast, plural } from './ui.js'
import { TRAINING_CARDS } from './hoje.js'
import { render } from './main.js'

const ALL_PLATES = [25, 20, 15, 10, 5, 2.5, 2, 1.25, 1]
const stale = () => {
  if (S.weights.length + S.sessions.length < 10) return false
  return !S.lastBackup || today() - dayNum(S.lastBackup) > 30
}
export const backupLine = () => stale() && html`<section class="card notice"><p>${S.lastBackup ? 'Seu último backup tem mais de um mês.' : 'Você ainda não fez backup.'} Os dados existem só neste aparelho. <button class="link" data-do="backup">Salvar cópia</button></p></section>`

// ---- controles: gravam na hora, em S.prefs ou S.profile ----
/** Escolha única. opts: [[valor, rótulo]] */
const choice = (area, key, label, opts, note) => html`<div class="opt"><h3>${label}</h3>${note && html`<p class="dim">${note}</p>`}<div class="wrap" role="group" aria-label="${label}">${opts.map(([v, l]) => html`<button type="button" data-set="${area}.${key}" data-v="${JSON.stringify(v)}" aria-pressed="${String(S[area][key] === v)}">${key === 'accent' && html`<i class="swatch" data-accent="${v}"></i>`}${l}</button>`)}</div></div>`
const toggle = (key, label, note) => html`<label class="switch"><span>${label}${note && html`<small>${note}</small>`}</span><input type="checkbox" role="switch" data-set="prefs.${key}" ${S.prefs[key] ? 'checked' : ''}></label>`
const field = (key, label, min, max, empty) => html`<label class="field">${label}<input inputmode="decimal" data-set="profile.${key}" data-min="${min}" data-max="${max}" ${empty ? html`data-empty="1" placeholder="${empty}"` : ''} value="${S.profile[key] == null ? '' : num(S.profile[key])}"></label>`
const time = (s) => (!s ? 'Nenhum' : s < 60 ? `${s} s` : `${Math.floor(s / 60)} min${s % 60 ? ` ${s % 60}` : ''}`)

const NAMES = {
  theme: [['auto', 'Automático'], ['light', 'Claro'], ['dark', 'Escuro']],
  accent: [['laranja', 'Laranja'], ['vermelho', 'Vermelho'], ['rosa', 'Rosa'], ['roxo', 'Roxo'], ['azul', 'Azul'], ['verde', 'Verde'], ['grafite', 'Grafite']],
  start: [['hoje', 'Hoje'], ['peso', 'Peso'], ['treino', 'Treino'], ['evolucao', 'Evolução']],
  cards: { peso: 'Peso', treino: 'Próximo treino', semana: 'Esta semana', meta: 'Meta de peso', ultimo: 'Último treino' },
}
const named = (key) => NAMES[key].find(([v]) => v === S.prefs[key])[1]

/** Cada página: [título, resumo mostrado na lista, conteúdo] */
const PAGES = {
  perfil: ['Perfil e metas', () => [S.profile.goal && `Meta ${num(S.profile.goal)} kg`, S.prefs.training && S.prefs.weekGoal > 0 && `${S.prefs.weekGoal} por semana`].filter(Boolean).join(', ') || 'Sem metas', () => html`
    ${field('goal', 'Meta de peso (kg)', 20, 400, 'Sem meta')}${field('height', 'Altura (cm)', 100, 250, 'Para o IMC')}
    ${S.prefs.training && choice('prefs', 'weekGoal', 'Dias de treino por semana', [[0, 'Sem meta'], ...[1, 2, 3, 4, 5, 6, 7].map((n) => [n, n])])}`],
  aparencia: ['Aparência', () => `${named('accent')}, ${named('theme').toLowerCase()}`, () => html`
    ${choice('prefs', 'theme', 'Tema', NAMES.theme)}${choice('prefs', 'accent', 'Cor', NAMES.accent)}
    ${choice('prefs', 'size', 'Tamanho do texto', [['pequeno', 'Pequeno'], ['normal', 'Normal'], ['grande', 'Grande'], ['maior', 'Maior']])}
    ${toggle('dense', 'Layout compacto', 'Menos espaço entre as coisas')}
    <button type="button" class="btn alt wide" data-reset="theme accent size dense">Voltar ao padrão</button>`],
  hoje: ['Início', () => `Abre em ${named('start')}`, () => html`
    ${choice('prefs', 'start', 'Abrir o app em', NAMES.start.filter(([v]) => S.prefs.training || v !== 'treino'))}
    <div class="opt"><h3>Cartões da tela Hoje</h3>${S.prefs.cards.map((c, i) => shown(c) && html`<div class="switch"><button type="button" class="link" data-up="${i}" ${S.prefs.cards.slice(0, i).some(shown) ? '' : 'disabled'} aria-label="Subir ${NAMES.cards[c.id]}">Subir</button><label><span>${NAMES.cards[c.id]}</span><input type="checkbox" role="switch" data-card="${i}" ${c.on ? 'checked' : ''}></label></div>`)}</div>
    ${toggle('spark', 'Gráfico no cartão de peso')}
    ${choice('prefs', 'sunday', 'A semana começa', [[false, 'Segunda'], [true, 'Domingo']])}
    ${toggle('training', 'Seção de treino', 'Rotinas, cardio e força. O que já foi registrado continua guardado.')}`],
  graficos: ['Gráficos', () => `Média de ${S.prefs.avg} dias`, () => html`
    ${choice('prefs', 'avg', 'Média do peso', [[7, '7 dias'], [14, '14 dias'], [30, '30 dias']], 'Janelas maiores deixam a linha mais lisa e mais lenta para reagir.')}
    ${choice('prefs', 'period', 'Período ao abrir', [['30', '30 dias'], ['90', '90 dias'], ['365', '1 ano'], ['0', 'Tudo']])}
    ${toggle('dots', 'Pesagens de cada dia')}${toggle('goalLine', 'Linha da meta')}${toggle('proj', 'Projeção')}
    ${S.prefs.training && choice('prefs', 'targetSets', 'Séries por músculo na semana', [[0, 'Sem marca'], ...[10, 12, 15, 20].map((n) => [n, n])], 'A marca de referência em Evolução. 10 é comum para ganhar massa.')}`],
  treino: ['Treino', () => (S.profile.rest ? `Descanso ${time(S.profile.rest)}` : 'Sem descanso'), () => html`
    ${choice('profile', 'rest', 'Descanso entre séries', [0, 30, 45, 60, 90, 120, 150, 180, 240, 300].map((s) => [s, time(s)]))}
    <div class="opt">${toggle('sound', 'Som no fim do descanso')}${toggle('advance', 'Passar ao próximo exercício', 'Quando todas as séries estiverem feitas')}${toggle('prefill', 'Preencher com o último treino', 'Carga e repetições já vêm prontas')}${toggle('records', 'Avisar recordes na hora')}${toggle('awake', 'Manter a tela acesa')}</div>
    ${field('bar', 'Barra (kg)', 0, 60)}
    <fieldset><legend>Anilhas da sua academia (kg)</legend><div class="plates">${ALL_PLATES.map((n) => html`<label><input type="checkbox" data-plate="${n}" ${S.profile.plates.includes(n) ? 'checked' : ''}><span>${num(n)}</span></label>`)}</div></fieldset>`],
  dados: ['Dados e backup', () => (S.lastBackup ? `Backup ${S.lastBackup.split('-').reverse().slice(0, 2).join('/')}` : 'Sem backup'), () => html`
    <p class="dim">Tudo fica só neste aparelho. Guarde uma cópia no iCloud Drive de vez em quando.</p>
    <div class="stack"><button type="button" class="btn wide" data-do="backup">Salvar backup</button><button type="button" class="btn alt wide" data-do="csv">Exportar pesos em CSV</button><button type="button" class="btn alt wide" data-do="importar">Importar</button></div>
    <button type="button" class="btn danger wide" data-do="apagarTudo">Apagar tudo</button>`],
}
const shown = (c) => S.prefs.training || !TRAINING_CARDS.includes(c.id)
const list = () => { const el = $('#settings'); if (el) paint(el, Object.entries(PAGES).filter(([id]) => S.prefs.training || id !== 'treino').map(([id, [title, now]]) => html`<li><button type="button" data-do="ajuste" data-id="${id}"><span class="grow">${title}</span><small>${now()}</small></button></li>`)) }
export function openSettings() { sheet('Ajustes', html`<ul class="log" id="settings"></ul>`); list() }
const commit = () => { save(); render(); list() }

act.ajuste = (el) => {
  const [title, , body] = PAGES[el.dataset.id]
  const { dlg } = sheet(title, body(), { back: $('#settings') ? 'Voltar' : 'Fechar' })
  const redraw = () => paint($('.sheet-body', dlg), body())
  dlg.addEventListener('click', (e) => {
    const b = e.target.closest('button')
    if (!b) return
    if (b.dataset.set) {
      const [area, key] = b.dataset.set.split('.')
      S[area][key] = JSON.parse(b.dataset.v)
      $$(`[data-set="${b.dataset.set}"]`, dlg).forEach((o) => o.setAttribute('aria-pressed', String(o === b)))
      commit()
    }
    if (b.dataset.up) { const c = S.prefs.cards, i = +b.dataset.up, j = c.slice(0, i).findLastIndex(shown); [c[j], c[i]] = [c[i], c[j]]; commit(); redraw() }
    if (b.dataset.reset) { const base = cleanPrefs(); for (const k of b.dataset.reset.split(' ')) S.prefs[k] = base[k]; commit(); redraw() }
  })
  dlg.addEventListener('change', (e) => {
    const i = e.target, d = i.dataset
    if (d.card) S.prefs.cards[d.card].on = i.checked
    else if (d.plate) {
      const on = $$('[data-plate]', dlg).filter((c) => c.checked).map((c) => +c.dataset.plate)
      if (!on.length) { i.checked = true; return toast('Deixe ao menos uma anilha.') }
      S.profile.plates = on
    } else if (d.set && i.type === 'checkbox') S.prefs[d.set.split('.')[1]] = i.checked
    else if (d.set) {
      const key = d.set.split('.')[1], blank = !i.value.trim(), v = parse(i.value)
      if (blank ? !d.empty : !(v >= +d.min && v <= +d.max)) { i.value = S.profile[key] == null ? '' : num(S.profile[key]); return toast(`Use um valor entre ${d.min} e ${d.max}.`) }
      S.profile[key] = blank ? null : v
    } else return
    commit()
    if (d.set === 'prefs.training') redraw()
  })
}
act.apagarTudo = () => sheet('Apagar tudo', html`<p class="big">Isto apaga ${plural(S.weights.length, 'pesagem', 'pesagens')}, ${S.sessions.length > 0 && `${plural(S.sessions.length, 'treino', 'treinos')}, as rotinas `}e os ajustes deste aparelho. Sem backup, não há como recuperar.</p><label class="field">Digite APAGAR para confirmar<input name="ok" autocapitalize="characters" autocorrect="off"></label>`, {
  save: 'Apagar',
  onSave: (f) => { if (f.ok.value.trim().toUpperCase() !== 'APAGAR') return 'Digite APAGAR para confirmar.'; reset(); save(); $$('dialog [data-close]').forEach((b) => b.click()); render(); toast('Tudo apagado') },
})
/** No iPhone abre a folha de compartilhar (Salvar em Arquivos); no computador baixa. */
async function hand(name, body, type) {
  const file = new File([body], name, { type })
  if (navigator.canShare?.({ files: [file] }) && navigator.maxTouchPoints) {
    try { await navigator.share({ files: [file] }); return true } catch (e) { if (e.name === 'AbortError') return false }
  }
  const a = document.createElement('a')
  a.href = URL.createObjectURL(file); a.download = name; a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 3e4)
  return true
}
act.backup = async () => {
  if (await hand(`ferro-${iso()}.json`, JSON.stringify({ ...S, lastBackup: iso() }), 'application/json')) { S.lastBackup = iso(); commit(); toast('Backup salvo') }
}
act.csv = () => hand(`peso-${iso()}.csv`, 'Data,Peso\n' + S.weights.map((w) => `${w.d},${w.kg}`).join('\n') + '\n', 'text/csv')
act.importar = () => {
  const bring = (raw) => {
    let r
    try { r = readImport(raw) } catch { return 'Não reconheci esse conteúdo.' }
    if (r.full) change(`Backup restaurado: ${plural(r.full.weights.length, 'pesagem', 'pesagens')}, ${plural(r.full.sessions.length, 'treino', 'treinos')}`, () => replaceAll(r.full), render)
    else {
      if (!r.weights.length) return 'Não encontrei pesagens nesse conteúdo.'
      let n = 0
      change('Histórico importado', () => { n = mergeWeights(r.weights) }, render)
      if (n < r.weights.length) toast(`${plural(n, 'pesagem nova', 'pesagens novas')}. Datas que já existiam ficaram como estavam.`)
    }
    // Fecha também Ajustes: seus campos antigos sobrescreveriam a meta e a altura restauradas.
    $$('dialog [data-close]').forEach((b) => b.click())
  }
  const { dlg } = sheet('Importar', html`<p>Aceita o backup deste app, o <strong>historico_peso.csv</strong> do programa em Python e os dados do <strong>Peso.html</strong>.</p>
    <label class="btn alt wide filebtn">Escolher arquivo<input type="file" id="file" accept=".json,.csv,.txt,application/json,text/csv,text/plain"></label>
    <label class="field">Ou cole aqui<textarea name="raw" rows="6" spellcheck="false" autocapitalize="off"></textarea></label>
    <p class="dim">Um backup completo substitui tudo que está no app. Pesagens avulsas são somadas às que já existem.</p>`, {
    save: 'Importar', onSave: (f) => (f.raw.value.trim() ? bring(f.raw.value) : 'Escolha um arquivo ou cole o conteúdo.'),
  })
  $('#file', dlg).onchange = async (e) => {
    const file = e.target.files[0]
    if (!file) return
    const err = bring(await file.text())
    if (err) { const p = $('.error', dlg); p.textContent = err; p.hidden = false }
  }
}
