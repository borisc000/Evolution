import type { Vec } from '../sim/world.ts'

export interface Label {
  point: Vec
  restingPoint?: Vec
  color: string
  name: string
  note: string
}

const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x))

// Project landmarks to CSS pixels. Each pointer chooses its closest free
// quadrant. Typesetting stays independent of magnification and pixel density.
export function annotateMicrobe(c: CanvasRenderingContext2D, origin: Vec, labels: Label[]) {
  const width = c.canvas.clientWidth || c.canvas.width
  const height = c.canvas.clientHeight || c.canvas.height
  if (width < 320 || height < 230) return
  const m = c.getTransform()
  const rx = c.canvas.width / width,
    ry = c.canvas.height / height
  function screen(p: Vec) {
    return { x: (m.a * p.x + m.c * p.y + m.e) / rx, y: (m.b * p.x + m.d * p.y + m.f) / ry }
  }
  const { x: cx, y: cy } = screen(origin)
  const size = clamp(width * 0.011, 13, 18)
  const compact = width < 700 || height < 340
  const gutter = compact ? 98 : size * 11.4
  const dx = Math.min(0.267 * width, width * 0.5 - gutter - 23)
  const dy = Math.min(0.227 * height, height * 0.5 - 81, width * 0.3)
  const slots = [-1, 1].flatMap((s) =>
    [-1, 1].map((v) => ({
      x: clamp(cx + dx * s, s < 0 ? gutter + 22 : 22, width - 22 - (s > 0 ? gutter : 0)),
      y: clamp(cy + dy * v, 79, height - 83),
      sign: s,
    })),
  )
  c.save()
  c.setTransform(rx, 0, 0, ry, 0, 0)
  c.lineJoin = 'round'
  // Keep a central label in the same slot during small fluctuations of the
  // chromosome. Exterior structures receive their nearest slot first.
  const marks = labels.map((l) => {
    const { x, y } = screen(l.point)
    const ref = screen(l.restingPoint ?? l.point)
    const refX = Math.abs(ref.x - cx) < 0.017 * width ? cx : ref.x
    const refY = Math.abs(ref.y - cy) < 0.023 * height ? cy : ref.y
    return { ...l, x, y, refX, refY }
  })
  marks.sort((a, b) => Math.hypot(b.refX - cx, b.refY - cy) - Math.hypot(a.refX - cx, a.refY - cy))
  for (const { x, y, refX, refY, name, note, color } of marks) {
    if (x < 5 || x > width - 5 || y < 5 || y > height - 5 || !slots.length) continue
    slots.sort((a, b) => Math.hypot(a.x - refX, a.y - refY) - Math.hypot(b.x - refX, b.y - refY))
    const { x: tx, y: ty, sign } = slots.shift()!
    c.strokeStyle = color
    c.lineWidth = 1
    c.beginPath()
    c.arc(x, y, 5.2, 0, 2 * Math.PI)
    c.stroke()
    const a = Math.atan2(ty - y, tx - sign * 14 - x)
    c.beginPath()
    c.moveTo(x + 5.2 * Math.cos(a), y + 5.2 * Math.sin(a))
    c.lineTo(tx - sign * 14, ty)
    c.lineTo(tx, ty)
    c.stroke()
    c.strokeStyle = '#041a23ef'
    c.lineWidth = 5
    c.textAlign = sign > 0 ? 'left' : 'right'
    c.fillStyle = color
    c.font = 'bold ' + size + 'px "Manrope Variable",sans-serif'
    const textX = tx + sign * 8
    c.strokeText(name, textX, ty - 1)
    c.fillText(name, textX, ty - 1)
    if (!compact) {
      c.fillStyle = '#d5e4e8'
      c.font = '500 ' + (size - 1) + 'px "Manrope Variable",sans-serif'
      c.strokeText(note, textX, ty + size * 1.2)
      c.fillText(note, textX, ty + size * 1.2)
    }
  }
  c.restore()
}
