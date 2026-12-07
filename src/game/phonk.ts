/** Energía del bajo (0–1), la leen las letras para latir. */
export const beat = { bass: 0 }

/**
 * Ritmo phonk generado en el navegador con Web Audio (sin archivos ni canciones con
 * derechos): bombo-bajo 808 con caída de tono, el cencerro típico del phonk,
 * hi-hats y un clap. Un analizador mide la energía del bajo y la deja en
 * `beat.bass` para que las letras gigantes latan.
 */

const BPM = 132
const STEP = 60 / BPM / 4 // semicorchea

/* Patrones de 16 pasos */
const KICK = [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0]
const CLAP = [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0]
const HAT = [1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 1, 1]
/** Notas del cencerro (semitonos sobre La4; null = silencio), cuatro compases. */
const COWBELL: (number | null)[] = [
  0, null, 3, null, 7, null, 3, 5, null, 3, null, 0, null, null, -2, null,
  0, null, 3, null, 7, null, 10, 7, null, 5, null, 3, null, 0, null, null,
  0, null, 3, null, 7, null, 3, 5, null, 3, null, 0, null, null, -2, null,
  -2, null, 0, null, 3, null, 5, 3, null, 0, null, -2, null, -4, null, null,
]
/** Tono del 808 por compás (Hz). */
const BASS = [55, 55, 49, 41.2]

export interface PhonkPlayer {
  stop: () => void
}

export const startPhonk = (): PhonkPlayer => {
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
  const ctx = new Ctx()
  const master = ctx.createGain()
  master.gain.value = 0
  master.gain.linearRampToValueAtTime(0.75, ctx.currentTime + 1.2)
  const comp = ctx.createDynamicsCompressor()
  comp.threshold.value = -14
  comp.ratio.value = 6
  master.connect(comp)
  comp.connect(ctx.destination)

  // Analizador solo del bajo
  const bassBus = ctx.createGain()
  const analyser = ctx.createAnalyser()
  analyser.fftSize = 256
  bassBus.connect(master)
  bassBus.connect(analyser)
  const bins = new Uint8Array(analyser.frequencyBinCount)

  const noise = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate)
  const data = noise.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1

  const kick808 = (t: number, freq: number) => {
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    const sat = ctx.createWaveShaper()
    const curve = new Float32Array(256)
    for (let i = 0; i < 256; i++) {
      const x = (i / 255) * 2 - 1
      curve[i] = Math.tanh(x * 2.6)
    }
    sat.curve = curve
    o.type = 'sine'
    o.frequency.setValueAtTime(freq * 3.2, t)
    o.frequency.exponentialRampToValueAtTime(freq, t + 0.08)
    o.frequency.exponentialRampToValueAtTime(freq * 0.82, t + 0.9)
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(0.9, t + 0.01)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.95)
    o.connect(sat).connect(g).connect(bassBus)
    o.start(t)
    o.stop(t + 1)
  }

  const cowbell = (t: number, semis: number) => {
    const base = 440 * Math.pow(2, semis / 12)
    const g = ctx.createGain()
    const bp = ctx.createBiquadFilter()
    bp.type = 'bandpass'
    bp.frequency.value = base * 1.6
    bp.Q.value = 1.2
    for (const ratio of [1, 1.48]) {
      const o = ctx.createOscillator()
      o.type = 'square'
      o.frequency.value = base * ratio
      o.connect(bp)
      o.start(t)
      o.stop(t + 0.3)
    }
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(0.16, t + 0.004)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.26)
    bp.connect(g).connect(master)
  }

  const noiseHit = (t: number, freq: number, decay: number, level: number) => {
    const s = ctx.createBufferSource()
    s.buffer = noise
    const f = ctx.createBiquadFilter()
    f.type = 'highpass'
    f.frequency.value = freq
    const g = ctx.createGain()
    g.gain.setValueAtTime(level, t)
    g.gain.exponentialRampToValueAtTime(0.0001, t + decay)
    s.connect(f).connect(g).connect(master)
    s.start(t)
    s.stop(t + decay + 0.02)
  }

  let step = 0
  let next = ctx.currentTime + 0.1
  const schedule = () => {
    while (next < ctx.currentTime + 0.15) {
      const s = step % 16
      const bar = Math.floor(step / 16) % 4
      if (KICK[s]) kick808(next, BASS[bar])
      if (CLAP[s]) noiseHit(next, 1200, 0.18, 0.35)
      if (HAT[s]) noiseHit(next, 7000, s % 2 ? 0.03 : 0.05, 0.12)
      const note = COWBELL[step % 64]
      if (note !== null) cowbell(next, note)
      next += STEP
      step++
    }
  }
  const timer = window.setInterval(schedule, 25)

  let raf = 0
  const meter = () => {
    analyser.getByteFrequencyData(bins)
    let sum = 0
    for (let i = 0; i < 6; i++) sum += bins[i]
    beat.bass = Math.min(1, sum / (6 * 255) * 1.3)
    raf = requestAnimationFrame(meter)
  }
  meter()

  return {
    stop: () => {
      window.clearInterval(timer)
      cancelAnimationFrame(raf)
      beat.bass = 0
      master.gain.cancelScheduledValues(ctx.currentTime)
      master.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.4)
      window.setTimeout(() => ctx.close(), 500)
    },
  }
}
