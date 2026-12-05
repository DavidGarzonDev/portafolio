import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { motion, useMotionValueEvent, useScroll, useTransform, type MotionValue } from 'framer-motion'
import { PERSONAL_INFO, SOCIAL_LINKS } from '@/constants'
import useSEO from '@/hooks/useSEO'
import useLanguage from '@/i18n/useLanguage'
import { story } from '@/components/three/scrollStore'
import HeroGlass from '@/assets/hero-glass.webp'
import HeroGlassMobile from '@/assets/hero-glass-mobile.webp'

const ShatterScene = lazy(() => import('@/components/three/ShatterScene'))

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

/** Un capítulo de la historia: aparece y se va según el progreso del scroll. */
const Chapter = ({
  progress,
  range,
  visible = [0, 1, 1, 0],
  children,
}: {
  progress: MotionValue<number>
  /** Cuatro puntos entre 0 y 1: entra, queda, empieza a salir, sale. */
  range: [number, number, number, number]
  /** Opacidad en esos cuatro puntos. */
  visible?: [number, number, number, number]
  children: ReactNode
}) => {
  const at = (p: number) => {
    if (p <= range[0]) return visible[0]
    if (p >= range[3]) return visible[3]
    for (let i = 0; i < 3; i++) {
      if (p <= range[i + 1]) {
        const k = (p - range[i]) / (range[i + 1] - range[i] || 1)
        return visible[i] + (visible[i + 1] - visible[i]) * k
      }
    }
    return visible[3]
  }
  const opacity = useTransform(progress, (p) => at(p))
  const y = useTransform(progress, (p) => (1 - at(p)) * (p < (range[1] + range[2]) / 2 ? 40 : -40))
  const pointerEvents = useTransform(opacity, (o) => (o > 0.5 ? 'auto' : 'none'))
  return (
    <motion.div style={{ opacity, y, pointerEvents }} className="absolute inset-0 flex items-center px-6">
      {children}
    </motion.div>
  )
}

const Arrow = () => (
  <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" />
  </svg>
)

