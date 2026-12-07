import { useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { motion, useScroll, useTransform } from 'framer-motion'
import { PERSONAL_INFO, PROJECTS_DATA, SOCIAL_LINKS, type ProjectData } from '@/constants'
import useSEO from '@/hooks/useSEO'
import useLanguage from '@/i18n/useLanguage'
import InkCanvas from '@/components/ink/InkCanvas'
import HeroInk from '@/assets/ink/hero.webp'
import HeroInkMobile from '@/assets/ink/hero-mobile.webp'
import EndInk from '@/assets/ink/end.webp'
import WispInk from '@/assets/ink/wisp.webp'
import BloomMask from '@/assets/ink/bloom-mask.webp'
import ConectateImg from '@/assets/conectate.jpg'
import ConectateWebImg from '@/assets/conectate-web.jpg'
import GessatImg from '@/assets/gessat.jpg'
import PizzateloImg from '@/assets/pizzatelo.jpg'

/** Papel de las fotos de tinta (#f9f9f9): la página usa el mismo tono. */
const PAPER: [number, number, number] = [249 / 255, 249 / 255, 249 / 255]

/** Orden de los proyectos y su imagen. */
const WORK: { id: string; image: string }[] = [
  { id: '1', image: ConectateImg },
  { id: '4', image: ConectateWebImg },
  { id: '2', image: GessatImg },
  { id: '3', image: PizzateloImg },
]

const ArrowUpRight = () => (
  <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.6} d="M7 17L17 7M9 7h8v8" />
  </svg>
)

const InkLink = ({ href, children, external, label }: { href: string; children: React.ReactNode; external?: boolean; label?: string }) => (
  <a
    href={href}
    {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
    aria-label={label}
    className="ink-link inline-flex items-center gap-1.5 text-sm text-ink"
  >
    {children}
    {external && <ArrowUpRight />}
  </a>
)

/** Franja de tinta que cruza la página entre proyectos. */
const Wisp = ({ flip = false }: { flip?: boolean }) => {
  const ref = useRef<HTMLDivElement>(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] })
  const x = useTransform(scrollYProgress, [0, 1], flip ? ['12%', '-12%'] : ['-12%', '12%'])
  return (
    <div ref={ref} aria-hidden="true" className="pointer-events-none relative -mx-[6vw] h-24 overflow-hidden md:h-40">
      <motion.img
        src={WispInk}
        alt=""
        loading="lazy"
        style={{ x, scaleX: flip ? -1 : 1 }}
        className="absolute left-1/2 top-1/2 w-[130vw] max-w-none -translate-x-1/2 -translate-y-1/2 mix-blend-multiply"
      />
    </div>
  )
}

