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

/** Tabla de datos de la ficha, como las estadísticas de un juego. */
const Stats = ({ rows }: { rows: [string, ReactNode][] }) => (
  <dl className="grid grid-cols-[auto_minmax(0,1fr)] border-t border-white/12 font-mono text-[11px] uppercase tracking-[0.12em]">
    {rows.map(([k, v]) => (
      <div key={k} className="contents">
        <dt className="border-b border-white/12 py-2.5 pr-8 text-white/45">{k}</dt>
        <dd className="border-b border-white/12 py-2.5 text-right text-white/90">{v}</dd>
      </div>
    ))}
  </dl>
)

/** Dos columnas: lista a la izquierda (deja abajo el espacio de la radio) y ficha a la derecha. */
const Split = ({ rail, children }: { rail: ReactNode; children: ReactNode }) => (
  <div className="flex h-full flex-col gap-8 lg:grid lg:grid-cols-[minmax(300px,380px)_minmax(0,1fr)] lg:gap-[5vw]">
    <div className="lg:flex lg:h-full lg:flex-col lg:justify-center lg:pb-[var(--rail-pad,0px)]">{rail}</div>
    <div className="lg:flex lg:h-full lg:flex-col lg:justify-center">{children}</div>
  </div>
)

/** Contenedor de una pantalla interna: título y panel con su propio scroll en el teléfono. */
const Screen = ({ title, children }: { title: string; children: ReactNode }) => (
  <div data-scroll className="h-full overflow-y-auto overscroll-contain pb-[calc(24px+var(--radio-pad,0px))] lg:overflow-visible lg:pb-0">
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

const domain = (url?: string) => (url ? url.replace(/^https?:\/\//, '').replace(/\/$/, '') : undefined)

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
  const [client, status] = tr(p.badge).split(' · ')
  return (
    <Screen title={t('menuProjects')}>
      <Split
        rail={
          <nav aria-label={t('menuProjects')}>
            <Label className="mb-3 px-4">{t('selectProject')}</Label>
            <ul className="flex flex-col">
              {PROJECTS.map(({ project }, i) => (
                <li key={project.id}>
                  <Option active={i === index} onHover={() => setIndex(i)} onClick={() => setIndex(i)} layoutId="sel-projects" className="py-3">
                    <span className="w-6 font-mono text-[11px] tabular-nums opacity-60">{pad(i + 1)}</span>
                    <span className="font-display text-[clamp(1.3rem,1.8vw,1.75rem)] uppercase leading-none tracking-[0.01em]">{project.title}</span>
                  </Option>
                </li>
              ))}
            </ul>
          </nav>
        }
      >
        <section aria-live="polite">
          <Detail k={p.id}>
            <div className="grid gap-8 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] xl:items-start">
              <Framed src={current.image} alt={`${t('projectScreenshot')}: ${p.title}`} className="aspect-[16/10]" />
              <div>
                <Label>
                  {t('mission')} {pad(index + 1)} / {pad(PROJECTS.length)}
                </Label>
                <h2 className="mt-3 font-display text-[clamp(2.4rem,4vw,3.75rem)] uppercase leading-[0.92]">
                  <Scramble text={p.title} />
                </h2>
                <p className="mt-4 text-[14.5px] leading-relaxed text-white/70">{tr(p.description)}</p>
              </div>
            </div>
            <div className="mt-8 grid gap-8 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
              <div>
                <Label className="mb-3">{t('loadout')}</Label>
                <Chips items={p.technologies} label={`${t('technologiesOf')} ${p.title}`} />
              </div>
              <div className="flex flex-col gap-5">
                <Stats
                  rows={[
                    [t('statClient'), client],
                    [t('statStatus'), status ?? '—'],
                    [t('statSite'), domain(p.siteLink) ?? (p.githubLink ? 'GitHub' : t('privateProject'))],
                  ]}
                />
                <div className="flex flex-wrap gap-2">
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
                </div>
              </div>
            </div>
          </Detail>
        </section>
      </Split>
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
      <Split
        rail={
          <nav aria-label={t('menuExperience')}>
            <Label className="mb-3 px-4">{t('careerLog')}</Label>
            <ul className="flex flex-col">
              {EXPERIENCE.map((item, i) => (
                <li key={item.id}>
                  <Option active={i === index} onHover={() => setIndex(i)} onClick={() => setIndex(i)} layoutId="sel-exp" className="py-3">
                    <span className="w-6 font-mono text-[11px] tabular-nums opacity-60">{pad(i + 1)}</span>
                    <span className="flex min-w-0 flex-col">
                      <span className="truncate font-display text-[clamp(1.2rem,1.65vw,1.6rem)] uppercase leading-none">{item.company}</span>
                      <span className="mt-1.5 font-mono text-[10px] uppercase tracking-[0.14em] opacity-60">{tr(item.duration)}</span>
                    </span>
                  </Option>
                </li>
              ))}
            </ul>
          </nav>
        }
      >
        <section aria-live="polite">
          <Detail k={e.id}>
            <div className="flex flex-wrap items-center gap-4">
              {e.logo && <img src={LOGOS[e.logo]} alt={`${t('logoOf')} ${e.company}`} className="h-10 w-auto max-w-[8rem] object-contain brightness-0 invert" />}
              {e.current && <span className="bg-white px-2 py-1 font-mono text-[10px] uppercase tracking-[0.14em] text-black">{t('current')}</span>}
              {e.internship && <span className="border border-white/40 px-2 py-1 font-mono text-[10px] uppercase tracking-[0.14em]">{t('internship')}</span>}
            </div>
            <h2 className="mt-6 font-display text-[clamp(2.4rem,4vw,3.75rem)] uppercase leading-[0.92]">
              <Scramble text={tr(e.role)} />
            </h2>
            <div className="mt-7 grid gap-8 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
              <div>
                {e.achievement && (
                  <p className="mb-5 border-l-2 border-white pl-3 font-mono text-[11.5px] uppercase tracking-[0.1em] text-white">★ {tr(e.achievement)}</p>
                )}
                <p className="text-[14.5px] leading-relaxed text-white/70">{tr(e.description)}</p>
              </div>
              <div className="flex flex-col gap-6">
                <Stats
                  rows={[
                    [t('statOrg'), e.company],
                    [t('statPeriod'), tr(e.duration)],
                    [t('statLocation'), tr(e.location)],
                    [t('statType'), e.type === 'work' ? t('experienceTitle') : t('educationTitle')],
                  ]}
                />
                <Chips items={e.tags} label={t('technologiesUsed')} />
              </div>
            </div>
          </Detail>
        </section>
      </Split>
    </Screen>
  )
}

/* ── Perfil ─────────────────────────────────────────────────────── */

export const ProfileScreen = ({ onBack }: { onBack: () => void }) => {
  const { t, tr } = useLanguage()
  useGameKeys({ count: 0, index: 0, setIndex: () => {}, onBack })
  return (
    <Screen title={t('menuProfile')}>
      <Split
        rail={
          <div className="flex flex-col gap-5">
            <Framed src={MiFoto} alt={`${t('photoOf')} ${PERSONAL_INFO.name}`} className="aspect-square w-40 lg:w-full lg:max-w-[260px]" />
            <Stats
              rows={[
                [t('statClass'), 'Full stack'],
                [t('statLocation'), PERSONAL_INFO.location.split(',')[0]],
                [t('statStatus'), t('available')],
              ]}
            />
          </div>
        }
      >
        <div>
          <Label>{t('playerCard')}</Label>
          <h2 className="mt-3 font-display text-[clamp(2.6rem,4.6vw,4.5rem)] uppercase leading-[0.9]">
            <Scramble text={PERSONAL_INFO.name} />
          </h2>
          <p className="mt-5 max-w-3xl text-[14.5px] leading-relaxed text-white/75">{tr(PERSONAL_INFO.description)}</p>
          <p className="mt-3 max-w-3xl text-[14.5px] leading-relaxed text-white/55">{tr(PERSONAL_INFO.passion)}</p>
          <Label className="mb-3 mt-8">{t('loadout')}</Label>
          <Chips items={TECH_STACK.map((x) => x.name)} label={t('techListLabel')} />
          <div className="mt-8 flex flex-wrap gap-2">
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
      </Split>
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
      <Split
        rail={
          <nav aria-label={t('menuContact')}>
            <Label className="mb-3 px-4">{t('channels')}</Label>
            <ul className="flex flex-col">
              {options.map((o, i) => (
                <li key={o.label}>
                  <Option active={i === index} onHover={() => setIndex(i)} layoutId="sel-contact" href={o.href} external={o.external} className="py-3" id={`contact-${i}`}>
                    <span className="w-6 font-mono text-[11px] tabular-nums opacity-60">{pad(i + 1)}</span>
                    <span className="font-display text-[clamp(1.3rem,1.8vw,1.75rem)] uppercase leading-none">{o.label}</span>
                  </Option>
                </li>
              ))}
            </ul>
          </nav>
        }
      >
        <div>
          <Label>{t('available')}</Label>
          <h2 className="mt-3 font-display text-[clamp(3rem,6vw,6rem)] uppercase leading-[0.88]">
            <Scramble text={t('flightEndTitle')} duration={600} />
          </h2>
          <p className="mt-5 max-w-lg text-[14.5px] leading-relaxed text-white/65">{t('contactIntro')}</p>
          <AnimatePresence mode="wait">
            <motion.p
              key={index}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="mt-8 break-all font-mono text-[13px] tracking-[0.06em] text-white"
            >
              → {options[index].detail}
            </motion.p>
          </AnimatePresence>
        </div>
      </Split>
    </Screen>
  )
}