/** Cifras reales de Conectate OSS. */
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
  const track = useRef<HTMLElement>(null)

  const { scrollYProgress } = useScroll({ target: track, offset: ['start start', 'end end'] })
  useMotionValueEvent(scrollYProgress, 'change', (v) => {
    story.progress = v
  })
  const [chapter, setChapter] = useState('01')
  useMotionValueEvent(scrollYProgress, 'change', (v) => setChapter(v < 0.33 ? '01' : v < 0.66 ? '02' : '03'))
  const hint = useTransform(scrollYProgress, (p) => Math.max(0, 1 - p / 0.08))

  useEffect(() => {
    story.progress = 0
    const onResize = () => setWide(window.innerWidth >= 768)
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  return (
    <section ref={track} className="relative h-[300vh]" aria-label={t('seoHomeTitle')}>
      <div className="sticky top-0 isolate h-screen overflow-hidden">
        {/* Respaldo sin WebGL o mientras carga: vidrio generado con Codex */}
        <picture className="pointer-events-none absolute inset-0 -z-10" aria-hidden="true">
          <source media="(min-width: 768px)" srcSet={HeroGlass} />
          <img
            src={HeroGlassMobile}
            alt=""
            className={`h-full w-full object-cover object-right transition-opacity duration-1000 ${
              ready ? 'opacity-0' : 'opacity-40 md:opacity-100'
            }`}
            fetchPriority="high"
            decoding="async"
          />
        </picture>

        {/* La escena 3D: el cristal que se rompe y se reconstruye */}
        {use3D && (
          <div
            className={`pointer-events-none absolute inset-0 -z-10 transition-opacity duration-1000 ${
              ready ? (wide ? 'opacity-100' : 'opacity-45') : 'opacity-0'
            }`}
            aria-hidden="true"
          >
            <Suspense fallback={null}>
              <ShatterScene onReady={() => setReady(true)} offsetX={wide ? 2.4 : 0} />
            </Suspense>
          </div>
        )}

        {/* Interfaz mínima en las esquinas */}
        <div className="pointer-events-none absolute inset-x-0 top-20 z-10 mx-auto flex max-w-6xl justify-between px-6 font-mono text-[11px] uppercase tracking-[0.2em] text-zinc-500">
          <span>DG — 2026</span>
          <span>{chapter} / 03</span>
        </div>
        <motion.div
          style={{ opacity: hint }}
          className="pointer-events-none absolute inset-x-0 bottom-8 z-10 flex flex-col items-center gap-2 font-mono text-[11px] uppercase tracking-[0.3em] text-zinc-500"
        >
          {t('scrollHint')}
          <span className="h-8 w-px animate-pulse bg-zinc-500" />
        </motion.div>

        <div className="relative mx-auto h-full max-w-6xl text-center md:text-left">
          {/* 01 — El nombre, con el cristal entero */}
          <Chapter progress={scrollYProgress} range={[0, 0.01, 0.24, 0.32]} visible={[1, 1, 1, 0]}>
            <div className="w-full">
              <p className="mb-8 text-xs font-semibold uppercase tracking-[0.3em] text-zinc-300">{t('motto')}</p>
              <h1 className="mb-6 text-6xl font-bold leading-none tracking-tight text-white md:text-8xl lg:text-[9rem]">
                {PERSONAL_INFO.name.split(' ').map((word, i) => (
                  <span key={i} className="block">
                    {word}
                  </span>
                ))}
              </h1>
              <p className="mx-auto mb-12 max-w-lg text-xl font-light text-zinc-300 md:mx-0 md:text-2xl">
                {tr(PERSONAL_INFO.title)}. {t('tagline')}
              </p>
              <div className="flex flex-wrap justify-center gap-4 md:justify-start">
                <Link
                  to="/projects"
                  className="flex items-center gap-2 rounded-lg bg-white px-6 py-3 text-sm font-medium text-black transition-all hover:bg-zinc-100"
                >
                  {t('viewProjects')}
                  <Arrow />
                </Link>
                <a
                  href={SOCIAL_LINKS.linkedin}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="glass-chip flex items-center gap-2 rounded-lg px-6 py-3 text-sm text-zinc-200 transition-all hover:text-white"
                >
                  LinkedIn
                </a>
              </div>
            </div>
          </Chapter>

          {/* 02 — Se rompe: la presión, y lo que se construye con ella */}
          <Chapter progress={scrollYProgress} range={[0.3, 0.4, 0.58, 0.66]}>
            <div className="mx-auto w-full max-w-xl md:mx-0">
              <p className="mb-4 font-mono text-[11px] uppercase tracking-[0.3em] text-zinc-500">02 — {t('chapterBreakLabel')}</p>
              <h2 className="mb-6 text-5xl font-bold leading-[0.95] tracking-tight text-white md:text-7xl">{t('chapterBreakTitle')}</h2>
              <p className="mb-10 text-lg text-zinc-300">{t('chapterBreakBody')}</p>
              <dl className="grid grid-cols-3 gap-6 border-t border-white/10 pt-6">
                {STATS.map((s) => (
                  <div key={s.key} className="flex flex-col-reverse">
                    <dt className="mt-1 text-[11px] uppercase tracking-[0.18em] text-zinc-500">{t(s.key)}</dt>
                    <dd className="text-3xl font-bold tabular-nums text-white md:text-4xl">{s.value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </Chapter>

          {/* 03 — Se reconstruye: la llamada a escribirle */}
          <Chapter progress={scrollYProgress} range={[0.64, 0.74, 0.99, 1]} visible={[0, 1, 1, 1]}>
            <div className="mx-auto w-full max-w-xl md:mx-0">
              <p className="mb-4 font-mono text-[11px] uppercase tracking-[0.3em] text-zinc-500">03 — {t('chapterRebuildLabel')}</p>
              <h2 className="mb-6 text-5xl font-bold leading-[0.95] tracking-tight text-white md:text-7xl">{t('chapterRebuildTitle')}</h2>
              <p className="mb-10 text-lg text-zinc-300">{t('chapterRebuildBody')}</p>
              <div className="flex flex-wrap justify-center gap-4 md:justify-start">
                <a
                  href={`mailto:${SOCIAL_LINKS.email}`}
                  className="flex items-center gap-2 rounded-lg bg-white px-6 py-3 text-sm font-medium text-black transition-all hover:bg-zinc-100"
                >
                  {t('writeMe')}
                  <Arrow />
                </a>
                <Link to="/projects" className="glass-chip flex items-center gap-2 rounded-lg px-6 py-3 text-sm text-zinc-200 hover:text-white">
                  {t('viewProjects')}
                </Link>
              </div>
            </div>
          </Chapter>
        </div>
      </div>
    </section>
  )
}

export default Hero
