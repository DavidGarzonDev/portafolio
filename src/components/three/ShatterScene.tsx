import { useMemo, useRef } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { Environment, Lightformer } from '@react-three/drei'
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  ExtrudeGeometry,
  MeshPhysicalMaterial,
  SRGBColorSpace,
  Shape,
  Vector3,
  type Group,
  type Mesh,
  type Points,
} from 'three'
import { story } from './scrollStore'

/**
 * La portada en 3D, guiada por el scroll (como una película en tres capítulos):
 *  0.00–0.33  el cristal entero: se arma al cargar.
 *  0.33–0.66  se rompe: los fragmentos salen disparados y estalla una X de luz.
 *  0.66–1.00  se reconstruye: los fragmentos vuelven y la cámara se acerca.
 * Los fragmentos son una lámina partida (rejilla con puntos desplazados, cada celda
 * en dos triángulos extruidos). El vidrio refracta un halo y una X de luz opacos
 * que están detrás. El mouse inclina todo el conjunto.
 */

/** Radio del cristal y grosor del vidrio. */
const R = 1.9
const DEPTH = 0.32
/** Puntas del borde exterior y de la corona de grietas. */
const SPOKES = 9

const rng = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647
  return (seed - 1) / 2147483646
}

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

interface Shard {
  geometry: ExtrudeGeometry
  home: Vector3
  away: Vector3
  spin: Vector3
  delay: number
}

/**
 * Cristal roto como un parabrisas: grietas que salen del centro hacia un borde
 * irregular. Un anillo interior y uno exterior con puntos desplazados; el centro
 * forma triángulos con el anillo interior y entre anillos se cortan cuadriláteros
 * en dos triángulos.
 */
const buildShards = (): Shard[] => {
  const rand = rng(11)
  const ring = (radius: number, jitter: number, offset: number) =>
    Array.from({ length: SPOKES }, (_, i) => {
      const a = ((i + offset) / SPOKES) * Math.PI * 2 + (rand() - 0.5) * 0.35
      const r = radius * (1 - jitter / 2 + rand() * jitter)
      return [Math.cos(a) * r, Math.sin(a) * r * 1.22] as [number, number]
    })
  const center: [number, number] = [0.08, -0.12]
  const inner = ring(R * 0.42, 0.45, 0.15)
  const outer = ring(R, 0.35, 0)

  const tris: [number, number][][] = []
  for (let i = 0; i < SPOKES; i++) {
    const j = (i + 1) % SPOKES
    tris.push([center, inner[i], inner[j]])
    tris.push([inner[i], outer[i], outer[j]])
    tris.push([inner[i], outer[j], inner[j]])
  }

  return tris.map((tri) => {
    const cx = (tri[0][0] + tri[1][0] + tri[2][0]) / 3
    const cy = (tri[0][1] + tri[1][1] + tri[2][1]) / 3
    const shape = new Shape()
    shape.moveTo(tri[0][0] - cx, tri[0][1] - cy)
    shape.lineTo(tri[1][0] - cx, tri[1][1] - cy)
    shape.lineTo(tri[2][0] - cx, tri[2][1] - cy)
    shape.closePath()
    const geometry = new ExtrudeGeometry(shape, {
      depth: DEPTH,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.028,
      bevelSegments: 2,
    })
    geometry.translate(0, 0, -DEPTH / 2)
    const dir = new Vector3(cx, cy, 0).normalize()
    const dist = 2 + rand() * 3
    return {
      geometry,
      home: new Vector3(cx, cy, 0),
      away: new Vector3(cx + dir.x * dist, cy + dir.y * dist, -1 + rand() * 5),
      spin: new Vector3((rand() - 0.5) * 4, (rand() - 0.5) * 4, (rand() - 0.5) * 3),
      delay: rand() * 0.3,
    }
  })
}

/** Fondo opaco que el vidrio refracta: negro con un halo radial y una X de luz. */
const useBacklightTexture = () =>
  useMemo(() => {
    const s = 1024
    const c = document.createElement('canvas')
    c.width = c.height = s
    const ctx = c.getContext('2d')
    if (ctx) {
      ctx.fillStyle = '#0a0a0a'
      ctx.fillRect(0, 0, s, s)
      const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2)
      g.addColorStop(0, 'rgba(255,255,255,0.55)')
      g.addColorStop(0.18, 'rgba(255,255,255,0.12)')
      g.addColorStop(0.45, 'rgba(255,255,255,0.02)')
      g.addColorStop(1, 'rgba(255,255,255,0)')
      ctx.fillStyle = g
      ctx.fillRect(0, 0, s, s)
      ctx.lineWidth = 2
      for (const a of [0.62, -0.62]) {
        ctx.save()
        ctx.translate(s / 2, s / 2)
        ctx.rotate(a)
        const lg = ctx.createLinearGradient(-s * 0.42, 0, s * 0.42, 0)
        lg.addColorStop(0, 'rgba(255,255,255,0)')
        lg.addColorStop(0.5, 'rgba(255,255,255,0.95)')
        lg.addColorStop(1, 'rgba(255,255,255,0)')
        ctx.strokeStyle = lg
        ctx.beginPath()
        ctx.moveTo(-s * 0.42, 0)
        ctx.lineTo(s * 0.42, 0)
        ctx.stroke()
        ctx.restore()
      }
    }
    const t = new CanvasTexture(c)
    t.colorSpace = SRGBColorSpace
    return t
  }, [])

const Backlight = () => {
  const map = useBacklightTexture()
  return (
    <mesh position={[0, 0, -4]} scale={[24, 24, 1]}>
      <planeGeometry />
      <meshBasicMaterial map={map} toneMapped={false} />
    </mesh>
  )
}

