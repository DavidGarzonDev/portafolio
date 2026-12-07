import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { EXPERIENCE, PERSONAL_INFO, SOCIAL_LINKS } from '@/constants'
import useLanguage from '@/i18n/useLanguage'
import useSEO from '@/hooks/useSEO'
import { LANGS } from '@/i18n/types'
import { sfx } from './sfx'
import { beat, startPhonk, type PhonkPlayer } from './phonk'
import { Label, Option, Scramble, useGameKeys } from './ui'
import { ContactScreen, ExperienceScreen, Framed, PROFILE_PHOTO, PROJECTS, ProfileScreen, ProjectsScreen } from './screens'
import Road from '@/assets/game/road.webp'
import RoadMobile from '@/assets/game/road-mobile.webp'

type Screen = 'title' | 'menu' | 'projects' | 'experience' | 'profile' | 'contact'

const PATHS: Record<Exclude<Screen, 'title' | 'menu'>, string> = {
  projects: '/proyectos',
  experience: '/experiencia',
  profile: '/perfil',
  contact: '/contacto',
}

const fromPath = (path: string): Exclude<Screen, 'title'> => {
  if (path.startsWith('/proyectos') || path.startsWith('/projects')) return 'projects'
  if (path.startsWith('/experiencia') || path.startsWith('/experience')) return 'experience'
  if (path.startsWith('/perfil') || path.startsWith('/about')) return 'profile'
  if (path.startsWith('/contacto') || path.startsWith('/contact')) return 'contact'
  return 'menu'
}

const MENU: Exclude<Screen, 'title' | 'menu'>[] = ['projects', 'experience', 'profile', 'contact']

const pad = (n: number) => String(n).padStart(2, '0')

const useIsMobile = () => {
  const [m, setM] = useState(() => typeof window !== 'undefined' && window.innerWidth < 768)
  useEffect(() => {
    const on = () => setM(window.innerWidth < 768)
    window.addEventListener('resize', on)
    return () => window.removeEventListener('resize', on)
  }, [])
  return m
}

/** Tamaño de letra para que una palabra ocupe exactamente el ancho disponible. */
const useFitWord = (word: string, maxHeightRatio: number) => {
  const [size, setSize] = useState(0)
  useLayoutEffect(() => {
    let cancelled = false
    const measure = () => {
      const c = document.createElement('canvas').getContext('2d')
      if (!c) return
      c.font = '400 100px Anton'
      const w = c.measureText(word).width || word.length * 50
      const target = window.innerWidth * 1.0
      // Anton: la altura de las mayúsculas es ~0.74 del tamaño de letra
      const s = Math.min((target / w) * 100, ((window.innerHeight - 160) * maxHeightRatio) / 0.74)
      if (!cancelled) setSize(s)
    }
    measure()
    document.fonts?.ready.then(measure)
    window.addEventListener('resize', measure)
    return () => {
      cancelled = true
      window.removeEventListener('resize', measure)
    }
  }, [word, maxHeightRatio])
  return size
}