const ProjectRow = ({ project, image, index, total }: { project: ProjectData; image: string; index: number; total: number }) => {
  const { t, tr } = useLanguage()
  const ref = useRef<HTMLElement>(null)
  // La gota de tinta crece y revela la imagen al entrar en pantalla
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'center center'] })
  const size = useTransform(scrollYProgress, [0.1, 1], [0, 340])
  const maskSize = useTransform(size, (s) => `${s}%`)
  const maskImage = useTransform(size, (s) => (s >= 335 ? 'none' : `url(${BloomMask})`))
  const reverse = index % 2 === 1

  return (
    <article ref={ref} className="grid items-center gap-8 py-10 md:grid-cols-12 md:gap-12 md:py-16">
      <motion.div
        className={`relative aspect-[16/10] overflow-hidden md:col-span-7 ${reverse ? 'md:order-2' : ''}`}
        style={{
          maskImage,
          WebkitMaskImage: maskImage,
          maskSize,
          WebkitMaskSize: maskSize,
          maskPosition: 'center',
          WebkitMaskPosition: 'center',
          maskRepeat: 'no-repeat',
          WebkitMaskRepeat: 'no-repeat',
        }}
      >
        <img
          src={image}
          alt={`${t('projectScreenshot')}: ${project.title}`}
          loading="lazy"
          className="h-full w-full object-cover grayscale contrast-[1.05] transition-[filter] duration-700 hover:grayscale-0"
        />
      </motion.div>

      <div className={`md:col-span-5 ${reverse ? 'md:order-1' : ''}`}>
        <p className="mb-5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] uppercase tracking-[0.22em] text-ink/50">
          <span className="whitespace-nowrap tabular-nums">
            {String(index + 1).padStart(2, '0')} / {String(total).padStart(2, '0')}
          </span>
          <span className="hidden h-px w-8 bg-ink/25 sm:block" />
          {tr(project.badge)}
        </p>
        <h3 className="font-serif text-[clamp(2.25rem,4vw,3.75rem)] leading-[1.02] tracking-[-0.01em] text-ink">{project.title}</h3>
        <p className="mt-5 max-w-md text-[15px] leading-relaxed text-ink/65">{tr(project.description)}</p>
        <p className="mt-5 max-w-md font-mono text-[11px] leading-relaxed tracking-wide text-ink/45" aria-label={`${t('technologiesOf')} ${project.title}`}>
          {project.technologies.join('  ·  ')}
        </p>
        <div className="mt-7 flex flex-wrap items-center gap-6">
          {project.siteLink && (
            <InkLink href={project.siteLink} external label={`${t('viewSiteOf')} ${project.title} ${t('opensNewTab')}`}>
              {t('viewSite')}
            </InkLink>
          )}
          {project.githubLink && (
            <InkLink href={project.githubLink} external label={`${t('viewCodeOf')} ${project.title} ${t('opensNewTab')}`}>
              GitHub
            </InkLink>
          )}
          {!project.siteLink && !project.githubLink && (
            <span className="text-sm italic text-ink/45 font-serif">{t('privateProject')}</span>
          )}
        </div>
      </div>
    </article>
  )
}

