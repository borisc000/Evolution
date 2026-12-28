import { test } from 'node:test'
import assert from 'node:assert/strict'
import { exchange, type Membrane } from '../src/campaign/exchange.ts'

const membranes: Membrane[] = ['rapid', 'retentive']
const flags = [false, true]
const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-12, `${a} ≠ ${b}`)

test('0B: bounded exchange conserves the flux balance without crossing the reservoir', () => {
  for (const membrane of membranes)
    for (const active of flags)
      for (const focus of flags)
        for (const pulse of flags)
          for (const inside of [0, 0.1, 0.5, 1])
            for (const outside of [0, 0.1, 0.5, 1])
              for (const dt of [0, 1e-10, 1 / 60, 1, 8, 1000]) {
                const result = exchange(inside, outside, membrane, active, focus, pulse, dt)
                assert.ok(result.inside >= Math.min(inside, outside))
                assert.ok(result.inside <= Math.max(inside, outside))
                assert.ok(result.inflow >= 0 && result.outflow >= 0)
                near(result.net, result.inflow - result.outflow)
                near(result.inside, inside + dt * result.net)
                assert.equal(Math.sign(result.net), Math.sign(outside - inside))
              }
})

test('0B: equal nonzero concentrations exchange solute in both directions at constant rates', () => {
  for (const membrane of membranes) {
    const rate = membrane === 'rapid' ? 0.24 : 0.075
    for (const dt of [0, 1 / 60, 100]) {
      const q = exchange(0.63, 0.63, membrane, false, true, true, dt)
      assert.equal(q.inside, 0.63)
      assert.equal(q.net, 0)
      assert.equal(q.inflow, q.outflow)
      near(q.inflow, rate * 0.63)
    }
  }
})

test('0B: agitation, active focus and retention pulse scale only the intended rates', () => {
  for (const membrane of membranes) {
    const rate = membrane === 'rapid' ? 0.24 : 0.075
    const uptake = (active: boolean, focus: boolean, pulse: boolean) =>
      exchange(0, 1, membrane, active, focus, pulse, 0).net
    const loss = (active: boolean, focus: boolean, pulse: boolean) =>
      -exchange(1, 0, membrane, active, focus, pulse, 0).net
    near(uptake(false, true, false), rate)
    near(uptake(true, false, true), rate * 1.6)
    near(uptake(true, true, true), (rate * 1.6) / 0.7)
    near(loss(true, true, false), rate * 1.6)
    near(loss(false, false, true), rate * 0.14)
    near(loss(true, true, true), rate * 1.6 * 0.14)
  }
})

test('0B: identical rich–poor crossings distinguish uptake from retention at any step size', () => {
  function cross(membrane: Membrane, steps: number) {
    let inside = 0.12
    let acquired = 0
    for (const [outside, seconds] of [
      [0.9, 6],
      [0.05, 12],
    ]) {
      const rich = outside > 0.5
      for (let i = 0; i < steps; i++) {
        inside = exchange(inside, outside, membrane, rich, true, false, seconds / steps).inside
      }
      if (rich) acquired = inside
    }
    return { acquired, retained: inside }
  }
  const rapid = cross('rapid', 1)
  const retentive = cross('retentive', 1)
  assert.ok(rapid.acquired > retentive.acquired)
  assert.ok(rapid.retained < retentive.retained)
  for (const membrane of membranes) {
    const one = cross(membrane, 1)
    const many = cross(membrane, 720)
    near(one.acquired, many.acquired)
    near(one.retained, many.retained)
    const protectedEnd = exchange(one.acquired, 0.05, membrane, false, false, true, 12)
    assert.ok(protectedEnd.inside > one.retained && protectedEnd.inside < one.acquired)
  }
})
