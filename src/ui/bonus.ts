import { bonusHolder, bonusOpen, type Reward } from '../campaign/bonus.ts'
import type { Session, Simulation } from '../campaign/index.ts'
import type { StageId } from '../campaign/types.ts'
import { fieldNotes } from './fieldNotes.ts'

const focus = {
  '0A': ['Campo amplio', 'Mantén E o el clic para atraer partículas desde un 25 % más lejos.'],
  '0B': [
    'Captación ágil',
    'Con E o clic tardas un 30 % menos en captar lípidos y en llenar la reserva en agua rica.',
  ],
  '1A': [
    'Crecimiento rápido',
    'Con E o el clic, conviertes tus reservas en biomasa un 30 % más rápido.',
  ],
  '1B': [
    'Captación intensa',
    'Con E o el clic, aprovechas tu fuente de energía un 25 % más rápido.',
  ],
  '1C': [
    'Integración rápida',
    'Con E o el clic, organizas el núcleo e integras al simbionte un 25 % más rápido.',
  ],
  '1D': [
    'Captura rápida',
    'Con E o el clic, necesitas un 25 % menos de tiempo para engullir cada presa.',
  ],
}

const milestone = {
  '0A': ['Estabiliza 2 agregados', 'Dos agregados estables'],
  '0B': ['Reúne 12 segmentos', 'Doce segmentos de membrana'],
  '1A': ['Alcanza 35 de biomasa', '35 de biomasa'],
  '1B': ['Alcanza 40 de biomasa', '40 de biomasa'],
  '1C': ['Forma el 50 % del núcleo', 'Núcleo al 50 %'],
  '1D': ['2 capturas o 40 de biomasa', 'Primeras reservas'],
}

function origin(id: StageId) {
  return id === '0A' || id === '0B'
}
function description(id: StageId, kind: Reward) {
  if (kind === 'focus') return focus[id]
  if (!origin(id))
    return ['Impulso frecuente', 'El impulso de Espacio tarda un 30 % menos en recargarse.']
  return [
    'Pulso prolongado',
    id === '0A'
      ? 'Al pulsar Espacio, el campo de atracción se amplía durante el doble de tiempo.'
      : 'Al pulsar Espacio, el pulso te protege de las fugas durante el doble de tiempo.',
  ]
}

export function bonusName(game: Simulation, kind: Reward) {
  return description(game.stage, kind)[0]
}

// Draw individual particles in two selectable, animated microscope sketches.
// The first shows the stage action, the second a pulse or a swimming stroke.
function drawing(id: StageId, kind: Reward) {
  const action = kind === 'focus'
  const pulse = !action && origin(id)
  const tint = action ? '#83efcf' : '#ffc27b'
  const rand = (n: number) => Math.sin(n * 144.49) * 0.5 + 0.5
  const dot = (x: number, y: number, r: number, color: string, alpha = 1) =>
    `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r}" fill="${color}" opacity="${alpha.toFixed(2)}"/>`
  let body = '',
    field = ''
  for (let i = 1; i <= 65; i++)
    field += dot(rand(i) * 260 - 130, rand(i + 98) * 104 - 52, 0.8, '#65abc1', rand(i + 2) * 0.45)
  if (id === '0A' && action) {
    field +=
      '<circle r="41" fill="#67efc60a" stroke="#77e9cb" stroke-width="1.3" stroke-dasharray="1.1 3.2"/>'
  }
  if (pulse) {
    for (let n = 0; n < 3; n++) {
      field += `<circle class="wave" style="--lag:-${n * 0.84}s" fill="none" stroke="${tint}" stroke-width="1.35" r="${25 + n * 11}"/>`
    }
  }
  const tail = !action && !pulse
  if (tail) {
    for (let i = 0; i < 3; i++)
      field += `<path d="M-110 ${16 * i - 28}h${i === 1 ? 42 : 57}" stroke="#ffbf6864" stroke-dasharray="2 4" class="wake"/>`
    body += '<path d="M-21 0C-41 -13 -45 12 -66 -2S-91 5 -92 3" stroke="#9adecb" fill="none"/>'
  }
  if (id === '0A') {
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 4
      body += dot(Math.cos(a) * 13, Math.sin(a) * 13, 2.65, k % 2 ? '#80f7d3' : '#ffc575')
    }
  }
  if (id !== '0A') {
    const gap = action && id === '0B' ? 0.41 : 0
    const dx = tail ? 1.24 : 1,
      dy = tail ? 0.77 : 1
    for (let j = 0; j < 56; j++) {
      const a = gap + ((Math.PI * 2 - 2 * gap) * j) / 56
      for (const r of [25, 28]) {
        const u = r + 1.8 * Math.cos(a * 3)
        body += dot(Math.cos(a) * dx * u, Math.sin(a) * dy * u, 1.02, tint, r === 25 ? 0.52 : 0.93)
      }
    }
  }
  for (let i = 1; i <= 74; i++) {
    const a = i * 2.399,
      r = (id === '0A' ? 7 : 21) * Math.sqrt(i / 75)
    const color = id === '0A' ? (i % 2 ? '#75ebc7' : '#ffc57b') : i < 23 ? '#c0aaff' : tint
    body += dot(
      Math.cos(a) * r,
      Math.sin(a) * r * (tail ? 0.6 : 1),
      i % 3 === 0 ? 1.15 : 0.8,
      color,
      0.4 + rand(i) * 0.58,
    )
  }
  if (action) {
    if (id === '1C' || id === '1D') {
      field +=
        '<ellipse rx="14" ry="10" cx="45" cy="0" fill="#1a496b" stroke="#86d3ff" stroke-width="1.4" stroke-dasharray="1 2"/>'
    }
    for (let j = 0; j < (id === '0A' ? 28 : 16); j++) {
      const a = id === '0A' ? j * 2.399 : (j - 8) * 0.072
      const r = 37 + rand(j) * 40
      field += `<g class="flux" style="--lag:-${(j * 0.19).toFixed(2)}s">${dot(Math.cos(a) * r, Math.sin(a) * r, 2.12, id === '1C' ? '#bca7ff' : id === '1D' ? '#8ad5ff' : j % 3 ? '#ffc27b' : tint)}</g>`
    }
  }
  return `<svg class="sketch" aria-hidden="true" viewBox="-130 -54 260 108">${field}<g class="${tail ? 'glide' : 'float'}">${body}</g></svg>`
}

