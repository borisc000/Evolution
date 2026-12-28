import './balance.css'
import type { Microbe } from '../campaign/microbe.ts'
import {
  biomassYield,
  capacity,
  energyYield,
  growthThreshold,
  type Metabolism,
} from '../campaign/metabolism.ts'

const mint = '#79e9c9'
const amber = '#ffc270'
const coral = '#ffa185'
const cyan = '#83dcf7'
const number = (n: number, digits = 1) => Number(n.toFixed(digits)).toString().replace('.', ',')
const percent = (n: number) => number(100 * n, 0) + ' %'
const each = (length: number, draw: (i: number) => string) =>
  Array.from({ length }, (_, i) => draw(i)).join('')

// Use the same visual key as the water. The mineral bands only meet where
// both electron donors and acceptors are available to this cell.
function source(m: Metabolism, photo: boolean) {
  if (photo)
    return `
    <g transform="translate(81 43) rotate(19)" opacity="${0.22 + 0.78 * m.light}">
      <ellipse rx="47" ry="30" fill="#173f42" stroke="${mint}" stroke-dasharray="1 4" stroke-linecap="round"/>
      ${each(9, (i) => {
        const x = (i - 4) * 9.5
        const height = Math.sqrt(1 - (x / 47) ** 2) * 27
        return `<path stroke="${mint}" opacity=".34" stroke-width="3" d="M${x} ${-height}V${height}"/>`
      })}
      ${each(45, (i) => {
        const x = ((i % 9) - 4) * 9.5
        const y = 26 * Math.sqrt(1 - (x / 47) ** 2) * Math.sin(i * 2.4)
        return `<circle cx="${x}" cy="${y}" r="${i % 4 === 0 ? 2 : 1.2}" fill="#c2ffe0"/>`
      })}
    </g>
    <text x="81" y="99" text-anchor="middle" fill="${mint}">Luz local ${percent(m.light)}</text>`
  const overlap = m.source > 0
  return `
    <g transform="translate(81 42)">
      ${[coral, cyan]
        .map((color, side) => {
          const level = side ? m.acceptor : m.donor
          const offset = (side ? 1 : -1) * (overlap ? 22 : 34)
          return `<g transform="translate(${offset} 0)" opacity="${0.25 + 0.75 * level}" fill="${color}">
          <circle r="31" fill-opacity=".09" stroke="${color}" stroke-dasharray="1 4" stroke-linecap="round"/>
          ${each(17, (i) => {
            const angle = i * 2.4
            const r = Math.sqrt(i) * 6.8
            return `<g transform="translate(${r * Math.sin(angle)} ${r * Math.cos(angle)})">
              ${side ? '<path d="M0 -2.8L2.2 0 0 2.8 -2.2 0Z"/>' : '<circle cx="-1.8" r="1.55"/><circle cx="1.8" r="1.55"/>'}
              </g>`
          })}</g>`
        })
        .join('')}
      ${overlap ? '<path stroke="#ccfff1" stroke-width="1.3" fill="none" d="M-5 -13L5 -3 -5 7 4 16M5 -13L-5 -3 5 7 -4 16"/>' : ''}
    </g>
    <text x="81" y="93" text-anchor="middle" fill="${coral}">Donador ${percent(m.donor)}</text>
    <text x="81" y="111" text-anchor="middle" fill="${cyan}">Aceptor ${percent(m.acceptor)}</text>`
}

function microbe(photo: boolean, biomass: number) {
  const scale = 0.84 + (0.16 * biomass) / 100
  return `<g transform="translate(560 80) rotate(-18) scale(${scale})">
    <path d="M-49 0C-58 -8 -69 9 -79 -6" stroke="#6abfae" fill="none"/>
    <ellipse rx="50" ry="31" stroke="${mint}" fill="#104749" stroke-width="2.8" stroke-linecap="round" stroke-dasharray=".2 5"/>
    <ellipse rx="46" ry="27" stroke="#75c6bb" fill="none" stroke-width="1.8" stroke-linecap="round" stroke-dasharray=".1 4.5"/>
    ${each(46, (i) => {
      const a = i * 2.4
      const r = Math.sqrt(i / 46)
      return `<circle cx="${40 * r * Math.sin(a)}" cy="${22 * r * Math.cos(a)}" r="1.1" fill="#70c9b8"/>`
    })}
    ${each(20, (i) => {
      const a = (i % 10) * 0.19 + 0.67
      return `<circle cx="${39 * Math.cos(a)}" cy="${(i < 10 ? -22 : 22) * Math.sin(a)}" r="1.8" fill="${photo ? '#b7e685' : coral}"/>`
    })}
    <path d="M-12 4C-26 -5 4 -14 0 2S-22 -7 7 -5 11 14 -12 4Z" stroke="#cdbaff" stroke-dasharray="1.2 2" stroke-linecap="round" stroke-width="1.8" fill="none"/>
  </g>`
}

