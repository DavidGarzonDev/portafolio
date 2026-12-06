import { BufferAttribute, BufferGeometry, IcosahedronGeometry, Vector3 } from 'three'
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

/**
 * Esfera de obsidiana hecha de placas: el dual de una icoesfera (12 pentágonos y el
 * resto hexágonos). Cada placa es un prisma con un poco de espacio entre placas
 * (por ahí se escapa la luz del núcleo) y una altura irregular, para que parezca
 * roca tallada y no un balón. Todas las placas van en una sola geometría; cada
 * vértice lleva el centro de su placa (aCenter) y un número aleatorio (aRand) para
 * que el shader las abra y las haga girar por separado.
 */
export const buildObsidianSphere = (radius: number, detail = 3, thickness = 0.16, gap = 0.9) => {
  const ico = mergeVertices(new IcosahedronGeometry(1, detail).deleteAttribute('normal').deleteAttribute('uv'))
  const pos = ico.getAttribute('position')
  const index = ico.getIndex()
  if (!index) throw new Error('icosphere sin índice')

  const verts: Vector3[] = []
  for (let i = 0; i < pos.count; i++) verts.push(new Vector3().fromBufferAttribute(pos, i).normalize())

  // Caras alrededor de cada vértice
  const around: number[][] = verts.map(() => [])
  const centroids: Vector3[] = []
  for (let f = 0; f < index.count / 3; f++) {
    const a = index.getX(f * 3)
    const b = index.getX(f * 3 + 1)
    const c = index.getX(f * 3 + 2)
    centroids.push(new Vector3().add(verts[a]).add(verts[b]).add(verts[c]).normalize())
    around[a].push(f)
    around[b].push(f)
    around[c].push(f)
  }

  let seed = 13
  const rand = () => {
    seed = (seed * 16807) % 2147483647
    return (seed - 1) / 2147483646
  }

  const positions: number[] = []
  const centers: number[] = []
  const rands: number[] = []
  const up = new Vector3(0, 1, 0)
  const side = new Vector3(1, 0, 0)

  verts.forEach((n, vi) => {
    const t1 = new Vector3().crossVectors(n, Math.abs(n.y) < 0.9 ? up : side).normalize()
    const t2 = new Vector3().crossVectors(n, t1)
    const ring = around[vi]
      .map((f) => centroids[f])
      .map((p) => ({ p, a: Math.atan2(p.dot(t2), p.dot(t1)) }))
      .sort((x, y) => x.a - y.a)
      .map(({ p }) => p.clone().lerp(n, 1 - gap).normalize())

    const r = rand()
    const outer = radius * (0.985 + r * 0.05)
    const inner = outer - thickness * (0.8 + r * 0.6)
    const top = ring.map((p) => p.clone().multiplyScalar(outer))
    const bottom = ring.map((p) => p.clone().multiplyScalar(inner))
    const cTop = n.clone().multiplyScalar(outer)
    const cBottom = n.clone().multiplyScalar(inner)

    const push = (...vs: Vector3[]) => {
      for (const v of vs) {
        positions.push(v.x, v.y, v.z)
        centers.push(cTop.x, cTop.y, cTop.z)
        rands.push(r)
      }
    }
    const k = ring.length
    for (let i = 0; i < k; i++) {
      const j = (i + 1) % k
      push(cTop, top[i], top[j]) // cara exterior
      push(cBottom, bottom[j], bottom[i]) // cara interior
      push(top[i], bottom[i], bottom[j]) // lados
      push(top[i], bottom[j], top[j])
    }
  })

  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3))
  g.setAttribute('aCenter', new BufferAttribute(new Float32Array(centers), 3))
  g.setAttribute('aRand', new BufferAttribute(new Float32Array(rands), 1))
  g.computeVertexNormals()
  return g
}
