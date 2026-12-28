import type { Journey } from './index.ts'
import type { StageId } from './types.ts'

export function formatTime(seconds: number) {
  const whole = Math.floor(seconds + 1e-7)
  return String(Math.floor(whole / 60)).padStart(2, '0') + ':' + String(whole % 60).padStart(2, '0')
}

// Count only the retained attempt in each stage. After adhesion, exploration
// has its own clock. Old free-play saves lack an exact time of completion.
export function splits(run: Journey) {
  const times: Partial<Record<StageId, number>> = {}
  for (const mark of run.history) times[mark.stage] = mark.seconds
  const game = run.game
  if (game.stage !== '1D') times[game.stage] = game.time
  else {
    const w = game.world
    if (w.adhesionAt !== undefined) times['1D'] = w.adhesionAt
    else if (!w.adhesion || w.phase === 'won') times['1D'] = w.time
  }
  return { times, total: Object.values(times).reduce((a, b) => a + b, 0) }
}
