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

export type Page = World['phase'] | 'pause' | 'help' | 'science' | 'confirm'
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

function panel(w: World, page: Page) {
  const c = w.player
  const summary = `Generación ${num(c.generation)} · ${w.divisions} divisiones · ${w.meals} capturas`
  const title = (sub: string, head: string) => `<small>${sub}</small><h1 id="heading">${head}</h1>`
  function variant(trait: Trait, n: number, action: string) {
    const [name, good, cost] = traits[trait]
    const daughter = page === 'daughter'
    const caption = daughter ? (n === 0 ? 'Rasgo original' : 'Rasgo elegido') : good
    return `<button class="choice" data-act="${action}" style="--n:${n}">
      <canvas width="840" height="810" data-trait="${trait}"></canvas>
      <span class="name"><kbd>${n + 1}</kbd>${name}</span>
      <span class="benefit">${caption}</span>
      ${daughter ? '' : `<span class="cost">${cost}</span>`}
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
        <p>La otra vivirá por su cuenta. Encuéntrala en el mapa de tu linaje.</p>
        <div class="choices pair">${w.daughters.map((d, i) => variant(d.trait, i, String(i))).join('')}</div>
        <p class="fine">Elige con el ratón o con las teclas 1 y 2</p>
      </div>`
    case 'science': {
      const relatives = w.family.slice().sort((a, b) => a.id - b.id)
      return `<section class="science">${close}${title('Microscopio · Tiempo detenido', habitatAt(c))}
      <canvas id="map" width="1050" height="490"></canvas>
      <div class="legend"><span>Tú</span><span>Linaje</span><span>Presas</span><span>Cazadores</span></div>
      <div class="readings">
        <div>${entry('Célula', traits[c.trait][0])}${entry('Energía', Math.floor(c.energy) + ' / 100')}${entry('Biomasa', Math.floor(c.biomass) + ' / 100')}</div>
        <div>${entry('Generación', num(c.generation))}${entry('Capturas', String(w.meals))}${entry('Divisiones', String(w.divisions))}</div>
      </div>
      <div class="data objective"><span>Objetivo</span><strong>${w.adhesion ? 'Comparte energía con tu linaje' : w.divisions === 0 ? 'Alcanza 100 de biomasa' : 'Completa la segunda división'}</strong></div><p class="lineage">${relatives.length ? 'Familia activa · ' + relatives.map((f) => traits[f.trait][0] + ' G' + num(f.generation)).join(' · ') : 'Aún no hay otras células de tu linaje en la laguna.'}</p>
      ${button('return', 'Volver · Tab', true)}</section>`
    }
    case 'help':
      return `<section>${close}${title('Etapa 01 · Unicelular', 'Cómo jugar')}
      <p>Llena la biomasa para dividirte. Completa dos divisiones para que tu familia pueda compartir energía.</p>
      ${entry('Nadar', 'WASD o flechas') + entry('Engullir una presa', 'Mantén clic o E') + entry('Impulso para esquivar', 'Espacio') + entry('Acercar o alejar', 'Rueda') + entry('Microscopio a media velocidad', 'V') + entry('Mapa y linaje', 'Tab') + entry('Pausar', 'Esc')}
      <p>Atraviesa las nubes ámbar para absorberlas. Para comer una célula azul, mantén E hasta llenar la barra de captura. Si ves una línea roja, esquiva de lado.</p>
      ${button('return', 'Entendido', true)}</section>`
    case 'pause':
      return `<section>${close}${title('Evolution · ' + habitatAt(c), 'En pausa')}
        <p>${summary}</p>${button('return', 'Reanudar', true)}
        ${button('science', 'Mapa y linaje') + button('help', 'Cómo jugar') + button('reset', 'Nueva partida')}</section>`
    case 'confirm':
      return `<section>${title('Nueva partida', '¿Reiniciar tu linaje?')}<p>Se perderá el progreso de esta partida. Empezarás con una célula nueva en la laguna.</p>
        ${button('return', 'Conservar partida', true) + button('restart', 'Reiniciar')}</section>`
    case 'won':
      return `<section><div class="helix">${icon('dna')}</div>${title('Hito alcanzado · Dos divisiones', 'Primer vínculo')}
        <p>Tu linaje desarrolló la adhesión. Acércate a una célula de tu familia para compartir energía si una de las dos tiene pocas reservas.</p>
        <p>${summary}</p>${button('return', 'Seguir explorando', true) + button('restart', 'Nueva partida')}</section>`
    case 'lost':
      return `<section>${title('Fin de la expedición', 'Linaje extinto')}
      <p>Se agotó la energía de tu última célula. Sigue las corrientes doradas para recuperar tus reservas y evita el ataque de los cazadores.</p>
      <p>${summary}</p>${button('restart', 'Volver a empezar', true)}</section>`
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
  w.food.forEach((p) => dot(p, '#f9c964a3', 2))
  w.prey.forEach((p) => dot(p, '#70cbea', 5))
  w.hunters.forEach((p) => dot(p, '#ff685c', 10))
  w.family.forEach((p) => dot(p, '#c9a3ff', 11))
  dot(w.player, '#9fffdf50', 26)
  dot(w.player, '#80ffce', 14)
  dot(w.player, '#ffffff', 6)
}

export function interfaceLayer(action: (key: string) => void) {
  const hud = document.getElementById('hud')!,
    modal = document.getElementById('modal')!
  const message = document.getElementById('message')!
  hud.innerHTML = `<div class="field-title">Vista celular</div>
    <aside class="lifeline">
      <header>Célula seguida</header>
      <div id="generation"><span id="morph">Generalista</span> <span>Gen. <b id="gen">01</b></span></div>
      <div class="metric">Energía disponible <div class="meter" role="meter" aria-label="Energía"><i id="energy"></i></div><span id="energyValue"></span></div>
      <div class="metric matter">Biomasa <div class="meter" role="meter" aria-label="Biomasa"><i id="mass"></i></div><span id="massValue"></span></div>
      <div id="activity">
        <header id="state">Presa al alcance</header>
        <div id="note">Mantén E para engullir a la presa azul.</div>
        <div id="rate"></div>
        <div id="capture"><i></i></div>
      </div>
      <footer>
        <button data-act="observe" aria-pressed="false" title="Observar la célula a media velocidad · V">${icon('microscope')}<span>Microscopio</span><kbd>V</kbd></button>
        <button id="location" data-act="science" title="Mapa y linaje · Tab">${icon('compass')}<span>Laguna cálida</span><kbd>TAB</kbd></button>
        <nav>${control('sound', 'Silenciar · M', icon('sound')) + control('help', 'Cómo jugar · H', icon('help')) + control('pause', 'Pausa · Esc', icon('pause'))}</nav>
      </footer>
    </aside>
    <div class="controls">
      <span><kbd>WASD</kbd> Nadar</span>
      <span id="feed"><kbd>E</kbd> Engullir</span>
      <span><kbd id="boost">Espacio</kbd> Impulso</span>
      <span><kbd>Rueda</kbd> Zoom</span>
    </div>`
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
      drawCell(ctx, now / 1000, trait, 0, active ? 0.95 : 0.25)
      ctx.restore()
    }
  }
  const meter = (el: HTMLElement, value: number) => {
    const pct = Math.floor(value)
    if (el.parentElement!.getAttribute('aria-valuenow') === String(pct)) return
    el.parentElement!.nextElementSibling!.textContent = String(pct)
    el.style.transform = 'scaleX(' + pct / 100 + ')'
    el.parentElement!.setAttribute('aria-valuenow', String(pct))
  }
  return {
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
    show(w: World, page: Page) {
      const playing = page === 'playing'
      hud.hidden = !playing
      modal.hidden = playing
      message.hidden = !playing
      modal.innerHTML = panel(w, page)
      modal.className = page
      choices = Array.from(modal.querySelectorAll('canvas[data-trait]'))
      if (page === 'science') map(w, modal.querySelector('#map')!)
      if (!playing) {
        modal.scrollTop = 0
        modal.setAttribute('role', 'dialog')
        modal.setAttribute('aria-labelledby', 'heading')
      }
      last = -100
      paint(performance.now())
    },
    update(w: World, started: boolean, feed: boolean) {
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
      const [title, line] = threat
        ? ['Peligro', 'Usa Espacio para esquivar la embestida.']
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
      if (state.textContent !== title) {
        state.textContent = title
        note.textContent = line
        state.classList.toggle('warning', threat)
      }
      capture.parentElement!.hidden = !c.feeding
      capture.style.transform = 'scaleX(' + c.feeding + ')'
      const generation = num(c.generation)
      if (gen.textContent !== generation) gen.textContent = generation
      meter(energy, c.energy)
      meter(mass, c.biomass)
      energy.classList.toggle('low', c.energy < 22)
      if (region.textContent !== biome) {
        region.textContent = biome
        if (started) say(biome, 1500)
      }
      boost.style.setProperty('--charge', (1 - c.cooldown / DASH_COOLDOWN) * 100 + '%')
      boost.classList.toggle('charging', c.cooldown > 0)
      feeding.classList.toggle('on', feed)
      if (!started) feeding.title = 'Mantén E o el clic junto a la célula azul'
    },
  }
}
