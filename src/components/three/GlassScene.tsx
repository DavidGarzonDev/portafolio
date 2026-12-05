import { useMemo, useRef } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { Environment, Float, Lightformer, MeshTransmissionMaterial, RoundedBox } from '@react-three/drei'
import { CanvasTexture, SRGBColorSpace, type Group } from 'three'

/**
 * Escena 3D de la portada: bloques de vidrio grueso que refractan barras de luz
 * blanca detrás de ellos. Las luces de estudio se generan en el navegador
 * (Lightformer), sin descargar mapas de entorno. El conjunto gira hacia el mouse
 * y se abre un poco al bajar con el scroll.
 */

interface Slab {
  position: [number, number, number]
  rotation: [number, number, number]
  size: [number, number, number]
  speed: number
}

const SLABS: Slab[] = [
  { position: [0.6, 0.9, 0], rotation: [0.35, -0.55, 0.62], size: [2.6, 1.5, 0.22], speed: 1.1 },
  { position: [1.7, -0.35, -0.8], rotation: [-0.2, 0.4, -0.35], size: [2.1, 2.1, 0.2], speed: 0.9 },
  { position: [-0.3, -1.25, 0.6], rotation: [0.6, 0.25, 0.9], size: [2.4, 0.8, 0.2], speed: 1.3 },
  { position: [2.4, 1.55, -1.6], rotation: [0.1, -0.7, 0.2], size: [1.4, 1.4, 0.18], speed: 0.8 },
  { position: [-0.9, 0.35, -1.3], rotation: [-0.5, 0.6, 0.3], size: [1.1, 2.2, 0.18], speed: 1 },
]

const GlassSlab = ({ slab }: { slab: Slab }) => (
  <Float speed={slab.speed} rotationIntensity={0.35} floatIntensity={0.6}>
    <RoundedBox args={slab.size} radius={0.06} smoothness={4} position={slab.position} rotation={slab.rotation}>
      <MeshTransmissionMaterial
        backside
        samples={6}
        resolution={512}
        thickness={0.6}
        roughness={0.06}
        ior={1.45}
        chromaticAberration={0.02}
        anisotropy={0.2}
        distortion={0.08}
        distortionScale={0.4}
        temporalDistortion={0.05}
        color="#ffffff"
        attenuationColor="#d4d4d8"
        attenuationDistance={2.5}
      />
    </RoundedBox>
  </Float>
)

/** Textura de degradado radial: un halo de luz suave que el vidrio refracta. */
const useGlowTexture = () =>
  useMemo(() => {
    const c = document.createElement('canvas')
    c.width = c.height = 256
    const ctx = c.getContext('2d')
    if (ctx) {
      const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128)
      g.addColorStop(0, 'rgba(255,255,255,0.55)')
      g.addColorStop(0.35, 'rgba(255,255,255,0.18)')
      g.addColorStop(1, 'rgba(255,255,255,0)')
      ctx.fillStyle = g
      ctx.fillRect(0, 0, 256, 256)
    }
    const tex = new CanvasTexture(c)
    tex.colorSpace = SRGBColorSpace
    return tex
  }, [])

/** Lo que el vidrio refracta: un halo suave y barras finas de luz, solo detrás de los bloques. */
const Backlight = () => {
  const glow = useGlowTexture()
  return (
    <group position={[0.6, 0.1, -3.4]}>
      <mesh scale={[7, 7, 1]}>
        <planeGeometry />
        <meshBasicMaterial map={glow} transparent depthWrite={false} toneMapped={false} />
      </mesh>
      <group rotation={[0, 0, -0.5]}>
        {[-1.3, -0.35, 0.55, 1.4].map((y, i) => (
          <mesh key={y} position={[0, y, 0.01]}>
            <planeGeometry args={[4.2, i % 2 ? 0.025 : 0.06]} />
            <meshBasicMaterial color="#ffffff" transparent opacity={i % 2 ? 0.55 : 0.85} toneMapped={false} />
          </mesh>
        ))}
      </group>
    </group>
  )
}

const Rig = () => {
  const group = useRef<Group>(null)
  useFrame((state, delta) => {
    const g = group.current
    if (!g) return
    const scroll = Math.min(window.scrollY / window.innerHeight, 1)
    const targetY = state.pointer.x * 0.35 + scroll * 0.6
    const targetX = -state.pointer.y * 0.2 + scroll * 0.25
    const k = 1 - Math.exp(-delta * 3)
    g.rotation.y += (targetY - g.rotation.y) * k
    g.rotation.x += (targetX - g.rotation.x) * k
    g.position.y += (scroll * 0.8 - g.position.y) * k
  })
  return (
    <group ref={group}>
      {SLABS.map((s, i) => (
        <GlassSlab key={i} slab={s} />
      ))}
    </group>
  )
}

interface GlassSceneProps {
  /** Se llama cuando la escena dibujó su primer cuadro. */
  onReady?: () => void
  /** Desplaza el grupo a la derecha en pantallas anchas para dejar el texto libre. */
  offsetX?: number
}

const GlassScene = ({ onReady, offsetX = 2.2 }: GlassSceneProps) => (
  <Canvas
    dpr={[1, 1.5]}
    camera={{ position: [0, 0, 9.5], fov: 35 }}
    gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
    onCreated={() => requestAnimationFrame(() => onReady?.())}
  >
    <group position={[offsetX, 0, 0]}>
      <Backlight />
      <Rig />
    </group>
    <Environment resolution={256} frames={1}>
      <Lightformer form="rect" intensity={3} position={[0, 5, -5]} scale={[12, 1.2, 1]} />
      <Lightformer form="rect" intensity={2} position={[-5, 1, 2]} rotation-y={Math.PI / 2} scale={[8, 0.6, 1]} />
      <Lightformer form="rect" intensity={1.5} position={[5, -1, 2]} rotation-y={-Math.PI / 2} scale={[8, 0.4, 1]} />
      <Lightformer form="ring" intensity={1.2} position={[0, 0, 6]} scale={3} />
    </Environment>
  </Canvas>
)

export default GlassScene
