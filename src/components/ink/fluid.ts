/**
 * Simulación de fluidos en la GPU (Navier–Stokes "stable fluids", WebGL2) para que la
 * tinta se comporte como humo de verdad: se advecta con un campo de velocidad
 * incompresible, con confinamiento de vorticidad para los rizos finos.
 *
 * El tinte es la foto de tinta de Codex: arranca idéntico a la imagen y una fuerza
 * suave lo devuelve a ella, así el "DG" no se pierde pero sus bordes humean sin parar.
 * `disperse` suelta esa fuerza, empuja el humo hacia arriba y lo funde con el papel.
 */

const VERT = `#version 300 es
in vec2 aPos;
uniform vec2 uTexel;
out vec2 vUv, vL, vR, vT, vB;
void main() {
  vUv = aPos * 0.5 + 0.5;
  vL = vUv - vec2(uTexel.x, 0.0);
  vR = vUv + vec2(uTexel.x, 0.0);
  vT = vUv + vec2(0.0, uTexel.y);
  vB = vUv - vec2(0.0, uTexel.y);
  gl_Position = vec4(aPos, 0.0, 1.0);
}`

const HEAD = `#version 300 es
precision highp float;
precision highp sampler2D;
in vec2 vUv, vL, vR, vT, vB;
out vec4 o;
`

/** La foto con object-fit: cover y punto focal; fuera de ella, papel. */
const IMAGE = `
uniform sampler2D uImg;
uniform vec2 uScale, uFocus;
uniform vec3 uPaper;
vec3 photo(vec2 uv) {
  vec2 st = (uv - uFocus) * uScale + uFocus;
  vec2 inside = step(vec2(0.0), st) * step(st, vec2(1.0));
  return mix(uPaper, texture(uImg, st).rgb, inside.x * inside.y);
}
`

