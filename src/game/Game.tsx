import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { EXPERIENCE, PERSONAL_INFO, SOCIAL_LINKS } from '@/constants'
import useLanguage from '@/i18n/useLanguage'
import useSEO from '@/hooks/useSEO'
import { LANGS } from '@/i18n/types'
import { sfx } from './sfx'
import { radio, RADIO_URL, type RadioState } from './radio'
import { Label, Option, Scramble, useGameKeys } from './ui'
import { ContactScreen, ExperienceScreen, Framed, PROFILE_PHOTO, PROJECTS, ProfileScreen, ProjectsScreen } from './screens'
import Road from '@/assets/game/road.webp'
import RoadMobile from '@/assets/game/road-mobile.webp'

type Section = 'projects' | 'experience' | 'profile' | 'contact'
type Screen = 'title' | 'menu' | Section

const PATHS: Record<Section, string> = {
  projects: '/proyectos',
  experience: '/experiencia',
  profile: '/perfil',
  contact: '/contacto',
}

const fromPath = (path: string): 'menu' | Section => {
  if (path.startsWith('/proyectos') || path.startsWith('/projects')) return 'projects'
  if (path.startsWith('/experiencia') || path.startsWith('/experience')) return 'experience'
  if (path.startsWith('/perfil') || path.startsWith('/about')) return 'profile'
  if (path.startsWith('/contacto') || path.startsWith('/contact')) return 'contact'
  return 'menu'
}

const MENU: Section[] = ['projects', 'experience', 'profile', 'contact']
const EASE = [0.22, 1, 0.36, 1] as const

const pad = (n: number) => String(n).padStart(2, '0')

const useIsDesktop = () => {
  const q = '(min-width: 1024px)'
  const [d, setD] = useState(() => typeof window !== 'undefined' && !!window.matchMedia?.(q).matches)
  useEffect(() => {
    const m = window.matchMedia?.(q)
    if (!m) return
    const on = () => setD(m.matches)
    m.addEventListener('change', on)
    return () => m.removeEventListener('change', on)
  }, [])
  return d
}

/** "GARZON" ocupa exactamente el ancho de la pantalla. */
const useFitWord = (word: string, desktop: boolean) => {
  const [size, setSize] = useState(0)
  useLayoutEffect(() => {
    let cancelled = false
    const measure = () => {
      const c = document.createElement('canvas').getContext('2d')
      if (!c) return
      c.font = '400 100px Anton'
      const w = c.measureText(word).width || word.length * 50
      // Anton: la altura de las mayúsculas es ~0.74 del tamaño de letra
      const byHeight = ((window.innerHeight - 160) * (desktop ? 0.86 : 0.3)) / 0.74
      if (!cancelled) setSize(Math.min((window.innerWidth / w) * 100, byHeight))
    }
    measure()
    document.fonts?.ready.then(measure)
    window.addEventListener('resize', measure)
    return () => {
      cancelled = true
      window.removeEventListener('resize', measure)
    }
  }, [word, desktop])
  return size
}

const useRadioState = () => {
  const [s, setS] = useState<RadioState>(radio.state)
  useEffect(() => radio.subscribe(setS), [])
  return s
}

/* ── Carga ──────────────────────────────────────────────────────── */

const BOOT_KEY = 'dg-booted'

