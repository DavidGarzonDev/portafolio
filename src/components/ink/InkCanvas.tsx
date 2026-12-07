import { useEffect, useRef, useState } from 'react'
import { createInkFluid } from './fluid'

/**
 * La foto de tinta generada con Codex convertida en humo real: es el tinte de una
 * simulación de fluidos (ver fluid.ts). Se arremolina sola, el cursor o el dedo
 * empujan el fluido y `disperse` (0 → 1) la suelta para que suba y se disipe.
 *
 * Sin WebGL2 o con "reducir movimiento" se muestra la misma imagen quieta.
 */

const canAnimate = () =>
  typeof window !== 'undefined' && !window.matchMedia('(prefers-reduced-motion: reduce)').matches

export interface InkCanvasProps {
  src: string
  /** Imagen vertical para teléfonos (mismo estilo, compuesta en vertical). */
  mobileSrc?: string
  /** Punto que se mantiene en pantalla al recortar (0–1). */
  focus?: [number, number]
  mobileFocus?: [number, number]
  /** Lectura del avance de disolución (0 → 1) en cada cuadro. */
  disperse?: () => number
  /** Color del papel de la foto, para que los bordes se fundan con la página. */
  paper?: [number, number, number]
  alt?: string
  className?: string
}

const InkCanvas = ({
  src,
  mobileSrc,
  focus = [0.5, 0.5],
  mobileFocus = [0.5, 0.5],
  disperse,
  paper = [0.96, 0.96, 0.96],
  alt = '',
  className = 'relative',
}: InkCanvasProps) => {
  const canvas = useRef<HTMLCanvasElement>(null)
  const disperseRef = useRef(disperse)
  disperseRef.current = disperse
  const [gl] = useState(canAnimate)
  const [ready, setReady] = useState(false)
  const [mobile, setMobile] = useState(() => typeof window !== 'undefined' && window.innerWidth < 768)
  const image = mobile && mobileSrc ? mobileSrc : src
  const f = mobile ? mobileFocus : focus

  useEffect(() => {
    const onResize = () => setMobile(window.innerWidth < 768)
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  useEffect(() => {
    if (!gl || !canvas.current) return
    const el = canvas.current
    const small = window.innerWidth < 768
    let disposed = false
    let raf = 0
    let io: IntersectionObserver | undefined
    let ro: ResizeObserver | undefined
    let fluid: ReturnType<typeof createInkFluid> = null
    const pointer = { x: -1, y: -1 }
    let onPointer: ((e: PointerEvent) => void) | undefined

    const sizeCanvas = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, small ? 1.5 : 1.5)
      el.width = Math.max(1, Math.round(el.clientWidth * dpr))
      el.height = Math.max(1, Math.round(el.clientHeight * dpr))
    }

    const img = new Image()
    img.decoding = 'async'
    img.onload = () => {
      if (disposed) return
      sizeCanvas()
      fluid = createInkFluid(el, {
        image: img,
        focus: f,
        paper,
        dyeRes: small ? 720 : 1024,
        simRes: small ? 96 : 128,
        pressureIters: small ? 14 : 20,
      })
      if (!fluid) return
      const fl = fluid

      ro = new ResizeObserver(() => {
        sizeCanvas()
        fl.resize()
      })
      ro.observe(el)

      // Cursor o dedo: empujan el fluido en la dirección del movimiento
      onPointer = (e: PointerEvent) => {
        const r = el.getBoundingClientRect()
        const x = (e.clientX - r.left) / r.width
        const y = 1 - (e.clientY - r.top) / r.height
        if (pointer.x >= 0 && x >= 0 && x <= 1 && y >= 0 && y <= 1) fl.push(x, y, x - pointer.x, y - pointer.y)
        pointer.x = x
        pointer.y = y
      }
      window.addEventListener('pointermove', onPointer, { passive: true })

      let visible = true
      io = new IntersectionObserver(([e]) => (visible = e.isIntersecting))
      io.observe(el)

      let last = performance.now()
      let time = 0
      let first = true
      const frame = (now: number) => {
        raf = requestAnimationFrame(frame)
        const dt = Math.min((now - last) / 1000, 1 / 30)
        last = now
        if (!visible || document.hidden) return
        time += dt
        fl.step(dt, time, Math.min(1, Math.max(0, disperseRef.current?.() ?? 0)))
        if (first) {
          first = false
          setReady(true)
        }
      }
      raf = requestAnimationFrame(frame)
    }
    img.src = image

    return () => {
      disposed = true
      cancelAnimationFrame(raf)
      io?.disconnect()
      ro?.disconnect()
      if (onPointer) window.removeEventListener('pointermove', onPointer)
      fluid?.dispose()
      setReady(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gl, image, f[0], f[1]])

  return (
    <div className={`overflow-hidden ${className}`}>
      <img
        src={image}
        alt={alt}
        className="absolute inset-0 h-full w-full object-cover"
        style={{ objectPosition: `${f[0] * 100}% ${f[1] * 100}%`, opacity: ready ? 0 : 1 }}
        fetchPriority="high"
        decoding="async"
      />
      {gl && <canvas ref={canvas} aria-hidden="true" className="absolute inset-0 h-full w-full" />}
    </div>
  )
}

export default InkCanvas
