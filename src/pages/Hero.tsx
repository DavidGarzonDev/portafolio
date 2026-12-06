import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { motion, useMotionValueEvent, useScroll, useTransform, type MotionValue } from 'framer-motion'
import { PERSONAL_INFO, PROJECTS_DATA, SOCIAL_LINKS } from '@/constants'
import useSEO from '@/hooks/useSEO'
import useLanguage from '@/i18n/useLanguage'
import { story } from '@/components/three/scrollStore'
import type { PhonkPlayer } from '@/components/three/phonkSynth'
import Poster from '@/assets/soundscape-poster.webp'

const SoundscapeScene = lazy(() => import('@/components/three/SoundscapeScene'))

/** WebGL disponible y sin preferencia por menos movimiento: se puede mostrar la escena 3D. */
const can3D = () => {
  if (typeof window === 'undefined') return false
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false
  try {
    const c = document.createElement('canvas')
    return Boolean(c.getContext('webgl2') || c.getContext('webgl'))
  } catch {
    return false
  }
}

/** Opacidad de un tramo del vuelo: entra, se queda y sale (valores entre 0 y 1). */
const fade = (p: number, [a, b, c, d]: [number, number, number, number], keepStart = false, keepEnd = false) => {
  if (p < a) return keepStart ? 1 : 0
  if (p < b) return keepStart ? 1 : (p - a) / (b - a)
  if (p <= c) return 1
  if (p < d) return keepEnd ? 1 : 1 - (p - c) / (d - c)
  return keepEnd ? 1 : 0
}

const Beat = ({
  progress,
  range,
  keepStart,
  keepEnd,
  align = 'left',
  children,
}: {
  progress: MotionValue<number>
  range: [number, number, number, number]
  keepStart?: boolean
  keepEnd?: boolean
  align?: 'left' | 'right'
  children: ReactNode
}) => {
  const opacity = useTransform(progress, (p) => fade(p, range, keepStart, keepEnd))
  const y = useTransform(progress, (p) => (1 - fade(p, range, keepStart, keepEnd)) * (p < (range[1] + range[2]) / 2 ? 30 : -30))
  const pointerEvents = useTransform(opacity, (o) => (o > 0.5 ? 'auto' : 'none'))
  return (
    <motion.div
      style={{ opacity, y, pointerEvents }}
      className={`absolute inset-0 flex items-center px-6 ${align === 'right' ? 'md:justify-end' : ''}`}
    >
      {children}
    </motion.div>
  )
}

const Arrow = () => (
  <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" />
  </svg>
)

const SoundIcon = ({ on }: { on: boolean }) => (
  <span className="flex h-3 items-end gap-[2px]" aria-hidden="true">
    {[0.5, 1, 0.7, 0.9].map((h, i) => (
      <span
        key={i}
        className={`w-[2px] bg-current ${on ? 'animate-pulse' : ''}`}
        style={{ height: on ? `${h * 100}%` : '25%', animationDelay: `${i * 120}ms` }}
      />
    ))}
  </span>
)

/** Orden de los picos en el vuelo (ids de PROJECTS_DATA). */
const FLIGHT = ['1', '4', '2', '3']

