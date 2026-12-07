import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import useLanguage from '@/i18n/useLanguage'
import { BPM, DEFAULT_BPM, PLAYLIST, radio, trackThumb, trackUrl, type RadioState } from './radio'
import { sfx } from './sfx'

const pad = (n: number) => String(n).padStart(2, '0')
// Resorte con un leve rebote, como la isla del teléfono
const SPRING = { type: 'spring', stiffness: 360, damping: 26, mass: 0.9 } as const

/** Color dominante de la portada (para el ecualizador, el avance y el brillo). */
const useAccent = (index: number) => {
  const [rgb, setRgb] = useState('255,255,255')
  useEffect(() => {
    let alive = true
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => {
      try {
        const c = document.createElement('canvas')
        c.width = c.height = 24
        const g = c.getContext('2d', { willReadFrequently: true })
        if (!g) return
        g.drawImage(img, 0, 0, 24, 24)
        const d = g.getImageData(0, 0, 24, 24).data
        let best = [255, 255, 255]
        let score = -1
        for (let i = 0; i < d.length; i += 4) {
          const [r, gg, b] = [d[i], d[i + 1], d[i + 2]]
          const max = Math.max(r, gg, b)
          const min = Math.min(r, gg, b)
          const sat = max ? (max - min) / max : 0
          const sc = sat * (max / 255) * (max > 60 ? 1 : 0.2)
          if (sc > score) {
            score = sc
            best = [r, gg, b]
          }
        }
        // Sin color en la portada: blanco. Con color: se aclara para que se lea sobre negro
        if (score < 0.18) best = [255, 255, 255]
        else {
          const m = Math.max(...best)
          best = best.map((v) => Math.round(Math.min(255, (v / m) * 235 + 20)))
        }
        if (alive) setRgb(best.join(','))
      } catch {
        /* portada sin permiso de lectura: se queda en blanco */
      }
    }
    img.src = trackThumb(index)
    return () => {
      alive = false
    }
  }, [index])
  return rgb
}

const useRadio = () => {
  const [s, setS] = useState<RadioState>(radio.state)
  useEffect(() => radio.subscribe(setS), [])
  return s
}

const useWide = () => {
  const q = '(min-width: 640px)'
  const [w, setW] = useState(() => typeof window !== 'undefined' && !!window.matchMedia?.(q).matches)
  const [vw, setVw] = useState(() => (typeof window !== 'undefined' ? window.innerWidth : 1280))
  useEffect(() => {
    const on = () => {
      setW(!!window.matchMedia?.(q).matches)
      setVw(window.innerWidth)
    }
    window.addEventListener('resize', on)
    return () => window.removeEventListener('resize', on)
  }, [])
  return { wide: w, vw }
}

/**
 * Mueve las barras al ritmo de la canción: bombo en cada pulso, caja en el 2 y el 4,
 * platillos en las corcheas. El reloj se amarra al tiempo del reproductor (se detiene
 * en pausa y sigue si se adelanta la canción) y escribe --b0..--b3 sin volver a pintar React.
 */
const useBeat = (el: React.RefObject<HTMLElement | null>, playing: boolean, index: number) => {
  useEffect(() => {
    const node = el.current
    if (!node) return
    const rest = () => [0, 1, 2, 3].forEach((i) => node.style.setProperty(`--b${i}`, '0.22'))
    const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (!playing || still) {
      rest()
      if (playing && still) [0, 1, 2, 3].forEach((i) => node.style.setProperty(`--b${i}`, String([0.7, 0.5, 0.85, 0.6][i])))
      return
    }
    const bpm = BPM[index] ?? DEFAULT_BPM
    let base = { at: radio.now(), wall: performance.now() }
    let lastSync = 0
    const level = [0.22, 0.22, 0.22, 0.22]
    let raf = 0
    const frame = (now: number) => {
      // Reloj propio entre lecturas del reproductor; se corrige si se desvía
      let at = base.at + (now - base.wall) / 1000
      if (now - lastSync > 400) {
        lastSync = now
        const real = radio.now()
        if (Math.abs(real - at) > 0.12) {
          base = { at: real, wall: now }
          at = real
        }
      }
      const beats = (at * bpm) / 60
      const p = beats % 1
      const beat = Math.floor(beats)
      const kick = Math.exp(-p * 6)
      const snare = beat % 2 === 1 ? Math.exp(-p * 5) : 0
      const hat = Math.exp(-((beats * 2) % 1) * 9)
      const wobble = 0.5 + 0.5 * Math.sin(at * 3.1 + index)
      const target = [
        0.2 + 0.8 * kick,
        0.2 + 0.55 * snare + 0.25 * hat * wobble,
        0.18 + 0.62 * hat,
        0.2 + 0.5 * kick + 0.3 * snare,
      ]
      // Sube de golpe y cae suave, como un vúmetro
      for (let i = 0; i < 4; i++) {
        level[i] = target[i] > level[i] ? target[i] : level[i] + (target[i] - level[i]) * 0.18
        node.style.setProperty(`--b${i}`, level[i].toFixed(3))
      }
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => {
      cancelAnimationFrame(raf)
      rest()
    }
  }, [el, playing, index])
}

const Eq = ({ className = '' }: { on?: boolean; className?: string }) => (
  <span className={`eq flex h-3.5 items-end gap-[2.5px] ${className}`} aria-hidden="true">
    {[0, 1, 2, 3].map((i) => (
      <span key={i} className="h-full w-[2.5px] rounded-full bg-[rgb(var(--accent))]" />
    ))}
  </span>
)

const Art = ({ index, className }: { index: number; className: string }) => (
  <img
    key={index}
    src={trackThumb(index)}
    alt=""
    onError={(e) => e.currentTarget.removeAttribute('src')}
    className={`shrink-0 bg-white/10 object-cover ${className}`}
    draggable={false}
  />
)

const Icon = {
  play: <path d="M8 5.5v13l10.5-6.5z" fill="currentColor" />,
  pause: <path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" fill="currentColor" />,
  next: <path d="M6 6l8 6-8 6zM16 6h2.5v12H16z" fill="currentColor" />,
  prev: <path d="M18 6l-8 6 8 6zM5.5 6H8v12H5.5z" fill="currentColor" />,
}
const Svg = ({ d, className = 'h-5 w-5' }: { d: keyof typeof Icon; className?: string }) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    {Icon[d]}
  </svg>
)

