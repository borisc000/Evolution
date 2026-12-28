import assert from 'node:assert/strict'
import { test } from 'node:test'
import { newJourney, nextStage, stages } from '../src/campaign/index.ts'
import {
  dissolve,
  landmark,
  passageCopy,
  passagePose,
  type CameraPose,
  type Frame,
} from '../src/render/passage.ts'

const a = { x: -220, y: 180, radius: 59 },
  b = { x: 95, y: -61, radius: 37 }
const start = { x: 14, y: 35, scale: 0.92 },
  end = { x: 20, y: -30, scale: 1.74 }
const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-8, a + ' vs ' + b)

test('the same cell stays registered in both projections, from the last old frame to the first new frame', () => {
  for (const [w, h] of [
    [986, 720],
    [1510, 1080],
    [1900, 830],
  ]) {
    let opacity = 0
    for (let i = 0; i <= 240; i++) {
      const frame = passagePose(a, b, start, end, w, h, i / 240)
      assert.ok(opacity <= frame.fade && frame.fade <= 1)
      opacity = frame.fade
      const check = (body: Frame, pose: CameraPose) => {
        near((body.x - pose.x) * pose.scale + w / 2, frame.focus.x)
        near((body.y - pose.y) * pose.scale + h / 2, frame.focus.y)
        near(body.radius * pose.scale, frame.focus.radius)
      }
      check(a, frame.outgoing)
      check(b, frame.incoming)
      if (i === 0 || i === 240) {
        const p = i === 0 ? frame.outgoing : frame.incoming
        const expected = i === 0 ? start : end
        near(p.x, expected.x)
        near(p.y, expected.y)
        near(p.scale, expected.scale)
        assert.equal(frame.fade, i / 240)
      }
      if (i === 120) {
        near(frame.focus.x, w / 2)
        assert.ok(frame.focus.radius > 90)
        assert.ok(opacity > 0 && opacity < 1)
      }
    }
  }
})

test('reduced motion dissolves between fixed camera positions', () => {
  for (const t of [0, 0.25, 0.5, 0.75, 1]) {
    const f = passagePose(a, b, start, end, 1100, 860, t, true)
    assert.deepEqual(f.outgoing, start)
    assert.deepEqual(f.incoming, end)
  }
})

test('a selected daughter is the camera subject and the next swimmer', () => {
  const run = newJourney(43, '1A')
  const cell = run.game
  assert.ok(cell.stage === '1A' && cell.cycle)
  cell.fission = 1
  cell.cycle.daughters = [1, 2].map((i) => ({
    x: i * 30,
    y: -i * 22,
    energy: i * 14,
    reserve: i * 1.2,
    dna: 1,
    angle: i * 0.6,
    r: 37,
  }))
  cell.cycle.selected = 2
  cell.complete = true
  const subject = landmark(cell)
  assert.deepEqual(subject, { x: 60, y: -44, radius: 37 })
  assert.ok(nextStage(run))
  const child = run.game
  assert.ok(child.stage === '1B')
  assert.equal(child.player.x, subject.x)
  assert.equal(child.player.y, subject.y)
  assert.equal(child.player.angle, 1.2)
  assert.match(passageCopy(cell, child).title, /hija 2/)
  assert.match(passageCopy(cell, child).line, /28 de energía/)
})

test('specialisation carries direction and resources into 1C, then the pose and route into the lagoon', () => {
  const run = newJourney(43, '1B')
  const swimmer = run.game
  assert.ok(swimmer.stage === '1B')
  Object.assign(swimmer.player, { x: 108, y: -80, angle: -2.1 })
  Object.assign(swimmer, { energy: 72, reserve: 1.5, route: 'mineral', complete: true })
  assert.ok(nextStage(run))
  const euk = run.game
  assert.ok(euk.stage === '1C')
  assert.equal(euk.player.x, 108)
  assert.equal(euk.player.y, -80)
  assert.equal(euk.player.angle, -2.1)
  assert.equal(euk.energy, 72)
  assert.equal(euk.reserve, 1.5)
  assert.match(passageCopy(swimmer, euk).line, /oxidar compuestos inorgánicos/)
  euk.complete = true
  assert.ok(nextStage(run))
  const lagoon = run.game
  assert.ok(lagoon.stage === '1D')
  assert.equal(lagoon.world.player.angle, -2.1)
  assert.equal(lagoon.world.player.energy, 72)
  assert.equal(lagoon.world.metabolism, 'mineral')
})

test('each change explains its own milestone, including the unresolved leap from a vesicle to a cell', () => {
  const titles = new Set<string>()
  for (let i = 1; i < stages.length; i++) {
    const from = newJourney(43, stages[i - 1]).game
    const to = newJourney(43, stages[i]).game
    assert.ok(from.stage !== '1D')
    const copy = passageCopy(from, to)
    assert.ok(copy.duration >= 3 && copy.duration < 5)
    titles.add(copy.title)
    if (to.stage === '1A') assert.match(copy.title, /salto en el tiempo/)
  }
  assert.equal(titles.size, 5)
})

test('the environment changes before the membrane and the material within it', () => {
  let prev = dissolve(0)
  assert.deepEqual(prev, { water: 0, membrane: 0, interior: 0 })
  for (let i = 1; i <= 240; i++) {
    const f = dissolve(i / 240)
    assert.ok(f.water >= f.membrane && f.membrane >= f.interior)
    assert.ok(f.water >= prev.water && f.membrane >= prev.membrane && f.interior >= prev.interior)
    if (i === 120) assert.ok(f.water > 0.9 && f.interior < 0.1)
    prev = f
  }
  assert.deepEqual(prev, { water: 1, membrane: 1, interior: 1 })
})