export function bonusPanel(game: Simulation) {
  const id = game.stage,
    state = bonusHolder(game).bonus
  const note = fieldNotes[id]
  const choosing = state === 'ready' || state === 'later'
  const preview = !state
  const options = (['focus', 'mobility'] as const)
    .map((key, i) => {
      const [name, detail] = description(id, key)
      const content = `${drawing(id, key)}
      <span class="option-name">${choosing ? '<kbd>' + (i + 1) + '</kbd>' : ''}${name}</span>
      <span class="option-detail">${detail}</span>`
      return choosing
        ? `<button class="option ${key}" data-act="${key}">${content}</button>`
        : `<div class="option ${key} ${state === key ? 'chosen' : state ? 'inactive' : ''}">${content}</div>`
    })
    .join('')
  return `<div class="bonus-panel">
    <small>${preview ? 'Próximo hito' : 'Hito alcanzado'} · ${id} · ${milestone[id][preview ? 0 : 1]}</small>
    <h1 id="heading">${choosing ? 'Elige una ventaja' : preview ? 'Ventajas de etapa' : 'Ventaja activa'}</h1>
    <p>${preview ? 'Completa el hito para elegir una de estas dos ventajas.' : choosing ? 'El juego está en pausa. Tu elección dura hasta terminar ' + id + '.' : bonusName(game, state) + ' te acompaña hasta terminar ' + id + '.'}</p>
    <div class="options">${options}</div>
    <div class="discovery"><strong>${note.title}</strong> ${note.fact}</div>
    <button class="postpone" data-act="return">${choosing ? 'Elegir después con R' : 'Volver al juego'} <kbd>Esc</kbd></button>
    </div>`
}

export function updateBonus(button: HTMLButtonElement, session: Session, feed: boolean) {
  const game = session.active.game,
    state = bonusHolder(game).bonus
  const enabled = session.active !== session.legacy && bonusOpen(game)
  if (!enabled) {
    if (!button.hidden) button.hidden = true
    return
  }
  if (button.hidden) button.hidden = false
  const code = game.stage + '-' + (state || 'locked')
  const active = state === 'focus' || state === 'mobility'
  if (button.dataset.state !== code) {
    button.dataset.state = code
    button.classList.toggle('available', !!state && !active)
    button.classList.toggle('selected', active)
    button.title = active ? description(game.stage, state)[1] : 'Ver ventajas de etapa · R'
    button.innerHTML = `<span><small>${active ? 'Ventaja activa' : state ? 'Hito alcanzado' : 'Ventaja de etapa'}</small>
    <strong>${active ? bonusName(game, state) : state ? 'Elegir ventaja' : milestone[game.stage][0]}</strong></span><kbd>R</kbd>`
  }
  if (!active) return
  const timer = game.stage === '1D' ? game.world.player.cooldown : game.cooldown
  const detail =
    state === 'focus'
      ? feed
        ? 'E · En uso'
        : 'Mantén E o clic'
      : timer > 0
        ? 'Espacio · ' + (Math.ceil(timer * 10) / 10).toFixed(1).replace('.', ',') + ' s'
        : 'Espacio · Listo'
  const label = button.querySelector('small')!
  if (label.textContent !== detail) label.textContent = detail
}
