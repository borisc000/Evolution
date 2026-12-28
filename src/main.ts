import '@fontsource-variable/manrope'
import './style.css'
import './ui/campaign.css'
import './ui/bonus.css'
import './ui/channel.css'
import './ui/notebook.css'
import { bonusHolder, bonusOpen, offerBonus, deferBonus, chooseBonus } from './campaign/bonus.ts'
import { bonusName } from './ui/bonus.ts'
import {
  step,
  chooseDaughter,
  chooseTrait,
  resumeWorld,
  type Trait,
  type World,
  type Vec,
} from './sim/index.ts'
import {
  campaignKey,
  legacyKey,
  isOrigin,
  type Early,
  isPractice,
  metabolism,
  newJourney,
  nextStage,
  needsMembrane,
  selectMembrane,
  retryComparison,
  restartStage,
  restoreJourney,
  restoreLegacy,
  stages,
  stepEarly,
  type Journey,
  type Session,
} from './campaign/index.ts'
import { microscope } from './render/stage.ts'
import { interfaceLayer, type Page } from './ui/interface.ts'
import { alternatives } from './ui/variants.ts'
import { effects } from './ui/sound.ts'

const canvas = document.querySelector<HTMLCanvasElement>('#stage')!
const boot = document.getElementById('boot')!
function read(key: string) {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function cueStep(game: Early) {
  if (game.stage === '0B' && game.channel?.membrane) return game.channel.leg
  if (isOrigin(game)) return game.stage === '0A' ? game.bonds : game.lipids + game.nutrients
  return game.stage === '1C' ? game.food.length : Math.floor(game.biomass / 10)
}

function start() {
  const stage = microscope(canvas)
  const audio = effects()
  const campaign = restoreJourney(read(campaignKey)) ?? newJourney()
  const session: Session = { active: campaign, campaign, legacy: restoreLegacy(read(legacyKey)) }
  let observing = false,
    started = false,
    drawn = false
  let view: Page = 'playing',
    previous: Page = 'playing'
  const held = new Set<string>()
  let mouse: Vec | null = null,
    down = false,
    dash = false,
    choice: 1 | 2 | undefined
  let lastHint = 0,
    checkpoint = 0
  const ui = interfaceLayer(action)
  function save() {
    if (isPractice(session)) return
    try {
      const { active } = session
      if (active === session.campaign) localStorage.setItem(campaignKey, JSON.stringify(active))
      else if (active.game.stage === '1D')
        localStorage.setItem(legacyKey, JSON.stringify(active.game.world))
    } catch {
      /* Browsers with storage disabled can still play the campaign. */
    }
  }
  function clear() {
    held.clear()
    choice = undefined
    dash = down = false
    mouse = null
  }
  function show(page: Page) {
    clear()
    view = page
    ui.show(session, page)
    if (page !== 'playing') save()
  }
  function enter(run: Journey) {
    session.active = run
    const game = run.game
    stage.reset()
    started = observing = drawn = false
    previous = 'playing'
    checkpoint = game.stage === '1D' ? game.world.time : game.time
    lastHint = checkpoint
    ui.say('')
    ui.observe(false)
    ui.describe(session)
    const awaiting =
      run !== session.legacy && bonusOpen(game) && bonusHolder(game).bonus === 'ready'
    if (needsMembrane(game)) show('membrane')
    else if (game.stage === '0B' && game.complete && game.channel?.membrane) show('notebook')
    else show(awaiting ? 'bonus' : game.stage === '1D' ? game.world.phase : 'playing')
    save()
    if (checkpoint > 0 && view === 'playing' && (game.stage === '1D' || !game.complete))
      ui.say('Partida recuperada · Muévete para continuar', 3300)
  }
  function processEvents(w: World) {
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
    const run = session.active,
      game = run.game
    if (key === 'sound') {
      ui.sound(audio.toggle())
      return
    }
    if (view === 'membrane') {
      if ((key === 'rapid' || key === 'retentive') && selectMembrane(run, key)) {
        enter(run)
        ui.say('Mantén E dentro de la nube ámbar', 3200)
        audio.play('split')
      }
      return
    }
    if (key === 'book' && run.notebook && (view === 'playing' || view === 'pause')) {
      previous = view
      show('notebook')
      return
    }
    if (view === 'notebook' && run.notebook) {
      if (key === 'return' || key === 'book') show(previous)
      return
    }
    if (
      key === 'book' &&
      view === 'playing' &&
      game.stage === '0B' &&
      game.complete &&
      game.channel?.membrane
    ) {
      show('notebook')
      return
    }
    if (view === 'notebook' && key !== 'advance') {
      if (key === 'return' || key === 'book') show('playing')
      if (key === 'compare' && retryComparison(run)) {
        enter(run)
        ui.say('Misma corriente, otra membrana · Mantén E para empezar', 3400)
      }
      return
    }
    if (view === 'bonus') {
      if (key === 'return' || key === 'bonus') {
        deferBonus(game)
        show('playing')
        save()
      } else if ((key === 'focus' || key === 'mobility') && chooseBonus(game, key)) {
        show('playing')
        save()
        audio.play('split')
        ui.say(bonusName(game, key) + ' · Hasta el final de ' + game.stage)
      }
      return
    }
    if (key === 'bonus' && view === 'playing' && run !== session.legacy && bonusOpen(game)) {
      offerBonus(game, 'inspect')
      show('bonus')
      return
    }
    if (key === 'observe' && view === 'playing') {
      observing = !observing
      ui.observe(observing)
      return
    }
    if (key === 'advance' && (view === 'playing' || view === 'notebook')) {
      if (nextStage(run)) {
        audio.play('split')
        enter(run)
        if (game.stage === '0B' && game.channel?.membrane)
          ui.say(
            'Heredaste un ' +
              Number((game.channel.inside * 100).toFixed(1))
                .toString()
                .replace('.', ',') +
              ' %' +
              ' de reserva para crecer',
            3600,
          )
      }
      return
    }
    if (
      (key === 'light' || key === 'mineral') &&
      view === 'playing' &&
      game.stage === '1B' &&
      !game.route
    ) {
      choice = key === 'light' ? 1 : 2
      started = true
      return
    }
    if (key === 'campaign' || (key === 'legacy' && session.legacy)) {
      save()
      enter(key === 'campaign' ? session.campaign : session.legacy!)
      return
    }
    if (key.startsWith('practice-') && view === 'stages') {
      const id = stages.find((s) => key === 'practice-' + s)
      if (id) {
        save()
        enter(newJourney(43, id, metabolism(session.campaign.game)))
      }
      return
    }
    if (key === 'pause' && view === 'playing') {
      show('pause')
      return
    }
    if (key === 'science' && game.stage !== '1D') key = 'stages'
    if (key === 'help' || key === 'science' || key === 'stages') {
      if (view === key) {
        show(previous)
        return
      }
      if (view === 'playing' || view === 'pause' || view === 'won') {
        previous = view
        show(key)
      }
      return
    }
    if (key === 'return') {
      if (view === 'pause') show('playing')
      else if (view === 'confirm' || view === 'new') show('pause')
      else if (view === 'science' || view === 'help' || view === 'stages') show(previous)
      else if (view === 'won' && game.stage === '1D') {
        resumeWorld(game.world)
        show('playing')
        save()
      }
    } else if (key === 'reset' && view === 'pause') show('confirm')
    else if (key === 'new' && view === 'pause' && run === session.campaign) show('new')
    else if (key === 'begin' && view === 'new') {
      session.campaign = newJourney(Math.floor(Math.random() * 4294967296))
      enter(session.campaign)
    } else if (key === 'restart' && (view === 'confirm' || view === 'lost')) {
      restartStage(run)
      enter(run)
    } else if (game.stage === '1D') {
      const w = game.world
      if (view === 'trait' && alternatives(w.player.trait).includes(key as Trait)) {
        chooseTrait(w, key as Trait)
        processEvents(w)
      } else if (view === 'daughter' && (key === '0' || key === '1')) {
        chooseDaughter(w, key === '0' ? 0 : 1)
        processEvents(w)
        if (w.phase === 'playing') ui.say('Tu otra hija sigue viva · Tab para ver el linaje')
        save()
      }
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
    const code = e.code,
      game = session.active.game
    if (view === 'stages' && (code === 'ArrowDown' || code === 'ArrowUp')) {
      e.preventDefault()
      const buttons = Array.from(
        document.querySelectorAll<HTMLButtonElement>('#modal .chapter, #modal .legacy'),
      )
      const at = buttons.indexOf(document.activeElement as HTMLButtonElement)
      const start = code === 'ArrowUp' ? buttons.length - 1 : 0
      buttons[
        at < 0 ? start : (at + (code === 'ArrowUp' ? -1 : 1) + buttons.length) % buttons.length
      ]?.focus()
      return
    }
    if (view !== 'playing' && code === 'Tab' && view !== 'science' && view !== 'stages') {
      e.preventDefault()
      const buttons = Array.from(
        document.querySelectorAll<HTMLElement>(
          '#modal button, #modal input[type="radio"]:checked, #modal a[href]',
        ),
      )
      const at = buttons.indexOf(document.activeElement as HTMLElement)
      buttons[
        (at + (e.shiftKey ? (at < 0 ? 0 : -1) : 1) + buttons.length) % buttons.length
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
    if (code === 'Tab' || code === 'KeyG') {
      action(code === 'KeyG' || view === 'stages' ? 'stages' : 'science')
      return
    }
    if (code === 'KeyN') {
      action('book')
      return
    }
    if (code === 'KeyR') {
      action('bonus')
      return
    }
    if (code === 'KeyH' || e.key === '?') {
      action('help')
      return
    }
    if (code === 'KeyM') {
      action('sound')
      return
    }
    if (code === 'KeyV') {
      action('observe')
      return
    }
    if (view !== 'playing') {
      const digit = Number(e.key)
      if (view === 'membrane' && (digit === 1 || digit === 2))
        action(digit === 1 ? 'rapid' : 'retentive')
      else if (view === 'bonus' && (digit === 1 || digit === 2))
        action(digit === 1 ? 'focus' : 'mobility')
      else if (view === 'trait' && game.stage === '1D' && digit >= 1 && digit <= 3)
        action(alternatives(game.world.player.trait)[digit - 1])
      else if (view === 'daughter' && (digit === 1 || digit === 2)) action(String(digit - 1))
      else if (code === 'Enter' && document.activeElement === document.body)
        action(
          view === 'lost'
            ? 'restart'
            : view === 'notebook' && !session.active.notebook
              ? 'advance'
              : 'return',
        )
      return
    }
    if (game.stage !== '1D' && game.complete) {
      if (code === 'Enter' || code === 'NumpadEnter') {
        e.preventDefault()
        action('advance')
      }
      return
    }
    if (game.stage === '1B' && !game.route && !choice) {
      if (e.key === '1' || e.key === '2') action(e.key === '1' ? 'light' : 'mineral')
      // A player may already be holding the feed or movement keys while
      // selecting a pathway. The simulation still waits for the selection.
      else if (moves.includes(code) && code !== 'Space') held.add(code)
      return
    }
    if (!moves.includes(code)) return
    audio.unlock()
    started = true
    held.add(code)
    if (code === 'Space') {
      if (game.stage === '1D' && game.world.player.energy <= 4)
        ui.say('Necesitas más energía para el impulso', 1250)
      else dash = true
    }
  })
  window.addEventListener('keyup', (e) => held.delete(e.code))
  canvas.addEventListener('pointerdown', (e) => {
    const game = session.active.game
    if (
      view !== 'playing' ||
      e.button !== 0 ||
      (game.stage !== '1D' && game.complete) ||
      (game.stage === '1B' && !game.route && !choice)
    )
      return
    canvas.setPointerCapture(e.pointerId)
    mouse = { x: e.clientX, y: e.clientY }
    down = started = true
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
        stage.zoomBy(Math.exp(-e.deltaY * 0.001), observing, session.active.game.stage !== '1D')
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
    if (view === 'playing') show('pause')
  })
  canvas.addEventListener('webglcontextrestored', () => location.reload())
  const pressed = (k: string, alt: string) => Number(held.has(k) || held.has(alt))
  let last = performance.now()
  function frame(now: number) {
    const dt = Math.min(0.1, Math.max(0, (now - last) / 1000))
    last = now
    const run = session.active,
      game = run.game
    if (started && view === 'playing') {
      const simDt = observing ? dt / 2 : dt
      const input = {
        x: pressed('KeyD', 'ArrowRight') - pressed('KeyA', 'ArrowLeft'),
        y: pressed('KeyS', 'ArrowDown') - pressed('KeyW', 'ArrowUp'),
        aim:
          mouse && (down || (game.stage === '1D' && !held.has('KeyE')))
            ? stage.worldAt(mouse)
            : null,
        feed: down || held.has('KeyE'),
        dash,
        choice,
      }
      if (game.stage === '1D') {
        const w = game.world
        step(w, input, simDt)
        if (simDt >= 1 / 60 || w.remainder < simDt) dash = false
        processEvents(w)
        if (w.time > lastHint + 7 && view === 'playing' && w.meals === 0 && w.time < 28) {
          ui.say('Mantén E cerca de una célula azul para engullirla')
          lastHint = w.time
        }
      } else {
        const prior = cueStep(game)
        if (stepEarly(run, input, simDt)) {
          if (choice) {
            ui.describe(session)
            save()
            audio.play('split')
          }
          if (dash && game.cooldown > 0) audio.play('dash')
          dash = false
          choice = undefined
        }
        const current = cueStep(game)
        if (game.complete) {
          started = false
          clear()
          audio.play('won')
          if (game.stage === '0B' && game.channel?.membrane) show('notebook')
          else save()
        } else if (needsMembrane(game)) {
          started = false
          audio.play('split')
          show('membrane')
        } else if (prior !== current) {
          if (game.stage === '0B' && game.channel?.membrane) {
            ui.say('Destino alcanzado · Recarga en la nueva nube')
            save()
          }
          audio.play('food')
        }
      }
      if (view === 'playing' && run !== session.legacy && offerBonus(game, input)) {
        ui.say('')
        audio.play('meal')
        show('bonus')
      }
      const time = game.stage === '1D' ? game.world.time : game.time
      if (time - checkpoint > 3) {
        save()
        checkpoint = time
      }
    }
    if (view === 'playing' || !drawn) {
      if (game.stage === '1D')
        stage.render(game.world, dt, started || game.world.time > 0, observing)
      else stage.renderEarly(game, dt, observing)
      ui.update(session, started, down || held.has('KeyE'))
      boot.hidden = true
      drawn = true
    }
    ui.animate(now)
    requestAnimationFrame(frame)
  }
  const practice = new URLSearchParams(location.search).get('practice')
  const chapter = stages.find((id) => id === practice)
  enter(chapter ? newJourney(43, chapter, metabolism(campaign.game)) : campaign)
  ui.sound(audio.enabled())
  requestAnimationFrame(frame)
}
try {
  start()
} catch (err) {
  console.error(err)
  boot.textContent =
    'No se pudo abrir el ecosistema. Activa WebGL 2 y la aceleración gráfica en el navegador.'
}
