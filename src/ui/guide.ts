import { isPractice, metabolism, stages, type Session } from '../campaign/index.ts'
import { formatTime, splits } from '../campaign/timing.ts'
import { waves } from '../expedition/panel.ts'
import type { StageId } from '../campaign/types.ts'

export const guide = {
  '0A': {
    name: 'Química prebiótica',
    verb: 'Atraer',
    goal: 'Conserva seis agregados al soltar el campo.',
    detail:
      'Reúne grupos de ocho motas con E. Para favorecer un color, mantén el clic sobre él. En la corriente llegan más motas. En el remanso inferior se estabilizan antes. Al llegar a seis grupos, suelta el campo durante cuatro segundos.',
    result: 'Seis agregados estables',
    bridge: 'Tu mezcla pasa a la vesícula. Pulsa V para observarla antes de avanzar.',
  },
  '0B': {
    name: 'Protocélula',
    verb: 'Atraer',
    goal: 'Cierra la membrana y cruza tres corrientes con reserva.',
    detail:
      'Guía la abertura hacia los lípidos turquesa o los agregados violetas que se escapen. Mantén E para atraerlos. Con 20 segmentos, elige membrana. Llena la reserva en la nube ámbar y llega a cada círculo con el mínimo indicado. Espacio reduce las pérdidas.',
    result: 'Travesía completa',
    bridge: 'Pulsa N para comparar membranas o Enter para llevar la reserva a la primera célula.',
  },
  '1A': {
    name: 'Célula procariota',
    verb: 'Absorber',
    goal: 'Reparte el ADN y elige una hija.',
    detail:
      'Absorbe carbono con E. Al agotar una nube, elige un rasgo en T. Usa 1 para crecer y 2 para reservar. El ADN se copia desde 55 de biomasa. Tras el reparto necesitas 100 de biomasa, 2 de reserva y 40 de energía. Pulsa F y elige una hija con 1, 2 o un clic.',
    result: 'Primera fisión',
    bridge: 'Tu hija conserva una copia del ADN y su parte de la reserva.',
  },
  '1B': {
    name: 'Especialización metabólica',
    verb: 'Captar',
    goal: 'Sobrevive al cambio de corriente y alcanza 100 de biomasa.',
    detail:
      'Mantén E o el clic sobre la luz o donde se cruzan los dos reactivos. Recoge carbono ámbar para crecer. Resiste 20 s consumiendo reservas en la sombra o siguiendo la interfaz química. Termina con 100 de biomasa y 20 de energía.',
    result: 'Metabolismo especializado',
    bridge:
      'Tu linaje conserva esta vía de obtención de energía. Ahora podrás incorporar nuevas estructuras.',
  },
  '1C': {
    name: 'Célula eucariota',
    verb: 'Captar',
    goal: 'Reparte el ADN y el simbionte entre dos hijas.',
    detail:
      'Mantén E sobre las nubes ámbar. Con 1 dedicas carbono al núcleo. Con 2 y E junto al microbio azul lo alimentas. Lleva al asociado al oxígeno turquesa. Alterna ambos modos hasta duplicar ADN y simbionte. Pulsa F para dividirte y elige una hija.',
    result: 'Simbiosis heredada',
    bridge:
      'El núcleo y el simbionte ya forman parte de la célula. En la laguna tendrás que alimentarte y sobrevivir.',
  },
  '1D': {
    name: 'Protista complejo',
    verb: 'Engullir',
    goal: 'Tras dos divisiones, ayuda a una pariente a cruzar la zona pobre.',
    detail:
      'Recoge partículas ámbar. Mantén E cerca de una presa azul o suelta antes del cierre para esquivar. La digestión te ralentiza. Elige una hija en cada división. Tras la segunda, enlaza con tu pariente cerca de la entrada, cruza con ella y suelta el vínculo al salir.',
    result: 'Primer vínculo',
    bridge: 'Ambas células cruzaron la zona pobre y siguen vivas por separado.',
  },
} satisfies Record<StageId, Record<string, string>>

export const routeName = { light: 'Fototrofía', mineral: 'Quimiolitotrofía' }
export function routeNote(session: Session) {
  const game = session.active.game
  const path = metabolism(game)
  if (!path) return ''
  if (game.stage === '1B')
    return path === 'light'
      ? 'La luz activa los pigmentos.'
      : 'La reacción necesita los dos compuestos.'
  if (game.stage === '1D')
    return path === 'light'
      ? 'Recuperas energía en reposo en la laguna y el bosque.'
      : 'En la fosa mineral, las nubes aportan el doble de energía.'
  return path === 'light'
    ? 'En reposo, la luz difusa ayuda a recuperar energía.'
    : 'El impulso se recarga más rápido.'
}