function lane(
  y: number,
  name: string,
  color: string,
  value: number,
  limit: number,
  incoming: boolean,
  growing: boolean,
) {
  const path =
    y < 100
      ? 'M398 0H427Q441 0 449 13L468 45M459 42L468 45 470 35'
      : 'M398 0H427Q441 0 449 -13L468 -45M459 -42L468 -45 470 -35'
  return `<g transform="translate(0 ${y})">
    <path d="M152 0H197M190 -6L197 0 190 6" stroke="${color}" stroke-width="2" opacity="${incoming ? 1 : 0.35}" stroke-dasharray="${incoming ? 'none' : '4 4'}" fill="none"/>
    <text x="214" y="-12" fill="${color}" font-weight="700">${name}</text>
    <text x="382" y="-12" text-anchor="end">${number(value, limit === 100 ? 1 : 2)} / ${limit}</text>
    <rect x="214" y="-3" width="168" height="7" rx="3.5" fill="#284950"/>
    <rect x="214" y="-3" width="${168 * Math.min(1, Math.max(0, value / limit))}" height="7" rx="3.5" fill="${color}"/>
    <path d="${path}" stroke="${color}" fill="none" stroke-width="2" opacity="${growing ? 1 : 0.37}" stroke-dasharray="${growing ? 'none' : '4 4'}"/>
  </g>`
}

function diagram(s: Microbe, m: Metabolism, photo: boolean) {
  const energy = number(s.energy)
  const reserve = number(s.reserve, 2)
  const growth =
    s.biomass >= 100
      ? 'Biomasa completa'
      : m.growth > 0
        ? `+${number(m.growth, 2)}/s`
        : 'Sin crecimiento'
  const local = photo
    ? `Luz local ${percent(m.light)}`
    : `Donador ${percent(m.donor)} y aceptor ${percent(m.acceptor)}`
  return `<svg class="bal-flow" viewBox="0 0 640 212" role="img" aria-label="${local}. Energía ${energy} de 100. Carbono ${reserve} de ${capacity(s)}. Biomasa ${number(s.biomass)} de 100. ${growth}.">
    ${source(m, photo)}
    <g transform="translate(81 153)" fill="${amber}" opacity="${m.intake > 0 ? 1 : 0.36}">
      ${each(72, (i) => {
        const r = Math.sqrt(i / 72)
        return `<circle cx="${r * 43 * Math.sin(i * 19.3)}" cy="${r * 24 * Math.cos(i * 2.4)}" r="${i % 5 === 0 ? 2.45 : 1.48}"/>`
      })}
    </g>
    <text x="81" y="198" fill="${amber}" text-anchor="middle">Nube de carbono</text>
    ${lane(48, 'Energía', mint, s.energy, 100, m.output > 0, m.growth > 0)}
    ${lane(156, 'Carbono', amber, s.reserve, capacity(s), m.intake > 0, m.growth > 0)}
    ${
      m.burn > 0
        ? `<path d="M237 124V70M231 77L237 70 243 77" stroke="${amber}" stroke-width="2" fill="none"/>
      <text x="253" y="103">Respiración</text>`
        : ''
    }
    ${microbe(photo, s.biomass)}
    <g text-anchor="middle">
      <text x="560" y="143" font-weight="700">Biomasa</text>
      <text x="560" y="164">${number(s.biomass)} / 100</text>
      <text x="560" y="188" fill="${m.growth > 0 ? mint : amber}">${growth}</text>
    </g>
  </svg>`
}

function rates(s: Microbe, m: Metabolism) {
  const row = (name: string, source: number, respiration: number, spent: number) => {
    const terms = [source, respiration, -spent, source + respiration - spent]
    const cells = terms.map((n) => {
      const value = number(n, 2)
      return `<td>${n > 0 && value !== '0' ? '+' : ''}${value}</td>`
    })
    return `<tr><th scope="row">${name}</th>${cells.join('')}</tr>`
  }
  return `<table aria-label="Recursos por segundo de simulación">
    <thead><tr><th scope="col">Por segundo</th><th scope="col">Captación</th><th scope="col">Respiración</th><th scope="col">Otros gastos</th><th scope="col">Saldo</th></tr></thead>
    <tbody>
      ${row('Energía', m.output, m.burn * energyYield(s), m.cost)}
      ${row('Carbono', m.intake, -m.burn, m.growth / biomassYield)}
    </tbody>
  </table>`
}

