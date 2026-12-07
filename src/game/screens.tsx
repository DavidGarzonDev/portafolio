import { useState, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { EXPERIENCE, PERSONAL_INFO, PROJECTS_DATA, SOCIAL_LINKS, TECH_STACK, type ExperienceItem, type ProjectData } from '@/constants'
import useLanguage from '@/i18n/useLanguage'
import { ActionButton, Label, Option, Scramble, useGameKeys } from './ui'
import { sfx } from './sfx'
import ConectateImg from '@/assets/conectate.jpg'
import ConectateWebImg from '@/assets/conectate-web.jpg'
import GessatImg from '@/assets/gessat.jpg'
import PizzateloImg from '@/assets/pizzatelo.jpg'
import MiFoto from '@/assets/mi-foto.jpg'
import UnivalleLogo from '@/assets/Univalle.svg.png'
import SiesaLogo from '@/assets/siesa.png'
import ConectateLogo from '@/assets/conectate-logo.png'

export const CV_URL = '/Cv/HvAc.pdf'

/** Orden de los proyectos en la selección y su imagen. */
export const PROJECTS: { project: ProjectData; image: string }[] = [
  { id: '1', image: ConectateImg },
  { id: '4', image: ConectateWebImg },
  { id: '2', image: GessatImg },
  { id: '3', image: PizzateloImg },
]
  .map((p) => ({ project: PROJECTS_DATA.find((d) => d.id === p.id), image: p.image }))
  .filter((p): p is { project: ProjectData; image: string } => p.project !== undefined)

export const PROFILE_PHOTO = MiFoto

const LOGOS: Record<NonNullable<ExperienceItem['logo']>, string> = {
  univalle: UnivalleLogo,
  siesa: SiesaLogo,
  conectate: ConectateLogo,
}

const pad = (n: number) => String(n).padStart(2, '0')

/** Imagen en blanco y negro con grano y esquinas de mira, como una ficha de juego. */
export const Framed = ({ src, alt, className = '' }: { src: string; alt: string; className?: string }) => (
  <div className={`relative ${className}`}>
    <img src={src} alt={alt} className="h-full w-full object-cover grayscale contrast-[1.15] brightness-90" />
    <div className="grain pointer-events-none absolute inset-0 opacity-70" />
    {['left-0 top-0 border-l border-t', 'right-0 top-0 border-r border-t', 'left-0 bottom-0 border-l border-b', 'right-0 bottom-0 border-r border-b'].map((c) => (
      <span key={c} aria-hidden="true" className={`absolute h-4 w-4 border-white ${c} -m-1.5`} />
    ))}
  </div>
)

const Chips = ({ items, label }: { items: readonly string[]; label?: string }) => (
  <ul className="flex flex-wrap gap-1.5" aria-label={label}>
    {items.map((t) => (
      <li key={t} className="border border-white/20 px-2 py-1 font-mono text-[10.5px] uppercase tracking-[0.12em] text-white/70">
        {t}
      </li>
    ))}
  </ul>
)

/** Contenedor de una pantalla interna: título y panel con su propio scroll en el teléfono. */
const Screen = ({ title, children }: { title: string; children: ReactNode }) => (
  <div data-scroll className="h-full overflow-y-auto overscroll-contain pb-6 md:overflow-visible md:pb-0">
    <h1 className="sr-only">{title}</h1>
    {children}
  </div>
)

/** Panel de detalle que entra al cambiar de selección. */
const Detail = ({ k, children }: { k: string; children: ReactNode }) => (
  <AnimatePresence mode="wait">
    <motion.div
      key={k}
      initial={{ opacity: 0, x: 24, clipPath: 'inset(0 0 0 100%)' }}
      animate={{ opacity: 1, x: 0, clipPath: 'inset(0 0 0 0%)', transition: { duration: 0.35, ease: [0.22, 1, 0.36, 1] } }}
      exit={{ opacity: 0, x: -12, transition: { duration: 0.15 } }}
    >
      {children}
    </motion.div>
  </AnimatePresence>
)

/* ── Proyectos: selección de misión ─────────────────────────────── */

export const ProjectsScreen = ({ index, setIndex, onBack }: { index: number; setIndex: (i: number) => void; onBack: () => void }) => {
  const { t, tr } = useLanguage()
  const current = PROJECTS[index]
  useGameKeys({
    count: PROJECTS.length,
    index,
    setIndex,
    onBack,
    onConfirm: () => {
      const link = current.project.siteLink ?? current.project.githubLink
      if (link) {
        sfx.confirm()
        window.open(link, '_blank', 'noopener,noreferrer')
      }
    },
  })
  const p = current.project
  return (
    <Screen title={t('menuProjects')}>
      <div className="grid h-full grid-cols-[minmax(0,1fr)] gap-8 md:grid-cols-12 md:gap-12">
        <nav className="md:col-span-4 md:self-center" aria-label={t('menuProjects')}>
          <Label className="mb-4">{t('selectProject')}</Label>
          <ul className="flex flex-col gap-1">
            {PROJECTS.map(({ project }, i) => (
              <li key={project.id}>
                <Option active={i === index} onHover={() => setIndex(i)} onClick={() => setIndex(i)} layoutId="sel-projects" className="py-2.5">
                  <span className="font-mono text-[11px] opacity-60">{pad(i + 1)}</span>
                  <span className="flex flex-col">
                    <span className="font-display text-[clamp(1.35rem,2.1vw,2rem)] uppercase leading-none">{project.title}</span>
                    <span className="mt-1 font-mono text-[10px] uppercase tracking-[0.14em] opacity-60">{tr(project.badge)}</span>
                  </span>
                </Option>
              </li>
            ))}
          </ul>
        </nav>

        <section className="md:col-span-8 md:self-center" aria-live="polite">
          <Detail k={p.id}>
            <div className="grid gap-6 lg:grid-cols-[1.15fr_1fr] lg:items-center">
              <Framed src={current.image} alt={`${t('projectScreenshot')}: ${p.title}`} className="aspect-[16/10]" />
              <div>
                <Label>
                  {pad(index + 1)} / {pad(PROJECTS.length)} · {tr(p.badge)}
                </Label>
                <h2 className="mt-3 font-display text-[clamp(2.25rem,4.2vw,4rem)] uppercase leading-[0.92]">
                  <Scramble text={p.title} />
                </h2>
                <p className="mt-4 text-[14px] leading-relaxed text-white/70">{tr(p.description)}</p>
              </div>
            </div>
            <div className="mt-6 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
              <Chips items={p.technologies} label={`${t('technologiesOf')} ${p.title}`} />
              <div className="flex shrink-0 flex-wrap gap-2">
                {p.siteLink && (
                  <ActionButton keyLabel="ENTER" href={p.siteLink} external primary>
                    {t('viewSite')} ↗
                  </ActionButton>
                )}
                {p.githubLink && (
                  <ActionButton href={p.githubLink} external>
                    GitHub ↗
                  </ActionButton>
                )}
                {!p.siteLink && !p.githubLink && <Label className="border border-white/20 px-3 py-2.5">{t('privateProject')}</Label>}
              </div>
            </div>
          </Detail>
        </section>
      </div>
    </Screen>
  )
}

/* ── Experiencia ────────────────────────────────────────────────── */

export const ExperienceScreen = ({ index, setIndex, onBack }: { index: number; setIndex: (i: number) => void; onBack: () => void }) => {
  const { t, tr } = useLanguage()
  useGameKeys({ count: EXPERIENCE.length, index, setIndex, onBack })
  const e = EXPERIENCE[index]
  return (
    <Screen title={t('menuExperience')}>
      <div className="grid h-full grid-cols-[minmax(0,1fr)] gap-8 md:grid-cols-12 md:gap-12">
        <nav className="md:col-span-4 md:self-center" aria-label={t('menuExperience')}>
          <Label className="mb-4">{t('careerLog')}</Label>
          <ul className="flex flex-col gap-1">
            {EXPERIENCE.map((item, i) => (
              <li key={item.id}>
                <Option active={i === index} onHover={() => setIndex(i)} onClick={() => setIndex(i)} layoutId="sel-exp" className="py-2.5">
                  <span className="font-mono text-[11px] opacity-60">{pad(i + 1)}</span>
                  <span className="flex flex-col">
                    <span className="font-display text-[clamp(1.25rem,1.9vw,1.85rem)] uppercase leading-none">{item.company}</span>
                    <span className="mt-1 font-mono text-[10px] uppercase tracking-[0.14em] opacity-60">
                      {item.type === 'work' ? t('experienceTitle') : t('educationTitle')} · {tr(item.duration)}
                    </span>
                  </span>
                </Option>
              </li>
            ))}
          </ul>
        </nav>
        <section className="md:col-span-8 md:self-center" aria-live="polite">
          <Detail k={e.id}>
            <div className="flex items-center gap-4">
              {e.logo && <img src={LOGOS[e.logo]} alt={`${t('logoOf')} ${e.company}`} className="h-12 w-auto max-w-[9rem] object-contain brightness-0 invert" />}
              <div className="flex flex-wrap gap-2">
                {e.current && <span className="bg-white px-2 py-1 font-mono text-[10px] uppercase tracking-[0.14em] text-black">{t('current')}</span>}
                {e.internship && <span className="border border-white/40 px-2 py-1 font-mono text-[10px] uppercase tracking-[0.14em]">{t('internship')}</span>}
              </div>
            </div>
            <h2 className="mt-5 font-display text-[clamp(2.25rem,4.2vw,4rem)] uppercase leading-[0.92]">
              <Scramble text={tr(e.role)} />
            </h2>
            <Label className="mt-3">
              {e.company} · {tr(e.duration)} · {tr(e.location)}
            </Label>
            {e.achievement && <p className="mt-5 border-l-2 border-white pl-3 font-mono text-[12px] uppercase tracking-[0.1em]">★ {tr(e.achievement)}</p>}
            <p className="mt-5 max-w-2xl text-[14px] leading-relaxed text-white/70">{tr(e.description)}</p>
            <div className="mt-6">
              <Chips items={e.tags} label={t('technologiesUsed')} />
            </div>
          </Detail>
        </section>
      </div>
    </Screen>
  )
}

/* ── Perfil ─────────────────────────────────────────────────────── */

export const ProfileScreen = ({ onBack }: { onBack: () => void }) => {
  const { t, tr } = useLanguage()
  useGameKeys({ count: 0, index: 0, setIndex: () => {}, onBack })
  return (
    <Screen title={t('menuProfile')}>
      <div className="grid h-full grid-cols-[minmax(0,1fr)] gap-8 md:grid-cols-12 md:items-center md:gap-12">
        <Framed src={MiFoto} alt={`${t('photoOf')} ${PERSONAL_INFO.name}`} className="aspect-[4/5] max-h-[62svh] md:col-span-4" />
        <div className="md:col-span-8">
          <Label>
            {t('playerCard')} · {PERSONAL_INFO.location}
          </Label>
          <h2 className="mt-3 font-display text-[clamp(2.5rem,5vw,4.75rem)] uppercase leading-[0.9]">
            <Scramble text={PERSONAL_INFO.name} />
          </h2>
          <p className="mt-2 font-mono text-[12px] uppercase tracking-[0.16em] text-white/60">{tr(PERSONAL_INFO.title)}</p>
          <p className="mt-5 max-w-2xl text-[14px] leading-relaxed text-white/75">{tr(PERSONAL_INFO.description)}</p>
          <p className="mt-3 max-w-2xl text-[14px] leading-relaxed text-white/55">{tr(PERSONAL_INFO.passion)}</p>
          <Label className="mb-2 mt-6">{t('loadout')}</Label>
          <Chips items={TECH_STACK.map((s) => s.name)} label={t('techListLabel')} />
          <div className="mt-7 flex flex-wrap gap-2">
            <ActionButton href={CV_URL} external primary>
              {t('downloadCv')} ↓
            </ActionButton>
            <ActionButton href={SOCIAL_LINKS.github} external>
              GitHub ↗
            </ActionButton>
            <ActionButton href={SOCIAL_LINKS.linkedin} external>
              LinkedIn ↗
            </ActionButton>
          </div>
        </div>
      </div>
    </Screen>
  )
}

/* ── Contacto ───────────────────────────────────────────────────── */

export const ContactScreen = ({ onBack }: { onBack: () => void }) => {
  const { t } = useLanguage()
  const [index, setIndex] = useState(0)
  const options = [
    { label: t('writeMe'), detail: SOCIAL_LINKS.email, href: `mailto:${SOCIAL_LINKS.email}` },
    { label: 'LinkedIn', detail: 'in/davidgarzondev', href: SOCIAL_LINKS.linkedin, external: true },
    { label: 'GitHub', detail: 'DavidGarzonDev', href: SOCIAL_LINKS.github, external: true },
    { label: t('downloadCv'), detail: 'PDF', href: CV_URL, external: true },
  ]
  useGameKeys({
    count: options.length,
    index,
    setIndex,
    onBack,
    onConfirm: (i) => document.getElementById(`contact-${i}`)?.click(),
  })
  return (
    <Screen title={t('menuContact')}>
      <div className="grid h-full grid-cols-[minmax(0,1fr)] gap-10 md:grid-cols-12 md:items-center md:gap-12">
        <div className="md:col-span-6">
          <Label>{t('available')}</Label>
          <h2 className="mt-3 font-display text-[clamp(3rem,6.5vw,6.5rem)] uppercase leading-[0.88]">
            <Scramble text={t('flightEndTitle')} duration={600} />
          </h2>
          <p className="mt-5 max-w-md text-[14px] leading-relaxed text-white/65">{t('contactIntro')}</p>
        </div>
        <ul className="flex flex-col gap-1 md:col-span-6">
          {options.map((o, i) => (
            <li key={o.label}>
              <Option
                active={i === index}
                onHover={() => setIndex(i)}
                layoutId="sel-contact"
                href={o.href}
                external={o.external}
                className="py-3.5"
                id={`contact-${i}`}
              >
                <span className="font-mono text-[11px] opacity-60">{pad(i + 1)}</span>
                <span className="flex min-w-0 flex-1 flex-wrap items-baseline justify-between gap-x-4">
                  <span className="font-display text-[clamp(1.5rem,2.6vw,2.4rem)] uppercase leading-none">{o.label}</span>
                  <span className="min-w-0 max-w-full truncate font-mono text-[11px] normal-case tracking-[0.04em] opacity-70">{o.detail}</span>
                </span>
              </Option>
            </li>
          ))}
        </ul>
      </div>
    </Screen>
  )
}
