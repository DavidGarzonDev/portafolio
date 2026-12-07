import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import useLanguage from '@/i18n/useLanguage'
import { PLAYLIST, radio, trackThumb, trackUrl, type RadioState } from './radio'
import { sfx } from './sfx'

const pad = (n: number) => String(n).padStart(2, '0')
const clock = (s: number) => `${Math.floor(s / 60)}:${pad(Math.floor(s % 60))}`
const SPRING = { type: 'spring', stiffness: 420, damping: 36, mass: 0.9 } as const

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

const Eq = ({ on, className = '' }: { on: boolean; className?: string }) => (
  <span className={`eq flex h-3.5 items-end gap-[2.5px] ${on ? '' : 'paused'} ${className}`} aria-hidden="true">
    {[0, 1, 2, 3].map((i) => (
      <span key={i} className="h-full w-[2.5px] rounded-full bg-white" />
    ))}
  </span>
)

const Art = ({ index, className }: { index: number; className: string }) => (
  <img
    key={index}
    src={trackThumb(index)}
    alt=""
    onError={(e) => e.currentTarget.removeAttribute('src')}
    className={`shrink-0 bg-white/10 object-cover grayscale ${className}`}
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

type Mode = 'compact' | 'notify' | 'expanded'

/**
 * Isla dinámica con "Mi playlist": una píldora negra arriba al centro que muestra
 * la canción, se abre en una tarjeta con el reproductor de YouTube, los controles
 * y la lista, y avisa brevemente cuando cambia la canción.
 */
const Island = ({ visible }: { visible: boolean }) => {
  const { t } = useLanguage()
  const s = useRadio()
  const { wide, vw } = useWide()
  const [mode, setMode] = useState<Mode>('compact')
  const [panelH, setPanelH] = useState(560)
  const [time, setTime] = useState({ at: 0, total: 0 })
  const root = useRef<HTMLDivElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const mount = useRef<HTMLDivElement>(null)
  const notified = useRef(-1)

  const playing = s.status === 'playing'
  const info = s.titles[s.index]
  const title = info?.title ?? `${t('track')} ${pad(s.index + 1)}`
  const artist = info?.artist || 'YouTube'
  const counter = `${pad(s.index + 1)} / ${pad(PLAYLIST.length)}`

  // El reproductor se crea al cargar, para que "Entrar con sonido" lo encienda en el mismo clic
  useEffect(() => {
    if (mount.current) radio.mount(mount.current)
  }, [])

  // Aviso al empezar a sonar o al cambiar de canción
  useEffect(() => {
    if (!playing || notified.current === s.index) return
    notified.current = s.index
    setMode((m) => (m === 'expanded' ? m : 'notify'))
  }, [playing, s.index])
  useEffect(() => {
    if (mode !== 'notify') return
    const id = window.setTimeout(() => setMode('compact'), 3600)
    return () => window.clearTimeout(id)
  }, [mode, s.index])

  // Alto real de la tarjeta abierta
  useLayoutEffect(() => {
    const el = panel.current
    if (!el) return
    const ro = new ResizeObserver(() => setPanelH(el.offsetHeight))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // Avance de la canción mientras la tarjeta está abierta
  useEffect(() => {
    if (mode !== 'expanded') return
    const tick = () => setTime(radio.time())
    tick()
    const id = window.setInterval(tick, 500)
    return () => window.clearInterval(id)
  }, [mode, s.index])

  // Cerrar con Esc (antes que el "volver" del juego) o tocando fuera
  useEffect(() => {
    if (mode !== 'expanded') return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.preventDefault()
      e.stopImmediatePropagation()
      sfx.back()
      setMode('compact')
    }
    const onDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setMode('compact')
    }
    window.addEventListener('keydown', onKey, true)
    document.addEventListener('pointerdown', onDown)
    return () => {
      window.removeEventListener('keydown', onKey, true)
      document.removeEventListener('pointerdown', onDown)
    }
  }, [mode])

  const open = mode === 'expanded'
  const full = Math.min(400, vw - 24)
  const size =
    mode === 'expanded'
      ? { width: full, height: panelH, borderRadius: 30 }
      : mode === 'notify'
        ? { width: Math.min(380, vw - 24), height: 72, borderRadius: 30 }
        : { width: wide ? (playing ? 320 : 196) : 140, height: wide ? 40 : 36, borderRadius: 20 }

  const expand = () => {
    sfx.confirm()
    setMode('expanded')
  }

  return (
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
        className="pointer-events-auto relative overflow-hidden bg-black text-white shadow-[0_10px_40px_rgba(0,0,0,0.6),inset_0_0_0_1px_rgba(255,255,255,0.08)]"
        initial={false}
        animate={size}
        transition={SPRING}
      >
        {/* Píldora */}
        <AnimatePresence initial={false}>
          {mode === 'compact' && (
            <motion.button
              key="compact"
              type="button"
              onClick={expand}
              aria-label={`${t('openPlayer')}: ${t('playlist')}`}
              aria-expanded={false}
              className="absolute inset-0 flex items-center gap-2 pl-[7px] pr-3 sm:gap-2.5 sm:pl-2 sm:pr-3.5"
              initial={{ opacity: 0, filter: 'blur(6px)' }}
              animate={{ opacity: 1, filter: 'blur(0px)', transition: { delay: 0.08, duration: 0.25 } }}
              exit={{ opacity: 0, filter: 'blur(6px)', transition: { duration: 0.12 } }}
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
          )}
        </AnimatePresence>

        {/* Aviso de canción */}
        <AnimatePresence initial={false}>
          {mode === 'notify' && (
            <motion.button
              key="notify"
              type="button"
              onClick={expand}
              aria-label={`${t('openPlayer')}: ${title}`}
              className="absolute inset-0 flex items-center gap-3 px-3.5 text-left"
              initial={{ opacity: 0, filter: 'blur(6px)' }}
              animate={{ opacity: 1, filter: 'blur(0px)', transition: { delay: 0.12, duration: 0.3 } }}
              exit={{ opacity: 0, filter: 'blur(6px)', transition: { duration: 0.12 } }}
            >
              <Art index={s.index} className="h-11 w-11 rounded-[12px]" />
              <span className="min-w-0 flex-1">
                <span className="block font-mono text-[9px] uppercase tracking-[0.18em] text-white/50">
                  {t('playlist')} · {counter}
                </span>
                <span className="mt-0.5 block truncate text-[14px] font-semibold leading-tight">{title}</span>
                <span className="block truncate text-[11.5px] text-white/55">{artist}</span>
              </span>
              <Eq on={playing} />
            </motion.button>
          )}
        </AnimatePresence>

        {/* Tarjeta abierta: siempre montada (el reproductor no se puede mover), solo se recorta */}
        <motion.div
          ref={panel}
          className="absolute left-0 top-0 p-3.5"
          style={{ width: full }}
          initial={false}
          animate={{ opacity: open ? 1 : 0, filter: open ? 'blur(0px)' : 'blur(8px)' }}
          transition={{ duration: open ? 0.3 : 0.12, delay: open ? 0.1 : 0 }}
          inert={!open}
          aria-hidden={!open}
        >
          <div className="mb-3 flex items-center justify-between px-1.5 pt-0.5 font-mono text-[10px] uppercase tracking-[0.18em]">
            <span className="flex items-center gap-2.5">
              <Eq on={playing} className="h-3" />
              {t('playlist')}
            </span>
            <span className="flex items-center gap-4">
              <span className="tabular-nums text-white/50">{counter}</span>
              <button
                type="button"
                onClick={() => (sfx.back(), setMode('compact'))}
                aria-label={t('closePlayer')}
                className="flex h-6 w-6 items-center justify-center rounded-full bg-white/10 text-white/80 hover:bg-white/20"
              >
                <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" aria-hidden="true">
                  <path d="M6 15l6-6 6 6" stroke="currentColor" strokeWidth="2.2" fill="none" strokeLinecap="round" />
                </svg>
              </button>
            </span>
          </div>

          <div className="relative aspect-video min-h-[200px] w-full overflow-hidden rounded-[18px] bg-[#111]">
            <div ref={mount} className="absolute inset-0" />
            {s.status === 'error' && (
              <a
                href={trackUrl(s.index)}
                target="_blank"
                rel="noopener noreferrer"
                className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[#111] font-mono text-[10.5px] uppercase tracking-[0.16em]"
              >
                <span className="text-white/50">{t('radioError')}</span>
                <span className="underline">{t('openOnYoutube')} ↗</span>
              </a>
            )}
          </div>

          <div className="mt-4 px-1.5">
            <p className="truncate text-[17px] font-semibold leading-tight">{title}</p>
            <p className="mt-0.5 truncate text-[13px] text-white/55">{artist}</p>
          </div>

          <div className="mt-4 px-1.5">
            <button
              type="button"
              aria-label={t('seek')}
              onClick={(e) => {
                const r = e.currentTarget.getBoundingClientRect()
                radio.seek((e.clientX - r.left) / r.width)
              }}
              className="group block w-full py-1.5"
            >
              <span className="block h-1 overflow-hidden rounded-full bg-white/15 transition-[height] group-hover:h-1.5">
                <span className="block h-full rounded-full bg-white" style={{ width: `${time.total ? (time.at / time.total) * 100 : 0}%` }} />
              </span>
            </button>
            <p className="flex justify-between font-mono text-[10px] tabular-nums text-white/45">
              <span>{clock(time.at)}</span>
              <span>{time.total ? `-${clock(time.total - time.at)}` : '--:--'}</span>
            </p>
          </div>

          <div className="mt-2 flex items-center justify-center gap-9">
            <button type="button" onClick={() => (sfx.move(), radio.prev())} aria-label={t('previous')} className="text-white/85 transition-transform hover:text-white active:scale-90">
              <Svg d="prev" className="h-7 w-7" />
            </button>
            <button
              type="button"
              onClick={() => radio.toggle()}
              aria-label={playing ? t('pause') : t('play')}
              className="flex h-14 w-14 items-center justify-center rounded-full bg-white text-black transition-transform active:scale-90"
            >
              <Svg d={playing ? 'pause' : 'play'} className="h-7 w-7" />
            </button>
            <button type="button" onClick={() => (sfx.move(), radio.next())} aria-label={t('next')} className="text-white/85 transition-transform hover:text-white active:scale-90">
              <Svg d="next" className="h-7 w-7" />
            </button>
          </div>

          <ol data-scroll className="mt-4 max-h-[min(188px,calc(100dvh-520px))] min-h-[76px] overflow-y-auto overscroll-contain border-t border-white/10 pt-2">
            {PLAYLIST.map((_, i) => {
              const it = s.titles[i]
              const on = i === s.index
              return (
                <li key={i}>
                  <button
                    type="button"
                    onClick={() => (sfx.confirm(), radio.playAt(i))}
                    aria-current={on || undefined}
                    className={`flex w-full items-center gap-3 rounded-xl px-1.5 py-1.5 text-left transition-colors ${on ? 'bg-white/[0.08]' : 'hover:bg-white/[0.05]'}`}
                  >
                    <Art index={i} className="h-8 w-8 rounded-[8px]" />
                    <span className="min-w-0 flex-1">
                      <span className={`block truncate text-[13px] leading-tight ${on ? 'font-semibold text-white' : 'text-white/75'}`}>
                        {it?.title ?? `${t('track')} ${pad(i + 1)}`}
                      </span>
                      <span className="block truncate text-[11px] text-white/40">{it?.artist || 'YouTube'}</span>
                    </span>
                    {on ? <Eq on={playing} className="h-3" /> : <span className="font-mono text-[10px] tabular-nums text-white/35">{pad(i + 1)}</span>}
                  </button>
                </li>
              )
            })}
          </ol>
        </motion.div>
      </motion.div>
    </motion.div>
  )
}

export default Island
