import {
  partnershipActions,
  partnershipControls,
  partnershipPanel,
  sampleNote,
} from './partnership.ts'
import { lagoonReadout } from '../sim/index.ts'
import { currentBalance } from '../campaign/research.ts'
import { treeButton, treePanel } from './research.ts'
import { balancePanel } from './balance.ts'
import { balanceButton, habitatChoices, substratePanel, metabolicHud } from './metabolicHud.ts'
import {
  cycleActions,
  cycleControls,
  cyclePanel,
  passageControls,
  passagePanel,
} from './lineage.ts'
import { inheritanceOf } from '../campaign/origin.ts'
import { record } from '../campaign/channel.ts'
import { notebook } from './notebook.ts'
import { membranePanel } from './channel.ts'
import {
  isOrigin,
  isPractice,
  metabolism,
  readings,
  stages,
  type Early,
  type Session,
} from '../campaign/index.ts'
import { formatTime, splits } from '../campaign/timing.ts'
import { waves } from '../expedition/panel.ts'
import { guide, routeName, routeNote, stagesPanel } from './guide.ts'
import { bonusPanel, updateBonus } from './bonus.ts'
import { fieldNotes } from './fieldNotes.ts'
import { drawCell } from '../art/cell.ts'
import {
  reach,
  habitatAt,
  DASH_COOLDOWN,
  HALF_WIDTH,
  HALF_HEIGHT,
  type World,
  type Trait,
  type Vec,
} from '../sim/index.ts'

export type Page =
  | World['phase']
  | 'pause'
  | 'help'
  | 'science'
  | 'confirm'
  | 'stages'
  | 'new'
  | 'bonus'
  | 'membrane'
  | 'notebook'
  | 'balance'
  | 'tree'
