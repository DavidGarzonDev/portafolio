/**
 * Sonidos de interfaz sintetizados (sin archivos): un "tic" seco al moverse por el
 * menú, una confirmación de dos tonos al elegir y un tono descendente al volver.
 * Solo suenan después de que el visitante interactúa, como exige el navegador.
 */

let ctx: AudioContext | null = null
let enabled = true

const audio = () => {
  if (typeof window === 'undefined') return null
  if (!ctx) {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctx) return null
    ctx = new Ctx()
  }
  if (ctx.state === 'suspended') void ctx.resume()
  return ctx
}

const blip = (freq: number, at: number, dur: number, level: number, type: OscillatorType = 'square') => {
  const a = audio()
  if (!a) return
  const t = a.currentTime + at
  const o = a.createOscillator()
  const g = a.createGain()
  const f = a.createBiquadFilter()
  f.type = 'lowpass'
  f.frequency.value = 3200
  o.type = type
  o.frequency.setValueAtTime(freq, t)
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(level, t + 0.004)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  o.connect(f).connect(g).connect(a.destination)
  o.start(t)
  o.stop(t + dur + 0.02)
}

export const sfx = {
  setEnabled: (v: boolean) => {
    enabled = v
  },
  isEnabled: () => enabled,
  move: () => enabled && blip(1650, 0, 0.035, 0.035),
  confirm: () => {
    if (!enabled) return
    blip(880, 0, 0.07, 0.05)
    blip(1320, 0.06, 0.12, 0.05)
  },
  back: () => {
    if (!enabled) return
    blip(990, 0, 0.06, 0.04)
    blip(660, 0.05, 0.1, 0.04)
  },
  start: () => {
    if (!enabled) return
    blip(440, 0, 0.09, 0.05, 'sawtooth')
    blip(660, 0.08, 0.09, 0.05, 'sawtooth')
    blip(1320, 0.16, 0.3, 0.05)
  },
}
