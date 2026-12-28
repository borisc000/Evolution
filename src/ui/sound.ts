import type { EventType } from '../sim/index.ts'

// Short synthesized underwater effects. Audio starts only after a gesture.
export function effects() {
  let audio: AudioContext | undefined,
    active = true
  try {
    active = localStorage.getItem('evolution.audio') !== 'off'
  } catch {}
  function unlock() {
    if (!active || !window.AudioContext) return
    audio ??= new AudioContext()
    if (audio.state === 'suspended') void audio.resume()
  }
  const cues: Record<EventType, [number, number, number, number]> = {
    food: [610, 1030, 0.07, 0.032],
    meal: [280, 740, 0.22, 0.075],
    warn: [154, 82, 0.42, 0.047],
    dash: [230, 45, 0.2, 0.052],
    hurt: [100, 27, 0.3, 0.12],
    split: [185, 850, 0.49, 0.057],
    lost: [116, 35, 1, 0.09],
    won: [190, 1170, 0.68, 0.059],
    inherit: [620, 235, 0.4, 0.055],
  }
  function play(event: EventType) {
    if (!audio || !active) return
    const [a, b, length, volume] = cues[event]
    const t = audio.currentTime
    const gain = audio.createGain(),
      osc = audio.createOscillator()
    osc.type = event === 'hurt' || event === 'warn' ? 'triangle' : 'sine'
    osc.frequency.setValueAtTime(a, t)
    osc.frequency.exponentialRampToValueAtTime(b, t + length)
    gain.gain.setValueAtTime(0.0001, t)
    gain.gain.exponentialRampToValueAtTime(volume, t + 0.013)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + length)
    osc.connect(gain).connect(audio.destination)
    osc.start()
    osc.stop(t + length + 0.01)
  }
  return {
    unlock,
    play,
    enabled: () => active,
    toggle() {
      active = !active
      unlock()
      play('food')
      try {
        localStorage.setItem('evolution.audio', active ? 'on' : 'off')
      } catch {}
      return active
    },
  }
}
