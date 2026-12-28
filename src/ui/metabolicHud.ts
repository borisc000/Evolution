import { lightSample, mineralSamples } from '../campaign/metabolicWater.ts'
import type { Vec } from '../sim/world.ts'
import { capacity, crisisSeconds, warningSeconds } from '../campaign/metabolism.ts'
import type { Microbe } from '../campaign/microbe.ts'
import type { Journey } from '../campaign/index.ts'
import { canModelTransport, canStudy } from '../campaign/research.ts'
import './metabolicHud.css'

export const habitatChoices = `<div id="habitatChoices" hidden>
 <button data-act="light"><kbd>1</kbd> Luz</button>
 <button data-act="mineral"><kbd>2</kbd> Interfaz química</button>
 </div>`
export const substratePanel = `<div id="metabolic" hidden>
 <div class="metric"><label>Carbono orgánico</label><div class="meter" role="meter" aria-label="Carbono orgánico"><i></i></div><span></span></div>
 <div id="exposure">
   <div class="radiance">Luz <span></span></div>
   <div class="donor">Donador <span></span></div>
   <div class="acceptor">Aceptor <span></span></div>
 </div>
 <button id="pump" data-act="tree"></button>
 <div id="front" hidden><span></span><b></b><div><i></i></div></div>
 </div>`

export const balanceButton = `<button data-act="balance" id="balanceButton" hidden>
 <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
 <path d="M3 4v16h18M6 14l5-6 4 4 6-8M6 17l5-3 4 2 6-5" /></svg>
 <span>Balance celular</span><kbd>B</kbd></button>`

const put = (el: Element, text: string) => {
  if (el.textContent !== text) el.textContent = text
}
const pct = (n: number) => Math.round(n * 100) + ' %'
const num = (n: number) => n.toFixed(1).replace('.', ',')

export function metabolicHud(hud: HTMLElement, project: (p: Vec) => Vec) {
  const byId = (id: string) => hud.querySelector<HTMLElement>('#' + id)!
  const choices = byId('habitatChoices')
  const tips = [
    { x: lightSample.x, y: lightSample.y - lightSample.r - 25 },
    {
      x: (mineralSamples[0].x + mineralSamples[1].x) / 2,
      y: Math.min(...mineralSamples.map((f) => f.y - f.r)) - 25,
    },
  ]
  const box = byId('metabolic'),
    pump = byId('pump'),
    front = byId('front'),
    sources = byId('exposure')
  const tree = byId('lineageTree'),
    balance = byId('balanceButton')
  const carbon = box.querySelector<HTMLElement>('.meter')!
  const bar = carbon.querySelector('i')!,
    amount = box.querySelector('span')!
  const [light, donor, acceptor] = Array.from(sources.querySelectorAll<HTMLElement>('div'))
  const timer = front.querySelector('b')!,
    status = front.querySelector('span')!,
    progress = front.querySelector('i')!
  return {
    describe(run: Journey) {
      const s = run.game
      hud.classList.toggle('choosing', s.stage === '1B' && !s.route)
      tree.classList.toggle('ready', canStudy(s))
      choices.hidden = s.stage !== '1B' || !!s.route || !s.metabolism
      box.hidden = s.stage !== '1B' || !s.metabolism
      balance.hidden = box.hidden || s.stage !== '1B' || !s.route
      if (s.stage !== '1B' || !s.metabolism) return
      const max = capacity(s)
      carbon.setAttribute('aria-valuemax', String(max))
      sources.hidden = !s.route
      light.hidden = s.route !== 'light'
      donor.hidden = acceptor.hidden = s.route !== 'mineral'
      const variant = s.strategy === 'storage' ? 'Reserva de carbono' : 'Transporte activo'
      put(pump, variant + (canModelTransport(run) ? ' · Cambiar ↗' : ' · T'))
      pump.title = 'Árbol del linaje · T'
    },
    update(s: Microbe) {
      const m = s.metabolism!
      if (!s.route) {
        tips.forEach((point, i) => {
          const { x, y } = project(point)
          const b = choices.children[i] as HTMLElement
          b.style.left = x + 'px'
          b.style.top = y + 'px'
        })
      }
      const max = capacity(s)
      put(amount, num(s.reserve) + ' / ' + max)
      carbon.setAttribute('aria-valuenow', s.reserve.toFixed(2))
      bar.style.transform = 'scaleX(' + s.reserve / max + ')'
      put(light.firstElementChild!, pct(m.light))
      put(donor.firstElementChild!, pct(m.donor))
      put(acceptor.firstElementChild!, pct(m.acceptor))
      const warning = m.phase === 'warning',
        crisis = m.phase === 'crisis'
      front.hidden = !crisis && !warning && m.phase !== 'passed'
      if (!front.hidden) {
        front.classList.toggle('warning', warning)
        front.classList.toggle('passed', m.phase === 'passed')
        put(status, warning ? 'Cambio de corriente' : crisis ? 'Resistencia' : 'Corriente superada')
        put(
          timer,
          warning
            ? Math.ceil(m.remaining) + ' s'
            : crisis
              ? num(m.survival * crisisSeconds) + ' / ' + crisisSeconds + ' s'
              : '✓',
        )
        progress.style.transform =
          'scaleX(' + (warning ? 1 - m.remaining / warningSeconds : m.survival) + ')'
      }
      balance.classList.toggle('marked', m.limited)
      balance.title = m.limited ? 'Primera observación registrada · B' : 'Energía y materia · B'
    },
  }
}
