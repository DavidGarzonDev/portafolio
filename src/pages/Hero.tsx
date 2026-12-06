import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { motion, useMotionValueEvent, useScroll, useTransform, type MotionValue } from 'framer-motion'
import { PERSONAL_INFO, PROJECTS_DATA, SOCIAL_LINKS } from '@/constants'
import useSEO from '@/hooks/useSEO'
import useLanguage from '@/i18n/useLanguage'
import { story } from '@/components/three/scrollStore'
import type { PhonkPlayer } from '@/components/three/phonkSynth'
import TechIcon from '@/components/TechIcon'
import Poster from '@/assets/obsidian-poster.webp'
import ConectateImg from '@/assets/conectate.jpg'
import ConectateWebImg from '@/assets/conectate-web.jpg'
import GessatImg from '@/assets/gessat.jpg'
import PizzateloImg from '@/assets/pizzatelo.jpg'

const ObsidianScene = lazy(() => import('@/components/three/ObsidianScene'))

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

/** Opacidad de un tramo del recorrido: entra, se queda y sale. */
const fade = (p: number, [a, b, c, d]: readonly number[], keepStart = false, keepEnd = false) => {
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
  className = 'items-center',
  children,
}: {
  progress: MotionValue<number>
  range: readonly number[]
  keepStart?: boolean
  keepEnd?: boolean
  className?: string
  children: ReactNode
}) => {
  const opacity = useTransform(progress, (p) => fade(p, range, keepStart, keepEnd))
  const y = useTransform(progress, (p) => (1 - fade(p, range, keepStart, keepEnd)) * (p < (range[1] + range[2]) / 2 ? 30 : -30))
  const pointerEvents = useTransform(opacity, (o) => (o > 0.5 ? 'auto' : 'none'))
  return (
    <motion.div style={{ opacity, y, pointerEvents }} className={`absolute inset-0 flex px-6 ${className}`}>
      {children}
    </motion.div>
  )
}

const Arrow = () => (
  <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" />
  </svg>
)