/** Palabra gigante de fondo. En el título es sólida; en el menú, solo el contorno. */
const BigWord = ({ word, solid, mobile }: { word: string; solid: boolean; mobile: boolean }) => {
  const size = useFitWord(word, mobile ? 0.3 : 0.86)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    let raf = 0
    const tick = () => {
      if (ref.current) ref.current.style.transform = `scale(${1 + beat.bass * 0.025})`
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [])
  return (
    <div
      ref={ref}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-x-0 z-10 flex justify-center mix-blend-difference ${mobile ? 'top-[24%]' : 'top-[86px]'}`}
    >
      <AnimatePresence mode="popLayout">
        <motion.span
          key={word}
          initial={{ opacity: 0, y: 40, filter: 'blur(6px)' }}
          animate={{ opacity: 1, y: 0, filter: 'blur(0px)', transition: { duration: 0.55, ease: [0.22, 1, 0.36, 1] } }}
          exit={{ opacity: 0, y: -30, transition: { duration: 0.25 } }}
          className={`block whitespace-nowrap font-display uppercase leading-[0.82] ${solid ? 'text-white' : 'text-transparent'}`}
          style={{
            fontSize: size || '30vw',
            WebkitTextStroke: solid ? undefined : '1px rgba(255,255,255,0.22)',
            transition: 'color .5s',
          }}
        >
          {word}
        </motion.span>
      </AnimatePresence>
    </div>
  )
}

/** Barras de ecualizador del botón de música. */
const Bars = ({ on }: { on: boolean }) => (
  <span className="flex h-2.5 items-end gap-[2px]" aria-hidden="true">
    {[0.5, 1, 0.7, 0.9].map((h, i) => (
      <span key={i} className={`w-[2px] bg-current ${on ? 'animate-pulse' : ''}`} style={{ height: on ? `${h * 100}%` : '30%', animationDelay: `${i * 120}ms` }} />
    ))}
  </span>
)

/** Vista previa del menú: lo que hay detrás de cada opción. */
const Preview = ({ option }: { option: Exclude<Screen, 'title' | 'menu'> }) => {
  const { t, tr } = useLanguage()
  const body: Record<typeof option, ReactNode> = {
    projects: (
      <>
        <div className="grid grid-cols-2 gap-3">
          {PROJECTS.map((p) => (
            <Framed key={p.project.id} src={p.image} alt="" className="aspect-[16/10]" />
          ))}
        </div>
        <Label className="mt-5">{t('previewProjects')}</Label>
        <p className="mt-2 font-mono text-[12px] uppercase tracking-[0.1em] text-white/80">
          {PROJECTS.map((p) => p.project.title).join(' · ')}
        </p>
      </>
    ),
    experience: (
      <ul className="flex flex-col divide-y divide-white/10 border-y border-white/10">
        {EXPERIENCE.map((e) => (
          <li key={e.id} className="flex items-baseline justify-between gap-4 py-4">
            <span>
              <span className="block font-display text-2xl uppercase leading-none">{e.company}</span>
              <span className="mt-1 block font-mono text-[11px] uppercase tracking-[0.12em] text-white/55">{tr(e.role)}</span>
            </span>
            <span className={`shrink-0 font-mono text-[10px] uppercase tracking-[0.14em] ${e.current ? 'bg-white px-1.5 py-0.5 text-black' : 'text-white/50'}`}>
              {e.current ? t('current') : tr(e.duration)}
            </span>
          </li>
        ))}
      </ul>
    ),
    profile: (
      <div className="grid grid-cols-[minmax(0,0.8fr)_1fr] items-end gap-5">
        <Framed src={PROFILE_PHOTO} alt="" className="aspect-[4/5]" />
        <div>
          <Label>{t('playerCard')}</Label>
          <p className="mt-2 font-display text-4xl uppercase leading-[0.9]">{PERSONAL_INFO.name}</p>
          <p className="mt-2 font-mono text-[11px] uppercase tracking-[0.14em] text-white/60">{tr(PERSONAL_INFO.title)}</p>
          <p className="mt-1 font-mono text-[11px] uppercase tracking-[0.14em] text-white/40">{PERSONAL_INFO.location}</p>
        </div>
      </div>
    ),
    contact: (
      <>
        <span className="inline-block bg-white px-2 py-1 font-mono text-[11px] uppercase tracking-[0.14em] text-black">{t('available')}</span>
        <p className="mt-5 break-all font-display text-[clamp(1.4rem,2.2vw,2.2rem)] uppercase leading-tight">{SOCIAL_LINKS.email}</p>
        <Label className="mt-3">LinkedIn · GitHub · CV</Label>
      </>
    ),
  }
  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={option}
        initial={{ opacity: 0, x: 30, clipPath: 'inset(0 0 0 100%)' }}
        animate={{ opacity: 1, x: 0, clipPath: 'inset(0 0 0 0%)', transition: { duration: 0.4, ease: [0.22, 1, 0.36, 1] } }}
        exit={{ opacity: 0, transition: { duration: 0.12 } }}
      >
        {body[option]}
      </motion.div>
    </AnimatePresence>
  )
}

/* ── Pantalla de título ─────────────────────────────────────────── */

const TitleScreen = ({ onStart, mobile }: { onStart: () => void; mobile: boolean }) => {
  const { t } = useLanguage()
  useGameKeys({ count: 0, index: 0, setIndex: () => {}, onConfirm: onStart })
  useEffect(() => {
    const onWheel = (e: WheelEvent) => e.deltaY > 10 && onStart()
    window.addEventListener('wheel', onWheel, { passive: true })
    return () => window.removeEventListener('wheel', onWheel)
  }, [onStart])
  return (
    <button type="button" onClick={onStart} className="absolute inset-0 z-20 cursor-pointer" aria-label={mobile ? t('tapStart') : t('pressStart')}>
      <span className="absolute bottom-[calc(72px+28px)] left-1/2 -translate-x-1/2 animate-[blink_1.4s_steps(2,start)_infinite] whitespace-nowrap bg-black/80 px-3 py-1.5 font-mono text-[12px] uppercase tracking-[0.3em] text-white md:bottom-[calc(72px+40px)]">
        {mobile ? t('tapStart') : t('pressStart')}
      </span>
    </button>
  )
}

/* ── Menú principal ─────────────────────────────────────────────── */

const MenuScreen = ({
  index,
  setIndex,
  onPick,
  onBack,
  mobile,
}: {
  index: number
  setIndex: (i: number) => void
  onPick: (s: Exclude<Screen, 'title' | 'menu'>) => void
  onBack: () => void
  mobile: boolean
}) => {
  const { t } = useLanguage()
  useGameKeys({ count: MENU.length, index, setIndex, onConfirm: (i) => onPick(MENU[i]), onBack })
  const labels = { projects: t('menuProjects'), experience: t('menuExperience'), profile: t('menuProfile'), contact: t('menuContact') }
  return (
    <div className="grid h-full items-center gap-10 md:grid-cols-12">
      <nav className={`md:col-span-5 ${mobile ? 'self-end pb-4' : ''}`} aria-label={t('mainMenu')}>
        <Label className="mb-4 px-3">{t('mainMenu')}</Label>
        <ul className="flex flex-col gap-1">
          {MENU.map((s, i) => (
            <li key={s}>
              <Option active={i === index} onHover={() => setIndex(i)} onClick={() => onPick(s)} layoutId="sel-menu" className="py-1.5 md:py-2">
                <span className="font-mono text-[11px] opacity-60">{pad(i + 1)}</span>
                <span className="font-display text-[clamp(2.6rem,5.6vw,5.4rem)] uppercase leading-[0.95]">{labels[s]}</span>
              </Option>
            </li>
          ))}
        </ul>
      </nav>
      {!mobile && (
        <aside className="md:col-span-6 md:col-start-7" aria-live="polite">
          <Preview option={MENU[index]} />
        </aside>
      )}
    </div>
  )
}

/* ── Juego ──────────────────────────────────────────────────────── */

const Game = () => {
  const { t, lang, toggleLang } = useLanguage()
  const location = useLocation()
  const navigate = useNavigate()
  const mobile = useIsMobile()
  const routed = fromPath(location.pathname)
  const [started, setStarted] = useState(() => routed !== 'menu')
  const screen: Screen = routed === 'menu' && !started ? 'title' : routed

  const [menuIndex, setMenuIndex] = useState(0)
  const [projectIndex, setProjectIndex] = useState(0)
  const [expIndex, setExpIndex] = useState(0)
  const [sfxOn, setSfxOn] = useState(true)
  const [music, setMusic] = useState(false)
  const player = useRef<PhonkPlayer | null>(null)

  const labels: Record<Screen, string> = {
    title: 'GARZON',
    menu: 'MENU',
    projects: t('menuProjects'),
    experience: t('menuExperience'),
    profile: t('menuProfile'),
    contact: t('menuContact'),
  }

  useSEO({
    title: screen === 'title' || screen === 'menu' ? t('seoHomeTitle') : `${labels[screen]} — ${PERSONAL_INFO.name}`,
    description: t('seoHomeDescription'),
  })

  useEffect(() => {
    sfx.setEnabled(sfxOn)
  }, [sfxOn])

  useEffect(
    () => () => {
      player.current?.stop()
      player.current = null
    },
    []
  )

  const start = useCallback(() => {
    sfx.start()
    setStarted(true)
  }, [])
  const pick = useCallback(
    (s: Exclude<Screen, 'title' | 'menu'>) => {
      sfx.confirm()
      setMenuIndex(MENU.indexOf(s))
      navigate(PATHS[s])
    },
    [navigate]
  )
  const toMenu = useCallback(() => navigate('/'), [navigate])
  const toTitle = useCallback(() => setStarted(false), [])

  const toggleMusic = () => {
    if (player.current) {
      player.current.stop()
      player.current = null
      setMusic(false)
      return
    }
    player.current = startPhonk()
    setMusic(true)
  }

  // Palabra gigante de fondo: en el menú, la opción resaltada
  const word = screen === 'menu' ? labels[MENU[menuIndex]] : labels[screen]

  const counter =
    screen === 'title'
      ? `00 / ${pad(MENU.length)}`
      : screen === 'menu'
        ? `${pad(menuIndex + 1)} / ${pad(MENU.length)}`
        : screen === 'projects'
          ? `${pad(projectIndex + 1)} / ${pad(PROJECTS.length)}`
          : screen === 'experience'
            ? `${pad(expIndex + 1)} / ${pad(EXPERIENCE.length)}`
            : `${pad(MENU.indexOf(screen) + 1)} / ${pad(MENU.length)}`

  const inner = screen !== 'title' && screen !== 'menu'

  return (
    <div className="fixed inset-0 overflow-hidden bg-[#070707] text-white selection:bg-white selection:text-black">
      {/* Carretera de noche (Codex). Las letras van encima con mezcla "difference" */}
      <motion.img
        src={mobile ? RoadMobile : Road}
        alt=""
        aria-hidden="true"
        className="road-mask pointer-events-none absolute inset-x-0 bottom-0 h-[64%] w-full object-cover object-bottom md:h-[66%]"
        animate={{ opacity: screen === 'title' ? 1 : inner ? 0.18 : 0.4, scale: screen === 'title' ? 1 : 1.06 }}
        transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
        fetchPriority="high"
      />
      <motion.div animate={{ opacity: screen === 'title' ? 1 : inner ? 0.5 : 1 }} transition={{ duration: 0.6 }}>
        <BigWord word={word} solid={screen === 'title'} mobile={mobile} />
      </motion.div>

      {/* Retícula del HUD */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-30">
        <span className="absolute inset-x-0 top-[72px] h-px bg-white/15" />
        <span className="absolute inset-x-0 bottom-[72px] h-px bg-white/15" />
        <span className="absolute inset-y-0 left-[4vw] w-px bg-white/10" />
        <span className="absolute inset-y-0 right-[4vw] w-px bg-white/10" />
        <span className="absolute left-[22vw] top-0 hidden h-[72px] w-px bg-white/15 md:block" />
        <span className="absolute bottom-0 left-1/2 hidden h-[72px] w-px bg-white/15 md:block" />
      </div>
      <div className="grain pointer-events-none fixed inset-0 z-[70] opacity-[0.55]" aria-hidden="true" />

      {/* Barra superior */}
      <header className="absolute inset-x-0 top-0 z-50 flex h-[72px] items-center justify-between px-[6vw] md:px-[5.5vw]">
        <button type="button" onClick={() => (inner ? toMenu() : toTitle())} className="text-left font-mono text-[11px] uppercase leading-[1.5] tracking-[0.14em] md:text-[13px]" aria-label={t('homeLabel')}>
          {PERSONAL_INFO.name}
          <br />
          <span className="text-white/70">{t('roleShort')}</span>
        </button>
        <div className="flex items-center gap-4 font-mono text-[10px] uppercase tracking-[0.16em] md:gap-6 md:text-[11px]">
          <button type="button" onClick={toggleMusic} className="flex items-center gap-2" aria-pressed={music} aria-label={t('music')}>
            <Bars on={music} />
            <span className="hidden sm:inline">{t('music')}</span>
          </button>
          <button type="button" onClick={() => setSfxOn((v) => !v)} aria-pressed={sfxOn} className={sfxOn ? '' : 'text-white/40 line-through'}>
            SFX
          </button>
          <button type="button" onClick={toggleLang} aria-label={t('switchLanguage')} className="flex gap-1.5">
            {LANGS.map((l, i) => (
              <span key={l} className={l === lang ? 'text-white' : 'text-white/35'}>
                {i > 0 && <span className="mr-1.5 text-white/35">/</span>}
                {l}
              </span>
            ))}
          </button>
        </div>
      </header>

      {/* 不屈: inquebrantable */}
      <p className="absolute right-[1.2vw] top-1/2 z-40 hidden -translate-y-1/2 text-[22px] leading-[1.15] text-white [writing-mode:vertical-rl] md:block" title={t('unbreakable')}>
        <span aria-hidden="true">不屈</span>
        <span className="sr-only">{t('unbreakable')}</span>
      </p>

      {/* Contenido */}
      <main className="absolute inset-x-0 bottom-[72px] top-[72px] z-40 px-[6vw] md:px-[5.5vw]">
        {inner && (
          <div className="flex items-center gap-4 pt-5 md:absolute md:left-[5.5vw] md:top-5 md:pt-0">
            <button type="button" onClick={() => (sfx.back(), toMenu())} className="flex items-center gap-2 border border-white/30 px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.16em] hover:border-white hover:bg-white hover:text-black">
              ◀ <span className="hidden border border-current px-1 leading-none md:inline">ESC</span> {t('back')}
            </button>
            <Label>
              {t('mainMenu')} / <span className="text-white">{labels[screen]}</span>
            </Label>
          </div>
        )}
        <AnimatePresence mode="wait">
          <motion.div
            key={screen}
            className={`absolute inset-x-[6vw] bottom-0 md:inset-x-[5.5vw] ${inner ? 'top-16 md:top-14' : 'top-0'}`}
            initial={{ opacity: 0, clipPath: 'inset(0 100% 0 0)' }}
            animate={{ opacity: 1, clipPath: 'inset(0 0% 0 0)', transition: { duration: 0.45, ease: [0.65, 0, 0.35, 1] } }}
            exit={{ opacity: 0, transition: { duration: 0.18 } }}
          >
            {screen === 'title' && <TitleScreen onStart={start} mobile={mobile} />}
            {screen === 'menu' && <MenuScreen index={menuIndex} setIndex={setMenuIndex} onPick={pick} onBack={toTitle} mobile={mobile} />}
            {screen === 'projects' && <ProjectsScreen index={projectIndex} setIndex={setProjectIndex} onBack={toMenu} />}
            {screen === 'experience' && <ExperienceScreen index={expIndex} setIndex={setExpIndex} onBack={toMenu} />}
            {screen === 'profile' && <ProfileScreen onBack={toMenu} />}
            {screen === 'contact' && <ContactScreen onBack={toMenu} />}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Barra inferior */}
      <footer className="absolute inset-x-0 bottom-0 z-50 flex h-[72px] items-center justify-between gap-4 px-[6vw] font-mono text-[11px] uppercase tracking-[0.14em] md:px-[5.5vw] md:text-[13px]">
        <span className="tabular-nums" aria-live="polite">
          <Scramble text={counter} duration={250} />
        </span>
        <span className="hidden items-center gap-5 text-[10px] text-white/60 lg:flex">
          {screen === 'title' ? (
            <span>{t('scrollOrEnter')}</span>
          ) : (
            <>
              <span><kbd className="border border-white/30 px-1">↑↓</kbd> {t('hintNavigate')}</span>
              <span><kbd className="border border-white/30 px-1">ENTER</kbd> {t('hintSelect')}</span>
              <span><kbd className="border border-white/30 px-1">ESC</kbd> {t('back')}</span>
            </>
          )}
        </span>
        <button
          type="button"
          onClick={() => (sfx.confirm(), setStarted(true), navigate(PATHS.contact))}
          className="bg-white px-2.5 py-1.5 text-[10px] text-black transition-colors hover:bg-black hover:text-white hover:outline hover:outline-1 hover:outline-white md:text-[12px]"
        >
          {t('available')}
        </button>
      </footer>
    </div>
  )
}

export default Game