const FS = {
  init: HEAD + IMAGE + `uniform float uMix;
void main() { o = vec4(mix(uPaper, photo(vUv), uMix), 1.0); }`,

  /** Devuelve el tinte hacia la foto y, al dispersar, hacia el papel. */
  restore: HEAD + IMAGE + `
uniform sampler2D uDye;
uniform float uBack, uFade, uTime, uPatchy;
float hash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}
void main() {
  vec3 c = texture(uDye, vUv).rgb;
  // Unas zonas recuerdan la forma antes que otras: se condensa como humo, no como fundido
  float n = noise(vUv * vec2(5.0, 3.0) + uTime * 0.15) * 0.65 + noise(vUv * 13.0 - uTime * 0.2) * 0.35;
  float k = mix(1.0, smoothstep(0.15, 0.85, n) * 2.2, uPatchy);
  c = mix(c, photo(vUv), clamp(uBack * k, 0.0, 1.0));
  c = mix(c, uPaper, uFade);
  o = vec4(c, 1.0);
}`,

  /** Corriente del agua: campo sin divergencia sacado de un ruido (curl noise). */
  ambient: HEAD + `
uniform sampler2D uVel, uDye;
uniform float uTime, uDt, uStrength, uAspect, uRise, uBuoy;
float hash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}
float psi(vec2 p) {
  float t = uTime * 0.07;
  return noise(p * 1.6 + vec2(t, -t * 0.6)) + 0.35 * noise(p * 3.4 - vec2(t * 0.8, t));
}
void main() {
  vec2 p = vec2(vUv.x * uAspect, vUv.y);
  float e = 0.004;
  vec2 f = vec2(psi(p + vec2(0, e)) - psi(p - vec2(0, e)), -(psi(p + vec2(e, 0)) - psi(p - vec2(e, 0)))) / (2.0 * e);
  vec2 v = texture(uVel, vUv).xy;
  // El humo sube desde los bordes de la tinta (tonos medios), no el cuerpo entero
  float ink = 1.0 - dot(texture(uDye, vUv).rgb, vec3(0.333));
  float edge = ink * (1.0 - ink) * 4.0;
  float flick = noise(p * 6.0 + vec2(0.0, -uTime * 0.5));
  v += (f * uStrength + vec2(0.0, uRise + uBuoy * edge * flick)) * uDt;
  o = vec4(v, 0.0, 1.0);
}`,

  splat: HEAD + `
uniform sampler2D uTarget;
uniform vec2 uPoint;
uniform vec3 uColor;
uniform float uRadius, uAspect;
void main() {
  vec2 d = vUv - uPoint;
  d.x *= uAspect;
  vec3 base = texture(uTarget, vUv).xyz;
  o = vec4(base + uColor * exp(-dot(d, d) / uRadius), 1.0);
}`,

  smoke: HEAD + `
uniform sampler2D uTarget;
uniform vec2 uPoint;
uniform float uRadius, uAspect, uAmount;
void main() {
  vec2 d = vUv - uPoint;
  d.x *= uAspect;
  vec3 base = texture(uTarget, vUv).rgb;
  o = vec4(mix(base, vec3(0.16), uAmount * exp(-dot(d, d) / uRadius)), 1.0);
}`,

  advect: HEAD + `
uniform sampler2D uVel, uSrc;
uniform vec2 uVelTexel;
uniform float uDt, uDecay;
void main() {
  vec2 coord = vUv - uDt * texture(uVel, vUv).xy * uVelTexel;
  o = vec4(texture(uSrc, coord).xyz / (1.0 + uDecay * uDt), 1.0);
}`,

  /** Corrección MacCormack: devuelve el detalle que la advección simple difumina. */
  maccormack: HEAD + `
uniform sampler2D uVel, uSrc, uHat, uBar;
uniform vec2 uVelTexel, uDyeTexel;
uniform float uDt;
void main() {
  vec2 coord = vUv - uDt * texture(uVel, vUv).xy * uVelTexel;
  vec3 hat = texture(uHat, vUv).rgb;
  vec3 c = hat + 0.5 * (texture(uSrc, vUv).rgb - texture(uBar, vUv).rgb);
  vec2 g = floor(coord / uDyeTexel - 0.5) + 0.5;
  vec3 a = texture(uSrc, (g + vec2(0, 0)) * uDyeTexel).rgb;
  vec3 b = texture(uSrc, (g + vec2(1, 0)) * uDyeTexel).rgb;
  vec3 d = texture(uSrc, (g + vec2(0, 1)) * uDyeTexel).rgb;
  vec3 e = texture(uSrc, (g + vec2(1, 1)) * uDyeTexel).rgb;
  c = clamp(c, min(min(a, b), min(d, e)), max(max(a, b), max(d, e)));
  o = vec4(c, 1.0);
}`,

  curl: HEAD + `
uniform sampler2D uVel;
void main() {
  float c = texture(uVel, vR).y - texture(uVel, vL).y - texture(uVel, vT).x + texture(uVel, vB).x;
  o = vec4(0.5 * c, 0.0, 0.0, 1.0);
}`,

  vorticity: HEAD + `
uniform sampler2D uVel, uCurl;
uniform float uCurlK, uDt;
void main() {
  float L = texture(uCurl, vL).x, R = texture(uCurl, vR).x, T = texture(uCurl, vT).x, B = texture(uCurl, vB).x;
  float C = texture(uCurl, vUv).x;
  vec2 f = 0.5 * vec2(abs(T) - abs(B), abs(R) - abs(L));
  f /= length(f) + 0.0001;
  f *= uCurlK * C;
  f.y *= -1.0;
  vec2 v = texture(uVel, vUv).xy + f * uDt;
  o = vec4(clamp(v, -400.0, 400.0), 0.0, 1.0);
}`,

  divergence: HEAD + `
uniform sampler2D uVel;
void main() {
  float L = texture(uVel, vL).x, R = texture(uVel, vR).x, T = texture(uVel, vT).y, B = texture(uVel, vB).y;
  vec2 C = texture(uVel, vUv).xy;
  if (vL.x < 0.0) L = -C.x;
  if (vR.x > 1.0) R = -C.x;
  if (vT.y > 1.0) T = -C.y;
  if (vB.y < 0.0) B = -C.y;
  o = vec4(0.5 * (R - L + T - B), 0.0, 0.0, 1.0);
}`,

  scale: HEAD + `
uniform sampler2D uSrc;
uniform float uK;
void main() { o = vec4(texture(uSrc, vUv).xyz * uK, 1.0); }`,

  pressure: HEAD + `
uniform sampler2D uP, uDiv;
void main() {
  float L = texture(uP, vL).x, R = texture(uP, vR).x, T = texture(uP, vT).x, B = texture(uP, vB).x;
  o = vec4((L + R + B + T - texture(uDiv, vUv).x) * 0.25, 0.0, 0.0, 1.0);
}`,

  gradient: HEAD + `
uniform sampler2D uP, uVel;
void main() {
  float L = texture(uP, vL).x, R = texture(uP, vR).x, T = texture(uP, vT).x, B = texture(uP, vB).x;
  vec2 v = texture(uVel, vUv).xy - vec2(R - L, T - B);
  o = vec4(v, 0.0, 1.0);
}`,

  display: HEAD + `
uniform sampler2D uDye;
uniform float uTime;
float h(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
void main() {
  vec3 c = texture(uDye, vUv).rgb;
  // Grano de película, más visible en los grises (como en la foto)
  float g = h(gl_FragCoord.xy + fract(uTime * 7.0) * 917.0) - 0.5;
  c += g * 0.035 * (0.35 + 0.65 * (1.0 - abs(dot(c, vec3(0.333)) * 2.0 - 1.0)));
  o = vec4(c, 1.0);
}`,
}