/**
 * Isla dinámica con "Mi playlist", como la del teléfono: una píldora negra arriba
 * al centro. Al tocarla (o al cambiar de canción) se estira un poco para mostrar la
 * canción y los controles, y vuelve sola a píldora. No se abre como ventana.
 */
const Island = ({ visible }: { visible: boolean }) => {
  const { t } = useLanguage()
  const s = useRadio()
  const { wide, vw } = useWide()
  const [open, setOpen] = useState(false)
  const [hold, setHold] = useState(false)
  const [time, setTime] = useState({ at: 0, total: 0 })
  const root = useRef<HTMLDivElement>(null)
  const mount = useRef<HTMLDivElement>(null)
  const notified = useRef(-1)
  const accent = useAccent(s.index)
  useBeat(root, s.status === 'playing', s.index)

  const playing = s.status === 'playing'
  const info = s.titles[s.index]
  const title = info?.title ?? `${t('track')} ${pad(s.index + 1)}`
  const artist = info?.artist || 'YouTube'
  const counter = `${pad(s.index + 1)} / ${pad(PLAYLIST.length)}`

  // El reproductor se crea al cargar, para que "Entrar con sonido" lo encienda en el mismo clic
  useEffect(() => {
    if (mount.current) radio.mount(mount.current)
  }, [])

  // Se estira sola al empezar a sonar o al cambiar de canción
  useEffect(() => {
    if (!playing || notified.current === s.index) return
    notified.current = s.index
    setOpen(true)
  }, [playing, s.index])

  // Y vuelve a píldora si nadie la está usando
  useEffect(() => {
    if (!open || hold) return
    const id = window.setTimeout(() => setOpen(false), 3800)
    return () => window.clearTimeout(id)
  }, [open, hold, s.index, s.status])

  // Avance de la canción mientras está estirada
  useEffect(() => {
    if (!open) return
    const tick = () => setTime(radio.time())
    tick()
    const id = window.setInterval(tick, 500)
    return () => window.clearInterval(id)
  }, [open, s.index])

  // Tocar fuera o Esc la recogen
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || !hold) return
      e.preventDefault()
      e.stopImmediatePropagation()
      setHold(false)
      setOpen(false)
    }
    const onDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) {
        setHold(false)
        setOpen(false)
      }
    }
    window.addEventListener('keydown', onKey, true)
    document.addEventListener('pointerdown', onDown)
    return () => {
      window.removeEventListener('keydown', onKey, true)
      document.removeEventListener('pointerdown', onDown)
    }
  }, [open, hold])

  const size = open
    ? { width: Math.min(wide ? 420 : 400, vw - 24), height: 84, borderRadius: 32 }
    : { width: wide ? (playing ? 320 : 196) : 140, height: wide ? 40 : 36, borderRadius: 20 }

  const expand = () => {
    sfx.move()
    setOpen(true)
    setHold(true)
  }
  const ctrl = 'flex h-9 w-9 items-center justify-center rounded-full text-white/85 transition hover:bg-white/10 hover:text-white active:scale-90'

  return (
    <>
      {/* Reproductor de YouTube: va fuera de la isla, sin mostrarse */}
      <div aria-hidden="true" className="pointer-events-none fixed left-0 top-0 -z-10 h-[200px] w-[356px] opacity-0">
        <div ref={mount} className="h-full w-full" />
      </div>

      <motion.div
        role="region"
        aria-label={t('playlist')}
        className="pointer-events-none fixed inset-x-0 top-[18px] z-[75] flex justify-center sm:top-4"
        initial={false}
        animate={{ opacity: visible ? 1 : 0, y: visible ? 0 : -12 }}
        transition={{ duration: 0.4 }}
        inert={!visible}
      >
        <motion.div
          ref={root}
          className="pointer-events-auto relative isolate overflow-hidden bg-black text-white"
          style={{ '--accent': accent } as React.CSSProperties}
          onMouseEnter={() => open && setHold(true)}
          onMouseLeave={() => setHold(false)}
          initial={false}
          animate={{
            ...size,
            boxShadow: playing
              ? `inset 0 0 0 1px rgba(255,255,255,0.09), 0 10px 40px rgba(0,0,0,0.6), 0 0 ${open ? 44 : 26}px -6px rgba(${accent},0.5)`
              : 'inset 0 0 0 1px rgba(255,255,255,0.09), 0 10px 40px rgba(0,0,0,0.6), 0 0 0px 0px rgba(0,0,0,0)',
          }}
          whileHover={open ? undefined : { scale: 1.04 }}
          whileTap={open ? undefined : { scale: 0.97 }}
          transition={SPRING}
        >
          <AnimatePresence initial={false} mode="popLayout">
            {!open ? (
              <motion.button
                key="pill"
                type="button"
                onClick={expand}
                aria-label={`${t('playlist')}: ${playing ? title : t('play')}`}
                aria-expanded={false}
                className="absolute inset-0 flex items-center gap-2 pl-[7px] pr-3 sm:gap-2.5 sm:pl-2 sm:pr-3.5"
                initial={{ opacity: 0, filter: 'blur(6px)' }}
                animate={{ opacity: 1, filter: 'blur(0px)', transition: { delay: 0.1, duration: 0.25 } }}
                exit={{ opacity: 0, filter: 'blur(6px)', transition: { duration: 0.1 } }}
              >
                <Art index={s.index} className={`${wide ? 'h-6 w-6' : 'h-[22px] w-[22px]'} rounded-[7px]`} />
                <span className="min-w-0 flex-1 truncate text-left font-mono text-[9px] uppercase tracking-[0.06em] sm:text-[10px] sm:tracking-[0.16em]">
                  {wide && playing ? (
                    <>
                      <span className="block text-[8.5px] leading-none text-white/45">{t('playlist')}</span>
                      <span className="mt-[3px] block truncate font-sans text-[12px] normal-case leading-none tracking-normal">{title}</span>
                    </>
                  ) : (
                    t('playlist')
                  )}
                </span>
                {playing ? <Eq on /> : <Svg d="play" className="h-3.5 w-3.5 text-white/80" />}
              </motion.button>
            ) : (
              <motion.div
                key="open"
                className="absolute inset-0 flex items-center gap-3 pl-3.5 pr-2.5"
                initial={{ opacity: 0, filter: 'blur(6px)' }}
                animate={{ opacity: 1, filter: 'blur(0px)', transition: { delay: 0.12, duration: 0.28 } }}
                exit={{ opacity: 0, filter: 'blur(6px)', transition: { duration: 0.1 } }}
              >
                <Art index={s.index} className="h-[52px] w-[52px] rounded-[14px]" />
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-2 whitespace-nowrap font-mono text-[9px] uppercase tracking-[0.1em] text-white/50 sm:tracking-[0.16em]">
                    <Eq on={playing} className="h-2.5" />
                    {t('playlist')} · {counter}
                  </p>
                  {s.status === 'error' ? (
                    <a href={trackUrl(s.index)} target="_blank" rel="noopener noreferrer" className="mt-1 block truncate text-[12px] underline">
                      {t('radioError')} · {t('openOnYoutube')} ↗
                    </a>
                  ) : (
                    <>
                      <p className="mt-1 truncate text-[14px] font-semibold leading-tight">{title}</p>
                      <p className="truncate text-[11.5px] leading-tight text-white/55">{artist}</p>
                    </>
                  )}
                </div>
                <div className="flex shrink-0 items-center">
                  <button type="button" onClick={() => (sfx.move(), radio.prev())} aria-label={t('previous')} className={ctrl}>
                    <Svg d="prev" className="h-[18px] w-[18px]" />
                  </button>
                  <button
                    type="button"
                    onClick={() => radio.toggle()}
                    aria-label={playing ? t('pause') : t('play')}
                    className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-black transition active:scale-90"
                  >
                    <Svg d={playing ? 'pause' : 'play'} className="h-5 w-5" />
                  </button>
                  <button type="button" onClick={() => (sfx.move(), radio.next())} aria-label={t('next')} className={ctrl}>
                    <Svg d="next" className="h-[18px] w-[18px]" />
                  </button>
                </div>
                {/* Avance: una línea fina en el borde de abajo */}
                <span className="absolute bottom-[8px] left-[78px] right-5 h-[2px] overflow-hidden rounded-full bg-white/10" aria-hidden="true">
                  <span
                    className="block h-full rounded-full bg-[rgb(var(--accent))] transition-[width] duration-500 ease-linear"
                    style={{ width: `${time.total ? (time.at / time.total) * 100 : 0}%` }}
                  />
                </span>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      </motion.div>
    </>
  )
}

export default Island
