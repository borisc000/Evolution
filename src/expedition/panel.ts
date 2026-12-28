import { formatTime } from '../campaign/timing.ts'
import {
  canRelease,
  coasts,
  countSamples,
  cycles,
  duration,
  nearby,
  phase,
  sampleTime,
  stable,
  tolerance,
  type Tide,
} from './tide.ts'

export const waves = `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true">${[9, 16, 23].map((y) => `<path d="M2 ${y}q7 -6 14 0t14 0"/>`).join('')}</svg>`

const percent = (v: number) => Math.round(v * 100) + ' %'
const decimal = (v: number) => v.toFixed(2).replace('.', ',')
const txt = (node: Element, v: string) => {
  if (node.textContent !== v) node.textContent = v
}

function advice(s: Tide, running: boolean) {
  const f = phase(s)
  if (!running)
    return [
      'Toma seis muestras',
      'Persigue la nube ámbar con el clic o con WASD y E. Cuando entre agua y la célula se hinche, pulsa Espacio.',
    ]
  if (canRelease(s))
    return [
      'Pulsa Espacio ahora',
      'El agua entra en la célula. Abre los canales para soltar osmolitos y recuperar el volumen.',
    ]
  if (s.valve > 0)
    return [
      'Canales abiertos',
      'La salida de osmolitos reduce la entrada de agua. Espera a que el volumen se estabilice.',
    ]
  if (s.intake)
    return [
      'Sigue captando',
      'Mantén E o el clic en la nube ámbar. Los osmolitos ayudan a recuperar el agua perdida.',
    ]
  if (s.amount < s.outside - 0.01)
    return nearby(s)
      ? [
          'Mantén E o el clic',
          'El medio se concentra y sale agua. Capta los osmolitos de la nube para recuperar volumen.',
        ]
      : [
          'Busca la nube ámbar',
          'La célula pierde agua. Nada hasta los osmolitos y mantén E o el clic.',
        ]
  if (s.samples[f.index] >= sampleTime)
    return f.rising
      ? [
          'Muestra salina lista',
          'Se acerca agua diluida. Cuando la célula se hinche, pulsa Espacio para liberar osmolitos.',
        ]
      : f.cycle === cycles - 1
        ? [
            'Última muestra lista',
            'Conserva la integridad de la célula hasta que pase la última marea.',
          ]
        : [
            'Muestra diluida lista',
            'Sigue la nube ámbar para anticiparte a la siguiente entrada de sal.',
          ]
  if (s.samples[f.index] > 0)
    return [
      'Registrando muestra',
      'Conserva el equilibrio dos segundos para completar esta medición.',
    ]
  if (!stable(s))
    return [
      'Recuperando volumen',
      'El agua se desplaza a través de la membrana. Mantén el volumen cerca del 100 %.',
    ]
  return f.rising
    ? [
        'Llega la sal',
        'Acércate a la nube ámbar. Mantén E o el clic para captar osmolitos cuando suba la salinidad.',
      ]
    : ['Llega agua diluida', 'El agua empezará a entrar. Pulsa Espacio cuando aumente la tensión.']
}

const band = `<svg class="volume-plot" preserveAspectRatio="none" viewBox="0 0 284 90" aria-label="Historia del volumen. Franja estable del 90 al 110 por ciento." role="img">
  <rect y="${45 - tolerance * 100}" width="284" height="${200 * tolerance}" fill="#80f5c91b"/>
  <path d="M0 45H284 M0 5H284 M0 85H284 M47 5V85 M95 5V85 M142 5V85 M189 5V85 M237 5V85" stroke="#84bdd456" stroke-dasharray="2 4"/>
  <polyline fill="none" stroke="currentColor" stroke-linejoin="round" stroke-width="2.35"/>
  <circle r="3.3" fill="currentColor"/>
</svg>`
function trace(el: Element, s: Tide) {
  const px = 284 / duration(s)
  const y = (v: number) => Math.min(88, Math.max(2, 45 - (v - 1) * 100)).toFixed(2)
  const last = (s.time * px).toFixed(1)
  const pts = s.trace.map((v, i) => (i * px * 0.25).toFixed(1) + ',' + y(v))
  pts.push(last + ',' + y(s.volume))
  el.querySelector('polyline')!.setAttribute('points', pts.join(' '))
  const cursor = el.querySelector('circle')!
  cursor.setAttribute('cx', last)
  cursor.setAttribute('cy', y(s.volume))
}
const modes = Object.entries(coasts)
  .map(
    ([key, v], i) =>
      `<button data-sea="${key}"><span><kbd>${i + 1}</kbd>${v.name}</span><small>${v.period * cycles} s</small></button>`,
  )
  .join('')