type Name = keyof typeof FS

interface Target {
  tex: WebGLTexture
  fb: WebGLFramebuffer
  w: number
  h: number
}

interface Double {
  read: Target
  write: Target
  swap: () => void
}

export interface InkFluid {
  /** Avanza la simulación y dibuja. `disperse` 0 → 1. */
  step: (dt: number, time: number, disperse: number) => void
  /** Empuja el fluido desde un punto (uv 0–1) con un desplazamiento en uv. */
  push: (x: number, y: number, dx: number, dy: number) => void
  resize: () => void
  dispose: () => void
}

export interface FluidOptions {
  image: HTMLImageElement
  focus: [number, number]
  paper: [number, number, number]
  /** Resolución del tinte en su lado corto. */
  dyeRes: number
  simRes: number
  pressureIters: number
}

export const createInkFluid = (canvas: HTMLCanvasElement, opts: FluidOptions): InkFluid | null => {
  const gl = canvas.getContext('webgl2', {
    alpha: false,
    antialias: false,
    depth: false,
    stencil: false,
    premultipliedAlpha: false,
    powerPreference: 'high-performance',
  })
  if (!gl) return null
  if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) return null

  // Programas
  const compile = (type: number, src: string) => {
    const s = gl.createShader(type)!
    gl.shaderSource(s, src)
    gl.compileShader(s)
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'shader')
    return s
  }
  let vert: WebGLShader
  const progs = {} as Record<Name, { p: WebGLProgram; u: Map<string, WebGLUniformLocation | null> }>
  try {
    vert = compile(gl.VERTEX_SHADER, VERT)
    for (const name of Object.keys(FS) as Name[]) {
      const p = gl.createProgram()!
      gl.attachShader(p, vert)
      gl.attachShader(p, compile(gl.FRAGMENT_SHADER, FS[name]))
      gl.bindAttribLocation(p, 0, 'aPos')
      gl.linkProgram(p)
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? 'link')
      progs[name] = { p, u: new Map() }
    }
  } catch (e) {
    console.warn('[tinta] sin simulación:', e)
    return null
  }

  const buf = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, buf)
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)

  // Foto
  const img = gl.createTexture()!
  gl.bindTexture(gl.TEXTURE_2D, img)
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, opts.image)
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)

  const target = (w: number, h: number): Target => {
    const tex = gl.createTexture()!
    gl.bindTexture(gl.TEXTURE_2D, tex)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    const fb = gl.createFramebuffer()!
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0)
    gl.viewport(0, 0, w, h)
    gl.clearColor(0, 0, 0, 1)
    gl.clear(gl.COLOR_BUFFER_BIT)
    return { tex, fb, w, h }
  }
  const double = (w: number, h: number): Double => {
    let a = target(w, h)
    let b = target(w, h)
    return {
      get read() {
        return a
      },
      get write() {
        return b
      },
      swap() {
        ;[a, b] = [b, a]
      },
    }
  }
  const free = (t: Target) => {
    gl.deleteTexture(t.tex)
    gl.deleteFramebuffer(t.fb)
  }

  const res = (n: number) => {
    const aspect = canvas.width / Math.max(1, canvas.height)
    return aspect >= 1 ? [Math.round(n * aspect), n] : [n, Math.round(n / aspect)]
  }

  let dye: Double, vel: Double, prs: Double, div: Target, curl: Target, hat: Target, bar: Target
  let aspect = 1

  // Ejecuta un programa sobre un destino (o la pantalla)
  let unit = 0
  const program = (name: Name) => {
    gl.useProgram(progs[name].p)
    unit = 0
    return progs[name]
  }
  const loc = (pr: (typeof progs)[Name], n: string) => {
    if (!pr.u.has(n)) pr.u.set(n, gl.getUniformLocation(pr.p, n))
    return pr.u.get(n)!
  }
  const tex = (pr: (typeof progs)[Name], n: string, t: Target) => {
    gl.activeTexture(gl.TEXTURE0 + unit)
    gl.bindTexture(gl.TEXTURE_2D, t.tex)
    gl.uniform1i(loc(pr, n), unit++)
  }
  const draw = (pr: (typeof progs)[Name], out: Target | null, texel: Target) => {
    gl.uniform2f(loc(pr, 'uTexel'), 1 / texel.w, 1 / texel.h)
    if (out) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, out.fb)
      gl.viewport(0, 0, out.w, out.h)
    } else {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
      gl.viewport(0, 0, canvas.width, canvas.height)
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }
  const photo = (pr: (typeof progs)[Name]) => {
    const ta = opts.image.naturalWidth / opts.image.naturalHeight
    const scale = aspect > ta ? [1, ta / aspect] : [aspect / ta, 1]
    gl.activeTexture(gl.TEXTURE0 + unit)
    gl.bindTexture(gl.TEXTURE_2D, img)
    gl.uniform1i(loc(pr, 'uImg'), unit++)
    gl.uniform2f(loc(pr, 'uScale'), scale[0], scale[1])
    gl.uniform2f(loc(pr, 'uFocus'), opts.focus[0], 1 - opts.focus[1])
    gl.uniform3f(loc(pr, 'uPaper'), opts.paper[0], opts.paper[1], opts.paper[2])
  }

  let built = false
  let born = -1
  const build = () => {
    if (built) {
      for (const d of [dye, vel, prs]) {
        free(d.read)
        free(d.write)
      }
      free(div)
      free(curl)
      free(hat)
      free(bar)
    }
    aspect = canvas.width / Math.max(1, canvas.height)
    const [dw, dh] = res(opts.dyeRes)
    const [sw, sh] = res(opts.simRes)
    dye = double(dw, dh)
    vel = double(sw, sh)
    prs = double(sw, sh)
    div = target(sw, sh)
    curl = target(sw, sh)
    hat = target(dw, dh)
    bar = target(dw, dh)
    built = true
    const pr = program('init')
    photo(pr)
    gl.uniform1f(loc(pr, 'uMix'), 0)
    draw(pr, dye.read, dye.read)
    born = -1
  }
  build()

  const splat = (x: number, y: number, dx: number, dy: number) => {
    const pr = program('splat')
    tex(pr, 'uTarget', vel.read)
    gl.uniform2f(loc(pr, 'uPoint'), x, y)
    gl.uniform3f(loc(pr, 'uColor'), dx, dy, 0)
    gl.uniform1f(loc(pr, 'uRadius'), 0.0016)
    gl.uniform1f(loc(pr, 'uAspect'), aspect)
    draw(pr, vel.write, vel.read)
    vel.swap()
  }

  const trail = (x: number, y: number, amount: number) => {
    const pr = program('smoke')
    tex(pr, 'uTarget', dye.read)
    gl.uniform2f(loc(pr, 'uPoint'), x, y)
    gl.uniform1f(loc(pr, 'uRadius'), 0.0007)
    gl.uniform1f(loc(pr, 'uAspect'), aspect)
    gl.uniform1f(loc(pr, 'uAmount'), amount)
    draw(pr, dye.write, dye.read)
    dye.swap()
  }

  const pending: [number, number, number, number][] = []

  const step = (dt: number, time: number, d: number) => {
    if (born < 0) born = time
    // Entrada: el nombre se condensa desde el humo en unos 3 s
    const age = time - born
    const intro = Math.max(0, 1 - age / 3.2)
    let pr = program('ambient')
    tex(pr, 'uVel', vel.read)
    tex(pr, 'uDye', dye.read)
    gl.uniform1f(loc(pr, 'uBuoy'), 7 * (1 - d))
    gl.uniform1f(loc(pr, 'uTime'), time)
    gl.uniform1f(loc(pr, 'uDt'), dt)
    gl.uniform1f(loc(pr, 'uStrength'), 0.42 + d * 0.9 + intro * 1.6)
    gl.uniform1f(loc(pr, 'uAspect'), aspect)
    gl.uniform1f(loc(pr, 'uRise'), d * 34)
    draw(pr, vel.write, vel.read)
    vel.swap()

    while (pending.length) {
      const [x, y, dx, dy] = pending.shift()!
      splat(x, y, dx * vel.read.w * 3.2, dy * vel.read.h * 3.2)
      const speed = Math.hypot(dx * aspect, dy)
      if (d < 0.5) trail(x, y, Math.min(0.28, speed * 9) * (1 - d * 2))
    }

    pr = program('curl')
    tex(pr, 'uVel', vel.read)
    draw(pr, curl, vel.read)

    pr = program('vorticity')
    tex(pr, 'uVel', vel.read)
    tex(pr, 'uCurl', curl)
    gl.uniform1f(loc(pr, 'uCurlK'), 9)
    gl.uniform1f(loc(pr, 'uDt'), dt)
    draw(pr, vel.write, vel.read)
    vel.swap()

    pr = program('divergence')
    tex(pr, 'uVel', vel.read)
    draw(pr, div, vel.read)

    pr = program('scale')
    tex(pr, 'uSrc', prs.read)
    gl.uniform1f(loc(pr, 'uK'), 0.8)
    draw(pr, prs.write, prs.read)
    prs.swap()

    pr = program('pressure')
    for (let i = 0; i < opts.pressureIters; i++) {
      unit = 0
      tex(pr, 'uP', prs.read)
      tex(pr, 'uDiv', div)
      draw(pr, prs.write, prs.read)
      prs.swap()
    }

    pr = program('gradient')
    tex(pr, 'uP', prs.read)
    tex(pr, 'uVel', vel.read)
    draw(pr, vel.write, vel.read)
    vel.swap()

    pr = program('advect')
    tex(pr, 'uVel', vel.read)
    tex(pr, 'uSrc', vel.read)
    gl.uniform2f(loc(pr, 'uVelTexel'), 1 / vel.read.w, 1 / vel.read.h)
    gl.uniform1f(loc(pr, 'uDt'), dt)
    gl.uniform1f(loc(pr, 'uDecay'), 0.6)
    draw(pr, vel.write, vel.read)
    vel.swap()

    pr = program('advect')
    tex(pr, 'uVel', vel.read)
    tex(pr, 'uSrc', dye.read)
    gl.uniform2f(loc(pr, 'uVelTexel'), 1 / vel.read.w, 1 / vel.read.h)
    gl.uniform1f(loc(pr, 'uDt'), dt)
    gl.uniform1f(loc(pr, 'uDecay'), 0)
    draw(pr, hat, dye.read)
    unit = 0
    tex(pr, 'uVel', vel.read)
    tex(pr, 'uSrc', hat)
    gl.uniform1f(loc(pr, 'uDt'), -dt)
    draw(pr, bar, dye.read)

    pr = program('maccormack')
    tex(pr, 'uVel', vel.read)
    tex(pr, 'uSrc', dye.read)
    tex(pr, 'uHat', hat)
    tex(pr, 'uBar', bar)
    gl.uniform2f(loc(pr, 'uVelTexel'), 1 / vel.read.w, 1 / vel.read.h)
    gl.uniform2f(loc(pr, 'uDyeTexel'), 1 / dye.read.w, 1 / dye.read.h)
    gl.uniform1f(loc(pr, 'uDt'), dt)
    draw(pr, dye.write, dye.read)
    dye.swap()

    // Memoria de la forma: el humo vuelve despacio a la foto
    const back = (1 - Math.exp(-dt * (0.55 + intro * 1.1))) * Math.pow(1 - Math.min(1, d), 2)
    const fade = 1 - Math.exp(-dt * 2.4 * Math.max(0, d - 0.15))
    pr = program('restore')
    tex(pr, 'uDye', dye.read)
    photo(pr)
    gl.uniform1f(loc(pr, 'uBack'), back)
    gl.uniform1f(loc(pr, 'uFade'), fade)
    gl.uniform1f(loc(pr, 'uTime'), time)
    gl.uniform1f(loc(pr, 'uPatchy'), Math.min(1, intro * 1.6))
    draw(pr, dye.write, dye.read)
    dye.swap()

    pr = program('display')
    tex(pr, 'uDye', dye.read)
    gl.uniform1f(loc(pr, 'uTime'), time)
    draw(pr, null, dye.read)
  }

  return {
    step,
    push: (x, y, dx, dy) => {
      if (pending.length < 8) pending.push([x, y, dx, dy])
    },
    resize: () => {
      const a = canvas.width / Math.max(1, canvas.height)
      // Las barras del navegador del teléfono cambian el alto: solo se rehace si cambia de verdad
      if (Math.abs(a - aspect) / aspect > 0.2) build()
    },
    dispose: () => {
      for (const d of [dye, vel, prs]) {
        free(d.read)
        free(d.write)
      }
      free(div)
      free(curl)
      free(hat)
      free(bar)
      gl.deleteTexture(img)
      gl.deleteBuffer(buf)
      for (const { p } of Object.values(progs)) gl.deleteProgram(p)
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    },
  }
}
