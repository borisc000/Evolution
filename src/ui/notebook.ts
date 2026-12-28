import type { Record0B } from '../campaign/channel.ts'

const variables = {
  inside: ['Reserva', 'Concentración interior (%)'],
  inflow: ['Entradas', 'Entrada de soluto (unidades/s)'],
  outflow: ['Salidas', 'Salida de soluto (unidades/s)'],
  net: ['Flujo neto', 'Entrada menos salida (unidades/s)'],
}
type Variable = keyof typeof variables
const keys = Object.keys(variables) as Variable[]
const membrane = (r: Record0B) => (r.membrane === 'rapid' ? 'Rápida' : 'Retentiva')
const format = (n: number, places = 1) => Number(n.toFixed(places)).toString().replace('.', ',')
const series = (i: number) => (i ? 'nb-previous' : 'nb-current')

function results(records: Record0B[]) {
  const rows = records.map(
    (r, i) => `
    <tr class="${series(i)}">
      <th scope="row"><i aria-hidden="true"></i>${membrane(r)}${records.length > 1 ? ` <span>· ${i ? 'anterior' : 'actual'}</span>` : ''}</th>
      <td>${format(r.final * 100)} %</td>
      <td>${format(r.insideCount, 0)}/6</td>
      <td>${format(r.seconds)} s</td>
    </tr>`,
  )
  return `<table aria-label="Resultados y leyenda de las curvas">
    <thead><tr><th scope="col">Membrana</th><th scope="col">Reserva final</th><th scope="col">Agregados</th><th scope="col">Tiempo</th></tr></thead>
    <tbody>${rows.join('')}</tbody>
  </table>`
}

// One time axis for both runs. The two flux views also share a vertical
// scale, so a change of tab does not exaggerate the smaller flow.
function scales(records: Record0B[]) {
  let duration = 1
  let rate = 0
  for (const r of records) {
    duration = Math.max(duration, r.seconds)
    for (const s of r.samples) {
      rate = Math.max(rate, s.inflow, s.outflow)
      duration = Math.max(duration, s.t)
    }
  }
  const interval = duration < 10 ? Math.ceil(duration * 2) / 10 : Math.ceil(duration / 5)
  return { duration: interval * 5, rate: Math.max(0.04, Math.ceil(rate * 25) / 25) }
}

function chart(records: Record0B[], key: Variable, axes: ReturnType<typeof scales>) {
  const reserve = key === 'inside'
  const net = key === 'net'
  const top = reserve ? 1 : axes.rate
  const valueOf = (s: Record0B['samples'][number]) =>
    key === 'net' ? s.inflow - s.outflow : s[key]
  const x = (t: number) => (55 + (550 * t) / axes.duration).toFixed(2)
  const y = (value: number) => ((net ? 99 : 183) - ((net ? 84 : 168) * value) / top).toFixed(2)
  const grid = Array.from({ length: 5 }, (_, i) => {
    const value = top * (net ? (i - 2) / 2 : i / 4)
    return `<path d="M55 ${y(value)}H605" class="nb-rule ${net && i === 2 ? 'nb-zero' : ''}"/>
      <text x="45" y="${y(value)}" dy=".35em" text-anchor="end">${format(value * (reserve ? 100 : 1), 2)}</text>`
  })
  const ticks = Array.from({ length: 6 }, (_, i) => {
    const t = axes.duration * (i / 5)
    return `<text x="${x(t)}" y="206" text-anchor="middle">${format(t)}</text>`
  })
  const lines = records.map((r, i) => {
    const points = r.samples.map((s) => [s.t, valueOf(s)])
    if (reserve && (!points.length || points[points.length - 1][0] < r.seconds))
      points.push([r.seconds, r.final])
    if (!points.length) return ''
    const d = points.map(([time, value]) => x(time) + ',' + y(value)).join(' ')
    const [time, value] = points[points.length - 1]
    const end = x(time)
    const fill =
      records.length === 1 && !net
        ? `<polygon points="${x(points[0][0])},183 ${d} ${end},183" fill="currentColor" opacity=".07"/>`
        : ''
    return `<g class="${series(i)}">${fill}
      <polyline points="${d}" fill="none" stroke="currentColor" stroke-width="2.5"
        stroke-linejoin="round" stroke-dasharray="${i ? '6 5' : 'none'}"/>
      <circle cx="${end}" cy="${y(value)}" r="4.5" stroke="#07242d" stroke-width="2" fill="currentColor"/></g>`
  })
  const summary = records.map((r, i) => {
    const peak = r.samples.reduce((n, s) => Math.max(n, valueOf(s)), 0)
    const end = reserve
      ? `reserva final de ${format(r.final * 100)} %`
      : r.samples.length
        ? `máximo de ${format(peak, 3)} unidades por segundo`
        : 'sin muestras'
    return `${membrane(r)}, trazo ${i ? 'discontinuo' : 'continuo'}, ${end} en ${format(r.seconds)} segundos.`
  })
  return `<figure id="nb-${key}">
    <figcaption>${variables[key][1]}<span>Tiempo desde la elección (s)</span></figcaption>
    <svg viewBox="0 0 640 212" role="img" aria-labelledby="nb-title-${key} nb-desc-${key}">
      <title id="nb-title-${key}">${variables[key][1]} desde la elección de membrana</title>
      <desc id="nb-desc-${key}">${summary.join(' ')}</desc>
      ${grid.join('')}${ticks.join('')}${lines.join('')}
    </svg>
  </figure>`
}

