import { useMemo, useRef } from 'react'
import { Canvas, useFrame, useLoader } from '@react-three/fiber'
import { Environment, Lightformer, MeshReflectorMaterial, useGLTF } from '@react-three/drei'
import { Bloom, EffectComposer, Noise, Vignette } from '@react-three/postprocessing'
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  Fog,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  SRGBColorSpace,
  Shape,
  ShapeGeometry,
  TextureLoader,
  Vector3,
  type Group,
  type Mesh,
  type Points,
} from 'three'
import { story } from './scrollStore'

/**
 * El recorrido de la esfera de obsidiana, guiado por el scroll (story.progress):
 *  inicio → se abre (las placas salen y aparece el núcleo de luz) → proyectos en
 *  placas hexagonales → adentro, frente al núcleo → se reconstruye.
 * Los tramos deben coincidir con los textos de la portada (Hero.tsx).
 */

const R = 2.2

/** Tramos del recorrido (0 a 1). */
const PHASES = {
  open: [0.12, 0.26] as const,
  projects: [0.28, 0.74] as const,
  inside: [0.75, 0.87] as const,
  close: [0.88, 0.97] as const,
}

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

/** Cuánto está abierta la esfera según el scroll. */
const openness = (p: number) => smooth(...PHASES.open, p) * (1 - smooth(...PHASES.close, p))

/* ── La esfera ─────────────────────────────── */

/** Modelos hechos en Blender: placas talladas con la luz del núcleo horneada. */
const MODEL = { glb: '/models/sphere_desktop.glb', baked: '/models/plates_desktop.webp', bakedLite: '/models/plates_mobile.webp' }

/**
 * Prepara la geometría del GLB para el shader: pasa los atributos cuantizados
 * (meshopt) a float, aplica la transformación del nodo y deja aCenter/aRand.
 * El exportador de glTF no rota los atributos propios a "Y arriba", así que se
 * prueba qué convención deja cada vértice más cerca del centro de su placa.
 */
const prepareGeometry = (mesh: Mesh) => {
  const src = mesh.geometry as BufferGeometry
  const g = new BufferGeometry()
  for (const name of ['position', 'normal', 'uv'] as const) {
    const a = src.getAttribute(name)
    if (!a) continue
    const out = new Float32Array(a.count * a.itemSize)
    for (let i = 0; i < a.count; i++) {
      out[i * a.itemSize] = a.getX(i)
      if (a.itemSize > 1) out[i * a.itemSize + 1] = a.getY(i)
      if (a.itemSize > 2) out[i * a.itemSize + 2] = a.getZ(i)
    }
    g.setAttribute(name, new BufferAttribute(out, a.itemSize))
  }
  if (src.index) g.setIndex(Array.from(src.index.array as ArrayLike<number>))
  mesh.updateWorldMatrix(true, false)
  g.applyMatrix4(mesh.matrixWorld)

  const c = src.getAttribute('_center') ?? src.getAttribute('_CENTER')
  const r = src.getAttribute('_rand') ?? src.getAttribute('_RAND')
  const pos = g.getAttribute('position')
  const centers = new Float32Array(pos.count * 3)
  let errRaw = 0
  let errYup = 0
  for (let i = 0; i < Math.min(pos.count, 400); i++) {
    const px = pos.getX(i)
    const py = pos.getY(i)
    const pz = pos.getZ(i)
    errRaw += Math.hypot(px - c.getX(i), py - c.getY(i), pz - c.getZ(i))
    errYup += Math.hypot(px - c.getX(i), py - c.getZ(i), pz + c.getY(i))
  }
  const yup = errYup < errRaw
  for (let i = 0; i < pos.count; i++) {
    centers[i * 3] = c.getX(i)
    centers[i * 3 + 1] = yup ? c.getZ(i) : c.getY(i)
    centers[i * 3 + 2] = yup ? -c.getY(i) : c.getZ(i)
  }
  g.setAttribute('aCenter', new BufferAttribute(centers, 3))
  const rands = new Float32Array(pos.count)
  for (let i = 0; i < pos.count; i++) rands[i] = r.getX(i)
  g.setAttribute('aRand', new BufferAttribute(rands, 1))
  g.computeBoundingSphere()
  return g
}

