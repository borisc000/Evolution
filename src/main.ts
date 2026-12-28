import '@fontsource-variable/manrope'
import './style.css'
import {
  createWorld,
  step,
  chooseDaughter,
  chooseTrait,
  resumeWorld,
  type Trait,
  type World,
  type Vec,
} from './sim/index.ts'
import { microscope } from './render/stage.ts'
import { interfaceLayer, type Page } from './ui/interface.ts'
import { alternatives } from './ui/variants.ts'
import { effects } from './ui/sound.ts'

const canvas = document.querySelector<HTMLCanvasElement>('#stage')!
const boot = document.getElementById('boot')!
const saveKey = 'evolution.unicellular.1'
function lastWorld(): World | undefined {
  try {
    const state = JSON.parse(localStorage.getItem(saveKey) || 'null')
    if (state?.player && state?.family && state?.phase !== 'lost') return state
  } catch {
    /* Private browsing may disable local storage. */
  }
}

function start() {
  const stage = microscope(canvas)
  const audio = effects()
  let w = lastWorld() ?? createWorld(43)
  let observing = false
  let started = false,
    view: Page = 'playing',
    previous: Page = 'playing'
  const held = new Set<string>()
  let mouse: Vec | null = null,
    down = false,
    dash = false
  const ui = interfaceLayer(action)
  function save() {
    try {
      if (w.phase === 'lost' || !w.time) localStorage.removeItem(saveKey)
      else localStorage.setItem(saveKey, JSON.stringify(w))
    } catch {
      /* A session still works without persistence. */
    }
  }
  function clear() {
    held.clear()
    dash = false
    down = false
    mouse = null
  }
  function show(page: Page) {
    clear()
    view = page
    ui.show(w, page)
    if (page !== 'playing') save()
  }
  function processEvents() {
    for (const e of w.events) {
      stage.onEvent(e)
      audio.play(e.type)
      if (e.type === 'inherit') ui.say('Continúas como otra célula de tu linaje')
      if (e.type === 'hurt') ui.say('¡Impacto! Usa el impulso para esquivar', 1500)
      if (e.type === 'meal' && w.meals === 1)
        ui.say('Primera captura · Llena la biomasa para dividirte')
    }
    if (view !== w.phase) show(w.phase)
  }
  function action(key: string) {
    audio.unlock()
    if (key === 'observe' && view === 'playing') {
      observing = !observing
      ui.observe(observing)
      return
    }
    if (key === 'sound') {
      ui.sound(audio.toggle())
      return
    }
    if (key === 'pause' && view === 'playing') {
      show('pause')
      return
    }
    if (key === 'help' || key === 'science') {
      if (view === key) {
        show(previous)
        return
      }
      if (view === 'playing' || view === 'pause') {
        previous = view
        show(key)
      }
      return
    }
    if (key === 'return') {
      if (view === 'pause' || view === 'confirm') show(view === 'confirm' ? 'pause' : 'playing')
      else if (view === 'science' || view === 'help') show(previous)
      else if (view === 'won') {
        resumeWorld(w)
        show('playing')
        save()
      }
    } else if (key === 'reset') show('confirm')
    else if (key === 'restart') {
      w = createWorld(Math.floor(Math.random() * 4294967296))
      stage.reset()
      observing = false
      ui.observe(false)
      started = false
      lastHint = 0
      show('playing')
      save()
      ui.say('')
    } else if (view === 'trait' && alternatives(w.player.trait).includes(key as Trait)) {
      chooseTrait(w, key as Trait)
      processEvents()
    } else if (view === 'daughter' && (key === '0' || key === '1')) {
      chooseDaughter(w, key === '0' ? 0 : 1)
      processEvents()
      if (w.phase === 'playing') ui.say('Tu otra hija sigue viva · Tab para ver el linaje')
      save()
    }
  }
  const moves = [
    'KeyW',
    'KeyA',
    'KeyS',
    'KeyD',
    'KeyE',
    'ArrowUp',
    'ArrowLeft',
    'ArrowDown',
    'ArrowRight',
    'Space',
  ]
  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return
    const code = e.code
    if (view !== 'playing' && code === 'Tab' && view !== 'science') {
      // Trap tab focus in the open dialog and allow confirmation with Enter or Space.
      e.preventDefault()
      const buttons = Array.from(document.querySelectorAll<HTMLButtonElement>('#modal button'))
      const index = buttons.indexOf(document.activeElement as HTMLButtonElement)
      buttons[
        (index + (e.shiftKey ? (index < 0 ? 0 : -1) : 1) + buttons.length) % buttons.length
      ]?.focus()
      return
    }
    if ((view === 'playing' && moves.includes(code)) || code === 'Tab' || code === 'Escape')
      e.preventDefault()
    if (e.repeat) return
    if (code === 'Escape' || code === 'KeyP') {
      action(view === 'playing' ? 'pause' : 'return')
      return
    }
    if (code === 'Tab') {
      action('science')
      return
    }
    if (code === 'KeyH' || e.key === '?') {
      action('help')
      return
    }
    if (code === 'KeyV') {
      action('observe')
      return
    }
    if (code === 'KeyM') {
      action('sound')
      return
    }
    if (view !== 'playing') {
      const digit = Number(e.key)
      if (view === 'trait' && digit > 0 && digit <= 3)
        action(alternatives(w.player.trait)[digit - 1])
      else if (view === 'daughter' && (digit === 1 || digit === 2)) action(String(digit - 1))
      else if (code === 'Enter' && document.activeElement === document.body)
        action(view === 'lost' ? 'restart' : 'return')
      return
    }
    if (!moves.includes(code)) return
    audio.unlock()
    started = true
    held.add(code)
    if (code === 'Space') {
      if (w.player.energy <= 4) ui.say('Necesitas más energía para el impulso', 1250)
      else dash = true
    }
  })
  window.addEventListener('keyup', (e) => held.delete(e.code))
  canvas.addEventListener('pointerdown', (e) => {
    if (view !== 'playing' || e.button !== 0) return
    canvas.setPointerCapture(e.pointerId)
    mouse = { x: e.clientX, y: e.clientY }
    down = true
    started = true
    audio.unlock()
  })
  canvas.addEventListener('pointermove', (e) => {
    if (view === 'playing' && started) mouse = { x: e.clientX, y: e.clientY }
  })
  canvas.addEventListener('pointerleave', () => {
    if (!down) mouse = null
  })
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture'])
    canvas.addEventListener(ev, () => {
      down = false
    })
  canvas.addEventListener(
    'wheel',
    (e) => {
      if (view === 'playing') {
        e.preventDefault()
        stage.zoomBy(Math.exp(-e.deltaY * 0.001), observing)
      }
    },
    { passive: false },
  )
  window.addEventListener('blur', () => {
    clear()
    if (started && view === 'playing') show('pause')
  })
  window.addEventListener('pagehide', save)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      save()
      if (started && view === 'playing') show('pause')
    }
  })
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault()
    save()
    show('pause')
  })
  canvas.addEventListener('webglcontextrestored', () => location.reload())
  const pressed = (k: string, alt: string) => Number(held.has(k) || held.has(alt))
  let lastHint = 0
  let last = performance.now(),
    checkpoint = w.time,
    drawn = false
  function frame(now: number) {
    const dt = Math.min(0.1, Math.max(0, (now - last) / 1000))
    last = now
    if (started && view === 'playing') {
      const simDt = observing ? dt / 2 : dt
      step(
        w,
        {
          x: pressed('KeyD', 'ArrowRight') - pressed('KeyA', 'ArrowLeft'),
          y: pressed('KeyS', 'ArrowDown') - pressed('KeyW', 'ArrowUp'),
          aim: mouse && (down || !held.has('KeyE')) ? stage.worldAt(mouse) : null,
          feed: down || held.has('KeyE'),
          dash,
        },
        simDt,
      )
      if (simDt >= 1 / 60 || w.remainder < simDt) dash = false
      processEvents()
      if (started && w.time > lastHint + 7 && view === 'playing' && w.meals === 0 && w.time < 28) {
        ui.say('Mantén E cerca de una célula azul para engullirla')
        lastHint = w.time
      }
      if (Math.abs(w.time - checkpoint) > 4) {
        save()
        checkpoint = w.time
      }
    }
    if (view === 'playing' || !drawn) {
      stage.render(w, dt, started || w.time > 0, observing)
      ui.update(w, started, down || held.has('KeyE'))
      if (!drawn) {
        boot.hidden = true
        drawn = true
      }
    }
    ui.animate(now)
    requestAnimationFrame(frame)
  }
  show(w.phase)
  ui.sound(audio.enabled())
  if (w.time > 0 && view === 'playing') ui.say('Linaje recuperado · Muévete para continuar', 4200)
  requestAnimationFrame(frame)
}
try {
  start()
} catch (err) {
  console.error(err)
  boot.textContent =
    'No se pudo abrir el ecosistema. Activa WebGL 2 y la aceleración gráfica en el navegador.'
}
