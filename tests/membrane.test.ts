import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Cortex, nodeCount } from '../src/art/cortex.ts'
import { newCell } from '../src/sim/world.ts'

const cell = newCell(1, { x: 0, y: 0 }, 'base', 1)
const patch = [{ id: 2, x: 138, y: 0, r: 9 }]

test('contact spreads across the seam, remains local, then relaxes after release', () => {
  const ring = new Cortex()
  ring.advance(0.1, cell, 0, patch, [])
  assert.ok(ring.offset[0] > 3)
  assert.equal(ring.offset[1], ring.offset[nodeCount - 1])
  assert.ok(ring.offset[15] > 0)
  assert.equal(ring.offset[nodeCount / 2], 0)
  ring.advance(0.05, cell, 0, [], [])
  assert.ok(ring.offset[0] > 0)
  for (let i = 0; i < 20; i++) ring.advance(0.1, cell, 0, [], [])
  assert.ok(ring.offset.every((d) => Math.abs(d) < 0.001))
})

test('displacement is relative to heading and independent of frame grouping', () => {
  const a = new Cortex(),
    b = new Cortex()
  for (let i = 0; i < 10; i++) a.advance(0.1, cell, Math.PI, [], patch)
  for (let i = 0; i < 60; i++) b.advance(1 / 60, cell, Math.PI, [], patch)
  assert.deepEqual(a.offset, b.offset)
  assert.ok(a.offset[nodeCount / 2] < -5)
  assert.ok(Math.abs(a.offset[0]) < 0.01)
})
