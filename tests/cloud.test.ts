import assert from 'node:assert/strict'
import { test } from 'node:test'
import { driftCloud, seedCloud } from '../src/render/cloud.ts'
import { newCell } from '../src/sim/world.ts'

test('tracer grains form loose groups without creating food or changing the save', () => {
  const nutrient = { id: 17, x: 340, y: 82, r: 12, remaining: 0.4 }
  const cell = newCell(1, { x: 0, y: 0 }, 'base', 1)
  const snapshot = structuredClone({ nutrient, cell })
  const cloud = seedCloud(nutrient.id)
  const initial = structuredClone(cloud)
  for (let i = 0; i < 360; i++) driftCloud(cloud, nutrient, cell, i / 30, 1 / 30)
  assert.deepEqual({ nutrient, cell }, snapshot)
  assert.equal(cloud.length, initial.length)
  assert.ok(cloud.every((p) => Math.hypot(p.x, p.y) < 180))
  assert.ok(cloud.some((p) => p.density > 3))
  assert.ok(cloud.some((p) => p.density < 1))
  assert.ok(cloud.some((p, i) => Math.hypot(p.x - initial[i].x, p.y - initial[i].y) > 20))
})