import { traits, alternatives } from './variants.ts'
const paths = {
  microscope:
    '<path d="m10 3 4 2-4 8-4-2zM7 12l-1 2m6-11 1-2M14 8a6.5 6.5 0 0 1 0 13H5m0-4h9m-6 0v4"/><circle cx="14" cy="8" r="1.6"/>',
  pause: '<path stroke-width="3.4" d="M8 5v14M16 5v14"/>',
  help: '<path d="M8 8a4 4 0 1 1 6 3.5c-1.4.8-2 1.2-2 3M12 19h.01" stroke-width="2.5"/>',
  sound: '<path d="M3 9h4l5-4v14l-5-4H3zM16 9a5 5 0 0 1 0 6M19 5a10 10 0 0 1 0 14"/>',
  silent: '<path d="M3 9h4l5-4v14l-5-4H3zM16 10l5 5m0-5-5 5"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  compass: '<circle cx="12" cy="12" r="9"/><path d="m16 8-2.5 5.5L8 16l2.5-5.5z"/>',
  dna: '<path d="M4 3c0 14 16 4 16 18M4 21C4 7 20 17 20 3M5 6h14M5 18h14M8 9h8M8 15h8"/>',
}
const icon = (name: keyof typeof paths) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name]}</svg>`
const control = (action: string, label: string, content: string) =>
  `<button type="button" data-act="${action}" title="${label}" aria-label="${label}">${content}</button>`
const num = (n: number) => String(n).padStart(2, '0')
const close = control('return', 'Volver · Esc', icon('close'))
const button = (key: string, text: string, primary = false) =>
  `<button class="row ${primary ? 'primary' : ''}" data-act="${key}">${text}</button>`
const entry = (k: string, v: string) =>
  `<div class="data"><span>${k}</span><strong>${v}</strong></div>`

function panel(session: Session, page: Page) {
  const game = session.active.game
  const id = game.stage
  const info = guide[id]
  const practice = isPractice(session)
  const title = (sub: string, head: string) => `<small>${sub}</small><h1 id="heading">${head}</h1>`
  const path = metabolism(game)
  const metabolic = path
    ? `<p class="inherited">${routeName[path]} · ${routeNote(session)}</p>`
    : ''
  const returnTrip =
    session.active !== session.campaign ? button('campaign', 'Volver a mi campaña') : ''
  if (page === 'tree') return treePanel(session.active)
  if (page === 'balance') {
    const reading = currentBalance(session.active)
    if (reading) return balancePanel(reading)
  }
  if (page === 'stages') return stagesPanel(session, close)
  if (page === 'membrane' && game.stage === '0B') return membranePanel(game)
  if (page === 'notebook' && game.stage === '0B')
    return notebook(record(game), session.active.previous)
  if (page === 'notebook' && session.active.notebook) {
    const { current, previous } = session.active.notebook
    return notebook(current, previous, true)
  }
  if (page === 'bonus') return bonusPanel(game)
  if (page === 'help') {
    const research = fieldNotes[id]
    const simple = game.stage !== '1D'
    const field = id === '0A' || id === '0B'
    const reference =
      id === '0A'
        ? [
            'https://doi.org/10.1101/cshperspect.a002212',
            'Schrum et al. · Origen de la vida celular',
          ]
        : id === '1A'
          ? [
              'https://openstax.org/books/biology-2e/pages/10-5-prokaryotic-cell-division',
              'OpenStax · División procariota',
            ]
          : id === '1B'
            ? [
                'https://openstax.org/books/biology-2e/pages/22-3-prokaryotic-metabolism',
                'OpenStax · Metabolismo procariota',
              ]
            : id === '1C'
              ? ['https://doi.org/10.1101/cshperspect.a011403', 'Gray · Evolución mitocondrial']
              : [
                  'https://openstax.org/books/biology-2e/pages/5-4-bulk-transport',
                  'OpenStax · Fagocitosis',
                ]
    const extra =
      id === '1D'
        ? 'Esquiva de lado cuando aparezca la línea roja.'
        : id === '0A'
          ? 'El pulso amplía el alcance del campo durante unos instantes.'
          : id === '1B'
            ? 'B abre el balance y T muestra lo que heredaste.'
            : ''
    return `<section class="manual">${close}${title('Etapa ' + id + ' · Guía de campo', info.name)}
      <div class="manual-columns"><div>
      <p>${info.detail} ${extra}</p>${metabolic}
      <div class="discovery">${sampleNote(game)}<div><strong>${research.title}</strong>${research.fact}</div><div><strong>En el juego</strong>${research.model}</div>${reference ? `<a href="${reference[0]}" target="_blank" rel="noreferrer">${reference[1]} ↗</a>` : ''}</div>
      </div><div>
      ${
        entry(field ? 'Desplazar' : 'Nadar', 'WASD o flechas') +
        entry(
          game.stage === '0B' && game.channel?.membrane ? 'Agitar' : info.verb,
          simple ? 'Mantener E' : 'Mantener E o clic',
        ) +
        (simple
          ? entry(
              'Mover y ' +
                (game.stage === '0B' && game.channel?.membrane
                  ? 'agitar'
                  : info.verb.toLowerCase()),
              'Mantener clic',
            )
          : '') +
        (id === '1A'
          ? entry('Crecer o reservar · Elegir hija', '1 o 2') + entry('Iniciar fisión', 'F')
          : '') +
        (id === '1C'
          ? entry('Guardar o compartir · Elegir hija', '1 o 2') + entry('Iniciar división', 'F')
          : '') +
        (game.stage === '1D' && game.world.lagoon
          ? entry('Enlazar o separarse', 'Q') + entry('Elegir hija', '1 o 2')
          : '') +
        entry(field ? 'Pulso' : 'Impulso', 'Espacio') +
        entry('Zoom', 'Rueda') +
        entry('Microscopio a media velocidad', 'V') +
        (simple ? '' : entry('Mapa y linaje', 'Tab')) +
        (session.active.notebook || (game.stage === '0B' && game.complete && game.channel?.membrane)
          ? entry('Cuaderno de 0B', 'N')
          : '') +
        entry('Árbol del linaje', 'T') +
        entry('Etapas', simple ? 'Tab o G' : 'G') +
        (session.active === session.legacy ? '' : entry('Ventaja de etapa', 'R')) +
        entry('Expedición opcional', 'X') +
        entry('Pausa', 'Esc')
      }
      </div></div>${button('return', 'Entendido', true)}</section>`
  }
  if (page === 'pause')
    return `<section>${close}${title(info.name + ' · ' + id, 'En pausa')}
      <p>${info.goal}</p>${button('return', 'Reanudar', true)}
      <div class="performance">${button('fps','FPS')+button('quality','Resolución')}</div>
      ${
        button('stages', 'Etapas del linaje') +
        button('expedition', 'Marea salina · X') +
        (session.active.notebook ? button('book', 'Cuaderno de 0B · N') : '') +
        (id === '1D' ? button('science', 'Mapa y linaje') : '') +
        button('help', 'Cómo jugar') +
        button('reset', 'Reiniciar etapa') +
        (returnTrip || button('new', 'Nueva campaña'))
      }</section>`
  if (page === 'confirm' || page === 'new') {
    const fresh = page === 'new'
    return `<section>${title(fresh ? 'Campaña' : info.name, fresh ? '¿Volver al origen?' : '¿Reiniciar la etapa?')}
      <p>${fresh ? 'Se borrará el progreso de la campaña y empezarás en química prebiótica.' : practice ? 'Volverás al comienzo de esta práctica. Tu campaña se conserva.' : 'Perderás el progreso de esta etapa. Las anteriores se conservarán.'}</p>
      ${button('return', 'Conservar partida', true) + button(fresh ? 'begin' : 'restart', 'Reiniciar')}</section>`
  }
  if (game.stage !== '1D') return ''
  const w = game.world
  const c = w.player
  const summary = `Generación ${num(c.generation)} · ${w.divisions} divisiones · ${w.meals} capturas`
  function variant(trait: Trait, n: number, action: string) {
    const [name, good, cost] = traits[trait]
    const daughter = page === 'daughter'
    const caption = daughter && !w.lagoon ? (n === 0 ? 'Rasgo original' : 'Rasgo elegido') : good
    return `<button class="choice" data-act="${action}" style="--n:${n}">
      <canvas width="840" height="810" data-trait="${trait}" data-mark="${w.player.symbiont ?? 0}"></canvas>
      <span class="name"><kbd>${n + 1}</kbd>${name}</span>
      ${daughter && w.lagoon ? `<span class="inheritedTrait">${trait === c.trait ? 'Rasgo parental' : 'Variación'} · ${Math.floor(w.daughters[n].energy)} de energía</span>` : ''}
      <span class="benefit">${caption}</span>
      ${daughter && !w.lagoon ? '' : `<span class="cost">${cost}</span>`}
    </button>`
  }
  switch (page) {
    case 'trait':
      return `<div class="selection">
        <div class="helix">${icon('dna')}</div>
        ${title('Biomasa completa · Gen. ' + num(c.generation), 'Elige un rasgo')}
        <p>Tu célula se divide. Una hija conserva tu forma y la otra recibe este rasgo.</p>
        <div class="choices">${alternatives(c.trait)
          .map((t, i) => variant(t, i, t))
          .join('')}</div>
        <p class="fine">Selecciona con el ratón o con las teclas 1, 2 y 3</p>
      </div>`
    case 'daughter':
      return `<div class="selection">
        ${title('Generación ' + num(c.generation + 1), '¿A qué hija seguirás?')}
        <p>La otra hija seguirá nadando por su cuenta. Tab muestra a ambas en el mapa.</p>
        <div class="choices pair">${w.daughters.map((d, i) => variant(d.trait, i, String(i))).join('')}</div>
        <p class="fine">Elige con el ratón o con las teclas 1 y 2</p>
      </div>`
    case 'science': {
      const l = w.lagoon
      const relatives = w.family.slice().sort((a, b) => a.id - b.id)
      return `<section class="science kinship">${close}${title('Microscopio · Tiempo detenido', habitatAt(c))}
      <canvas id="map" width="1050" height="490"></canvas>
      <div class="legend"><span>Tú</span><span>Linaje</span><span>Presas</span><span>Cazadores</span>${l?.passage ? '<span class="corridor">Zona pobre</span>' : ''}${l?.partner ? '<span class="assigned">Pariente</span>' : ''}</div>
      <div class="readings">
        <div>${entry('Célula', traits[c.trait][0])}${entry('Energía', Math.floor(c.energy) + ' / 100')}${entry('Biomasa', Math.floor(c.biomass) + ' / 100')}</div>
        <div>${entry('Generación', num(c.generation))}${entry('Capturas', String(w.meals))}${entry('Divisiones', String(w.divisions))}</div>
      </div>
      <div class="data objective"><span>Objetivo</span><strong>${w.lagoon ? lagoonReadout(w).hint : w.adhesion ? 'Comparte energía con tu linaje' : w.divisions === 0 ? 'Alcanza 100 de biomasa' : 'Completa la segunda división'}</strong></div><p class="lineage">${relatives.length ? 'Familia activa · ' + relatives.map((f) => traits[f.trait][0] + ' G' + num(f.generation) + (f.id === l?.partner ? ' ✧' : '')).join(' · ') : 'Aún no hay otras células de tu linaje en la laguna.'}</p>
      <p class="inherited">${l ? (c.symbiont === 2 ? 'Simbionte II · Réplica' : 'Simbionte I · Original') : ''}${path ? ' · ' + routeName[path] : ''}</p>${button('return', 'Volver · Tab', true)}</section>`
    }
    case 'won':
      return `<section><div class="helix">${icon('dna')}</div>${title((practice ? 'Práctica' : session.active === session.legacy ? 'Partida clásica' : 'Campaña completada') + ' · Hito 1D', 'Primer vínculo')}
        <p>${w.lagoon?.passage ? 'Las dos células cruzaron la zona pobre, se separaron y siguen vivas. Puedes volver a enlazarlas con Q mientras exploras.' : 'Tu linaje desarrolló la adhesión. Acércate a una pariente para compartir energía.'}</p>
        <p>${summary}${session.active === session.campaign ? '<br>Tiempo de simulación · ' + formatTime(splits(session.active).total) : ''}</p>${button('return', 'Seguir explorando', true) + button('stages', 'Ver etapas') + button('expedition', 'Expedición · Marea salina') + returnTrip}</section>`
    case 'lost':
      return `<section>${title('Etapa 1D · Protista complejo', 'Linaje extinto')}
      <p>Se agotó la energía de tu última célula. Sigue las corrientes doradas para recuperar tus reservas y evita el ataque de los cazadores.</p>
      <p>${summary}</p>${button('restart', 'Reintentar 1D', true) + returnTrip}</section>`
    default:
      return ''
  }
}

function map(w: World, canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d')!
  const W = canvas.width,
    H = canvas.height
  const grad = ctx.createLinearGradient(0, 0, W, 0)
  grad.addColorStop(0, '#094738')
  grad.addColorStop(0.48, '#063544')
  grad.addColorStop(1, '#112249')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, W, H)
  ctx.strokeStyle = '#ffffff24'
  ctx.lineWidth = 2
  ctx.setLineDash([6, 9])
  for (let i = 1; i <= 2; i++) {
    ctx.beginPath()
    ctx.moveTo((W * i) / 3, 0)
    ctx.lineTo((W * i) / 3, H)
    ctx.stroke()
  }
  ctx.fillStyle = '#ffffff99'
  ctx.font = '600 20px "Manrope Variable"'
  ctx.textAlign = 'center'
  for (const x of [-1800, 0, 1800])
    ctx.fillText(habitatAt({ x, y: 0 }), W * 0.5 + (x * W) / (2 * HALF_WIDTH), 34)
  function dot(p: Vec, color: string, size: number) {
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.arc(
      ((p.x / HALF_WIDTH + 1) * W) / 2,
      50 + ((p.y / HALF_HEIGHT + 1) * (H - 50)) / 2,
      size,
      0,
      Math.PI * 2,
    )
    ctx.fill()
  }
  const passage = w.lagoon?.passage
  const x = (p: Vec) => ((p.x / HALF_WIDTH + 1) * W) / 2
  const y = (p: Vec) => 50 + ((p.y / HALF_HEIGHT + 1) * (H - 50)) / 2
  if (passage) {
    const a = x(passage.start),
      b = x(passage.end),
      h = (passage.halfWidth * (H - 50)) / (2 * HALF_HEIGHT)
    const mid = y(passage.start)
    ctx.fillStyle = '#ffbe6736'
    ctx.fillRect(a, mid - h, b - a, 2 * h)
    ctx.strokeStyle = '#f7c07a'
    ctx.strokeRect(a, mid - h, b - a, 2 * h)
    ctx.setLineDash([])
    ctx.lineWidth = 4
    const sign = Math.sign(b - a)
    for (let i = 1; i <= 4; i++) {
      const u = a + ((b - a) * i) / 5
      ctx.beginPath()
      ctx.moveTo(u - sign * 8, mid - 10)
      ctx.lineTo(u + sign * 5, mid)
      ctx.lineTo(u - sign * 8, mid + 10)
      ctx.stroke()
    }
  }
  w.food.forEach((p) => dot(p, '#f9c964a3', 2))
  w.prey.forEach((p) => dot(p, '#70cbea', 5))
  w.hunters.forEach((p) => dot(p, '#ff685c', 10))
  w.family.forEach((p) => {
    if (p.id === w.lagoon?.partner) {
      ctx.strokeStyle = '#a6e9ff'
      ctx.lineWidth = 3
      ctx.setLineDash([])
      ctx.beginPath()
      ctx.arc(x(p), y(p), 19, 0, 2 * Math.PI)
      ctx.stroke()
      if (w.lagoon.linked) {
        ctx.beginPath()
        ctx.moveTo(x(w.player), y(w.player))
        ctx.lineTo(x(p), y(p))
        ctx.stroke()
      }
    }
    dot(p, '#c9a3ff', 11)
  })
  dot(w.player, '#9fffdf50', 26)
  dot(w.player, '#80ffce', 14)
  dot(w.player, '#ffffff', 6)
}

export function interfaceLayer(action: (key: string) => void, project: (p: Vec) => Vec) {
  const hud = document.getElementById('hud')!,
    modal = document.getElementById('modal')!
  const message = document.getElementById('message')!
  hud.innerHTML = `<button class="field-title" data-act="stages" title="Etapas del linaje · G" aria-label="Ver etapas del linaje">
    <span>Etapas</span>${stages.map((id) => `<b data-step="${id}">${id}</b>`).join('')}
    </button>
    ${treeButton}${habitatChoices}<aside class="lifeline">
      <header id="stageLabel"></header>
      <h2 id="stageName"></h2><div id="kind" hidden></div>
      <div id="generation"><span id="morph">Generalista</span> <span>Gen. <b id="gen">01</b></span></div>
      <div class="metric"><label>Energía disponible</label><div class="meter" role="meter"><i id="energy"></i></div><span id="energyValue"></span></div>
      <div class="metric matter"><label>Biomasa</label><div class="meter" role="meter"><i id="mass"></i></div><span id="massValue"></span></div>
      <div id="mixture" hidden>
        <div><span id="mintCount"></span><span id="amberCount"></span></div>
        <div id="segments"></div>
      </div>
      ${cyclePanel}${substratePanel}${partnershipPanel}<div id="exchange" hidden>Flujo neto <span id="flux"></span></div><div id="activity">
        <header id="state"></header>
        <div id="note"></div>
        <div id="capture" hidden><i></i></div>
        ${cycleActions}${partnershipActions}<div id="pathways" hidden>
          <button data-act="light"><kbd>1</kbd><span>Fototrofía<small>Sigue la luz y guarda carbono para la sombra.</small></span></button>
          <button data-act="mineral"><kbd>2</kbd><span>Quimiolitotrofía<small>Busca el cruce del donador y el aceptor.</small></span></button>
        </div>
        <div id="route" hidden></div><div id="rate"></div>
        <button id="bonus" data-act="bonus" hidden></button>
        <button id="book" data-act="book" hidden>Cuaderno de campo <kbd>N</kbd></button><button id="advance" data-act="advance" hidden></button>
      </div>
      <footer>
        <button data-act="campaign" id="back" hidden>Volver a mi campaña</button>
        ${balanceButton}<button data-act="observe" aria-pressed="false" title="Observar a media velocidad · V">${icon('microscope')}<span>Microscopio</span><kbd>V</kbd></button>
        <button id="location" data-act="science">${icon('compass')}<span>Laguna cálida</span><kbd>TAB</kbd></button>
        <nav>${control('sound', 'Silenciar · M', icon('sound')) + control('help', 'Cómo jugar · H', icon('help')) + control('pause', 'Pausa · Esc', icon('pause')) + control('expedition', 'Expedición · Marea salina · X', waves + '<kbd>X</kbd>')}</nav>
      </footer>
    </aside>
    <div class="controls">
      <span><kbd>WASD</kbd><span id="moveVerb"></span></span>
      <span id="feed"><kbd>E</kbd><span id="feedVerb"></span></span>
      <span><kbd id="boost">Espacio</kbd><span id="pulseVerb"></span></span>
      <span><kbd>Rueda</kbd> Zoom</span>
    </div>${passagePanel}`
  const metabolic = metabolicHud(hud, project),
    partnership = partnershipControls(hud),
    cycle = cycleControls(hud),
    passage = passageControls(hud)
  const byId = (id: string) => document.getElementById(id)!
  const put = (el: Element, value: string) => {
    if (el.textContent !== value) el.textContent = value
  }
  const bonus = byId('bonus') as HTMLButtonElement
  const stageLabel = byId('stageLabel'),
    stageName = byId('stageName'),
    generationRow = byId('generation')
  const route = byId('route'),
    advance = byId('advance'),
    pathways = byId('pathways'),
    location = byId('location')
  const metrics = Array.from(hud.querySelectorAll('.metric label'))
  const track = Array.from(hud.querySelectorAll<HTMLElement>('[data-step]'))
  const state = document.getElementById('state')!
  const note = document.getElementById('note')!
  const capture = hud.querySelector<HTMLElement>('#capture i')!
  const gen = document.getElementById('gen')!,
    energy = document.getElementById('energy')!,
    mass = document.getElementById('mass')!
  const boost = document.getElementById('boost')!,
    feeding = document.getElementById('feed')!
  const region = hud.querySelector('#location span')!
  const sound = hud.querySelector<HTMLButtonElement>('[data-act="sound"]')!
  const observer = hud.querySelector<HTMLButtonElement>('[data-act="observe"]')!
  const morph = document.getElementById('morph')!
  const rate = document.getElementById('rate')!
  let timeout = 0,
    last = 0,
    choices: HTMLCanvasElement[] = []
  const say = (text: string, duration = 2400) => {
    clearTimeout(timeout)
    message.textContent = text
    message.classList.toggle('shown', !!text)
    timeout = window.setTimeout(() => message.classList.remove('shown'), duration)
  }
  for (const node of [hud, modal]) {
    node.addEventListener('click', (e) => {
      const button = (e.target as Element).closest('button')
      if (button?.dataset.act) {
        button.blur()
        action(button.dataset.act)
      }
    })
  }
  function paint(now: number) {
    if (!choices.length || now - last < 48) return
    last = now
    for (const surface of choices) {
      const trait = surface.dataset.trait as Trait
      const ctx = surface.getContext('2d')!
      const active = surface.parentElement!.matches(':hover,:focus-visible')
      const fast = trait === 'speed' || trait === 'base'
      const s =
        (trait === 'speed' ? 2.14 : trait === 'filter' ? 2.62 : trait === 'base' ? 2.11 : 2.55) *
        (active ? 1.06 : 1)
      ctx.clearRect(0, 0, surface.width, surface.height)
      ctx.save()
      ctx.translate(420 + (fast ? 85 : 0), 405 + (fast ? -73 : trait === 'filter' ? 46 : 0))
      if (trait === 'filter') {
        for (let j = 0; j < 112; j++) {
          const t = (now * 0.00039 + j * 0.618034) % 1
          const x = Math.cos(10 * t + j * 0.01) * 86 * (1 - t) + 59 * Math.sin(j * 59)
          const y = -402 + t * 310
          ctx.beginPath()
          ctx.arc(x, y, 1 + 1.9 * (1 + Math.cos(j * 66)), 0, Math.PI * 2)
          ctx.fillStyle = 'rgba(255,194,73,' + Math.sin(Math.PI * t) + ')'
          ctx.fill()
        }
      }
      ctx.rotate(trait === 'filter' ? -Math.PI / 2 : trait === 'armor' ? -0.58 : -0.76)
      ctx.scale(s, s)
      drawCell(ctx, now / 1000, trait, 0, active ? 0.95 : 0.25, 0, undefined, {
        symbiont: surface.dataset.mark === '2' ? 2 : surface.dataset.mark === '1' ? 1 : undefined,
      })
      ctx.restore()
    }
  }
  function meter(el: HTMLElement, name: string, value: number, max = 100, precise = false) {
    const p = el.parentElement!
    const n = Math.max(
      0,
      Math.min(
        max,
        max === 100 ? (precise ? Number(value.toFixed(1)) : Math.floor(value + 1e-7)) : value,
      ),
    )
    const label = metrics[el === energy ? 0 : 1]
    put(label, name)
    const text =
      max === 100
        ? (precise ? n.toFixed(1).replace('.', ',') : String(n)) +
          (hud.classList.contains('crossing') ? ' %' : '')
        : String(n).replace('.', ',') + ' / ' + max
    if (p.getAttribute('aria-label') !== name) p.setAttribute('aria-label', name)
    if (p.getAttribute('aria-valuemax') !== String(max))
      p.setAttribute('aria-valuemax', String(max))
    if (p.getAttribute('aria-valuenow') !== String(n)) p.setAttribute('aria-valuenow', String(n))
    put(p.nextElementSibling!, text)
    el.style.transform = 'scaleX(' + Math.min(1, value / max) + ')'
  }
  function describe(session: Session) {
    const { game } = session.active
    const id = game.stage
    const late = id === '1D'
    const field = id === '0A' || id === '0B'
    const details = guide[id]
    hud.dataset.stage = id
    const ch = game.stage === '0B' ? game.channel : undefined
    hud.classList.toggle('crossing', !!ch?.membrane)
    cycle.hide()
    metabolic.describe(session.active)
    partnership.describe(game)
    byId('mixture').hidden = game.stage !== '0A' || !game.assembly
    passage.countdown(0)
    byId('book').hidden = true
    byId('kind').hidden = byId('exchange').hidden = !ch?.membrane
    if (ch?.membrane)
      put(byId('kind'), ch.membrane === 'rapid' ? 'Intercambio rápido' : 'Retención')
    stageLabel.textContent =
      (isPractice(session)
        ? 'Práctica'
        : session.active === session.legacy
          ? 'Partida clásica'
          : 'Etapa') +
      ' ' +
      id
    stageName.textContent = game.stage === '1B' && game.route ? routeName[game.route] : details.name
    generationRow.hidden = !late
    byId('back').hidden = session.active === session.campaign
    byId('moveVerb').textContent = id === '0A' ? 'Mover campo' : id === '0B' ? 'Mover' : 'Nadar'
    byId('feedVerb').textContent = ch?.membrane ? 'Agitar' : details.verb
    byId('pulseVerb').textContent = field ? 'Pulso' : 'Impulso'
    feeding.title = ch?.membrane
      ? 'Mantén E o el clic para acelerar el intercambio'
      : late
        ? 'Mantén E o el clic junto a una presa azul'
        : 'Mantén E o el clic para ' + details.verb.toLowerCase()
    location.title = late ? 'Mapa y linaje · Tab' : 'Etapas del linaje · Tab'
    if (!late) region.textContent = 'Etapas del linaje'
    track.forEach((node) => {
      const current = node.dataset.step === id
      node.classList.toggle('here', current)
      node.classList.toggle(
        'done',
        session.active.history.some((h) => h.stage === node.dataset.step),
      )
    })
    pathways.hidden = advance.hidden = capture.parentElement!.hidden = true
    energy.classList.remove('low')
    state.classList.remove('warning')
    hud.classList.remove('achieved')
    put(state, '')
    const path = metabolism(game)
    route.hidden = !path
    if (path) {
      route.textContent = routeName[path]
      route.title = routeNote(session)
    }
    if (!late)
      advance.innerHTML = 'Avanzar a ' + stages[stages.indexOf(id) + 1] + ' <kbd>Enter ↵</kbd>'
  }
  function updateEarly(game: Early, feed: boolean) {
    const info = readings(game)
    const first = info.meters[0],
      second = info.meters[1]
    meter(energy, first.name, first.value, first.max)
    if (game.stage === '0A' && game.assembly) {
      const h = inheritanceOf(game)
      put(byId('mintCount'), h.mint + ' turquesa')
      put(byId('amberCount'), h.amber + ' ámbar')
      put(byId('segments'), 'Membrana inicial en 0B · ' + h.segments + '/20')
    }
    if (game.stage === '1A' && game.cycle) {
      meter(mass, 'Biomasa', game.biomass)
      cycle.update(game)
    } else if (game.stage === '1C' && game.symbiosis) {
      meter(mass, second.name, Number(second.value.toFixed(1)), second.max)
      partnership.update(game)
    } else meter(mass, second.name, second.value, second.max)
    if (game.stage === '0B' && game.channel?.membrane) {
      const ch = game.channel
      const flux = byId('flux')
      const atRest = Math.abs(ch.net) < 0.0005
      const direction = atRest ? 'even' : ch.net > 0 ? 'in' : 'out'
      const value = Math.abs(ch.net).toFixed(3).replace('.', ',')
      if (flux.dataset.direction !== direction) flux.dataset.direction = direction
      put(flux, atRest ? '≈ 0 u/s' : (ch.net > 0 ? 'Entra ' : 'Sale ') + value + ' u/s')
      byId('book').hidden = !game.complete
    }
    if (game.stage === '1B' && game.metabolism) metabolic.update(game)
    if (game.stage === '1A' && game.depleted)
      byId('lineageTree').classList.toggle('ready', !game.strategy && !game.fission)
    const select = game.stage === '1B' && !game.route
    const entry = guide[game.stage]
    put(state, game.complete ? entry.result : info.status)
    put(
      note,
      game.complete
        ? game.stage === '0A' && game.assembly
          ? info.hint
          : entry.bridge
        : select
          ? 'Elige la fuente de energía. Ambas rutas necesitan carbono ámbar para crecer.'
          : info.hint,
    )
    pathways.hidden = !select
    advance.hidden = !game.complete
    route.hidden = !game.route || game.stage === '1B' || (game.stage === '1C' && !!game.fission)
    if (game.route) put(route, routeName[game.route])
    hud.classList.toggle('achieved', game.complete)
    capture.parentElement!.hidden = game.complete || select
    capture.style.transform = 'scaleX(' + Math.max(0, Math.min(1, info.progress)) + ')'
    const cooldown = isOrigin(game)
      ? 4
      : (game.route === 'mineral' ? 1.45 : 2) * (game.bonus === 'mobility' ? 0.7 : 1)
    boost.style.setProperty('--charge', (1 - game.cooldown / cooldown) * 100 + '%')
    boost.classList.toggle('charging', game.cooldown > 0)
    feeding.classList.toggle('on', feed && !game.complete)
    if (hud.classList.contains('observing')) put(rate, Math.floor(game.time) + ' s de simulación')
  }
  return {
    describe,
    passage,
    say,
    animate: paint,
    observe(on: boolean) {
      hud.classList.toggle('observing', on)
      observer.setAttribute('aria-pressed', String(on))
      observer.title = on
        ? 'Volver al juego a velocidad normal · V'
        : 'Observar la célula a media velocidad · V'
      observer.querySelector('span')!.textContent = on ? 'Microscopio · 0,5×' : 'Microscopio'
    },
    sound(on: boolean) {
      sound.innerHTML = icon(on ? 'sound' : 'silent')
      sound.title = on ? 'Silenciar · M' : 'Activar sonido · M'
      sound.setAttribute('aria-label', sound.title)
    },
    show(session: Session, page: Page) {
      const playing = page === 'playing'
      hud.hidden = !playing
      modal.hidden = playing
      message.hidden = !playing
      modal.innerHTML = panel(session, page)
      modal.className = page
      choices = Array.from(modal.querySelectorAll('canvas[data-trait]'))
      if (page === 'science' && session.active.game.stage === '1D')
        map(session.active.game.world, modal.querySelector('#map')!)
      if (!playing) {
        modal.scrollTop = 0
        modal.setAttribute('role', 'dialog')
        modal.setAttribute('aria-labelledby', 'heading')
      }
      last = -100
      paint(performance.now())
    },
    update(session: Session, started: boolean, feed: boolean) {
      const game = session.active.game
      updateBonus(bonus, session, feed)
      if (game.stage !== '1D') return updateEarly(game, feed)
      const w = game.world
      const c = w.player,
        biome = habitatAt(c)
      if (hud.classList.contains('observing')) {
        const speed =
          (Math.hypot(c.vx, c.vy) / (2 * c.r)).toFixed(1).replace('.', ',') + ' diámetros/s'
        if (rate.textContent !== speed) rate.textContent = speed
      }
      const name = traits[c.trait][0]
      if (morph.textContent !== name) morph.textContent = name
      const nearby = w.prey.some(
        (p) =>
          Math.hypot(p.x - c.x, p.y - c.y) <= reach(c) + p.r &&
          !w.family.some((f) => f.target === p.id),
      )
      const threat = w.hunters.some(
        (h) =>
          (h.state === 'warn' || h.state === 'attack') && Math.hypot(h.x - c.x, h.y - c.y) < 700,
      )
      const goal = w.lagoon && lagoonReadout(w)
      if (w.lagoon) partnership.protozoan(w)
      const [title, line] = threat
        ? ['Peligro', 'Usa Espacio para esquivar la embestida.']
        : goal && (w.divisions >= 2 || c.vacuole || c.feeding || (!nearby && c.energy >= 30))
          ? [goal.status, goal.hint]
          : c.feeding
            ? ['Fagocitosis', 'Mantén E o el clic hasta completar la captura.']
            : nearby
              ? ['Presa al alcance', 'Mantén E para engullir a la presa azul.']
              : c.energy < 30
                ? ['Energía baja', 'Busca una nube ámbar para recuperar energía.']
                : w.adhesion
                  ? ['Adhesión', 'Acércate a tu linaje para intercambiar energía.']
                  : [
                      'División celular',
                      'Absorbe las partículas ámbar hasta llegar a 100 de biomasa.',
                    ]
      if (state.textContent !== title || note.textContent !== line) {
        state.textContent = title
        note.textContent = line
        state.classList.toggle('warning', threat)
      }
      capture.parentElement!.hidden = !c.feeding
      capture.style.transform = 'scaleX(' + c.feeding + ')'
      const generation = num(c.generation)
      if (gen.textContent !== generation) gen.textContent = generation
      meter(energy, 'Energía disponible', c.energy, 100, w.lagoon?.linked)
      meter(mass, 'Biomasa', c.biomass)
      energy.classList.toggle('low', c.energy < 22)
      if (region.textContent !== biome) {
        region.textContent = biome
        if (started) say(biome, 1500)
      }
      const cooldown = DASH_COOLDOWN * (w.bonus === 'mobility' ? 0.7 : 1) * (c.vacuole ? 1.35 : 1)
      boost.style.setProperty('--charge', Math.max(0, 1 - c.cooldown / cooldown) * 100 + '%')
      boost.classList.toggle('charging', c.cooldown > 0)
      feeding.classList.toggle('on', feed)
      if (!started) feeding.title = 'Mantén E o el clic junto a la célula azul'
    },
  }
}
