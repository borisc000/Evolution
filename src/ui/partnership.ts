import './partnership.css'
import { canSplit } from '../campaign/symbiosis.ts'
import type { Microbe } from '../campaign/microbe.ts'
import { lagoonPartner, type World } from '../sim/index.ts'
import type { Simulation } from '../campaign/index.ts'

const channel = (name: string, label: string) =>
  `<div class="progressRow ${name}"><span>${label}</span><div><i></i></div><b></b></div>`

export const partnershipPanel = `
<div id="exchangeLab" hidden>
  ${channel('host', 'Envoltura')}${channel('guest', 'Simbionte')}
  <div id="air"><span></span><b></b></div>
</div>
<div id="lagoonLab" hidden>
  <div id="ancestry"><span></span><b></b></div>
  ${channel('digestion', 'Digestión')}
  <div id="tether" hidden>
    ${channel('across', 'Travesía')}${channel('strain', 'Tensión')}
    <div id="transport"><span></span><b></b></div>
  </div>
</div>`

export const partnershipActions = `
<div id="sharing" hidden>
  <button data-act="keep"><kbd>1</kbd> Guardar</button>
  <button data-act="share"><kbd>2</kbd> Compartir</button>
</div>
<button id="linkKin" data-act="link" hidden><span></span><kbd>Q</kbd></button>`

const pct = (u: number) => Math.floor(100 * u + 1e-7) + ' %'
const decimal = (u: number) => u.toFixed(1).replace('.', ',')
const put = (node: Element, str: string) => {
  if (node.textContent !== str) node.textContent = str
}
export function partnershipControls(hud: HTMLElement) {
  const el = (name: string) => hud.querySelector<HTMLElement>(name)!
  const lab = el('#exchangeLab'),
    lagoon = el('#lagoonLab'),
    sharing = el('#sharing')
  const divide = el('#divide') as HTMLButtonElement,
    offspring = el('#offspring')
  const air = el('#air'),
    ancestry = el('#ancestry'),
    link = el('#linkKin')
  const tether = el('#tether'),
    transport = el('#transport')
  function gauge(name: string) {
    const row = el('.' + name),
      bar = row.querySelector('i')!
    return (u: number | undefined, label?: string) => {
      row.hidden = u === undefined
      if (u === undefined) return
      if (label) put(row.firstElementChild!, label)
      put(row.lastElementChild!, pct(u))
      bar.style.transform = 'scaleX(' + u + ')'
    }
  }
  const host = gauge('host'),
    guest = gauge('guest'),
    digest = gauge('digestion')
  const trip = gauge('across'),
    strain = gauge('strain')
  function pair(row: HTMLElement, left: string, right: string) {
    put(row.firstElementChild!, left)
    put(row.lastElementChild!, right)
  }
  return {
    describe(s: Simulation) {
      lab.hidden = s.stage !== '1C' || !s.symbiosis
      lagoon.hidden = s.stage !== '1D' || !s.world.lagoon
      sharing.hidden = link.hidden = true
    },
    update(s: Microbe) {
      const z = s.symbiosis!
      const copying = s.nucleus >= 1 && s.bond >= 1
      host(copying ? z.dna : s.nucleus, copying ? 'Copia de ADN' : 'Envoltura')
      guest(copying ? z.replication : s.bond, copying ? 'Réplica' : 'Simbionte')
      const split = s.fission > 0
      air.hidden = split
      pair(
        air,
        z.linked ? 'O₂ · ' + pct(z.oxygen) : 'Sin contacto',
        z.returnRate > 0
          ? '+' + decimal(z.returnRate) + ' energía/s'
          : z.transfer > 0
            ? 'Cediendo carbono'
            : z.intake > 0
              ? '+' + decimal(z.intake) + ' C/s'
              : z.linked
                ? 'Sin aporte'
                : 'Microbio libre',
      )
      air.classList.toggle('flowing', z.returnRate > 0)
      sharing.hidden = split
      for (const b of sharing.querySelectorAll('button')) {
        const on = String(z.mode === b.dataset.act)
        if (b.getAttribute('aria-pressed') !== on) b.setAttribute('aria-pressed', on)
      }
      divide.hidden = split || z.dna < 1 || z.replication < 1
      divide.disabled = !canSplit(s)
      put(divide.firstElementChild!, divide.disabled ? 'División pendiente' : 'Iniciar división')
      offspring.hidden = !z.daughters.length || s.complete
      z.daughters.forEach((d, i) => {
        put(
          offspring.children[i].querySelector('small')!,
          (d.symbiont === 'original' ? 'Original' : 'Réplica') +
            ' · ' +
            Math.floor(d.energy) +
            ' E · ' +
            decimal(d.reserve) +
            ' C',
        )
      })
    },
    protozoan(w: World) {
      const a = w.lagoon!
      const p = w.player,
        relative = lagoonPartner(w)
      pair(ancestry, 'Divisiones · ' + w.divisions, 'Simbionte ' + (p.symbiont === 2 ? 'II' : 'I'))
      digest(p.vacuole?.progress)
      link.hidden = !a.passage && !w.adhesion
      tether.hidden = link.hidden || (w.adhesion && !a.linked)
      if (tether.hidden) return
      put(link.firstElementChild!, a.linked ? 'Separarse' : 'Formar vínculo')
      link.classList.toggle('ready', a.crossed && a.linked && !w.adhesion)
      trip(w.adhesion ? undefined : a.progress)
      strain(a.linked ? a.tension : undefined)
      tether.classList.toggle('danger', a.tension > 0.7)
      pair(
        transport,
        relative ? 'Pariente · ' + decimal(relative.energy) : 'Sin pareja',
        a.linked
          ? Math.abs(a.flow) < 0.05
            ? 'Equilibrio'
            : (a.flow > 0 ? 'Recibes ' : 'Cedes ') + decimal(Math.abs(a.flow)) + '/s'
          : 'Libre',
      )
    },
  }
}

export function sampleNote(game: Simulation) {
  let observation = ''
  if (game.stage === '1C' && game.symbiosis) {
    const z = game.symbiosis
    observation = z.daughters.length
      ? 'Ambas hijas recibieron ADN. Un anillo identifica al original y dos a la réplica.'
      : z.linked
        ? 'Oxígeno local del asociado · ' +
          pct(z.oxygen) +
          '. Aporte actual · ' +
          decimal(z.returnRate) +
          ' de energía/s.'
        : 'El microbio aerobio todavía vive libre en tu muestra.'
  }
  if (game.stage === '1D' && game.world.lagoon) {
    const w = game.world
    observation = w.adhesion
      ? 'Tu linaje ya alcanzó el primer vínculo.'
      : w.lagoon!.linked
        ? 'Tu pariente y tú intercambian recursos a través de un vínculo temporal.'
        : w.player.vacuole
          ? 'Tu presa está en una vacuola. Recibirás sus recursos al terminar la digestión.'
          : 'Presas digeridas · ' + w.meals + '   ·   Parientes vivas · ' + w.family.length
  }
  return observation ? '<div><strong>En tu muestra</strong>' + observation + '</div>' : ''
}
