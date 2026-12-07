import { useEffect, useRef, useState } from 'react'

/**
 * La foto de tinta generada con Codex, viva: un shader WebGL muy liviano la deforma
 * con un flujo lento (como si siguiera en el agua), el cursor o el dedo la revuelven
 * y `disperse` (0 → 1) la disuelve en el agua al hacer scroll.
 *
 * Sin WebGL o con "reducir movimiento" se muestra la misma imagen quieta, así que
 * el resultado siempre se ve igual a la imagen aprobada.
 */

const VERT = `
attribute vec2 p;
varying vec2 vUv;
void main() { vUv = p * 0.5 + 0.5; gl_Position = vec4(p, 0.0, 1.0); }
`

const FRAG = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 vUv;
uniform sampler2D uTex;
uniform vec2 uRes;
uniform vec2 uTexRes;
uniform vec2 uFocus;
uniform float uTime;
uniform float uDisperse;
uniform vec2 uMouse;
uniform vec2 uVel;
uniform vec3 uPaper;

float hash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 3; i++) { v += a * noise(p); p *= 2.03; a *= 0.5; }
  return v;
}

void main() {
  // object-fit: cover con punto focal
  float ra = uRes.x / uRes.y, ta = uTexRes.x / uTexRes.y;
  vec2 scale = ra > ta ? vec2(1.0, ta / ra) : vec2(ra / ta, 1.0);
  vec2 uv = (vUv - uFocus) * scale + uFocus;

  // Flujo lento del agua
  float t = uTime * 0.05;
  vec2 q = vec2(fbm(uv * 3.0 + t), fbm(uv * 3.0 + vec2(5.2, 1.3) - t));
  vec2 flow = (q - 0.5) * (0.012 + uDisperse * 0.22);

  // Remolino del cursor (coordenadas de pantalla corregidas por aspecto)
  vec2 d = (vUv - uMouse) * vec2(ra, 1.0);
  float fall = exp(-dot(d, d) * 18.0);
  float speed = length(uVel);
  float ang = fall * speed * 6.0;
  vec2 dr = vec2(d.x * cos(ang) - d.y * sin(ang), d.x * sin(ang) + d.y * cos(ang)) - d;
  vec2 stir = (dr / vec2(ra, 1.0)) * scale - uVel * fall * 0.35 * scale;

  // Al disolverse, la tinta sube y se abre
  vec2 rise = vec2(0.0, -uDisperse * 0.08);
  vec2 st = uv + flow + stir + rise;
  st = (st - uFocus) / (1.0 + uDisperse * 0.25) + uFocus;

  vec3 col = texture2D(uTex, st).rgb;
  // Difuminado suave mientras se disuelve
  if (uDisperse > 0.01) {
    float r = uDisperse * 0.007;
    col = (col * 2.0
      + texture2D(uTex, st + vec2(r, 0.0)).rgb + texture2D(uTex, st - vec2(r, 0.0)).rgb
      + texture2D(uTex, st + vec2(0.0, r)).rgb + texture2D(uTex, st - vec2(0.0, r)).rgb) / 6.0;
  }
  // Fuera de la imagen: el color del papel
  vec2 inside = step(vec2(0.0), st) * step(st, vec2(1.0));
  col = mix(uPaper, col, inside.x * inside.y);
  col = mix(col, uPaper, smoothstep(0.0, 1.0, uDisperse) * 0.92);
  gl_FragColor = vec4(col, 1.0);
}
`

const canGL = () => {
  if (typeof window === 'undefined') return false
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false
  try {
    const c = document.createElement('canvas')
    return Boolean(c.getContext('webgl'))
  } catch {
    return false
  }
}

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
  const [gl] = useState(canGL)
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
    const ctx = el.getContext('webgl', { antialias: false, alpha: false, premultipliedAlpha: false })
    if (!ctx) return
    const g = ctx

    const shader = (type: number, code: string) => {
      const s = g.createShader(type)!
      g.shaderSource(s, code)
      g.compileShader(s)
      return s
    }
    const prog = g.createProgram()!
    g.attachShader(prog, shader(g.VERTEX_SHADER, VERT))
    g.attachShader(prog, shader(g.FRAGMENT_SHADER, FRAG))
    g.linkProgram(prog)
    if (!g.getProgramParameter(prog, g.LINK_STATUS)) return
    g.useProgram(prog)

    const buf = g.createBuffer()
    g.bindBuffer(g.ARRAY_BUFFER, buf)
    g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW)
    const loc = g.getAttribLocation(prog, 'p')
    g.enableVertexAttribArray(loc)
    g.vertexAttribPointer(loc, 2, g.FLOAT, false, 0, 0)

    const u = (n: string) => g.getUniformLocation(prog, n)
    const uRes = u('uRes'), uTexRes = u('uTexRes'), uTime = u('uTime'), uDisp = u('uDisperse')
    const uMouse = u('uMouse'), uVel = u('uVel')
    g.uniform2f(u('uFocus'), f[0], 1 - f[1])
    g.uniform3f(u('uPaper'), paper[0], paper[1], paper[2])

    let disposed = false
    let loaded = false
    const tex = g.createTexture()
    const img = new Image()
    img.decoding = 'async'
    img.onload = () => {
      if (disposed) return
      g.bindTexture(g.TEXTURE_2D, tex)
      g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL, true)
      g.texImage2D(g.TEXTURE_2D, 0, g.RGB, g.RGB, g.UNSIGNED_BYTE, img)
      g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR)
      g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, g.LINEAR)
      g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE)
      g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE)
      g.uniform2f(uTexRes, img.naturalWidth, img.naturalHeight)
      loaded = true
    }
    img.src = image

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, window.innerWidth < 768 ? 1.5 : 1.75)
      const w = Math.round(el.clientWidth * dpr)
      const h = Math.round(el.clientHeight * dpr)
      if (el.width !== w || el.height !== h) {
        el.width = w
        el.height = h
        g.viewport(0, 0, w, h)
      }
      g.uniform2f(uRes, w, h)
    }
    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(el)

    // Cursor / dedo: posición suavizada y velocidad que se apaga sola
    const mouse = { x: 0.5, y: 0.5, tx: 0.5, ty: 0.5, vx: 0, vy: 0 }
    const onMove = (x: number, y: number) => {
      const r = el.getBoundingClientRect()
      mouse.tx = (x - r.left) / r.width
      mouse.ty = 1 - (y - r.top) / r.height
    }
    const onPointer = (e: PointerEvent) => onMove(e.clientX, e.clientY)
    window.addEventListener('pointermove', onPointer, { passive: true })

    let visible = true
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting))
    io.observe(el)

    let raf = 0
    let first = true
    const start = performance.now()
    const frame = () => {
      raf = requestAnimationFrame(frame)
      if (!visible || !loaded || document.hidden) return
      const nx = mouse.x + (mouse.tx - mouse.x) * 0.12
      const ny = mouse.y + (mouse.ty - mouse.y) * 0.12
      mouse.vx = mouse.vx * 0.9 + (nx - mouse.x) * 0.6
      mouse.vy = mouse.vy * 0.9 + (ny - mouse.y) * 0.6
      mouse.x = nx
      mouse.y = ny
      g.uniform2f(uMouse, mouse.x, mouse.y)
      g.uniform2f(uVel, mouse.vx, mouse.vy)
      g.uniform1f(uTime, (performance.now() - start) / 1000)
      g.uniform1f(uDisp, Math.min(1, Math.max(0, disperseRef.current?.() ?? 0)))
      g.drawArrays(g.TRIANGLES, 0, 3)
      if (first) {
        first = false
        setReady(true)
      }
    }
    frame()

    return () => {
      disposed = true
      cancelAnimationFrame(raf)
      ro.disconnect()
      io.disconnect()
      window.removeEventListener('pointermove', onPointer)
      g.deleteTexture(tex)
      g.deleteBuffer(buf)
      g.deleteProgram(prog)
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
