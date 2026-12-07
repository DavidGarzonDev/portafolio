import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { PERSONAL_INFO, SOCIAL_LINKS } from '@/constants'
import { cn } from '@/utils/helpers'
import useLanguage from '@/i18n/useLanguage'
import { LANGS } from '@/i18n/types'
import BloomMask from '@/assets/ink/bloom-mask.webp'

/**
 * Encabezado del concepto de tinta: nombre arriba a la izquierda y menú a la derecha.
 * Usa mezcla "difference", así se lee en negro sobre el papel y en blanco sobre fondos
 * oscuros sin cambiar de estilo por página. El menú se abre como una gota de tinta.
 */
const Header = () => {
  const [open, setOpen] = useState(false)
  const location = useLocation()
  const navigate = useNavigate()
  const { lang, toggleLang, t, tr } = useLanguage()

  useEffect(() => setOpen(false), [location.pathname])
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [open])

  const goTo = (hash: string) => {
    setOpen(false)
    const scroll = () => document.getElementById(hash)?.scrollIntoView({ behavior: 'smooth' })
    if (location.pathname !== '/') {
      navigate('/')
      window.setTimeout(scroll, 450)
    } else {
      window.setTimeout(scroll, 350)
    }
  }

  const items: { label: string; action: () => void; active?: boolean }[] = [
    { label: t('menuHome'), action: () => (location.pathname === '/' ? (setOpen(false), window.scrollTo({ top: 0, behavior: 'smooth' })) : navigate('/')), active: location.pathname === '/' },
    { label: t('projectsTitle'), action: () => goTo('proyectos') },
    { label: t('aboutMe'), action: () => navigate('/about'), active: location.pathname.startsWith('/about') },
    { label: t('menuContact'), action: () => goTo('contacto') },
  ]

  return (
    <>
      <header className="pointer-events-none fixed inset-x-0 top-0 z-[60] text-white mix-blend-difference">
        <nav className="flex items-start justify-between px-[6vw] pt-6 md:pt-8" aria-label={t('navLabel')}>
          <Link to="/" className="pointer-events-auto leading-tight" aria-label={t('homeLabel')}>
            <span className="block text-[13px] font-medium tracking-[0.2em]">{PERSONAL_INFO.name.toUpperCase()}</span>
            <span className="block text-[10px] tracking-[0.26em] opacity-80">{tr(PERSONAL_INFO.title).toUpperCase()}</span>
          </Link>

          <div className="pointer-events-auto flex items-center gap-5">
            <button
              type="button"
              onClick={toggleLang}
              className="flex items-center gap-1.5 text-[11px] tracking-[0.18em]"
              aria-label={t('switchLanguage')}
            >
              {LANGS.map((l, i) => (
                <span key={l} className="flex items-center gap-1.5">
                  {i > 0 && <span className="opacity-40">/</span>}
                  <span className={cn('uppercase transition-opacity', l === lang ? 'opacity-100' : 'opacity-40')}>{l}</span>
                </span>
              ))}
            </button>
            <button
              type="button"
              onClick={() => setOpen((v) => !v)}
              aria-expanded={open}
              aria-controls="ink-menu"
              aria-label={open ? t('closeMenu') : t('openMenu')}
              className="relative flex h-6 w-7 flex-col items-end justify-center gap-[6px]"
            >
              <span className={cn('block h-px bg-current transition-all duration-500', open ? 'w-6 translate-y-[3.5px] rotate-45' : 'w-6')} />
              <span className={cn('block h-px bg-current transition-all duration-500', open ? 'w-6 -translate-y-[3.5px] -rotate-45' : 'w-4')} />
            </button>
          </div>
        </nav>
      </header>

      <AnimatePresence>
        {open && (
          <motion.div
            id="ink-menu"
            role="dialog"
            aria-modal="true"
            aria-label={t('mobileNavLabel')}
            className="fixed inset-0 z-[55] flex flex-col justify-between bg-[#0b0b0b] px-[6vw] pb-8 pt-28 text-white"
            initial={{ '--ink': '0%' }}
            animate={{ '--ink': '420%', transition: { duration: 0.9, ease: [0.65, 0, 0.35, 1] } }}
            exit={{ '--ink': '0%', transition: { duration: 0.6, ease: [0.65, 0, 0.35, 1] } }}
            style={{
              maskImage: `url(${BloomMask})`,
              WebkitMaskImage: `url(${BloomMask})`,
              maskSize: 'var(--ink)',
              WebkitMaskSize: 'var(--ink)',
              maskPosition: '50% 50%',
              WebkitMaskPosition: '50% 50%',
              maskRepeat: 'no-repeat',
              WebkitMaskRepeat: 'no-repeat',
            }}
          >
            <ul className="flex flex-col gap-2 md:gap-3">
              {items.map((item, i) => (
                <motion.li
                  key={item.label}
                  initial={{ opacity: 0, y: 24 }}
                  animate={{ opacity: 1, y: 0, transition: { delay: 0.35 + i * 0.07, duration: 0.6, ease: [0.22, 1, 0.36, 1] } }}
                  exit={{ opacity: 0, transition: { duration: 0.2 } }}
                >
                  <button
                    type="button"
                    onClick={item.action}
                    className="group flex items-baseline gap-5 text-left font-serif text-[clamp(2.75rem,7vw,6rem)] leading-[1.05]"
                  >
                    <span className="font-sans text-[11px] tracking-[0.2em] text-white/40 tabular-nums">0{i + 1}</span>
                    <span className={cn('transition-[opacity,font-style] duration-300 group-hover:italic', item.active ? 'opacity-100' : 'opacity-70 group-hover:opacity-100')}>
                      {item.label}
                    </span>
                  </button>
                </motion.li>
              ))}
            </ul>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1, transition: { delay: 0.7 } }}
              exit={{ opacity: 0, transition: { duration: 0.15 } }}
              className="flex flex-wrap gap-x-7 gap-y-2 text-[12px] tracking-[0.12em] text-white/60"
            >
              <a href={`mailto:${SOCIAL_LINKS.email}`} className="hover:text-white">{SOCIAL_LINKS.email}</a>
              <a href={SOCIAL_LINKS.linkedin} target="_blank" rel="noopener noreferrer" className="hover:text-white">LinkedIn ↗</a>
              <a href={SOCIAL_LINKS.github} target="_blank" rel="noopener noreferrer" className="hover:text-white">GitHub ↗</a>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}

export default Header