const Hero = () => {
  const { t, tr } = useLanguage()
  useSEO({ title: t('seoHomeTitle'), description: t('seoHomeDescription') })
  const [use3D] = useState(can3D)
  const [ready, setReady] = useState(false)
  const [lite] = useState(() => typeof window !== 'undefined' && window.innerWidth < 768)
  const [sound, setSound] = useState(false)
  const player = useRef<PhonkPlayer | null>(null)
  const track = useRef<HTMLElement>(null)

  const { scrollYProgress } = useScroll({ target: track, offset: ['start start', 'end end'] })
  useMotionValueEvent(scrollYProgress, 'change', (v) => {
    story.progress = v
  })
  const [beat, setBeat] = useState(0)
  useMotionValueEvent(scrollYProgress, 'change', (v) => setBeat(Math.min(5, Math.floor(v * 6))))
  const hint = useTransform(scrollYProgress, (p) => Math.max(0, 1 - p / 0.06))

  useEffect(() => {
    story.progress = 0
    return () => {
      player.current?.stop()
      player.current = null
    }
  }, [])

  const toggleSound = async () => {
    if (player.current) {
      player.current.stop()
      player.current = null
      setSound(false)
      return
    }
    const { startPhonk } = await import('@/components/three/phonkSynth')
    player.current = startPhonk()
    setSound(true)
  }

  const projects = FLIGHT.map((id) => PROJECTS_DATA.find((p) => p.id === id)).filter((p) => p !== undefined)
  // Tramos del vuelo: inicio, un pico por proyecto y el cierre
  const slots: [number, number, number, number][] = [
    [0.17, 0.21, 0.29, 0.33],
    [0.36, 0.4, 0.47, 0.51],
    [0.54, 0.58, 0.65, 0.69],
    [0.72, 0.76, 0.82, 0.86],
  ]

  return (
    <section ref={track} className="relative h-[600vh] bg-[#050505]" aria-label={t('seoHomeTitle')}>
      <div className="sticky top-0 isolate h-screen overflow-hidden">
        {/* Respaldo sin WebGL o mientras carga: el concepto generado con Codex */}
        <img
          src={Poster}
          alt=""
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 -z-10 h-full w-full object-cover transition-opacity duration-1000 ${
            ready ? 'opacity-0' : 'opacity-70'
          }`}
          fetchPriority="high"
          decoding="async"
        />
        {use3D && (
          <div className={`absolute inset-0 -z-10 transition-opacity duration-1000 ${ready ? 'opacity-100' : 'opacity-0'}`} aria-hidden="true">
            <Suspense fallback={null}>
              <SoundscapeScene onReady={() => setReady(true)} lite={lite} />
            </Suspense>
          </div>
        )}
        <div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_center,transparent_40%,rgba(0,0,0,0.65)_100%)]" aria-hidden="true" />

        {/* Interfaz mínima: marca, posición en el vuelo y sonido */}
        <div className="absolute inset-x-0 top-20 z-10 mx-auto flex max-w-6xl items-center justify-between px-6 font-mono text-[11px] uppercase tracking-[0.2em] text-zinc-500">
          <span>DG / 2026</span>
          <span className="tabular-nums">{String(beat + 1).padStart(2, '0')} / 06</span>
        </div>
        <div className="absolute bottom-6 right-6 z-20">
          <button
            type="button"
            onClick={toggleSound}
            className="glass-chip flex items-center gap-3 rounded-full px-4 py-2 font-mono text-[11px] uppercase tracking-[0.2em] text-zinc-200 hover:text-white"
            aria-pressed={sound}
          >
            <SoundIcon on={sound} />
            {sound ? t('soundOff') : t('soundOn')}
          </button>
        </div>
        <motion.div
          style={{ opacity: hint }}
          className="pointer-events-none absolute inset-x-0 bottom-8 z-10 flex flex-col items-center gap-2 font-mono text-[11px] uppercase tracking-[0.3em] text-zinc-400"
        >
          {t('scrollHint')}
          <span className="h-8 w-px animate-pulse bg-zinc-500" />
        </motion.div>

        <div className="relative mx-auto h-full max-w-6xl text-center md:text-left">
          {/* Inicio: el nombre sobre el paisaje */}
          <Beat progress={scrollYProgress} range={[0, 0.01, 0.1, 0.15]} keepStart>
            <div className="w-full">
              <h1 className="mb-6 text-6xl font-bold leading-[0.92] tracking-tight text-white md:text-8xl lg:text-[9rem]">
                {PERSONAL_INFO.name.split(' ').map((word, i) => (
                  <span key={i} className="block">
                    {word}
                  </span>
                ))}
              </h1>
              <p className="mx-auto max-w-lg text-xl font-light text-zinc-300 md:mx-0 md:text-2xl">
                {tr(PERSONAL_INFO.title)}. {t('tagline')}
              </p>
            </div>
          </Beat>

          {/* Un pico por proyecto */}
          {projects.map((p, i) => (
            <Beat key={p.id} progress={scrollYProgress} range={slots[i]} align={i % 2 ? 'left' : 'right'}>
              <div className="mx-auto w-full max-w-md md:mx-0">
                <p className="mb-3 font-mono text-[11px] uppercase tracking-[0.3em] text-zinc-400">
                  {String(i + 1).padStart(2, '0')} — {tr(p.badge)}
                </p>
                <h2 className="mb-4 text-4xl font-bold leading-[0.95] tracking-tight text-white md:text-6xl">{p.title}</h2>
                <p className="mb-6 line-clamp-4 text-base text-zinc-300">{tr(p.description)}</p>
                <Link
                  to={`/projects#proyecto-${p.id}`}
                  className="glass-chip inline-flex items-center gap-2 rounded-lg px-5 py-2.5 text-sm text-zinc-100 hover:text-white"
                >
                  {t('viewProject')}
                  <Arrow />
                </Link>
              </div>
            </Beat>
          ))}

          {/* Cierre */}
          <Beat progress={scrollYProgress} range={[0.88, 0.93, 1, 1]} keepEnd>
            <div className="w-full">
              <h2 className="mb-6 text-5xl font-bold leading-[0.95] tracking-tight text-white md:text-7xl">{t('flightEndTitle')}</h2>
              <div className="flex flex-wrap justify-center gap-4 md:justify-start">
                <a
                  href={`mailto:${SOCIAL_LINKS.email}`}
                  className="flex items-center gap-2 rounded-lg bg-white px-6 py-3 text-sm font-medium text-black transition-all hover:bg-zinc-100"
                >
                  {t('writeMe')}
                  <Arrow />
                </a>
                <a
                  href={SOCIAL_LINKS.linkedin}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="glass-chip flex items-center gap-2 rounded-lg px-6 py-3 text-sm text-zinc-200 hover:text-white"
                >
                  LinkedIn
                </a>
                <Link to="/projects" className="glass-chip flex items-center gap-2 rounded-lg px-6 py-3 text-sm text-zinc-200 hover:text-white">
                  {t('viewProjects')}
                </Link>
              </div>
            </div>
          </Beat>
        </div>
      </div>
    </section>
  )
}

export default Hero
