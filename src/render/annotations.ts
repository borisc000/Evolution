import { MathUtils } from 'three'
import type { Vec, Trait } from '../sim/world.ts'

interface Pose {
  angle: number
  scale: number
  landmarks: { vacuole?: Vec; symbiont: Vec; nucleus: Vec; membrane: Vec; motor: Vec }
}

const structure = {
  base: ['Flagelo', 'Propulsa la célula'],
  speed: ['Flagelos', 'Aumentan la velocidad'],
  filter: ['Cilios', 'Arrastran nutrientes'],
  armor: ['Placas', 'Amortiguan impactos'],
}

// Anchor pointers to the geometry painted this frame. The labels themselves
// stay upright and occupy separate slots, even through a full turn.
export function annotate(
  ctx: CanvasRenderingContext2D,
  pose: Pose,
  trait: Trait,
  cx: number,
  cy: number,
  scale: number,
  width: number,
  height: number,
  opacity: number,
  mark?: 1 | 2,
) {
  if (opacity < 0.05) return
  const { angle, landmarks } = pose
  const k = pose.scale * scale
  const cs = Math.cos(angle),
    sn = Math.sin(angle)
  const labelSize = MathUtils.clamp(width * 0.011, 13, 18)
  const gutter = labelSize * 12
  const distance = Math.min(width * 0.278, k * 154)
  const lift = height * 0.235
  ctx.save()
  ctx.globalAlpha = opacity
  ctx.lineWidth = 1.2
  ctx.shadowBlur = 4
  ctx.shadowColor = '#021116'
  function point(p: Vec, sign: number, dy: number, color: string, name: string, note: string) {
    const x = cx + k * (cs * p.x - sn * p.y)
    const y = cy + k * (sn * p.x + cs * p.y)
    if (x < 0 || y < 0 || x > width || y > height) return
    const tx = MathUtils.clamp(
      cx + sign * distance,
      sign < 0 ? gutter : 24,
      sign < 0 ? width - 24 : width - gutter,
    )
    const ty = MathUtils.clamp(cy + dy, height * 0.215, height * 0.78)
    ctx.strokeStyle = color
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.arc(x, y, 2.4, 0, Math.PI * 2)
    ctx.fill()
    ctx.beginPath()
    ctx.arc(x, y, 5.5, 0, Math.PI * 2)
    ctx.stroke()
    const dx = tx - sign * 18 - x
    const a = Math.atan2(ty - y, dx)
    ctx.beginPath()
    ctx.moveTo(x + Math.cos(a) * 6, y + Math.sin(a) * 6)
    ctx.lineTo(tx - sign * 18, ty)
    ctx.lineTo(tx, ty)
    ctx.stroke()
    ctx.textAlign = sign === 1 ? 'left' : 'right'
    ctx.font = 'bold ' + labelSize + 'px "Manrope Variable",sans-serif'
    ctx.lineJoin = 'round'
    ctx.strokeStyle = '#001820c7'
    ctx.lineWidth = 4
    ctx.strokeText(name, tx + sign * 9, ty - 2)
    ctx.fillText(name, tx + sign * 9, ty - 2)
    ctx.fillStyle = '#d7e7ec'
    ctx.font = '500 ' + (labelSize - 1) + 'px "Manrope Variable",sans-serif'
    ctx.strokeText(note, tx + sign * 9, ty + labelSize * 1.22)
    ctx.fillText(note, tx + sign * 9, ty + labelSize * 1.22)
    ctx.lineWidth = 1.2
  }
  // Choose quadrants from the average placement on each body, so the
  // pointers follow a turn without jumping during individual ciliary beats.
  const membraneSide = Math.cos(angle - 0.78) >= 0 ? 1 : -1
  const membraneY = Math.sin(angle - 0.78) < 0 ? -1 : 1
  const motorAngle = angle + (trait === 'filter' ? 1.03 : trait === 'armor' ? 3.85 : Math.PI)
  const motorSide = Math.cos(motorAngle) >= 0 ? 1 : -1
  let motorY = Math.sin(motorAngle) > 0 ? 1 : -1
  if ((trait === 'base' || trait === 'speed') && Math.abs(sn) < 0.52) motorY = -1
  if (motorSide === membraneSide) motorY = -membraneY
  const nucleusSide = motorSide === membraneSide ? -membraneSide : membraneSide
  point(
    landmarks.membrane,
    membraneSide,
    membraneY * lift,
    '#80fcd6',
    'Membrana',
    'Regula el intercambio',
  )
  point(landmarks.nucleus, nucleusSide, -membraneY * lift, '#dcc3ff', 'Núcleo', 'Contiene el ADN')
  point(
    landmarks.vacuole ?? landmarks.motor,
    motorSide,
    motorY * lift * 0.91,
    landmarks.vacuole ? '#ffca88' : '#9de7fe',
    landmarks.vacuole ? 'Vacuola digestiva' : structure[trait][0],
    landmarks.vacuole ? 'Degrada la presa' : structure[trait][1],
  )
  point(
    landmarks.symbiont,
    -membraneSide,
    -motorY * lift,
    '#88d2ff',
    mark ? 'Simbionte ' + (mark === 1 ? 'I' : 'II') : 'Endosimbionte',
    mark ? (mark === 1 ? 'Linaje original' : 'Linaje de la réplica') : 'Aporta energía',
  )
  ctx.restore()
}