function observation(s: Microbe, m: Metabolism, photo: boolean) {
  // The recorded event can precede the live balance by several minutes.
  // Describe it solely with the values saved at the time of the shortage.
  const o = m.observation
  if (o)
    return `<h3>Primera falta de carbono · ${number(o.time, o.time < 0.1 ? 2 : 1)} s</h3>
    <p>${photo ? 'La luz' : 'La reacción'} aportaba ${number(o.output, 2)} unidades de energía por segundo.
    Quedaban ${number(o.energy)} de energía y ${number(o.reserve, 2)} de carbono en reserva. La biomasa se detuvo en ${number(o.biomass)}.</p>`
  const note = s.complete
    ? 'Completaste la etapa. La gráfica conserva el último balance antes de avanzar.'
    : s.biomass >= 100
      ? 'Ya alcanzaste la biomasa máxima. La célula sigue gastando energía para mantenerse y nadar.'
      : m.growth > 0
        ? 'La célula está creciendo. Parte del carbono almacenado y de la energía disponible se destina a formar biomasa.'
        : s.energy <= growthThreshold
          ? 'Falta energía para crecer. La célula aún necesita energía para mantenerse.'
          : s.reserve <= 0
            ? 'La reserva está vacía. La célula necesita incorporar carbono para construir biomasa.'
            : 'La reserva de carbono y la energía disponible pueden cambiar a ritmos distintos. Observa qué recurso se agota antes.'
  return `<h3>En esta partida</h3><p>${note}</p>`
}

function explanation(m: Metabolism, photo: boolean, complete: boolean) {
  const fact = photo
    ? 'La luz aporta energía para regenerar ATP, que impulsa el trabajo celular. Los átomos de carbono de la biomasa proceden del CO₂ o de compuestos orgánicos.'
    : 'La transferencia de electrones de un donador inorgánico a un aceptor puede aportar energía para regenerar ATP. Formar biomasa también requiere una fuente de carbono.'
  const model = photo
    ? 'Durante la sombra puedes consumir parte de la reserva para obtener energía.'
    : 'La interfaz química aparece donde se solapan las dos tramas. Mantén E allí para captar energía.'
  const tryNext = photo
    ? m.phase === 'crisis'
      ? 'Mantén E junto a una nube ámbar. Observa cuánto carbono gastas para sostenerte sin luz.'
      : 'Busca una nube ámbar y mantén E. Compara el crecimiento en la luz y en la sombra.'
    : 'Capta carbono en una nube ámbar. Compara el aporte de energía en el cruce de las tramas y en cada lado por separado.'
  return `<aside>
    <h2>Energía y materia</h2><p>${fact}</p>
    <h3>En el juego</h3>
    <p>La barra resume la energía útil. Para crecer necesitas carbono y más de ${growthThreshold} de energía. ${model}</p>
    <h3>${complete ? 'Para una próxima partida' : 'Prueba al volver'}</h3><p>${tryNext}</p>
  </aside>`
}

export function balancePanel(s: Microbe): string {
  const m = s.metabolism
  const photo = s.route === 'light'
  const route = !s.route ? 'Especialización metabólica' : photo ? 'Fototrofía' : 'Quimiolitotrofía'
  const heading = m?.observation
    ? photo
      ? '¿Por qué dejó de crecer si aún recibía luz?'
      : '¿Por qué dejó de crecer en la interfaz?'
    : '¿Qué necesita la célula para crecer?'
  const content =
    m && s.route
      ? `<div class="bal-body">
      <div>
        <div class="bal-readout"><h2>${s.complete ? 'Balance al terminar 1B' : 'Balance actual'}</h2><span>${number(s.time)} s de simulación</span></div>
        ${diagram(s, m, photo)}
        ${rates(s, m)}
        ${observation(s, m, photo)}
      </div>
      ${explanation(m, photo, s.complete)}
    </div>`
      : `<p>La célula necesita energía y carbono para crecer. Elige una ruta metabólica y pulsa B para consultar el balance de tu partida.</p>`
  const book = 'https://openstax.org/books/biology-2e/pages/'
  return `<article class="bal-sheet">
    <header>
      <div><small>1B · Cuaderno de campo</small><h1 id="heading">${heading}</h1></div>
      <span>${route}${m && s.route ? ' · ' + (m.strategy === 'storage' ? 'Reserva de carbono' : 'Transporte activo') : ''}</span>
    </header>
    ${content}
    <footer>
      <div>OpenStax
        <a href="${book}22-3-prokaryotic-metabolism" target="_blank" rel="noreferrer" aria-label="Metabolismo procariota en OpenStax, abre otra pestaña">Metabolismo procariota</a>
        <a href="${book}6-4-atp-adenosine-triphosphate" target="_blank" rel="noreferrer" aria-label="ATP y trabajo celular en OpenStax, abre otra pestaña">ATP y trabajo celular</a>
      </div>
      <button type="button" data-act="return">Volver (Esc)</button>
    </footer>
  </article>`
}