const Hero = () => {
  const { t, tr } = useLanguage()
  useSEO({ title: t('seoHomeTitle'), description: t('seoHomeDescription') })

  // Portada: la tinta se queda fija y se disuelve en el agua al bajar
  const heroTrack = useRef<HTMLElement>(null)
  const { scrollYProgress: heroP } = useScroll({ target: heroTrack, offset: ['start start', 'end start'] })
  const titleOpacity = useTransform(heroP, [0, 0.15], [1, 0])
  const titleY = useTransform(heroP, [0, 0.15], [0, -40])
  const hintOpacity = useTransform(heroP, [0, 0.04], [1, 0])

  // Contacto: la tinta se forma a medida que llegas
  const endTrack = useRef<HTMLElement>(null)
  const { scrollYProgress: endP } = useScroll({ target: endTrack, offset: ['start end', 'end end'] })

  useEffect(() => {
    document.documentElement.dataset.theme = 'paper'
    return () => {
      delete document.documentElement.dataset.theme
    }
  }, [])

  const projects = WORK.map((w) => ({ project: PROJECTS_DATA.find((p) => p.id === w.id), image: w.image })).filter(
    (w): w is { project: ProjectData; image: string } => w.project !== undefined
  )

  return (
    <div className="bg-paper text-ink">
      {/* ── Portada ─────────────────────────────────────────── */}
      <section ref={heroTrack} className="relative h-[180svh]" aria-labelledby="hero-title">
        <div className="sticky top-0 h-svh overflow-hidden">
          <InkCanvas
            src={HeroInk}
            mobileSrc={HeroInkMobile}
            focus={[0.66, 0.5]}
            mobileFocus={[0.5, 0.62]}
            paper={PAPER}
            disperse={() => heroP.get() / 0.3}
            className="absolute inset-0"
          />
          <motion.h1
            id="hero-title"
            style={{ opacity: titleOpacity, y: titleY }}
            className="absolute left-[6vw] top-[22%] max-w-[12ch] font-serif text-[clamp(2.75rem,5.4vw,5.75rem)] font-normal leading-[1] tracking-[-0.015em] text-ink md:top-1/2 md:-translate-y-1/2"
          >
            <span className="sr-only">{PERSONAL_INFO.name}, {tr(PERSONAL_INFO.title)}. </span>
            {t('inkHeadline')}
          </motion.h1>
          <motion.a
            href="#proyectos"
            style={{ opacity: hintOpacity }}
            className="absolute bottom-7 left-1/2 -translate-x-1/2 text-[11px] tracking-[0.18em] text-ink/70"
          >
            scroll
          </motion.a>
        </div>
      </section>

      {/* ── Proyectos ───────────────────────────────────────── */}
      <section id="proyectos" className="relative z-10 -mt-[40svh] px-[6vw] pb-16" aria-labelledby="work-title">
        <header className="mb-6 flex items-end justify-between border-b border-ink/15 pb-5">
          <h2 id="work-title" className="font-serif text-[clamp(1.75rem,2.6vw,2.5rem)] italic text-ink">
            {t('projectsTitle')}
          </h2>
          <p className="max-w-xs text-right text-xs leading-relaxed text-ink/50">{t('projectsIntro')}</p>
        </header>
        {projects.map(({ project, image }, i) => (
          <div key={project.id}>
            <ProjectRow project={project} image={image} index={i} total={projects.length} />
            {i < projects.length - 1 && <Wisp flip={i % 2 === 1} />}
          </div>
        ))}
      </section>

      {/* ── Contacto ────────────────────────────────────────── */}
      <section ref={endTrack} id="contacto" className="relative min-h-svh overflow-hidden" aria-labelledby="contact-title">
        <InkCanvas
          src={EndInk}
          focus={[0.78, 0.6]}
          mobileFocus={[0.8, 0.55]}
          paper={PAPER}
          disperse={() => Math.max(0, 1 - endP.get() * 1.15)}
          className="absolute inset-x-0 bottom-0 h-[42%] md:inset-0 md:h-auto"
        />
        {/* En el teléfono la tinta queda abajo y se funde con el papel */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-[30%] h-[14%] bg-gradient-to-b from-paper to-transparent md:hidden" />
        <div className="relative flex min-h-svh flex-col justify-between px-[6vw] pb-8 pt-28 md:justify-center md:pt-0">
          <div>
            <p className="mb-6 text-[11px] uppercase tracking-[0.22em] text-ink/50">{t('contactEyebrow')}</p>
            <h2 id="contact-title" className="max-w-[11ch] font-serif text-[clamp(2.75rem,5.4vw,5.75rem)] leading-[1] tracking-[-0.015em] text-ink">
              {t('flightEndTitle')}
            </h2>
            <p className="mt-6 max-w-sm text-[15px] leading-relaxed text-ink/65">{tr(PERSONAL_INFO.passion)}</p>
            <div className="mt-9 flex flex-wrap items-center gap-x-7 gap-y-4">
              <a
                href={`mailto:${SOCIAL_LINKS.email}`}
                className="inline-flex items-center gap-2 rounded-full bg-ink px-6 py-3 text-sm text-paper transition-transform hover:-translate-y-0.5"
              >
                {t('writeMe')}
                <ArrowUpRight />
              </a>
              <InkLink href={SOCIAL_LINKS.linkedin} external label={`LinkedIn ${t('opensNewTab')}`}>
                LinkedIn
              </InkLink>
              <InkLink href={SOCIAL_LINKS.github} external label={`GitHub ${t('opensNewTab')}`}>
                GitHub
              </InkLink>
              <Link to="/about" className="ink-link text-sm text-ink">
                {t('aboutMe')}
              </Link>
            </div>
          </div>
          <p className="mt-16 text-[11px] tracking-[0.12em] text-ink/40 md:absolute md:bottom-8 md:left-[6vw] md:mt-0">
            © {new Date().getFullYear()} {PERSONAL_INFO.name} · {PERSONAL_INFO.location}
          </p>
        </div>
      </section>
    </div>
  )
}

export default Hero
