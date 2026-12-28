import type { Input, StageBonus } from '../sim/world.ts'

export type OriginId = '0A' | '0B'
export type MicrobeId = '1A' | '1B' | '1C'
export type EarlyId = OriginId | MicrobeId
export type StageId = EarlyId | '1D'
export type Route = 'light' | 'mineral'
export type EarlyInput = Input & { choice?: 1 | 2; divide?: boolean }
export interface EarlyState {
  bonus?: StageBonus
  stage: EarlyId
  time: number
  complete: boolean
  route: Route | null
}
export type Gauge = { name: string; value: number; max: number }
export interface Readout {
  meters: [Gauge, Gauge]
  status: string
  hint: string
  progress: number // overall progress in this stage, 0..1
}
