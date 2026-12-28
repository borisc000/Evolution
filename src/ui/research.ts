import { needsMembrane, type Journey } from '../campaign/index.ts'
import { canStudy, canModelTransport, findings, currentBalance } from '../campaign/research.ts'
import './research.css'

export const treeButton = `<button id="lineageTree" data-act="tree" title="Árbol de investigación · T">
 <svg viewBox="0 0 26 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.55"><circle cx="5" cy="12" r="2.7"/><path d="M8 12C14 12 11 5 18 5M8 12C14 12 11 19 18 19"/><circle cx="21" cy="5" r="2.7"/><circle cx="21" cy="19" r="2.7"/></svg>
 Árbol del linaje <kbd>T</kbd></button>`

const variants = {
  rapid: [
    'Intercambio rápido',
    'El soluto entra y sale con rapidez. Sigue la nube para conservarlo.',
  ],
  retentive: ['Retención', 'El soluto tarda más en entrar y se pierde más despacio en agua pobre.'],
  active: [
    'Transporte activo',
    'Con E captas carbono un 50 % más rápido y gastas energía. Hasta 4 de reserva en 1B.',
  ],
  storage: [
    'Reserva de carbono',
    'Creces un 12 % más despacio. En 1B guardas hasta 7 de carbono, que rinde más en la sombra.',
  ],
  light: [
    'Fototrofía',
    'Sigue la luz. Durante la sombra obtén energía consumiendo tu reserva de carbono.',
  ],
  mineral: [
    'Quimiolitotrofía',
    'Mantén E donde coinciden el donador y el aceptor. Sigue la franja si se desplaza.',
  ],
}
type Variant = keyof typeof variants

// A schematic drawing of the flux or structure, distinct from the game world.
function specimen(key: Variant) {
  const dot = (x: number, y: number, r: number, c: string) =>
    '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="' + r + '" fill="' + c + '"/>'
  const mint = '#80e9cd',
    gold = '#ffc16c',
    blue = '#85d9fe'
  let art = ''
  if (key === 'rapid' || key === 'retentive' || key === 'active') {
    for (let i = -6; i <= 6; i++)
      for (const sign of [-1, 1]) {
        if (key === 'active' && Math.abs(i) < 2) continue
        const x = sign * 6 + 2 * Math.sin(i * 0.65),
          y = i * 4.6
        art +=
          dot(x, y, 1.6, mint) +
          '<path d="M' +
          x +
          ' ' +
          y +
          'l' +
          -sign * 5 +
          ' 1" stroke="#60bdb7"/>'
      }
    if (key === 'active')
      art +=
        '<path d="M-9 -8 Q0 -1 9 -8 M-9 8 Q0 1 9 8" fill="none" stroke="#bdafff" stroke-width="4" stroke-linecap="round"/>'
    for (let i = 0; i < 20; i++) {
      const side = key === 'active' ? 1 : -1
      art += dot(
        (10 + ((i * 7.17) % 15)) * (i < 15 ? side : -side),
        Math.sin(i * 2.4) * Math.sqrt(29 ** 2 - (10 + ((i * 7.17) % 15)) ** 2),
        i % 2 ? 1.2 : 1.65,
        gold,
      )
    }
    for (let i = 0; i < (key === 'rapid' ? 6 : key === 'active' ? 2 : 1); i++) {
      art +=
        '<g class="solute" style="--d:-' +
        i * 0.63 +
        's;animation-direction:' +
        (key !== 'active' && i % 2 ? 'reverse' : 'normal') +
        '">' +
        dot(0, key === 'active' ? 0 : Math.cos(i * 2) * 16, 2, gold) +
        '</g>'
    }
  } else if (key === 'storage') {
    for (let i = 0; i < 55; i++)
      art += dot(
        28 * Math.cos((i * 2 * Math.PI) / 55),
        24 * Math.sin((i * 2 * Math.PI) / 55),
        1.1,
        mint,
      )
    for (let j = 0; j < 3; j++)
      for (let i = 0; i < 22; i++) {
        const r = 1.62 * Math.sqrt(i)
        art += dot(
          12 * Math.cos(j * 2.1) + r * Math.cos(i * 2.4),
          11 * Math.sin(j * 2.1) + r * Math.sin(i * 2.4),
          1.1,
          gold,
        )
      }
  } else if (key === 'light') {
    for (let i = 0; i < 32; i++) {
      const a = (i * Math.PI) / 16,
        n = i % 2 ? 22 : 29
      art +=
        '<path stroke="' +
        mint +
        '" stroke-width="1.2" d="M' +
        Math.cos(a) * 15 +
        ' ' +
        Math.sin(a) * 15 +
        'L' +
        Math.cos(a) * n +
        ' ' +
        Math.sin(a) * n +
        '"/>'
      art += dot(11 * Math.cos(a), 11 * Math.sin(a), 1.4, i % 2 ? gold : mint)
    }
  } else {
    for (let i = 0; i < 58; i++) {
      const r = 2.8 * Math.sqrt(i),
        x = r * Math.cos(i * 2.4),
        y = r * Math.sin(i * 2.4)
      art += dot(x - 10, y, 1.25, '#ff977e')
      art +=
        '<rect x="' +
        (x + 9).toFixed(1) +
        '" y="' +
        y.toFixed(1) +
        '" width="2.2" height="2.2" fill="' +
        blue +
        '"/>'
    }
  }
  return '<svg class="variant-figure" viewBox="-35 -35 70 70" aria-hidden="true">' + art + '</svg>'
}