/** Pantalla de carga: espera la tipografía y la carretera, como un juego al arrancar. */
const Boot = ({ onDone }: { onDone: () => void }) => {
  const { t } = useLanguage()
  const [p, setP] = useState(0)
  useEffect(() => {
    let alive = true
    const started = performance.now()
    const assets = [
      document.fonts?.ready ?? Promise.resolve(),
      new Promise<void>((r) => {
        const i = new Image()
        i.onload = i.onerror = () => r()
        i.src = window.innerWidth < 1024 ? RoadMobile : Road
      }),
    ]
    let done = 0
    assets.forEach((a) => a.then(() => (done += 1)))
    let raf = 0
    const tick = () => {
      const time = Math.min(1, (performance.now() - started) / 1100)
      const real = done / assets.length
      const v = Math.min(time, 0.35 + real * 0.65)
      if (alive) setP(v)
      if (v >= 1) {
        window.setTimeout(() => alive && onDone(), 220)
        return
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => {
      alive = false
      cancelAnimationFrame(raf)
    }
  }, [onDone])
  return (
    <motion.div
      className="fixed inset-0 z-[80] flex flex-col items-center justify-center bg-[#070707]"
      exit={{ opacity: 0, transition: { duration: 0.5 } }}
      role="status"
      aria-label={t('booting')}
    >
      <p className="font-display text-[clamp(2rem,4vw,3rem)] uppercase leading-none tracking-[0.02em]">DG</p>
      <div className="mt-8 h-px w-[min(320px,70vw)] bg-white/15">
        <div className="h-px bg-white" style={{ width: `${p * 100}%` }} />
      </div>
      <p className="mt-4 flex w-[min(320px,70vw)] justify-between font-mono text-[10px] uppercase tracking-[0.2em] text-white/55">
        <span>{t('booting')}</span>
        <span className="tabular-nums">{Math.round(p * 100)}%</span>
      </p>
      <p className="absolute bottom-10 font-mono text-[10px] uppercase tracking-[0.24em] text-white/40">◖◗ {t('headphones')}</p>
    </motion.div>
  )
}

/* ── Título ─────────────────────────────────────────────────────── */

const TitleScreen = ({ onStart }: { onStart: (withSound: boolean) => void }) => {
  const { t } = useLanguage()
  const [choice, setChoice] = useState(0)
  useGameKeys({ count: 2, index: choice, setIndex: setChoice, horizontal: true, onConfirm: (i) => onStart(i === 0) })
  const options = [t('enterSound'), t('enterSilent')]
  return (
    <div className="absolute inset-x-0 bottom-8 flex flex-col items-center gap-4 lg:bottom-12">
      <div className="flex flex-col items-stretch gap-1 bg-black/55 p-1.5 backdrop-blur-sm sm:flex-row">
        {options.map((label, i) => (
          <Option key={label} active={choice === i} onHover={() => setChoice(i)} onClick={() => onStart(i === 0)} layoutId="sel-title" className="py-2.5 pr-5">
            <span className="whitespace-nowrap font-mono text-[11px] uppercase tracking-[0.2em]">{label}</span>
          </Option>
        ))}
      </div>
      <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-white/45">◖◗ {t('headphones')}</p>
    </div>
  )
}

/* ── Menú principal ─────────────────────────────────────────────── */

/** Vista previa de cada opción del menú. */
const Preview = ({ option }: { option: Section }) => {
  const { t, tr } = useLanguage()
  const body: Record<Section, ReactNode> = {
    projects: (
      <>
        <div className="grid grid-cols-2 gap-3">
          {PROJECTS.map((p) => (
            <Framed key={p.project.id} src={p.image} alt="" className="aspect-[16/10]" />
          ))}
        </div>
        <Label className="mt-5">{t('previewProjects')}</Label>
      </>
    ),
    experience: (
      <ul className="border-t border-white/12">
        {EXPERIENCE.map((e) => (
          <li key={e.id} className="flex items-center justify-between gap-6 border-b border-white/12 py-4">
            <span className="min-w-0">
              <span className="block truncate font-display text-[1.6rem] uppercase leading-none">{e.company}</span>
              <span className="mt-1.5 block truncate font-mono text-[10.5px] uppercase tracking-[0.12em] text-white/50">{tr(e.role)}</span>
            </span>
            <span className={`shrink-0 font-mono text-[10px] uppercase tracking-[0.14em] ${e.current ? 'bg-white px-1.5 py-0.5 text-black' : 'text-white/45'}`}>
              {e.current ? t('current') : tr(e.duration)}
            </span>
          </li>
        ))}
      </ul>
    ),
    profile: (
      <div className="grid grid-cols-[180px_minmax(0,1fr)] items-end gap-6">
        <Framed src={PROFILE_PHOTO} alt="" className="aspect-square" />
        <div>
          <Label>{t('playerCard')}</Label>
          <p className="mt-2 font-display text-[2.6rem] uppercase leading-[0.9]">{PERSONAL_INFO.name}</p>
          <p className="mt-3 font-mono text-[10.5px] uppercase tracking-[0.14em] text-white/55">
            {tr(PERSONAL_INFO.title)} · {PERSONAL_INFO.location}
          </p>
        </div>
      </div>
    ),
    contact: (
      <>
        <span className="inline-block bg-white px-2 py-1 font-mono text-[10px] uppercase tracking-[0.14em] text-black">{t('available')}</span>
        <p className="mt-5 font-display text-[clamp(2.2rem,3.6vw,3.4rem)] uppercase leading-[0.92]">{t('flightEndTitle')}</p>
        <p className="mt-4 break-all font-mono text-[12px] tracking-[0.06em] text-white/60">{SOCIAL_LINKS.email}</p>
      </>
    ),
  }
  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={option}
        initial={{ opacity: 0, x: 24 }}
        animate={{ opacity: 1, x: 0, transition: { duration: 0.4, ease: EASE } }}
        exit={{ opacity: 0, transition: { duration: 0.12 } }}
      >
        {body[option]}
      </motion.div>
    </AnimatePresence>
  )
}

const MenuScreen = ({
  index,
  setIndex,
  onPick,
  onBack,
  desktop,
}: {
  index: number
  setIndex: (i: number) => void
  onPick: (s: Section) => void
  onBack: () => void
  desktop: boolean
}) => {
  const { t } = useLanguage()
  useGameKeys({ count: MENU.length, index, setIndex, onConfirm: (i) => onPick(MENU[i]), onBack })
  const labels: Record<Section, string> = { projects: t('menuProjects'), experience: t('menuExperience'), profile: t('menuProfile'), contact: t('menuContact') }
  return (
    <div className="flex h-full flex-col justify-end pb-[calc(16px+var(--radio-pad,0px))] lg:grid lg:grid-cols-[minmax(300px,380px)_minmax(0,1fr)] lg:items-center lg:gap-[5vw] lg:pb-0">
      <nav className="lg:flex lg:h-full lg:flex-col lg:justify-center lg:pb-[var(--rail-pad,0px)]" aria-label={t('mainMenu')}>
        <Label className="mb-3 px-4">{t('mainMenu')}</Label>
        <ul className="flex flex-col">
          {MENU.map((s, i) => (
            <li key={s}>
              <Option active={i === index} onHover={() => setIndex(i)} onClick={() => onPick(s)} layoutId="sel-menu" className="py-2.5">
                <span className="w-6 font-mono text-[11px] tabular-nums opacity-60">{pad(i + 1)}</span>
                <span className="font-display text-[clamp(2.2rem,3.6vw,3.4rem)] uppercase leading-[0.95]">{labels[s]}</span>
              </Option>
            </li>
          ))}
        </ul>
      </nav>
      {desktop && (
        <aside aria-live="polite" className="max-w-[760px]">
          <Preview option={MENU[index]} />
        </aside>
      )}
    </div>
  )
}

/* ── Radio ──────────────────────────────────────────────────────── */

const RadioDock = ({ open, onHide }: { open: boolean; onHide: () => void }) => {
  const { t } = useLanguage()
  const mount = useRef<HTMLDivElement>(null)
  const state = useRadioState()
  useEffect(() => {
    if (mount.current) radio.mount(mount.current)
  }, [])
  const playing = state === 'playing'
  return (
    <motion.aside
      aria-label={t('radio')}
      initial={false}
      animate={open ? { opacity: 1, y: 0 } : { opacity: 0, y: 16 }}
      transition={{ duration: 0.4, ease: EASE }}
      className={`fixed bottom-[84px] left-4 right-4 z-[65] mx-auto w-auto max-w-[356px] border border-white/15 bg-black/85 backdrop-blur-md lg:bottom-[96px] lg:left-[5.5vw] lg:right-auto lg:mx-0 lg:w-[356px] ${
        open ? '' : 'pointer-events-none invisible'
      }`}
    >
      <div className="flex items-center justify-between gap-3 px-3 py-2 font-mono text-[10px] uppercase tracking-[0.16em]">
        <span className="flex items-center gap-2">
          <span className={`h-1.5 w-1.5 rounded-full ${playing ? 'animate-pulse bg-white' : 'bg-white/30'}`} />
          {t('radio')} · {state === 'error' ? t('radioError') : playing ? t('nowPlaying') : t('radioPaused')}
        </span>
        <span className="flex items-center gap-3">
          {state !== 'error' && (
            <button type="button" onClick={() => (playing ? radio.pause() : radio.play())} className="text-white/70 hover:text-white">
              {playing ? t('pause') : t('play')}
            </button>
          )}
          <button type="button" onClick={onHide} className="text-white/70 hover:text-white" aria-label={t('hide')}>
            ✕
          </button>
        </span>
      </div>
      {/* El reproductor se ve completo mientras suena (reglas de YouTube) */}
      <div className="relative aspect-video min-h-[200px] w-full bg-black">
        <div ref={mount} className="absolute inset-0" />
        {state === 'error' && (
          <a href={RADIO_URL} target="_blank" rel="noopener noreferrer" className="absolute inset-0 flex items-center justify-center bg-black font-mono text-[11px] uppercase tracking-[0.16em] underline">
            {t('openOnYoutube')} ↗
          </a>
        )}
      </div>
    </motion.aside>
  )
}

/* ── Juego ──────────────────────────────────────────────────────── */

const Game = () => {
  const { t, lang, toggleLang } = useLanguage()
  const location = useLocation()
  const navigate = useNavigate()
  const desktop = useIsDesktop()
  const routed = fromPath(location.pathname)
  const [booted, setBooted] = useState(() => {
    try {
      return sessionStorage.getItem(BOOT_KEY) === '1' || routed !== 'menu'
    } catch {
      return true
    }
  })
  const [started, setStarted] = useState(() => routed !== 'menu')
  const screen: Screen = routed === 'menu' && !started ? 'title' : routed

  const [menuIndex, setMenuIndex] = useState(0)
  const [projectIndex, setProjectIndex] = useState(0)
  const [expIndex, setExpIndex] = useState(0)
  const [sfxOn, setSfxOn] = useState(true)
  const [radioOpen, setRadioOpen] = useState(false)
  const radioState = useRadioState()

  const labels: Record<Screen, string> = {
    title: 'GARZON',
    menu: t('mainMenu'),
    projects: t('menuProjects'),
    experience: t('menuExperience'),
    profile: t('menuProfile'),
    contact: t('menuContact'),
  }

  useSEO({
    title: screen === 'title' || screen === 'menu' ? t('seoHomeTitle') : `${labels[screen]} — ${PERSONAL_INFO.name}`,
    description: t('seoHomeDescription'),
  })

  useEffect(() => sfx.setEnabled(sfxOn), [sfxOn])

  const finishBoot = useCallback(() => {
    try {
      sessionStorage.setItem(BOOT_KEY, '1')
    } catch {
      /* sin almacenamiento: se vuelve a mostrar la carga */
    }
    setBooted(true)
  }, [])

  const openRadio = useCallback(() => {
    setRadioOpen(true)
    radio.play()
  }, [])
  const hideRadio = useCallback(() => {
    radio.pause()
    setRadioOpen(false)
  }, [])

  const start = useCallback(
    (withSound: boolean) => {
      setSfxOn(withSound)
      sfx.setEnabled(withSound)
      sfx.start()
      if (withSound) openRadio()
      setStarted(true)
    },
    [openRadio]
  )
  const pick = useCallback(
    (s: Section) => {
      sfx.confirm()
      setMenuIndex(MENU.indexOf(s))
      navigate(PATHS[s])
    },
    [navigate]
  )
  const toMenu = useCallback(() => navigate('/'), [navigate])
  const toTitle = useCallback(() => setStarted(false), [])

  const inner = screen !== 'title' && screen !== 'menu'
  const word = useFitWord('GARZON', desktop)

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

  // Espacio que deja libre la radio: abajo de la lista en computador, abajo del contenido en el teléfono
  const space = radioOpen && screen !== 'title' ? { '--rail-pad': '300px', '--radio-pad': desktop ? '0px' : '260px' } : {}

  return (
    <div className="fixed inset-0 overflow-hidden bg-[#070707] text-white" style={space as React.CSSProperties}>
      {/* Carretera de noche (Codex) */}
      <motion.img
        src={desktop ? Road : RoadMobile}
        alt=""
        aria-hidden="true"
        className="road-mask pointer-events-none absolute inset-x-0 bottom-0 h-[64%] w-full object-cover object-bottom lg:h-[66%]"
        animate={{ opacity: screen === 'title' ? 1 : 0.22, scale: screen === 'title' ? 1 : 1.05 }}
        transition={{ duration: 0.9, ease: EASE }}
        fetchPriority="high"
      />
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_35%,rgba(0,0,0,0.75)_100%)]" />

      {/* GARZON: solo en el título. Las luces de la carretera lo atraviesan invertidas */}
      <AnimatePresence>
        {screen === 'title' && (
          <motion.div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-x-0 z-10 flex justify-center mix-blend-difference ${desktop ? 'top-[86px]' : 'top-[24%]'}`}
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0, transition: { duration: 0.8, ease: EASE, delay: 0.1 } }}
            exit={{ opacity: 0, y: -40, transition: { duration: 0.45, ease: EASE } }}
          >
            <span className="block whitespace-nowrap font-display uppercase leading-[0.82] text-white" style={{ fontSize: word || '30vw' }}>
              GARZON
            </span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Retícula del HUD */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-30">
        <span className="absolute inset-x-0 top-[72px] h-px bg-white/12" />
        <span className="absolute inset-x-0 bottom-[72px] h-px bg-white/12" />
        <span className="absolute inset-y-0 left-[3.5vw] w-px bg-white/[0.07]" />
        <span className="absolute inset-y-0 right-[3.5vw] w-px bg-white/[0.07]" />
      </div>
      <div className="grain pointer-events-none fixed inset-0 z-[70] opacity-50" aria-hidden="true" />

      {/* Barra superior */}
      <header className="absolute inset-x-0 top-0 z-50 flex h-[72px] items-center justify-between px-[6vw] lg:px-[5.5vw]">
        <button
          type="button"
          onClick={() => (inner ? toMenu() : toTitle())}
          className="text-left font-mono text-[11px] uppercase leading-[1.55] tracking-[0.16em] lg:text-[12px]"
          aria-label={t('homeLabel')}
        >
          {PERSONAL_INFO.name}
          <br />
          <span className="text-white/55">{t('roleShort')}</span>
        </button>
        <div className="flex items-center gap-5 font-mono text-[10px] uppercase tracking-[0.16em] lg:gap-7 lg:text-[11px]">
          <button type="button" onClick={() => (radioOpen ? hideRadio() : openRadio())} aria-pressed={radioOpen} aria-label={t('radio')} className="flex items-center gap-2">
            <span className="flex h-2.5 items-end gap-[2px]" aria-hidden="true">
              {[0.5, 1, 0.7, 0.9].map((h, i) => (
                <span
                  key={i}
                  className={`w-[2px] bg-current ${radioState === 'playing' ? 'animate-pulse' : ''}`}
                  style={{ height: radioState === 'playing' ? `${h * 100}%` : '30%', animationDelay: `${i * 120}ms` }}
                />
              ))}
            </span>
            <span className="hidden sm:inline">{t('radio')}</span>
          </button>
          <button type="button" onClick={() => setSfxOn((v) => !v)} aria-pressed={sfxOn} className={sfxOn ? '' : 'text-white/35 line-through'}>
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
      <p className="absolute right-[1.1vw] top-1/2 z-40 hidden -translate-y-1/2 text-[20px] leading-[1.15] text-white/85 [writing-mode:vertical-rl] lg:block" title={t('unbreakable')}>
        <span aria-hidden="true">不屈</span>
        <span className="sr-only">{t('unbreakable')}</span>
      </p>

      {/* Contenido */}
      <main className="absolute inset-x-0 bottom-[72px] top-[72px] z-40 px-[6vw] lg:px-[5.5vw]">
        {inner && (
          <div className="flex items-center gap-4 pt-5 lg:absolute lg:left-[5.5vw] lg:top-6 lg:pt-0">
            <button
              type="button"
              onClick={() => (sfx.back(), toMenu())}
              className="flex items-center gap-2 border border-white/25 px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.16em] transition-colors hover:border-white hover:bg-white hover:text-black"
            >
              <span className="hidden border border-current px-1 leading-none lg:inline">ESC</span> {t('back')}
            </button>
            <Label>
              {t('mainMenu')} / <span className="text-white">{labels[screen]}</span>
            </Label>
          </div>
        )}
        <AnimatePresence mode="wait">
          <motion.div
            key={screen}
            className={`absolute inset-x-[6vw] bottom-0 lg:inset-x-[5.5vw] ${inner ? 'top-16 lg:top-16' : 'top-0'}`}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0, transition: { duration: 0.45, ease: EASE } }}
            exit={{ opacity: 0, y: -8, transition: { duration: 0.18 } }}
          >
            {screen === 'title' && <TitleScreen onStart={start} />}
            {screen === 'menu' && <MenuScreen index={menuIndex} setIndex={setMenuIndex} onPick={pick} onBack={toTitle} desktop={desktop} />}
            {screen === 'projects' && <ProjectsScreen index={projectIndex} setIndex={setProjectIndex} onBack={toMenu} />}
            {screen === 'experience' && <ExperienceScreen index={expIndex} setIndex={setExpIndex} onBack={toMenu} />}
            {screen === 'profile' && <ProfileScreen onBack={toMenu} />}
            {screen === 'contact' && <ContactScreen onBack={toMenu} />}
          </motion.div>
        </AnimatePresence>
      </main>

      <RadioDock open={radioOpen && screen !== 'title'} onHide={hideRadio} />

      {/* Barra inferior */}
      <footer className="absolute inset-x-0 bottom-0 z-50 flex h-[72px] items-center justify-between gap-4 px-[6vw] font-mono text-[11px] uppercase tracking-[0.16em] lg:px-[5.5vw] lg:text-[12px]">
        <span className="tabular-nums" aria-live="polite">
          <Scramble text={counter} duration={250} />
        </span>
        <span className="hidden items-center gap-6 text-[10px] text-white/50 lg:flex">
          {screen === 'title' ? (
            <>
              <span><kbd className="border border-white/25 px-1">←→</kbd> {t('hintNavigate')}</span>
              <span><kbd className="border border-white/25 px-1">ENTER</kbd> {t('hintSelect')}</span>
            </>
          ) : (
            <>
              <span><kbd className="border border-white/25 px-1">↑↓</kbd> {t('hintNavigate')}</span>
              <span><kbd className="border border-white/25 px-1">ENTER</kbd> {t('hintSelect')}</span>
              <span><kbd className="border border-white/25 px-1">ESC</kbd> {t('back')}</span>
            </>
          )}
        </span>
        <button
          type="button"
          onClick={() => (sfx.confirm(), setStarted(true), navigate(PATHS.contact))}
          className="border border-white bg-white px-2.5 py-1.5 text-[10px] uppercase text-black transition-colors hover:bg-transparent hover:text-white lg:text-[11px]"
        >
          {t('available')}
        </button>
      </footer>

      <AnimatePresence>{!booted && <Boot onDone={finishBoot} />}</AnimatePresence>
    </div>
  )
}

export default Game