function plots(records: Record0B[]) {
  const axes = scales(records)
  const controls = keys.map(
    (key) => `
    <input type="radio" id="nb-tab-${key}" name="nb-variable" value="${key}" aria-controls="nb-${key}" ${key === 'inside' ? 'checked' : ''}>
    <label for="nb-tab-${key}">${variables[key][0]}</label>`,
  )
  return `<fieldset>
    <legend>Elige la variable de la gráfica</legend>
    ${controls.join('')}
    ${keys.map((key) => chart(records, key, axes)).join('')}
  </fieldset>`
}

// This diagram is an example of an inward gradient, independent of the
// recorded trajectories. The membrane and arrows are drawn at symbolic scale.
function diffusion() {
  const dots = Array.from({ length: 32 }, (_, i) => {
    const x = (i < 24 ? 20 + (i % 6) * 17 : 219 + (i % 4) * 26) + 5 * Math.sin(i * 42)
    const y =
      (i < 24 ? 38 + Math.floor(i / 6) * 20 : 46 + Math.floor((i - 24) / 4) * 39) +
      7 * Math.cos(i * 20)
    return `<circle cx="${x}" cy="${y}" r="${i % 3 === 0 ? 2.8 : 2}" fill="#ffc270"/>`
  })
  return `<aside aria-labelledby="nb-science">
    <h2 id="nb-science">Difusión pasiva <a href="https://openstax.org/books/biology-2e/pages/5-2-passive-transport" target="_blank" rel="noreferrer" aria-label="Transporte pasivo en OpenStax, abre otra pestaña">OpenStax ↗</a></h2>
    <svg viewBox="0 0 320 116" role="img" aria-label="Ejemplo con más soluto en el exterior. Entran más partículas de las que salen.">
      <path d="M160 0H410V116H160Z" fill="#104249" opacity=".62"/>
      <text x="75" y="21" text-anchor="middle">Exterior</text>
      <text x="244" y="21" text-anchor="middle">Interior</text>
      ${dots.join('')}
      <path d="M156 3V44M164 3V44M156 56V80M164 56V80M156 90V115M164 90V115" fill="none" stroke="#78e6ce" stroke-width="4" stroke-dasharray=".3 6" stroke-linecap="round"/>
      <path d="M116 49H200M192 42L200 49 192 56" stroke="#f1fff9" stroke-width="3" fill="none"/>
      <path d="M184 83H136M142 77L136 83 142 89" stroke="#d4ebe9" stroke-width="1.6" fill="none"/>
    </svg>
    <p>Un soluto neutro cruza una membrana permeable en ambos sentidos sin gasto de energía celular. El flujo neto sigue el gradiente, de mayor a menor concentración.</p>
    <p>En equilibrio siguen cruzando partículas. En promedio, entran tantas como salen.</p>
    <h3>En el juego</h3>
    <p>La membrana rápida acelera entradas y salidas. La retentiva frena ambas. Con <kbd>E</kbd> aceleras el intercambio y con el pulso de <kbd>Espacio</kbd> reduces las pérdidas unos instantes.</p>
  </aside>`
}

function observation(r: Record0B) {
  if (!r.samples.length) return ''
  const at = r.samples.reduce((a, b) => (a.outflow - a.inflow > b.outflow - b.inflow ? a : b))
  if (at.outflow <= at.inflow) return ''
  return (
    'A los ' +
    format(at.t) +
    ' s había un ' +
    format(100 * at.inside) +
    ' % dentro y un ' +
    format(100 * at.outside) +
    ' % fuera. Salió más soluto del que entró.'
  )
}

export function notebook(current: Record0B, previous?: Record0B, archived = false): string {
  const records = previous ? [current, previous] : [current]
  const context = archived
    ? 'La reserva del último cruce pasó a la célula de 1A.'
    : !previous
      ? 'Prueba la otra membrana para comparar las dos curvas en el mismo escenario.'
      : current.seed === previous.seed
        ? 'Mismo escenario y misma semilla. Las maniobras pueden variar entre partidas.'
        : 'Las semillas son distintas. El escenario y las maniobras pueden variar.'
  return `<article class="nb-sheet">
    <header>
      <div><small>0B · Cuaderno de campo</small><h1 id="heading">¿Cuánto soluto quedó dentro?</h1></div>
      <span>Semilla ${Number(current.seed)}</span>
    </header>
    <div class="nb-body">
      <div>${results(records)}${plots(records)}<p class="nb-context">${observation(current)} ${context}</p></div>
      ${diffusion()}
    </div>
    <footer>
      <button type="button" data-act="return">Volver (Esc)</button>
      ${archived ? '' : '<button type="button" data-act="compare">Probar la otra membrana</button><button type="button" data-act="advance">Avanzar a 1A</button>'}
    </footer>
  </article>`
}
