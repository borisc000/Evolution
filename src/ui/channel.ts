import { insideCount, type Origin } from '../campaign/origin.ts'
import type { Membrane } from '../campaign/exchange.ts'

function sketch(kind: Membrane) {
  const rapid = kind === 'rapid'
  let particles = '',
    wall = ''
  for (let i = 0; i < 48; i++) {
    const x = ((i * 32.421) % 100) + (i < 37 ? -116 : 17),
      y = ((i * 78.261) % 105) - 52
    particles +=
      '<circle cx="' +
      x +
      '" cy="' +
      y +
      '" r="' +
      (1.35 + (i % 3) * 0.43) +
      '" opacity="' +
      (0.43 + 0.55 * Math.cos(i) ** 2) +
      '"/>'
  }
  for (let i = 0; i < 17; i++) {
    const y = i * 7 - 56,
      x = 5 * Math.sin(y * 0.045)
    for (const d of [-1, 1])
      wall +=
        '<path d="M' +
        (x + d * 7) +
        ' ' +
        y +
        'l' +
        -d * 6 +
        ' -1.6m0 3.2l' +
        d * 6 +
        ' -1.6" stroke="#62c7b2" fill="none"/><circle cx="' +
        (x + d * 7) +
        '" cy="' +
        y +
        '" r="2.7"/>'
  }
  for (let i = 0; i < (rapid ? 13 : 4); i++) {
    const y = 50 * Math.sin(i * 2.4)
    particles +=
      '<circle class="transit" style="--delay:-' +
      ((i * 0.618) % 1) * 3.1 +
      's;animation-direction:' +
      (i % 4 === 3 ? 'reverse' : 'normal') +
      '" cx="' +
      (-38 + ((i * 29) % 72)) +
      '" cy="' +
      y +
      '" r="2.5"/>'
  }
  return (
    '<svg class="sketch" aria-hidden="true" viewBox="-132 -62 264 124"><g fill="#82e5cb">' +
    wall +
    '</g><g fill="#ffbf70">' +
    particles +
    '</g></svg>'
  )
}

export function membranePanel(game: Origin) {
  const option = (kind: Membrane, num: number, title: string, detail: string) =>
    `<button type="button" class="option ${kind === 'retentive' ? 'mobility' : ''}" data-act="${kind}">
       ${sketch(kind)}<span class="option-name"><kbd>${num}</kbd>${title}</span>
       <span class="option-detail">${detail}</span></button>`
  return `<div class="bonus-panel membrane-panel">
    <small>0B · Membrana cerrada · ${insideCount(game)} de 6 agregados dentro</small>
    <h1 id="heading">¿Cómo cruzarás la corriente?</h1>
    <p>Elige la permeabilidad de tu vesícula antes de entrar en el agua rica en soluto.</p>
    <div class="options">
      ${option('rapid', 1, 'Intercambio rápido', 'La reserva se llena pronto y se vacía deprisa. Sigue la nube ámbar para mantenerla alta.')}
      ${option('retentive', 2, 'Retención', 'Necesitas más tiempo para llenarte. Pierdes menos soluto al tomar el atajo por agua pobre.')}
    </div>
    <div class="discovery"><strong>La bicapa ya retiene los agregados violetas.</strong> El soluto ámbar aún puede cruzarla en ambos sentidos. Al final podrás repetir el cruce con la otra membrana.</div>
    <button class="open-tree" data-act="tree">Ver árbol del linaje · T</button>
  </div>`
}
