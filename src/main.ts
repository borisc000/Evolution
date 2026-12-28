import '@fontsource-variable/manrope'
import './style.css'
import { expedition } from './expedition/index.ts'
import type { Coast } from './expedition/tide.ts'
import './ui/campaign.css'
import './ui/bonus.css'
import './ui/channel.css'
import './ui/notebook.css'
import './ui/lineage.css'
import { lightSample, mineralSamples } from './campaign/metabolicWater.ts'
import { canStudy, selectTransport, isStrategy, currentBalance } from './campaign/research.ts'
import { canSplit } from './campaign/symbiosis.ts'
import { symbioticHit } from './campaign/symbioticArt.ts'
import { canDivide } from './campaign/microbe.ts'
import { bonusHolder, bonusOpen, offerBonus, deferBonus, chooseBonus } from './campaign/bonus.ts'
import { bonusName } from './ui/bonus.ts'
import {
  step,
  toggleLink,
  lagoonReadout,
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
import { displaySettings } from './ui/performance.ts'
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
  const query = new URLSearchParams(location.search)
  const display = displaySettings(
    (query.get('fps') ?? read('evolution.fps')) === '1',
    read('evolution.quality') === '1',
    stage.setEnhanced,
  )
  const direct = query.get('expedition')
  let excursion: ReturnType<typeof expedition> | undefined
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
    divide = false,
    choice: 1 | 2 | undefined
  let lastHint = 0,
    checkpoint = 0
  const ui = interfaceLayer(action, stage.screenAt)
  let transition: ReturnType<typeof stage.passage> | undefined
  let elapsed = 0,
    changed = false,
    departure: number | null = null

  function save() {
    if (excursion || isPractice(session)) return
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
    divide = dash = down = false
    mouse = null
  }
  function show(page: Page) {
    clear()
    view = page
    ui.show(session, page)
    if (page === 'pause') display.controls()
    if (page !== 'playing') save()
  }
  function sail(coast: Coast) {
    clear()
    ui.say('')
    excursion = expedition(stage, audio, coast, () => {
      excursion = undefined
      clear()
      drawn = false
      // Returning from the direct URL should not restart the trip on reload.
      if (query.has('expedition')) {
        query.delete('expedition')
        const page = new URL(location.href)
        page.search = query.toString()
        try {
          history.replaceState(null, '', page)
        } catch {
          /* file: may disallow history changes */
        }
      }
    })
  }
  function enter(run: Journey) {
    session.active = run
    const game = run.game
    departure = null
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
    else show(awaiting ? 'bonus' : game.stage === '1D' ? game.world.phase : 'playing')
    save()
    if (
      ((game.stage === '1A' && game.cycle) || (game.stage === '1C' && game.symbiosis)) &&
      game.fission > 0 &&
      !game.complete
    ) {
      // Division is already committed. Swimming and uptake are locked until
      // separation, so waiting for a movement key would strand this save.
      started = game.fission < 1
      if (started) ui.say('Partida recuperada · Continúa la fisión', 2200)
    } else if (game.stage === '0A' && game.assembly?.test && !game.complete) {
      started = true
    } else if (checkpoint > 0 && view === 'playing' && (game.stage === '1D' || !game.complete))
      ui.say('Partida recuperada · Muévete para continuar', 3300)
  }
  // The campaign already owns the next entry. A reload during the camera
  // movement resumes there, without applying a transfer or choice twice.
  function travel(from: Early) {
    departure = null
    elapsed = 0
    changed = false
    started = false
    const moving = [...held].filter((k) => k !== 'Space')
    const to = session.active.game
    checkpoint = lastHint = 0
    previous = 'playing'
    ui.say('')
    show('playing')
    for (const key of moving) held.add(key)
    transition = stage.passage(from, to, observing)
    ui.passage.begin(from, to, transition)
    save()
    audio.play('split')
  }
  function animateTravel(dt: number, skip = false) {
    const active = transition
    if (!active) return
    elapsed += dt
    const t = skip ? 1 : Math.min(1, elapsed / active.duration)
    active.render(t, dt)
    if (!changed && t >= 0.5) {
      changed = true
      ui.describe(session)
      ui.update(session, false, false)
    }
    ui.passage.at(t)
    if (t < 1) return
    transition = undefined
    ui.passage.end()
    const game = session.active.game
    // Carry continuous movement through the lens change, but never consume
    // an impulse or make a metabolism choice on the player's behalf.
    started = held.size > 0 && (game.stage !== '1B' || !!game.route)
    if (active.reduced || skip) ui.say(active.line, 4000)
    else if (game.stage === '1A')
      ui.say(
        'Reserva heredada · ' + game.reserve.toFixed(1).replace('.', ',') + ' de carbono',
        3000,
      )
    else if (game.stage === '0B' && game.channel?.membrane)
      ui.say('Mantén E dentro de la nube ámbar', 3000)
    if (bonusHolder(game).bonus === 'ready' && bonusOpen(game)) show('bonus')
  }
  function processEvents(w: World) {
    for (const e of w.events) {
      stage.onEvent(e)
      audio.play(e.type)
      if (e.type === 'inherit') ui.say('Continúas como otra célula de tu linaje')
      if (e.type === 'hurt') ui.say('¡Impacto! Usa el impulso para esquivar', 1500)
      if (e.type === 'meal' && w.meals === 1)
        ui.say(
          w.lagoon
            ? 'Digestión completa · La presa aporta energía y biomasa'
            : 'Primera captura · Llena la biomasa para dividirte',
        )
    }
    if (view !== w.phase) show(w.phase)
  }
  function action(key: string) {
    if (key === 'fps' || key === 'quality') {
      display.toggle(key)
      if (key === 'quality') drawn = false
      return
    }
    audio.unlock()
    const run = session.active,
      game = run.game
    if (key === 'sound') {
      ui.sound(audio.toggle())
      return
    }
    if (transition) {
      if (key === 'skip') animateTravel(0, true)
      return
    }
    if (key === 'expedition' && ['playing', 'pause', 'stages', 'won'].includes(view)) {
      sail('estuary')
      return
    }
    if (view === 'tree' || view === 'balance') {
      if (key === 'return' || key === view) {
        show(previous)
        return
      }
      if (key === 'balance' && currentBalance(run)) {
        show('balance')
        return
      }
      if (key === 'tree') {
        show('tree')
        return
      }
      if (view !== 'tree') return
      if (isStrategy(key) && selectTransport(run, key)) {
        ui.describe(session)
        save()
        audio.play('split')
        if (game.stage === '1B') show('tree')
        else {
          show('playing')
          ui.say(
            (key === 'active' ? 'Transporte activo' : 'Reserva de carbono') +
              ' · Tu hija heredará este rasgo',
            3000,
          )
        }
      } else if ((key === 'rapid' || key === 'retentive') && selectMembrane(run, key))
        travel(run.crossing!)
      else if ((key === 'light' || key === 'mineral') && game.stage === '1B' && !game.route) {
        show('playing')
        choice = key === 'light' ? 1 : 2
        started = true
      }
      return
    }
    if (key === 'tree' && (view === 'playing' || view === 'membrane')) {
      previous = view
      show('tree')
      return
    }
    if (key === 'balance' && view === 'playing' && currentBalance(run)) {
      previous = view
      show('balance')
      return
    }
    if (view === 'membrane') {
      if ((key === 'rapid' || key === 'retentive') && selectMembrane(run, key))
        travel(run.crossing!)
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
      if (key === 'compare' && game.stage === '0B' && retryComparison(run)) travel(game)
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
      if (game.stage !== '1D' && nextStage(run)) travel(game)
      return
    }
    if (key === 'link' && view === 'playing' && game.stage === '1D' && game.world.lagoon) {
      const w = game.world
      if (!toggleLink(w)) {
        ui.say(lagoonReadout(w).hint)
        return
      }
      started = true
      if (w.phase === 'won') processEvents(w)
      else {
        const joined = w.lagoon!.linked
        ui.say(joined ? 'Vínculo activo · Avanza con tu pariente' : 'Vínculo liberado')
        audio.play(joined ? 'split' : 'food')
      }
      save()
      return
    }
    if (view === 'playing' && game.stage === '1C' && game.symbiosis && !game.complete) {
      if (key === 'divide') {
        if (canSplit(game)) divide = started = true
        else if (!game.fission)
          ui.say('Completa ambas copias y conserva 20 de energía y 1 de carbono.')
        return
      }
      if (
        (game.symbiosis.daughters.length && (key === 'daughter1' || key === 'daughter2')) ||
        (!game.fission && (key === 'keep' || key === 'share'))
      ) {
        choice = key === 'daughter1' || key === 'keep' ? 1 : 2
        started = true
        return
      }
    }
    if (view === 'playing' && game.stage === '1A' && game.cycle && !game.complete) {
      const daughters = game.cycle.daughters.length === 2
      if (key === 'divide') {
        if (canDivide(game)) {
          divide = true
          started = true
        } else if (!game.fission)
          ui.say('La fisión requiere biomasa, ADN repartido, energía y reserva.', 2300)
        return
      }
      if (
        (daughters && (key === 'daughter1' || key === 'daughter2')) ||
        (!game.fission && (key === 'growth' || key === 'reserve'))
      ) {
        choice = key === 'daughter1' || key === 'growth' ? 1 : 2
        started = true
        return
      }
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
        if (w.phase === 'playing')
          ui.say(
            w.lagoon?.passage && !w.adhesion
              ? 'Busca a tu pariente · Q para enlazar · Tab para ver la ruta'
              : 'Tu hermana sigue viva · Tab para ver el linaje',
            3500,
          )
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
    if (code === 'F3') {
      e.preventDefault()
      if (!e.repeat) action('fps')
      return
    }
    if (excursion) {
      if (code === 'KeyM' && !e.repeat) action('sound')
      else excursion.keydown(e)
      return
    }
    if (transition) {
      if (moves.includes(code) && code !== 'Space') {
        e.preventDefault()
        held.add(code)
      } else if (
        code === 'Enter' ||
        code === 'NumpadEnter' ||
        code === 'Escape' ||
        code === 'Space'
      ) {
        e.preventDefault()
        if (!e.repeat) action('skip')
      } else if (code === 'KeyM' && !e.repeat) action('sound')
      return
    }
    if (view === 'stages' && (code === 'ArrowDown' || code === 'ArrowUp')) {
      e.preventDefault()
      const buttons = Array.from(
        document.querySelectorAll<HTMLButtonElement>(
          '#modal .chapter, #modal .sea-entry, #modal .legacy',
        ),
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
    if (code === 'KeyX') {
      action('expedition')
      return
    }
    if (code === 'KeyT' || code === 'KeyB') {
      action(code === 'KeyT' ? 'tree' : 'balance')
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
      if (view === 'tree' && (digit === 1 || digit === 2)) {
        if (needsMembrane(game)) action(digit === 1 ? 'rapid' : 'retentive')
        else if (canStudy(game)) action(digit === 1 ? 'active' : 'storage')
        else if (game.stage === '1B' && !game.route) action(digit === 1 ? 'light' : 'mineral')
      } else if (view === 'membrane' && (digit === 1 || digit === 2))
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
      if (moves.includes(code) && code !== 'Space') held.add(code)
      if (code === 'Enter' || code === 'NumpadEnter') {
        e.preventDefault()
        action('advance')
      }
      return
    }
    if (game.stage === '1D' && code === 'KeyQ') {
      action('link')
      return
    }
    if (game.stage === '1C' && game.symbiosis) {
      if (e.key === '1' || e.key === '2') {
        action(
          game.symbiosis.daughters.length ? 'daughter' + e.key : e.key === '1' ? 'keep' : 'share',
        )
        return
      }
      if (code === 'KeyF') {
        action('divide')
        return
      }
      if (game.fission) return
    }
    if (game.stage === '1A' && game.cycle) {
      if (e.key === '1' || e.key === '2') {
        action(
          game.cycle.daughters.length ? 'daughter' + e.key : e.key === '1' ? 'growth' : 'reserve',
        )
        return
      }
      if (code === 'KeyF') {
        action('divide')
        return
      }
      if (game.fission) return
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
  window.addEventListener('keyup', (e) => {
    held.delete(e.code)
    excursion?.keyup(e.code)
  })
  canvas.addEventListener('pointerdown', (e) => {
    if (excursion) return excursion.pointer(e)
    const game = session.active.game
    if (transition) return
    if (
      view === 'playing' &&
      e.button === 0 &&
      game.stage === '1B' &&
      game.metabolism &&
      !game.route &&
      !choice
    ) {
      const p = stage.worldAt({ x: e.clientX, y: e.clientY })
      const within = (f: typeof lightSample) => Math.hypot(f.x - p.x, f.y - p.y) <= f.r
      if (within(lightSample)) action('light')
      else if (mineralSamples.some(within)) action('mineral')
      return
    }
    if (
      view === 'playing' &&
      e.button === 0 &&
      game.stage === '1C' &&
      game.symbiosis &&
      game.fission
    ) {
      const id = symbioticHit(game, stage.worldAt({ x: e.clientX, y: e.clientY }))
      if (id) action('daughter' + id)
      return
    }
    if (view === 'playing' && e.button === 0 && game.stage === '1A' && game.cycle && game.fission) {
      const point = stage.worldAt({ x: e.clientX, y: e.clientY })
      const index = game.cycle.daughters.findIndex(
        (d) => Math.hypot(d.x - point.x, d.y - point.y) < d.r * 1.4,
      )
      if (index >= 0) action('daughter' + (index + 1))
      return
    }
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
    if (excursion) return excursion.pointer(e)
    if (view === 'playing' && started) mouse = { x: e.clientX, y: e.clientY }
  })
  canvas.addEventListener('pointerleave', () => {
    if (!down) mouse = null
  })
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture'])
    canvas.addEventListener(ev, () => {
      excursion?.up()
      down = false
    })
  canvas.addEventListener(
    'wheel',
    (e) => {
      if (excursion) {
        e.preventDefault()
        excursion.zoom(Math.exp(-e.deltaY * 0.001))
        return
      }
      if (view === 'playing' && !transition) {
        e.preventDefault()
        stage.zoomBy(Math.exp(-e.deltaY * 0.001), observing, session.active.game.stage !== '1D')
      }
    },
    { passive: false },
  )
  window.addEventListener('blur', () => {
    if (excursion) return excursion.pause()
    clear()
    if (started && view === 'playing') show('pause')
  })
  window.addEventListener('pagehide', save)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (excursion) return excursion.pause()
      save()
      if (started && view === 'playing') show('pause')
    }
  })
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault()
    if (excursion) return excursion.pause()
    save()
    if (view === 'playing') show('pause')
  })
  canvas.addEventListener('webglcontextrestored', () => location.reload())
  const pressed = (k: string, alt: string) => Number(held.has(k) || held.has(alt))
  let last = performance.now()
  function frame(now: number) {
    const dt = Math.min(0.1, Math.max(0, (now - last) / 1000))
    last = now
    display.frame(now, !document.hidden && (excursion ? excursion.inWater() : view === 'playing'))
    if (excursion) {
      excursion.frame(dt)
      boot.hidden = true
      requestAnimationFrame(frame)
      return
    }
    if (
      departure !== null &&
      view === 'playing' &&
      !observing &&
      !document.hidden &&
      document.hasFocus()
    ) {
      departure += dt
      const id = session.active.game.stage
      const wait = id === '1A' || id === '1C' ? 1.1 : 3.6
      ui.passage.countdown(departure / wait)
      if (departure >= wait) action('advance')
    }
    if (transition) {
      animateTravel(dt)
      requestAnimationFrame(frame)
      return
    }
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
        divide,
        choice,
      }
      if (game.stage === '1D') {
        const w = game.world
        const digesting = !!w.player.vacuole
        const linked = w.lagoon?.linked
        const crossed = w.lagoon?.crossed
        step(w, input, simDt)
        if (simDt >= 1 / 60 || w.remainder < simDt) dash = false
        processEvents(w)
        if (!digesting && w.player.vacuole && !w.meals) {
          ui.say('Vacuola cerrada · El peso reduce tu movilidad', 2300)
          lastHint = w.time
        } else if (linked && !w.lagoon?.linked && w.lagoon?.broken) {
          ui.say('Vínculo roto · Acércate para volver a unir las membranas', 3200)
        } else if (!crossed && w.lagoon?.crossed) {
          ui.say('¡Ambas cruzaron! · Pulsa Q para separarlas', 3600)
          save()
        } else if (
          !w.player.vacuole &&
          w.time > lastHint + 7 &&
          view === 'playing' &&
          w.meals === 0 &&
          w.time < 28
        ) {
          ui.say('Mantén E cerca de una célula azul para engullirla')
          lastHint = w.time
        }
      } else {
        const prior = cueStep(game)
        const previouslyAvailable = canStudy(game)
        const source = game.stage === '1B' ? game.metabolism : undefined
        const phase = source?.phase,
          limited = source?.limited
        const firstSplit = !isOrigin(game) && game.fission < 1
        if (stepEarly(run, input, simDt)) {
          if (choice || divide) {
            if (game.stage === '1B') ui.describe(session)
            save()
            if (!game.complete) audio.play(divide || game.stage === '1B' ? 'split' : 'food')
          }
          if (
            firstSplit &&
            !isOrigin(game) &&
            game.fission === 1 &&
            (game.cycle || game.symbiosis)
          ) {
            clear()
            started = false
            save()
            audio.play('meal')
          }
          divide = false
          if (dash && game.cooldown > 0) audio.play('dash')
          dash = false
          choice = undefined
        }
        const current = cueStep(game)
        if (game.complete) {
          started = false
          down = dash = divide = false
          mouse = null
          held.delete('Space')
          audio.play('won')
          // Leave the comparison in 0B open-ended. Everywhere else the
          // microscope lets the player linger before following the lineage.
          if (game.stage !== '0B') departure = 0
          save()
        } else if (needsMembrane(game)) {
          started = false
          audio.play('split')
          show('membrane')
        } else if (!previouslyAvailable && canStudy(game)) {
          previous = 'playing'
          ui.say('')
          show('tree')
          audio.play('meal')
        } else if (source && source.phase !== phase) {
          if (source.phase === 'warning') ui.say('Cambio de corriente · Prepara tu célula', 2600)
          if (source.phase === 'passed')
            ui.say('Corriente superada · Completa el crecimiento', 2400)
          audio.play('split')
          save()
        } else if (source?.limited && !limited) {
          save()
          ui.say('Hay energía pero falta carbono · B para ver el balance', 4700)
          if (observing) {
            previous = 'playing'
            show('balance')
          }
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
  const practice = query.get('practice')
  const chapter = stages.find((id) => id === practice)
  // Establish the save guard before entering even a fresh or migrated run.
  if (direct === 'estuary' || direct === 'storm') sail(direct)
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
