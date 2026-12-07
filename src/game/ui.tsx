import { useEffect, useRef, useState, type ReactNode } from 'react'
import { motion, useIsPresent } from 'framer-motion'
import { sfx } from './sfx'

const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/#%&*+=<>'

/** Texto que se "descifra" letra por letra cuando cambia, como en la interfaz de un juego. */
export const Scramble = ({ text, className, duration = 420 }: { text: string; className?: string; duration?: number }) => {
  const [out, setOut] = useState(text)
  useEffect(() => {
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      setOut(text)
      return
    }
    let raf = 0
    const start = performance.now()
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / duration)
      const fixed = Math.floor(p * text.length)
      setOut(
        text
          .split('')
          .map((c, i) => (i < fixed || c === ' ' ? c : GLYPHS[Math.floor(Math.random() * GLYPHS.length)]))
          .join('')
      )
      if (p < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [text, duration])
  return (
    <span className={className} aria-label={text}>
      <span aria-hidden="true">{out}</span>
    </span>
  )
}

/**
 * Controles de juego para la pantalla activa: flechas o W/S para moverse, Enter o
 * espacio para elegir, Esc o retroceso para volver y la rueda del mouse para recorrer.
 */
export const useGameKeys = ({
  count,
  index,
  setIndex,
  onConfirm,
  onBack,
  horizontal = false,
}: {
  count: number
  index: number
  setIndex: (i: number) => void
  onConfirm?: (i: number) => void
  onBack?: () => void
  horizontal?: boolean
}) => {
  const present = useIsPresent()
  const state = useRef({ count, index, setIndex, onConfirm, onBack })
  state.current = { count, index, setIndex, onConfirm, onBack }

  useEffect(() => {
    if (!present) return
    const move = (d: number) => {
      const s = state.current
      if (!s.count) return
      const next = (s.index + d + s.count) % s.count
      if (next !== s.index) {
        sfx.move()
        s.setIndex(next)
      }
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      const tag = (e.target as HTMLElement | null)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA') return
      const k = e.key
      const prev = horizontal ? ['ArrowLeft', 'a', 'A'] : ['ArrowUp', 'w', 'W']
      const next = horizontal ? ['ArrowRight', 'd', 'D'] : ['ArrowDown', 's', 'S']
      if (prev.includes(k) || (!horizontal && k === 'ArrowLeft')) {
        e.preventDefault()
        move(-1)
      } else if (next.includes(k) || (!horizontal && k === 'ArrowRight')) {
        e.preventDefault()
        move(1)
      } else if (k === 'Enter' || k === ' ') {
        // Enter sobre un enlace o botón enfocado ya hace su trabajo
        if (tag === 'A' || tag === 'BUTTON') return
        e.preventDefault()
        state.current.onConfirm?.(state.current.index)
      } else if (k === 'Escape' || k === 'Backspace') {
        if (state.current.onBack) {
          e.preventDefault()
          sfx.back()
          state.current.onBack()
        }
      }
    }
    let last = 0
    const onWheel = (e: WheelEvent) => {
      const target = e.target as HTMLElement | null
      // Dentro de un panel con scroll propio, la rueda desplaza el panel
      if (target?.closest('[data-scroll]')) return
      const now = performance.now()
      if (now - last < 220 || Math.abs(e.deltaY) < 8) return
      last = now
      move(e.deltaY > 0 ? 1 : -1)
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('wheel', onWheel, { passive: true })
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('wheel', onWheel)
    }
  }, [present, horizontal])
}

/** Opción de una lista de selección: se resalta con una barra blanca que se desliza. */
export const Option = ({
  active,
  onHover,
  onClick,
  layoutId,
  children,
  className = '',
  href,
  external,
  id,
}: {
  id?: string
  active: boolean
  onHover: () => void
  onClick?: () => void
  layoutId: string
  children: ReactNode
  className?: string
  href?: string
  external?: boolean
}) => {
  const inner = (
    <>
      {active && (
        <motion.span
          layoutId={layoutId}
          className="absolute inset-0 -z-10 border-l-2 border-white bg-gradient-to-r from-white/[0.13] via-white/[0.05] to-transparent"
          transition={{ type: 'spring', stiffness: 520, damping: 42 }}
        />
      )}
      <span
        aria-hidden="true"
        className={`h-px shrink-0 bg-white transition-all duration-300 ${active ? 'w-5 opacity-100' : 'w-0 opacity-0'}`}
      />
      {children}
    </>
  )
  const cls = `relative isolate flex w-full items-center gap-3 px-4 text-left transition-colors duration-200 ${
    active ? 'text-white' : 'text-white/38 hover:text-white/80'
  } ${className}`
  const enter = () => {
    if (!active) {
      sfx.move()
      onHover()
    }
  }
  if (href) {
    return (
      <a
        id={id}
        href={href}
        {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
        onMouseEnter={enter}
        onFocus={onHover}
        onClick={() => sfx.confirm()}
        className={cls}
        aria-current={active || undefined}
      >
        {inner}
      </a>
    )
  }
  return (
    <button id={id} type="button" onMouseEnter={enter} onFocus={onHover} onClick={onClick} className={cls} aria-current={active || undefined}>
      {inner}
    </button>
  )
}

/** Etiqueta pequeña en monoespaciada, como los rótulos del concepto. */
export const Label = ({ children, className = '' }: { children: ReactNode; className?: string }) => (
  <p className={`font-mono text-[11px] uppercase tracking-[0.18em] text-white/50 ${className}`}>{children}</p>
)

/** Botón de acción tipo "pulsa para…" con su tecla. */
export const ActionButton = ({
  keyLabel,
  children,
  href,
  external,
  onClick,
  primary,
}: {
  keyLabel?: string
  children: ReactNode
  href?: string
  external?: boolean
  onClick?: () => void
  primary?: boolean
}) => {
  const cls = `group inline-flex items-center gap-3 border px-4 py-2.5 font-mono text-[12px] uppercase tracking-[0.14em] transition-colors ${
    primary ? 'border-white bg-white text-black hover:bg-transparent hover:text-white' : 'border-white/30 text-white hover:border-white hover:bg-white hover:text-black'
  }`
  const body = (
    <>
      {keyLabel && (
        <span className={`border px-1.5 py-0.5 text-[10px] leading-none ${primary ? 'border-black/40 group-hover:border-white/50' : 'border-white/40 group-hover:border-black/40'}`}>
          {keyLabel}
        </span>
      )}
      {children}
    </>
  )
  if (href)
    return (
      <a href={href} {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})} onClick={() => sfx.confirm()} onMouseEnter={() => sfx.move()} className={cls}>
        {body}
      </a>
    )
  return (
    <button type="button" onClick={onClick} onMouseEnter={() => sfx.move()} className={cls}>
      {body}
    </button>
  )
}
