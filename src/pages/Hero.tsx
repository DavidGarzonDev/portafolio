import { lazy, Suspense, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion, type Variants } from 'framer-motion'
import { PERSONAL_INFO, SOCIAL_LINKS } from '@/constants'
import useSEO from '@/hooks/useSEO'
import PixelBuddy from '@/components/PixelBuddy'
import useLanguage from '@/i18n/useLanguage'
import HeroGlass from '@/assets/hero-glass.webp'
import HeroGlassMobile from '@/assets/hero-glass-mobile.webp'

const GlassScene = lazy(() => import('@/components/three/GlassScene'))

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

const container: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.12 } },
}

const item: Variants = {
  hidden: { opacity: 0, y: 24 },
  show: { opacity: 1, y: 0, transition: { duration: 0.6, ease: [0.22, 1, 0.36, 1] } },
}

const Hero = () => {
  const { t, tr } = useLanguage()
  useSEO({ title: t('seoHomeTitle'), description: t('seoHomeDescription') })
  const [use3D] = useState(can3D)
  const [ready, setReady] = useState(false)
  const [wide, setWide] = useState(() => typeof window !== 'undefined' && window.innerWidth >= 768)

  useEffect(() => {
    const onResize = () => setWide(window.innerWidth >= 768)
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  return (
    <section className="relative isolate min-h-screen flex flex-col justify-center overflow-hidden px-6 pt-16 text-center md:text-left" aria-label={t('seoHomeTitle')}>
      {/* Fondo: láminas de vidrio ahumado con filos de luz (generado con Codex) */}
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
      {/* Escena 3D: vidrio real que refracta la luz y sigue al mouse */}
      {use3D && (
        <div
          className={`pointer-events-none absolute inset-0 -z-10 transition-opacity duration-1000 ${
            ready ? (wide ? 'opacity-100' : 'opacity-50') : 'opacity-0'
          }`}
          aria-hidden="true"
        >
          <Suspense fallback={null}>
            <GlassScene onReady={() => setReady(true)} offsetX={wide ? 2.7 : 0.3} />
          </Suspense>
        </div>
      )}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 -z-10 h-40 bg-gradient-to-b from-transparent to-[#0a0a0a]" aria-hidden="true" />
      <motion.div
        className="mx-auto w-full max-w-4xl md:max-w-6xl"
        variants={container}
        initial="hidden"
        animate="show"
      >
        <motion.div variants={item} className="md:max-w-xs">
          <PixelBuddy />
        </motion.div>

        <motion.p variants={item} className="text-zinc-400 text-xs tracking-widest uppercase mb-8">
          {t('available')}
        </motion.p>

        <motion.h1
          variants={item}
          className="text-6xl md:text-8xl lg:text-[9rem] font-bold text-white tracking-tight leading-none mb-6"
        >
          {PERSONAL_INFO.name.split(' ').map((word, i) => (
            <span key={i} className="block">{word}</span>
          ))}
        </motion.h1>

        <motion.p variants={item} className="text-xl md:text-2xl text-zinc-300 font-light max-w-lg mx-auto md:mx-0 mb-12">
          {tr(PERSONAL_INFO.title)}. {t('tagline')}
        </motion.p>

        <motion.div variants={item} className="flex flex-wrap gap-4 justify-center md:justify-start">
          <Link
            to="/projects"
            className="flex items-center gap-2 px-6 py-3 bg-white hover:bg-zinc-100 text-black font-medium rounded-lg transition-all text-sm"
          >
            {t('viewProjects')}
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" />
            </svg>
          </Link>
          <a
            href={SOCIAL_LINKS.linkedin}
            target="_blank"
            rel="noopener noreferrer"
            className="glass-chip flex items-center gap-2 px-6 py-3 text-zinc-200 hover:text-white rounded-lg transition-all text-sm"
          >
            LinkedIn
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
            </svg>
          </a>
        </motion.div>
      </motion.div>
    </section>
  )
}

export default Hero
