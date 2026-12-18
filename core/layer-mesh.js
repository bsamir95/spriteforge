import { bitmap, inside } from './raster.js'
import { skeletonPixel, skeletonToLocal, skeletonToWorld } from './skeleton.js'

const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
const tris = [[0, 1, 4], [0, 4, 3], [1, 2, 5], [1, 5, 4], [3, 4, 7], [3, 7, 6], [4, 5, 8], [4, 8, 7]]

const mirroredTris = tris.map((tri) => tri.map((i) => i + 2 - 2 * (i % 3)))

export function layerMeshGeometry(width, height, { x, y, bone, mesh }) {
  const { primaryRest, secondaryRest, secondaryPose, weights } = mesh
  // Pixel centers are integer coordinates. Extend the grid half a pixel beyond
  // the image, so one-pixel-wide images and all outer texels remain sampleable.
  const uv = weights.map((_, i) => [width * (i % 3) / 2 - 0.5, height * Math.floor(i / 3) / 2 - 0.5])
  const posed = uv.map(([u, v], i) => {
    const w = weights[i]
    const rigid = skeletonToWorld(bone, u + x, v + y)
    if (!w) return rigid
    const atRest = skeletonToWorld({ joint: primaryRest, pivot: bone.pivot }, u + x, v + y)
    const local = skeletonToLocal({ joint: secondaryRest, pivot: [0, 0] }, ...atRest)
    const skinned = skeletonToWorld({ joint: secondaryPose, pivot: [0, 0] }, ...local)
    return [rigid[0] * (1 - w) + skinned[0] * w, rigid[1] * (1 - w) + skinned[1] * w]
  })
  return { uv, posed, triangles: bone.mirrorX ? mirroredTris : tris }
}

function project(point, source, target, indices) {
  const [a, b, c] = indices.map((i) => source[i])
  const det = cross(a, b, c)
  if (!Number.isFinite(det) || Math.abs(det) < 1e-9) return
  const wa = cross(b, c, point) / det, wb = cross(c, a, point) / det, wc = 1 - wa - wb
  if (Math.min(wa, wb, wc) < -1e-8) return
  const [p, q, r] = indices.map((i) => target[i])
  return [p[0] * wa + q[0] * wb + r[0] * wc, p[1] * wa + q[1] * wb + r[1] * wc]
}

export function layerMeshCoordinates(image, placement) {
  const { uv, posed, triangles } = layerMeshGeometry(image.w, image.h, placement)
  const quantize = (pt) => skeletonPixel(...pt, placement.bone.mirrorX)
  return {
    toWorld(x, y) {
      for (const ids of triangles) {
        const point = project([x, y], uv, posed, ids)
        if (point) return quantize(point)
      }
    },
    toLocal(x, y) {
      let fallback
      for (let i = triangles.length - 1; i >= 0; i--) {
        const point = project([x, y], posed, uv, triangles[i])
        if (!point) continue
        const [sx, sy] = quantize(point)
        if (!inside(image, sx, sy)) continue
        fallback ??= [sx, sy]
        if (image.data[(sy * image.w + sx) * 4 + 3]) return [sx, sy]
      }
      return fallback
    },
  }
}

export function renderLayerMesh(image, placement) {
  const { uv, posed, triangles } = layerMeshGeometry(image.w, image.h, placement)
  const out = bitmap(image.w, image.h)
  for (const ids of triangles) {
    const [a, b, c] = ids.map((i) => posed[i])
    if (![a, b, c].flat().every(Number.isFinite)) continue
    const det = cross(a, b, c)
    if (!Number.isFinite(det) || Math.abs(det) < 1e-9) continue
    const [p, q, r] = ids.map((i) => uv[i])
    const minX = Math.max(0, Math.ceil(Math.min(a[0], b[0], c[0]) - 1e-8))
    const minY = Math.max(0, Math.ceil(Math.min(a[1], b[1], c[1]) - 1e-8))
    const maxX = Math.min(out.w - 1, Math.floor(Math.max(a[0], b[0], c[0]) + 1e-8))
    const maxY = Math.min(out.h - 1, Math.floor(Math.max(a[1], b[1], c[1]) + 1e-8))
    for (let v = minY; v <= maxY; v++) {
      let wa = cross(b, c, [minX, v]) / det
      let wb = cross(c, a, [minX, v]) / det
      const da = -(c[1] - b[1]) / det, db = -(a[1] - c[1]) / det
      for (let u = minX; u <= maxX; u++, wa += da, wb += db) {
        const wc = 1 - wa - wb
        if (Math.min(wa, wb, wc) < -1e-8) continue
        const [sx, sy] = skeletonPixel(p[0] * wa + q[0] * wb + r[0] * wc, p[1] * wa + q[1] * wb + r[1] * wc, placement.bone.mirrorX)
        if (!inside(image, sx, sy)) continue
        const source = (sy * image.w + sx) * 4
        // Folded triangles may overlap. Later opaque samples deterministically win.
        if (!image.data[source + 3]) continue
        image.data.copy(out.data, (v * out.w + u) * 4, source, source + 4)
      }
    }
  }
  return out
}
