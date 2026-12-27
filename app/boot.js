// Roda antes da primeira pintura: aplica tema, cor e tamanho escolhidos em Ajustes.
window.aparencia = (p) => {
  const r = document.documentElement, bar = { light: '#ffffff', dark: '#1d1d20' }
  r.dataset.theme = p.theme; r.dataset.accent = p.accent; r.dataset.size = p.size
  r.toggleAttribute('data-dense', !!p.dense)
  r.toggleAttribute('data-training', !!p.training)
  document.querySelectorAll('meta[name=theme-color]').forEach((m, i) => { m.content = bar[p.theme] || (i ? bar.dark : bar.light) })
}
try { window.aparencia(JSON.parse(localStorage.getItem('ferro-aparencia'))) } catch { /* primeira abertura: vale o padrão */ }
