import { useMemo, useRef } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  Fog,
  PlaneGeometry,
  SRGBColorSpace,
  ShaderMaterial,
  Vector3,
  type Points,
} from 'three'
import { story } from './scrollStore'

/**
 * Paisaje de sonido: un terreno de líneas blancas cuyas montañas son una onda de bajo.
 * Cada pico encendido es un proyecto. La cámara vuela hacia adelante con el scroll
 * y, con el sonido activo, el terreno late con el bajo.
 */

/** Posición de los picos-proyecto (x, z) y su altura, en el orden del vuelo. */
const PEAKS: [number, number, number][] = [
  [-6, -26, 7],
  [7, -50, 6.5],
  [-5, -74, 6],
  [6, -98, 5.5],
]

/** Recorrido de la cámara en z, del inicio al final del scroll. */
const CAMERA_Z: [number, number] = [14, -104]

const LENGTH = 180
const WIDTH = 90
/** Centro de la malla del terreno en z. */
const OFFSET = -LENGTH / 2 + 20

const terrainVertex = /* glsl */ `
  uniform float uTime;
  uniform float uBass;
  uniform vec3 uPeaks[4];
  uniform float uOffset;
  varying float vHeight;
  varying float vDist;
  varying vec2 vGrid;

  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p); vec2 f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
  }
  float fbm(vec2 p) { float v = 0.0; float a = 0.5; for (int i = 0; i < 4; i++) { v += a * noise(p); p *= 2.05; a *= 0.5; } return v; }

  float heightAt(vec2 p) {
    // Dunas: ruido suave más una onda lateral como la forma de un bajo
    float h = fbm(p * 0.07) * 4.0 - 1.2;
    h += sin(p.x * 0.22 + p.y * 0.05) * 0.6;
    // El bajo levanta el terreno en ondas que viajan hacia la cámara
    h += uBass * 1.6 * (0.5 + 0.5 * sin(p.y * 0.35 + uTime * 6.0)) * smoothstep(40.0, 0.0, abs(p.x));
    // Picos de los proyectos
    for (int i = 0; i < 4; i++) {
      vec2 d = p - uPeaks[i].xy;
      h += uPeaks[i].z * exp(-dot(d, d) / 22.0);
    }
    // Valle libre por donde vuela la cámara
    h -= 1.4 * exp(-p.x * p.x / 18.0);
    return h;
  }

  void main() {
    vec3 pos = position;
    // Coordenadas del mundo: x igual, z = -y local + desplazamiento de la malla
    vec2 p = vec2(pos.x, -pos.y + uOffset);
    pos.z = heightAt(p);
    vHeight = pos.z;
    vGrid = p;
    vec4 mv = modelViewMatrix * vec4(pos, 1.0);
    vDist = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`

const terrainFragment = /* glsl */ `
  uniform float uBass;
  varying float vHeight;
  varying float vDist;
  varying vec2 vGrid;

  void main() {
    // Rejilla de líneas finas con el ancho constante en pantalla
    vec2 cell = vGrid * vec2(1.0, 0.7);
    vec2 g = abs(fract(cell - 0.5) - 0.5) / fwidth(cell);
    float line = 1.0 - min(min(g.x, g.y), 1.0);
    float crest = smoothstep(2.0, 7.0, vHeight);
    float fog = exp(-vDist * 0.028);
    float bright = line * (0.35 + crest * 0.9 + uBass * 0.4) * fog;
    vec3 col = vec3(0.012) + vec3(bright);
    gl_FragColor = vec4(col, 1.0);
  }
`

const Terrain = () => {
  const geometry = useMemo(() => {
    return new PlaneGeometry(WIDTH, LENGTH, 180, 360)
  }, [])
  const material = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader: terrainVertex,
        fragmentShader: terrainFragment,
        uniforms: {
          uTime: { value: 0 },
          uBass: { value: 0 },
          uPeaks: { value: PEAKS.map(([x, z, h]) => new Vector3(x, z, h)) },
          uOffset: { value: OFFSET },
        },
      }),
    [],
  )
  useFrame((state) => {
    material.uniforms.uTime.value = state.clock.elapsedTime
    material.uniforms.uBass.value += (story.bass - material.uniforms.uBass.value) * 0.3
  })
  return <mesh geometry={geometry} material={material} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, OFFSET]} />
}

/** Textura de punto de luz suave. */
const useGlow = () =>
  useMemo(() => {
    const c = document.createElement('canvas')
    c.width = c.height = 128
    const ctx = c.getContext('2d')
    if (ctx) {
      const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
      g.addColorStop(0, 'rgba(255,255,255,1)')
      g.addColorStop(0.15, 'rgba(255,255,255,0.8)')
      g.addColorStop(0.4, 'rgba(255,255,255,0.15)')
      g.addColorStop(1, 'rgba(255,255,255,0)')
      ctx.fillStyle = g
      ctx.fillRect(0, 0, 128, 128)
    }
    const t = new CanvasTexture(c)
    t.colorSpace = SRGBColorSpace
    return t
  }, [])