function report(s: Tide, paused: boolean, prior?: number) {
  const won = s.result === 'won'
  const title = paused
    ? 'En pausa'
    : won
      ? 'Seis muestras completas'
      : s.result === 'lost'
        ? 'La célula perdió su equilibrio'
        : 'Registro incompleto'
  const note = paused
    ? 'Toma dos muestras por marea. Mantén el volumen entre 90 y 110 % y equilibra los solutos durante dos segundos en cada medio.'
    : won
      ? 'Tu célula recuperó su volumen en las tres mareas. En la gráfica puedes ver cómo respondió a cada frente salino.'
      : s.result === 'lost'
        ? s.volume > 1
          ? 'Entró demasiada agua. Pulsa Espacio en cuanto la membrana esté tensa para soltar osmolitos.'
          : 'La célula perdió demasiada agua. Sigue la nube ámbar y mantén E cuando llegue el frente azul.'
        : 'Faltó mantener el equilibrio dos segundos en alguna de las seis mediciones. Adelántate al frente y sigue la nube.'
  return `<div class="sea-report" role="dialog" aria-modal="true" aria-labelledby="sea-heading">
    <header>${waves} ${coasts[s.coast].name} · ${formatTime(s.time)}</header>
    <h1 id="sea-heading">${title}</h1><p>${note}</p>
    <div class="sea-stat"><span>Volumen celular</span><b>${percent(s.volume)}</b></div>
    ${band}
    <div class="sea-log">${s.samples.map((n, i) => `<span class="${n >= sampleTime ? 'ok' : i < phase(s).index || !paused ? 'miss' : ''}">${i % 2 ? 'Diluida' : 'Salina'} ${n >= sampleTime ? '✓' : i < phase(s).index || !paused ? '×' : '·'}</span>`).join('')}</div>
    <div class="sea-stat"><span>${countSamples(s)} / 6 muestras</span><span>${Math.floor(s.stable)} s en equilibrio</span></div>
    ${prior !== undefined && !paused ? `<p>Mejor tiempo en equilibrio en ${coasts[s.coast].name} · ${Math.floor(won ? Math.max(s.stable, prior) : prior)} s</p>` : ''}
    <div class="sea-fact"><strong>Ósmosis</strong> El agua tiende a pasar hacia el lado con mayor concentración efectiva de solutos. Algunas células abren canales sensibles a la tensión cuando se hinchan. Aquí tú decides cuándo abrirlos.</div>
    <div class="sea-options">
      <button class="sea-main" data-sea="${paused ? 'resume' : 'retry'}">${paused ? 'Reanudar' : 'Repetir'} <kbd>Enter</kbd></button>
      <button data-sea="other">${s.coast === 'storm' ? 'Estuario · 90 s' : 'Mar abierto · 66 s'}</button>
      <button data-sea="exit">Volver al linaje <kbd>X</kbd></button>
    </div></div>`
}