// A small specimen sketch for each step of the field guide.
export function specimen(id: StageId) {
  const i = stages.indexOf(id)
  const amber = '#ffbf6a',
    mint = '#81edd1',
    violet = '#c4a6ff'
  const ellipse = (w: number, h: number) =>
    `<ellipse rx="${w}" ry="${h}" stroke="${mint}" stroke-dasharray="0.7 2.9" fill="#13505888" stroke-linecap="round" stroke-width="1.45"/>`
  let body = i === 0 ? '' : ellipse(i < 2 ? 16 : 20, i < 2 ? 16 : 14)
  if (i >= 2) body += '<path d="M-20 0C-25 0 -23 -6 -30 -3" stroke="#64bdb5" fill="none"/>'
  if (i === 3)
    body +=
      '<circle cx="20" cy="-12" r="6" stroke="#ffa75d" stroke-dasharray="2 1.8" fill="#ffab5233"/>'
  if (i >= 4)
    body += '<ellipse rx="8" ry="6" fill="#8662ee55" stroke="#c8a6fa" stroke-dasharray=".6 1.2"/>'
  if (i === 5)
    body +=
      '<path d="M-20 0C-27 3 -24 9 -33 8" stroke="#64bdb5" fill="none"/><ellipse cx="13" cy="2" rx="3" ry="5" fill="#8ad7ff7d"/>'
  for (let j = 0; j < (i === 0 ? 29 : 22); j++) {
    const a = j * 2.4 + i,
      r = Math.sqrt((j + 1) / 30)
    const x = Math.cos(a) * r * (i === 0 ? 24 : 16),
      y = Math.sin(a) * r * (i === 0 ? 19 : 13)
    const c = i >= 2 && r < 0.54 ? violet : j % 3 === 0 ? amber : mint
    body += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${i === 0 ? 1.42 : 0.86}" fill="${c}"/>`
  }
  return `<svg viewBox="-34 -25 68 50" aria-hidden="true"><g transform="rotate(-24)">${body}</g></svg>`
}

export function stagesPanel(session: Session, close: string) {
  const run = session.campaign
  const current = run.game.stage
  const practice = isPractice(session)
  const path = metabolism(run.game)
  const { times, total } = splits(run)
  const rows = stages
    .map((id) => {
      const entry = guide[id]
      const done =
        run.history.some((mark) => mark.stage === id) ||
        (current === id && (run.game.stage === '1D' ? run.game.world.adhesion : run.game.complete))
      const seconds = times[id]
      const active = id === current
      const action = active ? 'campaign' : 'practice-' + id
      const label = active ? 'Continuar' : 'Practicar'
      return `<button data-act="${action}" class="chapter ${active ? 'current' : ''}">
      ${specimen(id)}
      <span class="chapter-copy"><strong><b>${id}</b> ${entry.name}${done ? ' ✓' : ''}</strong>
      <span>${entry.goal}</span></span><span class="chapter-action">${seconds !== undefined ? '<time>' + formatTime(seconds) + '</time>' : ''}${label} →</span>
    </button>`
    })
    .join('')
  return `<div class="itinerary" role="group">
    ${close}
    <small>Evolution · ${practice ? 'Modo de práctica' : 'Campaña unicelular'}</small>
    <h1 id="heading">Etapas del linaje ${times[current] !== undefined ? '<time title="Tiempo de simulación de las etapas conservadas">' + formatTime(total) + '</time>' : ''}</h1>
    <p>${run.game.stage === '1D' && run.game.world.adhesion ? 'Campaña completada' : 'Tu campaña está en ' + current}${path ? ' · ' + routeName[path] : ''}. Practicar otra etapa conserva tu partida.</p>
    <div class="chapters">${rows}</div>
    <button class="sea-entry" data-act="expedition">${waves}<span><strong>Marea salina</strong><span>Expedición opcional · 66 o 90 s · Tu campaña se conserva</span></span><kbd>X</kbd></button>
    ${session.legacy ? '<button class="legacy" data-act="legacy">Abrir partida anterior de la versión 0.2 →</button>' : ''}
    </div>`
}