/** Luz en la cima de cada pico: el proyecto. Late con el bajo y crece al acercarse. */
const Beacons = () => {
  const glow = useGlow()
  const refs = useRef<({ scale: { setScalar: (n: number) => void } } | null)[]>([])
  useFrame((state) => {
    const camZ = state.camera.position.z
    PEAKS.forEach(([, z], i) => {
      const s = refs.current[i]
      if (!s) return
      const near = Math.exp(-Math.pow((camZ - 14 - z) / 14, 2))
      s.scale.setScalar(1.6 + near * 2.2 + story.bass * 1.2 + Math.sin(state.clock.elapsedTime * 2 + i) * 0.15)
    })
  })
  return (
    <>
      {PEAKS.map(([x, z, h], i) => (
        <sprite
          key={i}
          ref={(el) => {
            refs.current[i] = el
          }}
          position={[x, h + 0.2, z]}
        >
          <spriteMaterial map={glow} transparent depthWrite={false} blending={AdditiveBlending} toneMapped={false} />
        </sprite>
      ))}
    </>
  )
}

/** Luna creciente en el cielo. */
const Moon = () => {
  const map = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = c.height = 256
    const ctx = c.getContext('2d')
    if (ctx) {
      ctx.fillStyle = '#f4f4f5'
      ctx.shadowColor = 'rgba(255,255,255,0.8)'
      ctx.shadowBlur = 18
      ctx.beginPath()
      ctx.arc(128, 128, 90, 0, Math.PI * 2)
      ctx.fill()
      ctx.globalCompositeOperation = 'destination-out'
      ctx.shadowBlur = 0
      ctx.beginPath()
      ctx.arc(92, 104, 92, 0, Math.PI * 2)
      ctx.fill()
    }
    const t = new CanvasTexture(c)
    t.colorSpace = SRGBColorSpace
    return t
  }, [])
  return (
    <mesh position={[4, 30, -170]} scale={[16, 16, 1]}>
      <planeGeometry />
      <meshBasicMaterial map={map} transparent depthWrite={false} fog={false} toneMapped={false} />
    </mesh>
  )
}

/** Polvo de luz flotando sobre el paisaje. */
const Dust = () => {
  const ref = useRef<Points>(null)
  const geometry = useMemo(() => {
    const n = 1400
    const pos = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 70
      pos[i * 3 + 1] = Math.random() * 16
      pos[i * 3 + 2] = 20 - Math.random() * 150
    }
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(pos, 3))
    return g
  }, [])
  useFrame((state) => {
    if (ref.current) ref.current.position.y = Math.sin(state.clock.elapsedTime / 4) * 0.4
  })
  return (
    <points ref={ref} geometry={geometry}>
      <pointsMaterial color="#ffffff" size={0.05} sizeAttenuation transparent opacity={0.55} depthWrite={false} />
    </points>
  )
}

/** La cámara vuela según el scroll y se mece con el mouse. */
const Flight = () => {
  useFrame((state, delta) => {
    const cam = state.camera
    const p = story.progress
    const z = CAMERA_Z[0] + (CAMERA_Z[1] - CAMERA_Z[0]) * p
    const k = 1 - Math.exp(-delta * 3)
    cam.position.z += (z - cam.position.z) * k
    cam.position.x += (state.pointer.x * 1.5 - cam.position.x) * k
    cam.position.y += (5.2 + state.pointer.y * 0.6 + Math.sin(p * Math.PI) * 1.5 - cam.position.y) * k
    cam.lookAt(cam.position.x * 0.4, 2.6, cam.position.z - 24)
  })
  return null
}

const SoundscapeScene = ({ onReady, lite = false }: { onReady?: () => void; lite?: boolean }) => (
  <Canvas
    dpr={lite ? [1, 1.25] : [1, 1.5]}
    camera={{ position: [0, 5.2, CAMERA_Z[0]], fov: 55, near: 0.1, far: 260 }}
    gl={{ antialias: true, powerPreference: 'high-performance' }}
    onCreated={({ gl, scene }) => {
      gl.setClearColor('#050505')
      scene.fog = new Fog(new Color('#050505'), 30, 150)
      requestAnimationFrame(() => onReady?.())
    }}
  >
    <Flight />
    <Moon />
    <Terrain />
    <Beacons />
    {!lite && <Dust />}
  </Canvas>
)

export default SoundscapeScene