export function seaPanel(root: HTMLElement) {
  root.innerHTML = `
    <div class="sea-banner">${waves}<span>Expedición <b>01</b></span><i></i><span class="sea-region"></span></div>
    <div class="sea-clock"><span></span> <b></b></div>
    <div class="sea-controls"><span><kbd>WASD</kbd> Nadar</span><span><kbd>E</kbd> Captar</span><span><kbd>Espacio</kbd> Liberar</span><span><kbd>Rueda</kbd> Zoom</span></div>
    <aside class="lifeline">
      <header>Ósmosis · <span class="sea-tide"></span></header>
      <h2>Marea salina</h2>
      <div class="sea-samples">${Array.from({ length: 6 }, (_, i) => `<i title="Marea ${1 + Math.floor(i / 2)} · ${i % 2 ? 'Agua diluida' : 'Agua salina'}"></i>`).join('')}</div>
      <div class="sea-stat sea-summary"><span></span><span></span></div>
      <div class="sea-stat"><strong>Volumen celular</strong><b class="sea-volume"></b></div>
      ${band}
      <div class="sea-stat sea-range"><span>Zona estable</span><span>90 – 110 %</span></div>
      <div class="sea-pool">
        <div class="sea-stat"><span>Medio exterior</span><b></b></div>
        <div class="sea-stat"><span>Interior celular</span><b></b></div>
        <div class="sea-stat"><span>Integridad</span><b></b></div>
      </div>
      <div class="sea-advice"><strong role="status"></strong><p></p></div>
      <div class="sea-modes">${modes}</div>
      <button class="sea-main" data-sea="start">Iniciar expedición <kbd>Enter</kbd></button>
      <button class="sea-valve" data-sea="release">Abrir canales <kbd>Espacio</kbd></button>
      <div class="sea-footer">
        <button data-sea="observe"><span>Microscopio</span><kbd>V</kbd></button>
        <button data-sea="pause">Pausa y guía <kbd>Esc</kbd></button>
        <button data-sea="exit">Volver al linaje <kbd>X</kbd></button>
      </div>
    </aside><div class="sea-overlay" hidden></div>`
  const el = (q: string) => root.querySelector<HTMLElement>(q)!
  const tide = el('.sea-tide'),
    region = el('.sea-region'),
    clock = el('.sea-clock b'),
    status = el('.sea-clock span')
  const marks = Array.from(root.querySelectorAll<HTMLElement>('.sea-samples i'))
  const summary = el('.sea-summary span'),
    remaining = el('.sea-summary span:last-child')
  const volume = el('.sea-volume'),
    plot = el('.volume-plot')
  const [outside, inside, health] = root.querySelectorAll('.sea-pool b')
  const title = el('.sea-advice strong'),
    hint = el('.sea-advice p')
  const release = el('[data-sea=release]') as HTMLButtonElement,
    observe = el('[data-sea=observe]')
  const regionButtons = Array.from(root.querySelectorAll<HTMLButtonElement>('.sea-modes button'))
  const options = el('.sea-modes'),
    start = el('[data-sea=start]'),
    overlay = el('.sea-overlay')
  const side = el('aside')
  let last = -1
  return {
    dialog(s: Tide, paused: boolean, prior?: number) {
      const on = paused || s.result !== 'playing'
      side.inert = on
      overlay.hidden = !on
      overlay.innerHTML = on ? report(s, paused, prior) : ''
      if (on) {
        trace(overlay, s)
        overlay.querySelector('button')!.focus({ preventScroll: true })
      }
    },
    update(s: Tide, running: boolean, observing: boolean) {
      const f = phase(s)
      txt(tide, 'Marea ' + (f.cycle + 1) + ' / ' + cycles)
      txt(region, coasts[s.coast].name)
      txt(clock, formatTime(Math.ceil(duration(s) - s.time)))
      txt(status, f.rising ? 'Frente salino' : 'Agua diluida')
      txt(summary, countSamples(s) + ' / 6 muestras')
      txt(remaining, Math.ceil(f.remaining) + ' s de fase')
      marks.forEach((el, i) => {
        el.classList.toggle('missed', i < f.index && s.samples[i] < sampleTime)
        el.classList.toggle('recording', i === f.index)
        el.style.setProperty('--sample', (s.samples[i] * 100) / sampleTime + '%')
      })
      txt(volume, percent(s.volume))
      root.classList.toggle('danger', Math.abs(s.volume - 1) > 0.2)
      if (last !== s.trace.length || s.result !== 'playing') trace(plot, s)
      last = s.trace.length
      txt(outside, '× ' + decimal(s.outside))
      txt(inside, '× ' + decimal(s.amount / s.volume))
      txt(health, percent(s.integrity))
      const [name, note] = advice(s, running)
      txt(title, name)
      txt(hint, note)
      options.hidden = start.hidden = running
      release.hidden = !running
      release.disabled = !canRelease(s)
      for (const btn of regionButtons)
        btn.setAttribute('aria-pressed', String(btn.dataset.sea === s.coast))
      observe.setAttribute('aria-pressed', String(observing))
      txt(observe.firstElementChild!, observing ? 'Microscopio · 0,5×' : 'Microscopio')
    },
  }
}
