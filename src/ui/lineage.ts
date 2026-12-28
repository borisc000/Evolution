import { guide } from './guide.ts'
import { canDivide, maxReserve, shelterAt, tideIn, type Microbe } from '../campaign/microbe.ts'
import type { Early, Simulation } from '../campaign/index.ts'
import { ease } from '../render/passage.ts'

export const cyclePanel = `
  <div id="cycle" hidden>
    <div class="metric carbon"><label>Carbono de reserva</label><div class="meter" role="meter" aria-label="Carbono de reserva" aria-valuemax="${maxReserve}"><i></i></div><span></span></div>
    <div class="metric replication"><label>Copia del ADN</label><div class="meter" role="meter" aria-valuemax="100"><i></i></div><span></span></div>
    <div class="tide"><span></span><b></b></div>
  </div>`

export const cycleActions = `
  <div id="allocation" hidden>
    <button data-act="growth"><kbd>1</kbd> Crecer</button>
    <button data-act="reserve"><kbd>2</kbd> Reservar</button>
  </div>
  <button id="divide" data-act="divide" hidden><span>Iniciar fisión</span><kbd>F</kbd></button>
  <div id="offspring" hidden>
    <button data-act="daughter1"><kbd>1</kbd><span>Hija 1<small></small></span></button>
    <button data-act="daughter2"><kbd>2</kbd><span>Hija 2<small></small></span></button>
  </div>`

const put = (el: Element, text: string) => {
  if (el.textContent !== text) el.textContent = text
}
const decimal = (n: number) => n.toFixed(1).replace('.', ',')

export function cycleControls(hud: HTMLElement) {
  const cycle = hud.querySelector<HTMLElement>('#cycle')!
  const allocation = hud.querySelector<HTMLElement>('#allocation')!
  const offspring = hud.querySelector<HTMLElement>('#offspring')!
  const divide = hud.querySelector<HTMLButtonElement>('#divide')!
  const tide = cycle.querySelector('.tide')!
  function gauge(key: string) {
    const row = cycle.querySelector(key)!
    const name = row.querySelector('label')!,
      value = row.querySelector('span')!,
      bar = row.querySelector('i')!
    const meter = bar.parentElement!
    return (title: string, n: number, max: number, text: string) => {
      put(name, title)
      put(value, text)
      meter.setAttribute('aria-label', title)
      meter.setAttribute('aria-valuenow', String(Math.floor(n * 100) / 100))
      bar.style.transform = 'scaleX(' + Math.min(1, n / max) + ')'
    }
  }
  const reserve = gauge('.carbon'),
    dna = gauge('.replication')
  return {
    hide() {
      cycle.hidden = allocation.hidden = divide.hidden = offspring.hidden = true
    },
    update(s: Microbe) {
      const c = s.cycle!
      cycle.hidden = false
      reserve('Carbono de reserva', s.reserve, maxReserve, decimal(s.reserve) + ' / ' + maxReserve)
      const split = s.fission > 0
      const n = split ? s.fission : c.dna < 1 ? c.dna : c.segregation
      dna(
        split ? 'Fisión' : c.dna < 1 ? 'Copia del ADN' : 'Reparto del ADN',
        100 * n,
        100,
        Math.floor(n * 100) + ' %',
      )
      const calm = shelterAt(s.player),
        left = Math.ceil(tideIn(s.time))
      tide.classList.toggle('shelter', calm)
      put(tide.firstElementChild!, calm ? 'En refugio' : 'Agua abierta')
      put(tide.lastElementChild!, left ? 'Corriente en ' + left + ' s' : 'Corriente activa')
      tide.toggleAttribute('hidden', !!c.daughters.length)
      allocation.hidden = split
      for (const b of allocation.querySelectorAll('button')) {
        const on = b.dataset.act === c.mode
        if (b.getAttribute('aria-pressed') !== String(on))
          b.setAttribute('aria-pressed', String(on))
      }
      divide.hidden = split || s.biomass < 100
      divide.disabled = !canDivide(s)
      put(divide.firstElementChild!, divide.disabled ? 'Fisión pendiente' : 'Iniciar fisión')
      offspring.hidden = !c.daughters.length || s.complete
      c.daughters.forEach((d, i) => {
        const stats = offspring.children[i].querySelector('small')!
        put(stats, Math.floor(d.energy + 1e-7) + ' energía · ' + decimal(d.reserve) + ' carbono')
      })
    },
  }
}

export const passagePanel = `
  <div id="passage" hidden role="status" aria-live="polite">
    <div><small></small><h2></h2><p></p></div>
    <aside id="succession" aria-hidden="true">
      <div><small></small><strong></strong></div>
      <div><small></small><strong></strong></div>
    </aside>
    <button data-act="skip">Omitir <kbd>Enter</kbd></button>
  </div>`

export function passageControls(hud: HTMLElement) {
  const panel = hud.querySelector<HTMLElement>('#passage')!
  const sidebar = hud.querySelector<HTMLElement>('.lifeline')!
  const advance = hud.querySelector<HTMLElement>('#advance')!
  const nodes = panel.querySelectorAll('#succession div')
  const name = panel.querySelector('small')!,
    title = panel.querySelector('h2')!,
    caption = panel.querySelector('p')!
  return {
    countdown(fraction: number) {
      advance.classList.toggle('advancing', fraction > 0)
      advance.style.setProperty('--elapsed', 100 * fraction + '%')
    },
    begin(from: Early, to: Simulation, copy: { title: string; line: string; reduced: boolean }) {
      const same = from.stage === to.stage
      put(
        name,
        same
          ? '0B · Hacia la corriente'
          : from.stage + '  →  ' + to.stage + '  ·  ' + guide[to.stage].name,
      )
      for (const [i, stage] of [from.stage, to.stage].entries()) {
        put(nodes[i].firstElementChild!, 'Etapa ' + stage)
        put(
          nodes[i].lastElementChild!,
          same ? (i ? 'Vesícula cerrada' : 'Membrana abierta') : guide[stage].name,
        )
      }
      put(title, copy.title)
      put(caption, copy.line)
      hud.classList.add('evolving')
      panel.hidden = copy.reduced
      sidebar.inert = true
      panel.style.opacity = '0'
    },
    at(t: number) {
      panel.style.opacity = String(ease(t, 0.06, 0.22) * (1 - ease(t, 0.77, 0.97)))
      const life = 1 - ease(t, 0.02, 0.29) + ease(t, 0.72, 0.99)
      hud.style.setProperty('--life', String(life))
      panel.style.setProperty('--transfer', String(ease(t, 0.2, 0.8)))
    },
    end() {
      panel.hidden = true
      sidebar.inert = false
      hud.classList.remove('evolving')
      hud.style.removeProperty('--life')
    },
  }
}
