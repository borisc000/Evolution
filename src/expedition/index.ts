import type { microscope } from '../render/stage.ts'
import type { effects } from '../ui/sound.ts'
import type { Vec } from '../sim/world.ts'
import { seaPanel } from './panel.ts'
import { canRelease, countSamples, startTide, stepTide, type Coast } from './tide.ts'
import './sea.css'

export function expedition(
  stage: ReturnType<typeof microscope>,
  audio: ReturnType<typeof effects>,
  coast: Coast,
  leave: () => void,
) {
  const root = document.createElement('div')
  root.id = 'expedition'
  const host = document.getElementById('game')!
  host.classList.add('at-sea')
  host.append(root)
  const panel = seaPanel(root)
  const restore = stage.borrowLens()
  const keys = new Set<string>()
  const best: Partial<Record<Coast, number>> = {}
  let s = startTide(coast)
  let pointer: Vec | null = null
  let running = false,
    paused = false,
    observing = false,
    release = false
  const inWater = () => !paused && s.result === 'playing'
  function clear() {
    pointer = null
    release = false
    keys.clear()
  }
  function pause() {
    if (!inWater()) return
    paused = true
    clear()
    panel.dialog(s, true)
  }
  function start(next: Coast, swim = false) {
    s = startTide(next)
    running = swim
    clear()
    paused = observing = false
    panel.dialog(s, false)
    panel.update(s, running, observing)
  }
  function action(key: string) {
    audio.unlock()
    switch (key) {
      case 'exit':
        restore()
        root.remove()
        host.classList.remove('at-sea')
        leave()
        return
      case 'resume':
        paused = false
        panel.dialog(s, false)
        return
      case 'pause':
        pause()
        return
      case 'retry':
        start(s.coast, true)
        return
      case 'other':
        start(s.coast === 'estuary' ? 'storm' : 'estuary')
        return
      case 'estuary':
      case 'storm':
        if (!running) start(key)
        return
    }
    if (!inWater()) return
    if (key === 'observe') observing = !observing
    if (key === 'start') running = true
    if (key === 'release' && canRelease(s)) release = true
  }
  root.addEventListener('click', (e) => {
    const button = (e.target as Element).closest('button')
    if (button?.dataset.sea) {
      button.blur()
      action(button.dataset.sea)
    }
  })
  panel.update(s, false, false)
  const pressed = (a: string, b: string) => Number(keys.has(a) || keys.has(b))
  const movement = [
    'KeyA',
    'KeyW',
    'KeyD',
    'KeyS',
    'KeyE',
    'ArrowLeft',
    'ArrowUp',
    'ArrowDown',
    'ArrowRight',
  ]
  return {
    inWater,
    pause,
    keydown(e: KeyboardEvent) {
      const code = e.code
      if (code === 'Tab') {
        // Only the report's controls are available while play is suspended.
        if (!inWater()) {
          e.preventDefault()
          const options = Array.from(
            root.querySelectorAll<HTMLButtonElement>('.sea-options button'),
          )
          const at = options.indexOf(document.activeElement as HTMLButtonElement)
          options[(at + (e.shiftKey ? -1 : 1) + options.length) % options.length]?.focus()
        }
        return
      }
      if (e.target instanceof HTMLButtonElement && (code === 'Enter' || code === 'Space')) return
      e.preventDefault()
      if (e.repeat) return
      if (code === 'KeyX') return action('exit')
      if (code === 'Escape' || code === 'KeyP' || code === 'KeyH')
        return action(paused ? 'resume' : s.result !== 'playing' ? 'exit' : 'pause')
      if (code === 'Enter' || code === 'NumpadEnter')
        return action(paused ? 'resume' : s.result !== 'playing' ? 'retry' : 'start')
      if (!inWater()) return
      if (!running && (e.key === '1' || e.key === '2'))
        return action(e.key === '1' ? 'estuary' : 'storm')
      if (code === 'KeyV') return action('observe')
      if (code === 'Space') return action('release')
      if (movement.includes(code)) {
        audio.unlock()
        keys.add(code)
        running = true
      }
    },
    keyup(code: string) {
      keys.delete(code)
    },
    pointer(e: PointerEvent) {
      if (!inWater()) return
      if (e.type === 'pointerdown') {
        if (e.button !== 0) return
        audio.unlock()
        ;(e.target as Element).setPointerCapture(e.pointerId)
        running = true
      } else if (!pointer) return
      pointer = { x: e.clientX, y: e.clientY }
    },
    up() {
      pointer = null
    },
    zoom(factor: number) {
      if (inWater()) stage.zoomBy(factor, observing, true)
    },
    frame(dt: number) {
      if (!inWater()) return
      if (running) {
        const before = countSamples(s),
          opened = s.releases,
          can = canRelease(s)
        const moved = stepTide(
          s,
          {
            x: pressed('KeyD', 'ArrowRight') - pressed('KeyA', 'ArrowLeft'),
            y: pressed('KeyS', 'ArrowDown') - pressed('KeyW', 'ArrowUp'),
            aim: pointer ? stage.worldAt(pointer) : null,
            feed: !!pointer || keys.has('KeyE'),
            dash: release,
          },
          observing ? dt / 2 : dt,
        )
        if (moved) release = false
        if (s.result !== 'playing') {
          clear()
          audio.play(s.result === 'won' ? 'won' : 'lost')
          panel.dialog(s, false, best[s.coast])
          if (s.result === 'won') best[s.coast] = Math.max(best[s.coast] ?? 0, s.stable)
        } else if (countSamples(s) > before) audio.play('meal')
        else if (s.releases > opened) audio.play('dash')
        else if (!can && canRelease(s)) audio.play('warn')
      }
      stage.renderEarly(s, dt, observing)
      panel.update(s, running, observing)
    },
  }
}
