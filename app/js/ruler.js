// Régua de balança: rola com a inércia nativa do iOS, 0,1 kg por traço.
import { html, kg1, kgIn, $ } from './ui.js'
const MIN = 30, MAX = 250, PX = 10 // px por 0,1 kg

export const rulerHtml = () => html`<div class="ruler" aria-hidden="true"><div class="scroller"><div class="track" style="width:${(MAX - MIN) * 10 * PX}px"></div></div><i class="pointer"></i></div>`

/** Mantém a régua e o campo numérico em sincronia. */
export function mountRuler(root, input, value) {
  const box = $('.scroller', root), track = $('.track', root)
  const labels = document.createDocumentFragment()
  for (let k = MIN; k <= MAX; k++) {
    const b = document.createElement('b')
    b.textContent = k
    b.style.left = (k - MIN) * 10 * PX + 'px'
    labels.append(b)
  }
  track.append(labels)
  // Só a rolagem feita pelo dedo (ou trackpad) altera o número digitado.
  let byHand = false
  const go = (kg) => { byHand = false; box.scrollLeft = Math.round((Math.min(MAX, Math.max(MIN, kg)) - MIN) * 10) * PX }
  for (const ev of ['pointerdown', 'touchstart', 'wheel']) box.addEventListener(ev, () => { byHand = true; if (document.activeElement === input) input.blur() }, { passive: true })
  box.addEventListener('scroll', () => { if (byHand) input.value = kg1(MIN + Math.round(box.scrollLeft / PX) / 10) }, { passive: true })
  let t
  box.addEventListener('scroll', () => { clearTimeout(t); t = setTimeout(() => { if (byHand) { const x = Math.round(box.scrollLeft / PX) * PX; if (x !== box.scrollLeft) box.scrollTo({ left: x, behavior: 'smooth' }) } }, 140) }, { passive: true })
  input.value = kgIn(value)
  go(value)
  return go
}