/** Estallido en X: polvo de luz a lo largo de dos brazos cruzados, como una galaxia que choca. */
const XBurst = () => {
  const ref = useRef<Points>(null)
  const geometry = useMemo(() => {
    const rand = rng(21)
    const n = 2600
    const pos = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) {
      const arm = i % 2 ? 0.62 : -0.62
      const t = (rand() - 0.5) * 2
      const along = Math.sign(t) * Math.pow(Math.abs(t), 0.7) * 6.5
      const spread = (rand() - 0.5) * (0.25 + Math.abs(along) * 0.18)
      pos[i * 3] = Math.cos(arm) * along - Math.sin(arm) * spread
      pos[i * 3 + 1] = Math.sin(arm) * along + Math.cos(arm) * spread
      pos[i * 3 + 2] = (rand() - 0.5) * 1.6
    }
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(pos, 3))
    return g
  }, [])

  useFrame((_, delta) => {
    const p = ref.current
    if (!p) return
    const burst = smooth(0.3, 0.5, story.progress) * (1 - smooth(0.72, 0.95, story.progress))
    p.rotation.z += delta * 0.03
    const s = 0.55 + burst * 0.7
    p.scale.setScalar(s)
    const m = p.material as { opacity: number }
    m.opacity = 0.18 + burst * 0.7
  })

  return (
    <points ref={ref} geometry={geometry} position={[0, 0, -1.5]}>
      <pointsMaterial color="#ffffff" size={0.035} sizeAttenuation transparent opacity={0.2} depthWrite={false} blending={AdditiveBlending} />
    </points>
  )
}

const easeOut = (t: number) => 1 - Math.pow(1 - t, 3)

const Crystal = () => {
  const shards = useMemo(buildShards, [])
  const material = useMemo(
    () =>
      new MeshPhysicalMaterial({
        color: '#f4f4f5',
        roughness: 0.02,
        transmission: 1,
        thickness: 1.1,
        ior: 1.5,
        clearcoat: 1,
        clearcoatRoughness: 0.04,
        attenuationColor: '#e4e4e7',
        attenuationDistance: 4,
        envMapIntensity: 2,
        specularIntensity: 1,
      }),
    [],
  )
  const group = useRef<Group>(null)
  const meshes = useRef<(Mesh | null)[]>([])
  const burst = useRef(1)
  const start = useRef<number | null>(null)

  useFrame((state, delta) => {
    const now = state.clock.elapsedTime
    if (start.current === null) start.current = now
    const p = story.progress
    const intro = Math.max(0, 1 - (now - start.current) / 2.4)
    const shatter = smooth(0.3, 0.5, p) * (1 - smooth(0.68, 0.92, p))
    const target = Math.max(intro, shatter)
    burst.current += (target - burst.current) * (1 - Math.exp(-delta * 4))

    const g = group.current
    if (g) {
      const k = 1 - Math.exp(-delta * 2.5)
      g.rotation.y += (state.pointer.x * 0.3 + p * Math.PI * 0.9 - 0.3 - g.rotation.y) * k
      g.rotation.x += (-state.pointer.y * 0.18 + Math.sin(p * Math.PI) * 0.25 - g.rotation.x) * k
      g.rotation.z = Math.sin(now * 0.25) * 0.04
    }

    // La cámara se acerca en el último capítulo
    const cam = state.camera
    const z = 10 - smooth(0.66, 1, p) * 2.6
    cam.position.z += (z - cam.position.z) * (1 - Math.exp(-delta * 3))

    shards.forEach((s, i) => {
      const m = meshes.current[i]
      if (!m) return
      const b = burst.current
      const k = easeOut(Math.min(1, Math.max(0, (b - s.delay * b) / (1 - s.delay * 0.5))))
      m.position.lerpVectors(s.home, s.away, k)
      m.rotation.set(s.spin.x * k, s.spin.y * k, s.spin.z * k)
    })
  })

  return (
    <group ref={group}>
      {shards.map((s, i) => (
        <mesh
          key={i}
          ref={(el) => {
            meshes.current[i] = el
          }}
          geometry={s.geometry}
          material={material}
          position={s.away}
        />
      ))}
    </group>
  )
}

interface ShatterSceneProps {
  onReady?: () => void
  /** Desplaza el cristal a la derecha en pantallas anchas. */
  offsetX?: number
}

const ShatterScene = ({ onReady, offsetX = 2.4 }: ShatterSceneProps) => (
  <Canvas
    dpr={[1, 1.5]}
    camera={{ position: [0, 0, 10], fov: 35 }}
    gl={{ antialias: true, alpha: false, powerPreference: 'high-performance' }}
    onCreated={({ gl }) => {
      gl.setClearColor('#0a0a0a')
      requestAnimationFrame(() => onReady?.())
    }}
  >
    <group position={[offsetX, 0, 0]}>
      <Backlight />
      <XBurst />
      <Crystal />
    </group>
    <Environment resolution={256} frames={1}>
      <Lightformer form="rect" intensity={2.5} position={[0, 5, -5]} scale={[12, 1.2, 1]} />
      <Lightformer form="rect" intensity={2} position={[-5, 1, 2]} rotation-y={Math.PI / 2} scale={[8, 0.5, 1]} />
      <Lightformer form="rect" intensity={1.2} position={[5, -1, 2]} rotation-y={-Math.PI / 2} scale={[8, 0.3, 1]} />
    </Environment>
  </Canvas>
)

export default ShatterScene
