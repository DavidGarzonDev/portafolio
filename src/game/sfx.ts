/**
 * Sonidos de interfaz sintetizados (sin archivos), en la línea de las consolas
 * actuales y no de los 8 bits: senoidales suaves con ataque redondeado, ruido
 * filtrado para el "clic" mecánico, un barrido de aire y una reverberación corta
 * que les da espacio. Solo suenan después de una interacción, como exige el navegador.
 */

let ctx: AudioContext | null = null
let out: GainNode | null = null
let verb: ConvolverNode | null = null
let noise: AudioBuffer | null = null
let enabled = true

const audio = () => {
  if (typeof window === 'undefined') return null
  if (!ctx) {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctx) return null
    ctx = new Ctx()
    const comp = ctx.createDynamicsCompressor()
    comp.threshold.value = -18
    comp.ratio.value = 4
    out = ctx.createGain()
    out.gain.value = 0.9
    out.connect(comp).connect(ctx.destination)

    // Sala pequeña: respuesta al impulso de ruido que se apaga en ~1.4 s
    const len = Math.floor(ctx.sampleRate * 1.4)
    const ir = ctx.createBuffer(2, len, ctx.sampleRate)
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c)
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2)
    }
    verb = ctx.createConvolver()
    verb.buffer = ir
    const wet = ctx.createGain()
    wet.gain.value = 0.22
    verb.connect(wet).connect(out)

    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
    const n = noise.getChannelData(0)
    for (let i = 0; i < n.length; i++) n[i] = Math.random() * 2 - 1
  }
  if (ctx.state === 'suspended') void ctx.resume()
  return ctx
}

/** Envía un nodo a la salida y, en parte, a la reverberación. */
const route = (node: AudioNode, send = 0.6) => {
  node.connect(out!)
  if (verb && send > 0) {
    const g = ctx!.createGain()
    g.gain.value = send
    node.connect(g).connect(verb)
  }
}

/** Tono senoidal con caída suave y glissando opcional. */
const tone = (from: number, to: number, at: number, dur: number, level: number, send = 0.6) => {
  const a = audio()
  if (!a) return
  const t = a.currentTime + at
  const o = a.createOscillator()
  const g = a.createGain()
  o.type = 'sine'
  o.frequency.setValueAtTime(from, t)
  if (to !== from) o.frequency.exponentialRampToValueAtTime(to, t + dur * 0.6)
  g.gain.setValueAtTime(0.0001, t)
  g.gain.linearRampToValueAtTime(level, t + 0.012)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  o.connect(g)
  route(g, send)
  o.start(t)
  o.stop(t + dur + 0.05)
}

/** Ruido filtrado: clics mecánicos y barridos de aire. */
const air = (at: number, dur: number, level: number, f0: number, f1: number, q = 1.2, send = 0.4) => {
  const a = audio()
  if (!a || !noise) return
  const t = a.currentTime + at
  const s = a.createBufferSource()
  s.buffer = noise
  const f = a.createBiquadFilter()
  f.type = 'bandpass'
  f.Q.value = q
  f.frequency.setValueAtTime(f0, t)
  f.frequency.exponentialRampToValueAtTime(f1, t + dur)
  const g = a.createGain()
  g.gain.setValueAtTime(0.0001, t)
  g.gain.linearRampToValueAtTime(level, t + Math.min(0.02, dur * 0.3))
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  s.connect(f).connect(g)
  route(g, send)
  s.start(t, Math.random() * 0.5)
  s.stop(t + dur + 0.05)
}

export const sfx = {
  setEnabled: (v: boolean) => {
    enabled = v
  },
  isEnabled: () => enabled,
  /** Pasar de una opción a otra: un clic corto y apagado, como una rueda con muescas. */
  move: () => {
    if (!enabled) return
    air(0, 0.028, 0.09, 5200, 3800, 2.5, 0.15)
    tone(2100, 2100, 0, 0.045, 0.018, 0.2)
  },
  /** Elegir: dos notas limpias ascendentes (quinta) con un poco de sala. */
  confirm: () => {
    if (!enabled) return
    air(0, 0.03, 0.08, 4200, 3000, 2, 0.1)
    tone(660, 660, 0, 0.22, 0.05)
    tone(990, 990, 0.07, 0.34, 0.045)
  },
  /** Volver: nota que baja, más corta y discreta. */
  back: () => {
    if (!enabled) return
    air(0, 0.025, 0.06, 3600, 2600, 2, 0.1)
    tone(740, 520, 0, 0.2, 0.04)
  },
  /** Entrar al juego: golpe grave, barrido de aire y un acorde que se abre. */
  start: () => {
    if (!enabled) return
    tone(96, 42, 0, 0.9, 0.22, 0.25)
    air(0, 0.7, 0.07, 400, 6000, 0.8, 0.6)
    tone(440, 440, 0.12, 1.1, 0.03, 0.9)
    tone(660, 660, 0.18, 1.1, 0.025, 0.9)
    tone(880, 880, 0.24, 1.2, 0.02, 0.9)
  },
}