/** Inyecta la apertura de la esfera en cualquier material de three. */
const openShader = (uniforms: { uOpen: { value: number }; uTime: { value: number } }) =>
  (shader: { uniforms: Record<string, unknown>; vertexShader: string }) => {
    shader.uniforms.uOpen = uniforms.uOpen
    shader.uniforms.uTime = uniforms.uTime
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute vec3 aCenter;
        attribute float aRand;
        uniform float uOpen;
        uniform float uTime;
        vec3 rot(vec3 v, vec3 axis, float a) {
          return v * cos(a) + cross(axis, v) * sin(a) + axis * dot(axis, v) * (1.0 - cos(a));
        }
        vec3 plateAxis() { return normalize(cross(normalize(aCenter), vec3(0.31, 0.95, 0.12)) + 0.0001); }
        float plateAmt() { return uOpen * (0.55 + aRand * 1.6); }
        float plateAng() { return plateAmt() * (aRand - 0.5) * 3.0 + uOpen * sin(uTime * 0.6 + aRand * 20.0) * 0.25; }`,
      )
      .replace(
        '#include <beginnormal_vertex>',
        `#include <beginnormal_vertex>
        objectNormal = rot(objectNormal, plateAxis(), plateAng());`,
      )
      .replace(
        '#include <begin_vertex>',
        `vec3 transformed = rot(position - aCenter, plateAxis(), plateAng()) + aCenter;
        transformed += normalize(aCenter) * plateAmt() * 2.4;
        transformed += vec3(sin(uTime * 0.5 + aRand * 31.0), cos(uTime * 0.4 + aRand * 17.0), 0.0) * 0.12 * uOpen;`,
      )
  }

/** Cuánto se ve la luz horneada (la roca y los cantos). */
const GLOW = 2.4

const Sphere = ({ lite }: { lite: boolean }) => {
  const gltf = useGLTF(MODEL.glb, false, true)
  const baked = useLoader(TextureLoader, lite ? MODEL.bakedLite : MODEL.baked)
  const geometry = useMemo(() => {
    let found: Mesh | null = null
    gltf.scene.traverse((o) => {
      if (!found && (o as Mesh).isMesh) found = o as Mesh
    })
    if (!found) throw new Error('El GLB no tiene malla')
    return prepareGeometry(found)
  }, [gltf])
  const uniforms = useMemo(() => ({ uOpen: { value: 0 }, uTime: { value: 0 } }), [])
  const material = useMemo(() => {
    baked.colorSpace = SRGBColorSpace
    baked.flipY = false
    // Celular: solo la luz horneada (barato). Computador: además reflejos de obsidiana.
    const m = lite
      ? new MeshBasicMaterial({ map: baked, color: new Color(GLOW, GLOW, GLOW) })
      : new MeshPhysicalMaterial({
          color: '#0a0a0b',
          emissive: '#ffffff',
          emissiveMap: baked,
          emissiveIntensity: GLOW,
          roughness: 0.34,
          metalness: 0.25,
          clearcoat: 0.6,
          clearcoatRoughness: 0.18,
          envMapIntensity: 1.6,
          flatShading: true,
        })
    m.onBeforeCompile = openShader(uniforms)
    return m
  }, [baked, lite, uniforms])

  const group = useRef<Group>(null)
  useFrame((state, delta) => {
    const p = story.progress
    uniforms.uTime.value = state.clock.elapsedTime
    uniforms.uOpen.value += (openness(p) - uniforms.uOpen.value) * (1 - Math.exp(-delta * 4))
    // Abierta, la cara interior iluminada se apaga para que las placas se lean negras
    const glow = 1 - uniforms.uOpen.value * 0.75
    if (material instanceof MeshPhysicalMaterial) material.emissiveIntensity = GLOW * glow
    else material.color.setScalar(GLOW * glow)
    const g = group.current
    if (g) {
      const spin = 0.06 + smooth(...PHASES.inside, p) * 0.25
      g.rotation.y += delta * spin
      g.rotation.x += (state.pointer.y * -0.15 - g.rotation.x) * (1 - Math.exp(-delta * 2))
      g.rotation.z += (state.pointer.x * -0.08 - g.rotation.z) * (1 - Math.exp(-delta * 2))
    }
  })

  return (
    <group ref={group}>
      <mesh geometry={geometry} material={material} />
    </group>
  )
}

/** Núcleo de luz: se ve por las juntas cuando la esfera está cerrada y estalla al abrirse. */
const Core = () => {
  const ref = useRef<Mesh>(null)
  useFrame((state) => {
    const m = ref.current
    if (!m) return
    const p = story.progress
    const o = openness(p)
    const beat = story.bass
    // Cerrada: justo bajo la cara exterior de las placas, así brillan todas las juntas
    const s = 0.975 + (0.2 - 0.975) * o + beat * 0.02 + Math.sin(state.clock.elapsedTime * 1.4) * 0.01
    m.scale.setScalar(R * s)
    const mat = m.material as MeshBasicMaterial
    mat.color.setScalar(1.05 + o * 1.8 + beat * 1.2 + smooth(...PHASES.inside, p) * 1.2)
  })
  return (
    <mesh ref={ref}>
      <icosahedronGeometry args={[1, 2]} />
      <meshBasicMaterial color={new Color(2, 2, 2)} toneMapped={false} />
    </mesh>
  )
}

/** Rayos volumétricos detrás de la esfera (textura generada con Codex): el contraluz de la foto. */
const GodRays = () => {
  const map = useLoader(TextureLoader, '/models/rays.webp')
  const refs = useRef<(Mesh | null)[]>([])
  useFrame((state, delta) => {
    const p = story.progress
    const strength = (1.25 + openness(p) * 0.4 + story.bass * 0.5) * (1 - smooth(...PHASES.inside, p) * 0.5)
    refs.current.forEach((m, i) => {
      if (!m) return
      m.rotation.z += delta * (i ? -0.012 : 0.02)
      const mat = m.material as MeshBasicMaterial
      mat.opacity = strength * (i ? 0.55 : 1) * (0.92 + Math.sin(state.clock.elapsedTime * 0.7 + i) * 0.08)
    })
  })
  return (
    <>
      {[14, 20].map((s, i) => (
        <mesh
          key={s}
          ref={(el) => {
            refs.current[i] = el
          }}
          position={[0, 0.1, -2.6 - i * 0.4]}
          scale={s}
          rotation-z={i * 0.7}
        >
          <planeGeometry />
          <meshBasicMaterial map={map} transparent depthWrite={false} blending={AdditiveBlending} toneMapped={false} fog={false} />
        </mesh>
      ))}
    </>
  )
}

/** Humo a ras del piso y alrededor de la esfera (textura generada con Codex), que deriva despacio. */
const Smoke = ({ lite }: { lite: boolean }) => {
  const map = useLoader(TextureLoader, '/models/smoke.webp')
  const layers = useMemo(
    () =>
      (lite
        ? [
            { x: -2, y: -R + 0.3, z: 1.2, s: 9, o: 0.45, v: 0.06 },
            { x: 2.5, y: -R + 0.6, z: -1.5, s: 11, o: 0.35, v: -0.05 },
          ]
        : [
            { x: -3, y: -R + 0.25, z: 1.6, s: 10, o: 0.5, v: 0.07 },
            { x: 3, y: -R + 0.55, z: -1.2, s: 12, o: 0.4, v: -0.05 },
            { x: -5.5, y: 0.8, z: -2.2, s: 12, o: 0.28, v: 0.04 },
            { x: 5, y: 1.4, z: -2.4, s: 11, o: 0.24, v: -0.035 },
          ]),
    [lite],
  )
  const refs = useRef<(Mesh | null)[]>([])
  useFrame((state) => {
    const t = state.clock.elapsedTime
    layers.forEach((l, i) => {
      const m = refs.current[i]
      if (!m) return
      m.position.x = l.x + Math.sin(t * l.v + i) * 1.2
      const mat = m.material as MeshBasicMaterial
      mat.opacity = l.o * (0.85 + Math.sin(t * 0.3 + i * 2) * 0.15) * (1 - smooth(...PHASES.inside, story.progress) * 0.7)
    })
  })
  return (
    <>
      {layers.map((l, i) => (
        <mesh
          key={i}
          ref={(el) => {
            refs.current[i] = el
          }}
          position={[l.x, l.y, l.z]}
          scale={[l.s, l.s * 0.667, 1]}
        >
          <planeGeometry />
          <meshBasicMaterial map={map} transparent depthWrite={false} blending={AdditiveBlending} toneMapped={false} fog={false} />
        </mesh>
      ))}
    </>
  )
}

/** Polvo y niebla flotando. */
const Dust = ({ count }: { count: number }) => {
  const ref = useRef<Points>(null)
  const geometry = useMemo(() => {
    const pos = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 16
      pos[i * 3 + 1] = (Math.random() - 0.3) * 8
      pos[i * 3 + 2] = (Math.random() - 0.5) * 14
    }
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(pos, 3))
    return g
  }, [count])
  useFrame((_, delta) => {
    if (ref.current) ref.current.rotation.y += delta * 0.015
  })
  return (
    <points ref={ref} geometry={geometry}>
      <pointsMaterial color="#ffffff" size={0.025} sizeAttenuation transparent opacity={0.6} depthWrite={false} />
    </points>
  )
}

/* ── Proyectos en placas hexagonales ─────────────────────────────── */

const hexGeometry = (r: number) => {
  const shape = new Shape()
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6
    const x = Math.cos(a) * r
    const y = Math.sin(a) * r
    if (i === 0) shape.moveTo(x, y)
    else shape.lineTo(x, y)
  }
  shape.closePath()
  const g = new ShapeGeometry(shape)
  // La imagen (16:9) cubre el hexágono, recortada a los lados
  const uv = g.getAttribute('uv')
  const p = g.getAttribute('position')
  for (let i = 0; i < p.count; i++) {
    uv.setXY(i, 0.5 + (p.getX(i) / (2 * r)) * 0.62, 0.5 + (p.getY(i) / (2 * r)) * 0.62 * (16 / 9))
  }
  return g
}

const ProjectPlates = ({ images, slots, wide }: { images: string[]; slots: [number, number][]; wide: boolean }) => {
  const textures = useLoader(TextureLoader, images)
  useMemo(() => textures.forEach((t) => (t.colorSpace = SRGBColorSpace)), [textures])
  const geometry = useMemo(() => hexGeometry(1.25), [])
  const refs = useRef<(Group | null)[]>([])
  const tmp = useMemo(() => new Vector3(), [])

  useFrame((state) => {
    const p = story.progress
    slots.forEach(([a, b], i) => {
      const g = refs.current[i]
      if (!g) return
      const mid = (a + b) / 2
      const half = (b - a) / 2
      const d = (p - mid) / half // -1 entra, 0 al frente, 1 sale
      const vis = Math.max(0, 1 - Math.pow(Math.abs(d), 4))
      g.visible = vis > 0.01
      // Sale del núcleo, se planta frente a la cámara y se va girando
      const k = Math.min(1, Math.max(0, (d + 1) / 0.7))
      if (wide) tmp.set(-0.4, 0.1, 3.7)
      else tmp.set(0, 1.25, 3.4)
      tmp.lerp(new Vector3(0, 0, 0), 1 - k)
      if (d > 0) tmp.add(new Vector3(d * 2.2, d * 1.2, d * 1.2))
      g.position.copy(tmp)
      g.rotation.set(state.pointer.y * 0.08, 0.2 + state.pointer.x * 0.12 + d * 0.6, d * 0.4)
      g.scale.setScalar((0.2 + k * 0.8) * (wide ? 0.62 : 0.5))
      g.children.forEach((c) => {
        const m = (c as Mesh).material as MeshBasicMaterial
        m.opacity = vis
      })
    })
  })

  return (
    <>
      {textures.map((t, i) => (
        <group
          key={i}
          ref={(el) => {
            refs.current[i] = el
          }}
          visible={false}
        >
          <mesh geometry={geometry} scale={1.06} position={[0, 0, -0.01]}>
            <meshBasicMaterial color={new Color(1.25, 1.25, 1.25)} toneMapped={false} transparent side={DoubleSide} />
          </mesh>
          <mesh geometry={geometry}>
            <meshBasicMaterial map={t} transparent side={DoubleSide} />
          </mesh>
        </group>
      ))}
    </>
  )
}

/* ── Cámara ─────────────────────────────── */

const KEYS: { p: number; pos: [number, number, number]; look: [number, number, number] }[] = [
  { p: 0, pos: [0, 0.2, 11.5], look: [0, 0.35, 0] },
  { p: 0.26, pos: [0.4, 0.6, 8.6], look: [0, 0, 0] },
  { p: 0.74, pos: [-0.4, 0.4, 8.2], look: [0, 0, 0] },
  { p: 0.81, pos: [0, 0.1, 1.4], look: [0, 0, -1] },
  { p: 0.88, pos: [0, 0.2, 2.2], look: [0, 0, 0] },
  { p: 1, pos: [0, 0.2, 11.5], look: [0, 0.35, 0] },
]

const Rig = ({ offsetX, lite }: { offsetX: number; lite: boolean }) => {
  const zMul = lite ? 1.45 : 1
  const lookY = lite ? -1.6 : 0
  const look = useMemo(() => new Vector3(), [])
  const target = useMemo(() => new Vector3(), [])
  useFrame((state, delta) => {
    const p = story.progress
    let i = 0
    while (i < KEYS.length - 2 && p > KEYS[i + 1].p) i++
    const a = KEYS[i]
    const b = KEYS[i + 1]
    const t = smooth(a.p, b.p, p)
    target.set(
      a.pos[0] + (b.pos[0] - a.pos[0]) * t + offsetX * -1 + state.pointer.x * 0.35,
      a.pos[1] + (b.pos[1] - a.pos[1]) * t + state.pointer.y * 0.2,
      (a.pos[2] + (b.pos[2] - a.pos[2]) * t) * (a.pos[2] > 3 && b.pos[2] > 3 ? zMul : 1),
    )
    const k = 1 - Math.exp(-delta * 3)
    state.camera.position.lerp(target, k)
    look.set(a.look[0] + (b.look[0] - a.look[0]) * t - offsetX, a.look[1] + (b.look[1] - a.look[1]) * t + lookY, a.look[2] + (b.look[2] - a.look[2]) * t)
    state.camera.lookAt(look)
  })
  return null
}

/* ── Escena ─────────────────────────────── */

interface ObsidianSceneProps {
  onReady?: () => void
  /** Pantallas angostas: menos placas, sin reflejos ni posprocesado pesado. */
  lite?: boolean
  /** Desplaza la vista para que la esfera quede a la derecha y el texto respire. */
  offsetX?: number
  projectImages: string[]
  projectSlots: [number, number][]
}

const ObsidianScene = ({ onReady, lite = false, offsetX = 0, projectImages, projectSlots }: ObsidianSceneProps) => (
  <Canvas
    dpr={lite ? 1 : [1, 1.5]}
    camera={{ position: [0, 0.3, 8.6], fov: 38, near: 0.1, far: 60 }}
    gl={{ antialias: lite, powerPreference: 'high-performance', stencil: false }}
    onCreated={({ gl, scene }) => {
      gl.setClearColor('#040404')
      scene.fog = new Fog(new Color('#040404'), 9, 24)
      requestAnimationFrame(() => onReady?.())
    }}
  >
    <Rig offsetX={offsetX} lite={lite} />
    <GodRays />
    <Smoke lite={lite} />
    <Core />
    <Sphere lite={lite} />
    <ProjectPlates images={projectImages} slots={projectSlots} wide={!lite} />
    {!lite && <Dust count={700} />}

    {/* Piso de espejo */}
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -R - 0.02, 0]}>
      <planeGeometry args={[60, 60]} />
      {lite ? (
        <meshBasicMaterial color="#060606" />
      ) : (
        <MeshReflectorMaterial
          blur={[300, 80]}
          resolution={256}
          mixBlur={1}
          mixStrength={5}
          roughness={0.85}
          depthScale={1}
          minDepthThreshold={0.4}
          maxDepthThreshold={1.4}
          color="#030303"
          metalness={0.7}
          mirror={0.85}
        />
      )}
    </mesh>

    {!lite && <Environment resolution={128} frames={1}>
      <Lightformer form="rect" intensity={3} position={[0, 6, -2]} rotation-x={Math.PI / 2} scale={[10, 2, 1]} />
      <Lightformer form="rect" intensity={2} position={[-6, 1, 2]} rotation-y={Math.PI / 2} scale={[6, 0.4, 1]} />
      <Lightformer form="rect" intensity={1.4} position={[6, -1, 3]} rotation-y={-Math.PI / 2} scale={[6, 0.3, 1]} />
      <Lightformer form="ring" intensity={0.8} position={[0, 0, 8]} scale={4} />
      <Lightformer form="circle" intensity={6} position={[0, 0.5, -7]} scale={9} />
    </Environment>}

    {!lite && (
      <EffectComposer multisampling={0}>
        <Bloom intensity={1.1} luminanceThreshold={0.82} luminanceSmoothing={0.2} mipmapBlur />
        <Noise opacity={0.05} />
        <Vignette eskil={false} offset={0.25} darkness={0.85} />
      </EffectComposer>
    )}
  </Canvas>
)

export default ObsidianScene
