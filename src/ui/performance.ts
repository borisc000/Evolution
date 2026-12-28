// Sample actual animation timestamps. Game time can slow down in the
// microscope and is clamped during long frames, so it cannot measure FPS.
export function frameMeter() {
  let start: number | undefined
  let frames = 0
  return (now: number | undefined) => {
    if (start === undefined || now === undefined || now < start) {
      start = now
      frames = 0
      return
    }
    frames++
    const elapsed = now - start
    if (elapsed < 1000) return
    const ms = elapsed / frames
    start = now
    frames = 0
    return { ms, fps: 1000 / ms }
  }
}

export function displaySettings(fps: boolean, enhanced: boolean, resize: (high: boolean) => void) {
  const counter = document.getElementById('frameRate')!
  const meter = frameMeter()
  function controls() {
    const speed = document.querySelector<HTMLButtonElement>('#modal [data-act="fps"]')
    const quality = document.querySelector<HTMLButtonElement>('#modal [data-act="quality"]')
    if (!speed || !quality) return
    speed.textContent = 'FPS · ' + (fps ? 'Sí' : 'No') + '  (F3)'
    speed.setAttribute('aria-pressed', String(fps))
    quality.textContent = 'Resolución · ' + (enhanced ? 'Extra' : 'Original')
    quality.setAttribute('aria-pressed', String(enhanced))
  }
  if (enhanced) resize(true)
  return {
    controls,
    toggle(key: 'fps' | 'quality') {
      if (key === 'fps') fps = !fps
      else {
        enhanced = !enhanced
        resize(enhanced)
      }
      try {
        localStorage.setItem('evolution.' + key, (key === 'fps' ? fps : enhanced) ? '1' : '0')
      } catch {
        // Settings remain valid for this session if storage is disabled.
      }
      controls()
    },
    frame(now: number, active: boolean) {
      if (!fps || !active) {
        if (!counter.hidden) {
          counter.hidden = true
          meter(undefined)
        }
        return
      }
      if (counter.hidden) {
        counter.hidden = false
        counter.textContent = '··· FPS'
      }
      const reading = meter(now)
      if (reading)
        counter.textContent = `${Math.round(reading.fps)} FPS · ${reading.ms.toFixed(1).replace('.', ',')} ms`
    },
  }
}