const External = () => (
  <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 17L17 7M9 7h8v8" />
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

/** Orden de los proyectos en el recorrido, con la imagen de su placa. */
const FLIGHT: { id: string; image: string }[] = [
  { id: '1', image: ConectateImg },
  { id: '4', image: ConectateWebImg },
  { id: '2', image: GessatImg },
  { id: '3', image: PizzateloImg },
]

/** Cada proyecto ocupa un tramo del scroll dentro de 0.28 a 0.74 (ver ObsidianScene). */
const PROJECT_SLOTS: [number, number][] = [
  [0.28, 0.395],
  [0.395, 0.51],
  [0.51, 0.625],
  [0.625, 0.74],
]
const PROJECT_IMAGES = FLIGHT.map((f) => f.image)

/** Cifras reales de Conectate OSS para la escena dentro de la esfera. */
const STATS = [
  { value: '24', key: 'statModules' },
  { value: '+1.000', key: 'statTests' },
  { value: '+1.400', key: 'statPrs' },
] as const

const Hero = () => {
  const { t, tr } = useLanguage()
  useSEO({ title: t('seoHomeTitle'), description: t('seoHomeDescription') })
  const [use3D] = useState(can3D)
  const [ready, setReady] = useState(false)
  const [wide, setWide] = useState(() => typeof window !== 'undefined' && window.innerWidth >= 768)
  const [sound, setSound] = useState(false)
  const player = useRef<PhonkPlayer | null>(null)
  const track = useRef<HTMLElement>(null)

  const { scrollYProgress } = useScroll({ target: track, offset: ['start start', 'end end'] })
  const [step, setStep] = useState(1)
  useMotionValueEvent(scrollYProgress, 'change', (v) => {
    story.progress = v
    setStep(v < 0.14 ? 1 : v < 0.74 ? 2 + Math.min(3, Math.floor((v - 0.28) / 0.115)) : v < 0.88 ? 6 : 7)
  })
  const hint = useTransform(scrollYProgress, (p) => Math.max(0, 1 - p / 0.05))

  useEffect(() => {
    story.progress = 0
    const onResize = () => setWide(window.innerWidth >= 768)
    window.addEventListener('resize', onResize)
    return () => {
      window.removeEventListener('resize', onResize)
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

  const projects = FLIGHT.map((f) => PROJECTS_DATA.find((p) => p.id === f.id)).filter((p) => p !== undefined)

  return (
    <section ref={track} className="relative h-[900vh] bg-[#040404]" aria-label={t('seoHomeTitle')}>
      <div className="sticky top-0 isolate h-screen overflow-hidden">
        {/* Respaldo sin WebGL o mientras carga: la esfera generada con Codex */}
        <img
          src={Poster}
          alt=""
          aria-hidden="true"
          className={`pointer-events-none absolute inset-y-0 right-0 -z-10 h-full w-full object-cover object-right transition-opacity duration-1000 md:w-3/4 ${
            ready ? 'opacity-0' : 'opacity-60 md:opacity-100'
          }`}
          fetchPriority="high"
          decoding="async"
        />
        {use3D && (
          <div className={`absolute inset-0 -z-10 transition-opacity duration-1000 ${ready ? 'opacity-100' : 'opacity-0'}`} aria-hidden="true">
            <Suspense fallback={null}>
              <ObsidianScene
                onReady={() => setReady(true)}
                lite={!wide}
                offsetX={wide ? 1.7 : 0}
                projectImages={PROJECT_IMAGES}
                projectSlots={PROJECT_SLOTS}
              />
            </Suspense>
          </div>
        )}

        {/* Interfaz mínima */}
        <div className="pointer-events-none absolute inset-x-0 top-20 z-10 mx-auto flex max-w-6xl items-center justify-between px-6 font-mono text-[11px] uppercase tracking-[0.2em] text-zinc-500">
          <span>DG / 2026</span>
          <span className="tabular-nums">{String(step).padStart(2, '0')} / 07</span>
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
          {/* 01 — La esfera entera y el nombre */}
          <Beat progress={scrollYProgress} range={[0, 0.01, 0.08, 0.13]} keepStart className="items-end pb-28 md:items-center md:pb-0">
            <div className="w-full md:max-w-xl">
              <h1 className="mb-5 text-5xl font-light uppercase leading-[1.05] tracking-[0.12em] text-white md:text-7xl">
                {PERSONAL_INFO.name}
              </h1>
              <p className="text-sm uppercase tracking-[0.35em] text-zinc-300 md:text-base">{tr(PERSONAL_INFO.title)}</p>
              <p className="mx-auto mt-8 max-w-md text-base text-zinc-400 md:mx-0">{t('tagline')}</p>
            </div>
          </Beat>

          {/* 02 — Se abre */}
          <Beat progress={scrollYProgress} range={[0.15, 0.19, 0.24, 0.28]} className="items-end pb-28 md:items-center md:pb-0">
            <div className="w-full md:max-w-md">
              <p className="font-mono text-[11px] uppercase tracking-[0.35em] text-zinc-400">{t('projectsTitle')}</p>
              <h2 className="mt-4 text-4xl font-light uppercase leading-[1.05] tracking-[0.08em] text-white md:text-6xl">
                {t('openTitle')}
              </h2>
            </div>
          </Beat>

          {/* 03–06 — Un proyecto en cada placa */}
          {projects.map((p, i) => {
            const [a, b] = PROJECT_SLOTS[i]
            const m = (b - a) * 0.22
            return (
              <Beat key={p.id} progress={scrollYProgress} range={[a, a + m, b - m, b]} className="items-end pb-20 md:items-center md:pb-0">
                <div className="mx-auto w-full max-w-md md:mx-0">
                  <p className="mb-3 font-mono text-[11px] uppercase tracking-[0.3em] text-zinc-400">
                    {String(i + 1).padStart(2, '0')} / {String(projects.length).padStart(2, '0')} — {tr(p.badge)}
                  </p>
                  <h2 className="mb-4 text-3xl font-semibold leading-[1.05] tracking-tight text-white md:text-5xl">{p.title}</h2>
                  <p className="mb-5 line-clamp-4 text-sm text-zinc-300 md:text-base">{tr(p.description)}</p>
                  <ul className="mb-6 flex flex-wrap justify-center gap-2 md:justify-start" aria-label={`${t('technologiesOf')} ${p.title}`}>
                    {p.technologies.slice(0, 6).map((tech) => (
                      <li key={tech} className="glass-chip inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs text-zinc-300">
                        <TechIcon name={tech} />
                        {tech}
                      </li>
                    ))}
                  </ul>
                  <div className="flex flex-wrap justify-center gap-3 md:justify-start">
                    {p.siteLink && (
                      <a
                        href={p.siteLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 rounded-lg bg-white px-4 py-2 text-sm font-medium text-black hover:bg-zinc-200"
                      >
                        {t('viewSite')}
                        <External />
                      </a>
                    )}
                    {p.githubLink && (
                      <a
                        href={p.githubLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="glass-chip inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm text-zinc-200 hover:text-white"
                      >
                        GitHub
                        <External />
                      </a>
                    )}
                    {!p.siteLink && !p.githubLink && (
                      <span className="font-mono text-[11px] uppercase tracking-[0.25em] text-zinc-500">{t('privateProject')}</span>
                    )}
                  </div>
                </div>
              </Beat>
            )
          })}

          {/* 07 — Adentro, frente al núcleo */}
          <Beat progress={scrollYProgress} range={[0.76, 0.79, 0.85, 0.88]} className="items-center justify-center">
            <div className="w-full max-w-xl text-center">
              <h2 className="mb-8 text-4xl font-light uppercase leading-[1.05] tracking-[0.08em] text-white drop-shadow-[0_2px_20px_rgba(0,0,0,0.9)] md:text-6xl">
                {t('insideTitle')}
              </h2>
              <dl className="grid grid-cols-3 gap-4">
                {STATS.map((s) => (
                  <div key={s.key} className="flex flex-col-reverse">
                    <dt className="mt-1 text-[10px] uppercase tracking-[0.2em] text-zinc-300 md:text-[11px]">{t(s.key)}</dt>
                    <dd className="text-3xl font-semibold tabular-nums text-white drop-shadow-[0_2px_16px_rgba(0,0,0,0.9)] md:text-5xl">{s.value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </Beat>

          {/* Cierre — se reconstruye */}
          <Beat progress={scrollYProgress} range={[0.92, 0.96, 1, 1]} keepEnd className="items-end pb-28 md:items-center md:pb-0">
            <div className="w-full md:max-w-xl">
              <h2 className="mb-8 text-4xl font-light uppercase leading-[1.05] tracking-[0.1em] text-white md:text-6xl">{t('flightEndTitle')}</h2>
              <div className="flex flex-wrap justify-center gap-4 md:justify-start">
                <a
                  href={`mailto:${SOCIAL_LINKS.email}`}
                  className="flex items-center gap-2 bg-white px-7 py-3 text-sm font-semibold uppercase tracking-[0.15em] text-black transition-all hover:bg-zinc-200"
                >
                  {t('writeMe')}
                  <Arrow />
                </a>
                <a
                  href={SOCIAL_LINKS.linkedin}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="glass-chip flex items-center gap-2 px-6 py-3 text-sm uppercase tracking-[0.15em] text-zinc-200 hover:text-white"
                >
                  LinkedIn
                </a>
                <Link to="/about" className="glass-chip flex items-center gap-2 px-6 py-3 text-sm uppercase tracking-[0.15em] text-zinc-200 hover:text-white">
                  {t('aboutMe')}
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