export function treePanel(run: Journey) {
  const s = run.game
  const f = findings(run)
  const membrane = needsMembrane(s)
  const transport = canStudy(s)
  const practice = canModelTransport(run)
  const route = s.stage === '1B' && !s.route && !s.complete
  const title = membrane
    ? 'Elige la permeabilidad de la membrana.'
    : transport
      ? 'Has agotado una nube. Elige qué heredará tu hija.'
      : route
        ? practice
          ? 'Prueba otra estrategia de captación o elige tu fuente de energía.'
          : 'Elige una fuente de energía para la hija.'
        : 'El linaje conserva una variante por etapa. Las ventajas de R son temporales.'
  function node(key: Variant, on: boolean, canPick: boolean, num?: number) {
    const [name, detail] = variants[key]
    const tag = canPick ? 'button' : 'div'
    const hint = on
      ? '<span class="studied">✓</span>'
      : canPick && num
        ? '<kbd>' + num + '</kbd>'
        : ''
    return `<${tag} class="variant ${on ? 'picked' : ''}" ${canPick ? 'data-act="' + key + '"' : ''}>
       ${specimen(key)}<span><strong>${name}</strong><span>${detail}</span></span>${hint}</${tag}>`
  }
  function row(
    id: string,
    label: string,
    note: string,
    keys: [Variant, Variant],
    value: string | null | undefined,
    available: boolean,
    numbered = true,
  ) {
    return `<div class="fork ${available ? 'available' : ''} ${value ? 'recorded' : ''}">
    <div class="finding"><small>${id}</small><strong>${label}</strong><span>${note}</span></div>
    ${keys.map((key, i) => node(key, key === value, available, numbered ? i + 1 : undefined)).join('')}
    </div>`
  }
  const count = [f.membrane, f.strategy, f.route].filter(Boolean).length
  const noteA = f.reversal
    ? 'El flujo se invirtió al cambiar el medio.'
    : f.membrane
      ? 'El soluto atraviesa la bicapa.'
      : s.stage === '0A' || s.stage === '0B'
        ? 'Cierra la membrana.'
        : 'Sin registro del cruce.'
  const noteB = practice
    ? 'Ajusta el rasgo inicial para probar cada combinación.'
    : f.depleted
      ? 'Se agotó una nube de carbono.'
      : f.strategy
        ? 'Rasgo inicial de 1B.'
        : s.stage === '1C' || s.stage === '1D'
          ? 'Sin registro de captación.'
          : 'Agota una nube de carbono.'
  const noteC = f.survived
    ? 'Superaste el cambio de corriente.'
    : s.stage === '1C' || s.stage === '1D'
      ? 'Sin registro de la corriente.'
      : f.limited
        ? 'Quedaba energía y faltaba carbono.'
        : f.route
          ? 'Sobrevive al cambio de corriente.'
          : route
            ? 'La hija encuentra dos fuentes de energía.'
            : 'Sigue a una hija tras la división.'
  return `<div class="tree-sheet">
   <div class="tree-head"><div><small>Investigación · ${count} de 3 rasgos</small><h1 id="heading">Árbol del linaje</h1></div><button data-act="return" aria-label="Volver al juego">Volver <kbd>Esc</kbd></button></div>
   <p>${title}</p>
   <div class="forks">
   ${row('0B', 'Membrana', noteA, ['rapid', 'retentive'], f.membrane, membrane)}
   ${row('1A', 'Captación', noteB, ['active', 'storage'], f.strategy, transport || practice, !practice)}
   ${row('1B', 'Metabolismo', noteC, ['light', 'mineral'], f.route, route)}
   </div>
   <div class="tree-foot"><span>La línea turquesa conecta los rasgos elegidos.</span>
    ${transport ? '<button data-act="return">Elegir más tarde</button>' : currentBalance(run) ? '<button data-act="balance">Ver balance <kbd>B</kbd></button>' : '<span>Una opción por fila</span>'}</div>
 </div>`
}
