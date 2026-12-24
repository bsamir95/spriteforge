import { DatabaseSync } from 'node:sqlite'
import { mkdirSync } from 'node:fs'
import { dirname, join, sep } from 'node:path'
import { homedir } from 'node:os'
import { fileURLToPath } from 'node:url'
import { createHash, randomUUID } from 'node:crypto'
import { deflateRawSync, inflateRawSync } from 'node:zlib'
import { bitmap, blit, check, map, get } from './raster.js'
import { newProject, sample, library } from './content.js'
import { framePlacements } from './layer-placement.js'
import { skeletonPixel, skeletonToLocal } from './skeleton.js'
import { renderLayerMesh } from './layer-mesh.js'
import { serializeProjectMetadata } from './metadata-budget.js'

export const uid = () => randomUUID().slice(0, 12)
export const now = () => new Date().toISOString()
export const digest = (data) => createHash('sha256').update(data).digest('hex')
const root = fileURLToPath(new URL('../', import.meta.url))
// npm can replace the whole package directory on upgrade.
const dataDir = root.split(sep).includes('node_modules')
  ? join(homedir(), '.spriteforge')
  : join(root, 'data')
export const defaultPath = process.env.SPRITEFORGE_DB || join(dataDir, 'studio.sqlite')
export function findAsset(p, id) {
  check(Object.hasOwn(p.assets, id), 'Asset not found: ' + id, 'NOT_FOUND')
  return p.assets[id]
}
export function findLayer(a, id) {
  let l = id ? a.layers.find((l) => l.id === id) : a.layers.at(-1)
  check(l, 'Layer not found', 'NOT_FOUND')
  return l
}
export function editable(a, layer) {
  check(!a.approved, 'Approved asset is protected. Duplicate it to edit.', 'APPROVED')
  if (layer) check(!layer.locked, 'Unlock the layer first', 'LOCKED')
}
export const frame = () => ({ duration: 125, tag: 'Idle', overrides: {} })
export function visualKey(a) {
  return digest(JSON.stringify([a.width, a.height, a.layers, a.frames, a.selection, a.rigs, a.skeleton])).slice(0, 24)
}
export function describe(a) {
  const { selection, styleFamily, protectedRegions, materialMasks, ...meta } = a
  const frames = a.frames.map((f) => ({
    ...f,
    overrides: Object.fromEntries(
      Object.entries(f.overrides).map(([key, { pixels, ...rest }]) => [key, { ...rest, cel: !!pixels }]),
    ),
  }))
  return {
    ...meta,
    ...(styleFamily ? { styleFamily:{ revision:styleFamily.revision,activeStyle:styleFamily.activeStyle } } : {}),
    frames,
    previewKey: visualKey(a),
    hasSelection: !!selection,
    ...(protectedRegions?.length ? { protectedRegionCount:protectedRegions.length } : {}),
    ...(materialMasks?.length ? { materialMaskCount:materialMasks.length } : {}),
    layers: a.layers.map(({ pixels, mask, nativeContour, ...l }) => ({ ...l, hasMask: !!mask, ...(nativeContour?{hasNativeContour:true,nativeContourPixelsMatch:nativeContour.width===a.width&&nativeContour.height===a.height&&nativeContour.originalPixelSha256===pixels}:{}) })),
  }
}
export function applyLayerMask(image, mask) {
  for (let i = 3; i < image.data.length; i += 4)
    image.data[i] = Math.round((image.data[i] * mask.data[i]) / 255)
  return image
}
const renderCacheEntryLimit = 192
const copyBitmap = ({ w, h, data }) => ({ w, h, data: Buffer.from(data) })

export class Store {
  #renderCache = new Map()
  #renderBytes = 0
  #renderCheck
  #renderBudget
  #renderHits = 0
  #renderMisses = 0
  #renderEvictions = 0

  constructor(path = defaultPath, { renderCacheBytes = 16 * 1024 * 1024 } = {}) {
    check(Number.isSafeInteger(renderCacheBytes) && renderCacheBytes >= 0 && renderCacheBytes <= 64 * 1024 * 1024, 'Invalid render cache budget')
    this.#renderBudget = renderCacheBytes
    if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true })
    this.db = new DatabaseSync(path)
    this.db.exec(`PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL;
      CREATE TABLE IF NOT EXISTS blobs (id TEXT PRIMARY KEY, data BLOB NOT NULL);
      CREATE TABLE IF NOT EXISTS projects (id TEXT PRIMARY KEY, version INTEGER, head INTEGER, redo TEXT);
      CREATE TABLE IF NOT EXISTS revisions (n INTEGER PRIMARY KEY, project TEXT, parent INTEGER, doc TEXT, operation TEXT, created TEXT);
      CREATE TABLE IF NOT EXISTS audit (n INTEGER PRIMARY KEY, project TEXT, detail TEXT);
      CREATE TABLE IF NOT EXISTS snapshots (project TEXT,name TEXT,head INTEGER,PRIMARY KEY(project,name));`)
    this.db.exec('BEGIN IMMEDIATE')
    try {
      if (!this.row('woodland')) {
        const p = newProject('woodland', 'Woodland Tales')
        for (let [id, name, category] of library) {
          let w = id === 'cottage' ? 192 : 96,
            h = id === 'cottage' ? 144 : 96
          let a = this.add(p, name, category, sample(id, w, h), {
            id,
            source: 'Sample artwork',
            provenance: 'Built-in image_gen · sample/PROMPTS.md',
            tags: ['woodland'],
          })
          if (id === 'campfire')
            a.frames = Array.from({ length: 6 }, (_, i) => ({
              ...frame(),
              duration: 100,
              tag: 'Fire',
              overrides: { [a.layers[1].id]: { x: [0, 1, 1, 0, -1, -1][i], y: [0, 1, 2, 1, 0, -1][i] } },
            }))
        }
        this.save(p, null, 'Initialize')
      }
      this.db.exec('COMMIT')
    } catch (e) {
      this.db.exec('ROLLBACK')
      throw e
    }
  }
  row(id) {
    return this.db.prepare('SELECT * FROM projects WHERE id=?').get(id)
  }
  load(id, head) {
    const row = this.row(id)
    check(row, 'Unknown project', 'NOT_FOUND')
    const r = this.db.prepare('SELECT * FROM revisions WHERE n=? AND project=?').get(head ?? row.head, id)
    check(r, 'Unknown revision', 'NOT_FOUND')
    return { p: JSON.parse(r.doc), row, r }
  }
  preflightMetadata(p, row, options={}) {
    return serializeProjectMetadata(p,{...options,previousDoc:row?()=>this.db.prepare('SELECT doc FROM revisions WHERE n=?').get(row.head)?.doc:undefined})
  }
  save(p, row, op, options={}) {
    const doc=this.preflightMetadata(p,row,options)
    const head = this.db
      .prepare('INSERT INTO revisions(project,parent,doc,operation,created) VALUES(?,?,?,?,?)')
      .run(p.id, row?.head ?? null, doc, op, now()).lastInsertRowid
    this.db
      .prepare("INSERT OR REPLACE INTO projects VALUES(?,?,?,'[]')")
      .run(p.id, (row?.version || 0) + 1, head)
  }
  restore(ctx, head, redo) {
    const { p } = this.load(ctx.p.id, head)
    for (const a of Object.values(ctx.p.assets)) {
      if (a.approved)
        check(
          JSON.stringify(p.assets[a.id]) === JSON.stringify(a),
          'History would change an approved asset. Duplicate it or explicitly revoke approval first.',
          'APPROVED',
        )
    }
    ctx.p = p
    this.db
      .prepare('UPDATE projects SET head=?,version=version+1,redo=? WHERE id=?')
      .run(head, JSON.stringify(redo), p.id)
  }
  record(id, detail) {
    this.db.prepare('INSERT INTO audit(project,detail) VALUES(?,?)').run(
      id,
      JSON.stringify(detail, (k, v) =>
        typeof v === 'string' && v.length > 1024 ? '[large input ' + digest(v) + ']' : v,
      ),
    )
  }
  put(b) {
    const id = digest(b.data)
    if (!this.db.prepare('SELECT 1 FROM blobs WHERE id=?').get(id))
      this.db.prepare('INSERT INTO blobs VALUES(?,?)').run(id, deflateRawSync(b.data, { level: 3 }))
    return id
  }
  pixels(a, id) {
    const area = a.width * a.height
    check(Number.isSafeInteger(a.width) && Number.isSafeInteger(a.height) && a.width > 0 && a.height > 0 && area <= 16777216, 'Invalid pixel dimensions')
    const expected = area * 4
    const buf = this.db.prepare('SELECT data FROM blobs WHERE id=? AND length(data)<=?').get(id, expected + 65536)
    check(buf, 'Missing pixel data or oversized compressed blob')
    let inflated
    try { inflated = inflateRawSync(buf.data, { maxOutputLength: expected, info: true }) }
    catch { check(false, 'Invalid or oversized compressed pixel data') }
    const data = inflated.buffer
    check(inflated.engine.bytesWritten === buf.data.length && data.length === expected, 'Mismatched pixel dimensions or trailing compressed data')
    check(digest(data) === id, 'Invalid pixel data digest')
    return { w: a.width, h: a.height, data }
  }
  layer(name, image) {
    return {
      name,
      id: uid(),
      visible: true,
      locked: false,
      opacity: 1,
      blend: 'normal',
      x: 0,
      y: 0,
      pixels: this.put(image),
    }
  }
  add(p, name, category, parts, meta = {}) {
    check(parts.length > 0, 'Asset has no layers')
    let { w: width, h: height } = parts[0].image
    let a = {
      id: uid(),
      name,
      category,
      width,
      height,
      description: '',
      tags: [],
      favorite: false,
      projectId: p.id,
      styleId: p.style.id,
      styleVersion: p.style.version,
      pixelScale: p.style.pixelScale,
      tileSize: p.style.tileSize,
      worldScale: p.style.worldScale,
      perspective: p.style.perspective,
      created: now(),
      modified: now(),
      version: 1,
      source: 'Drawing',
      license: 'Unspecified',
      provenance: '',
      references: [],
      anchor: [0.5, 1],
      pivot: [0.5, 0.5],
      frames: [frame()],
      layers: parts.map((part) => this.layer(part.name, part.image)),
      ...meta,
      status: 'Draft',
      approved: false,
    }
    check(!Object.hasOwn(p.assets, a.id), 'Asset ID exists', 'CONFLICT')
    p.assets[a.id] = a
    if (!p.categories.includes(category)) p.categories.push(category)
    return a
  }
  layerPixels(a, l, over, replacement) {
    const b = replacement ? copyBitmap(replacement) : this.pixels(a, over.pixels || l.pixels)
    if (l.mask) applyLayerMask(b, this.pixels(a, l.mask))
    return b
  }
  placedLayer(a, { layer, over, x, y, rig, bone, degrees, mesh }, replacement) {
    const image = this.layerPixels(a, layer, over, replacement)
    if (mesh) return { image: renderLayerMesh(image, { x, y, bone, mesh }), x: 0, y: 0 }
    if (bone) {
      const source = map(bitmap(a.width, a.height), (_, u, v) => {
        const [px, py] = skeletonToLocal(bone, u, v)
        return get(image, ...skeletonPixel(px - x, py - y, bone.mirrorX))
      })
      return { image: source, x: 0, y: 0 }
    }
    if (!degrees) return { image, x, y }
    const [px, py] = rig.pivot
    const angle = (degrees * Math.PI) / 180
    const c = Math.cos(angle), s = Math.sin(angle)
    const placed = blit(bitmap(a.width, a.height), image, x, y)
    return {
      image: map(placed, (_, u, v) =>
        get(
          placed,
          Math.round(px + (u - px) * c + (v - py) * s),
          Math.round(py - (u - px) * s + (v - py) * c),
        ),
      ),
      x: 0,
      y: 0,
    }
  }
  renderCacheStats() {
    return {
      hits: this.#renderHits, misses: this.#renderMisses, evictions: this.#renderEvictions,
      entries: this.#renderCache.size, bytes: this.#renderBytes, budget: this.#renderBudget,
    }
  }

  #dropRender(key, entry) {
    this.#renderCache.delete(key)
    this.#renderBytes -= entry.image.data.length
  }

  render(a, index = 0, layerId, pixelOverrides) {
    const f = a.frames[index]
    check(f, 'Invalid frame index')
    // Hash the inputs to this frame, not the entire timeline or its playback metadata.
    // In-place edits, undo/redo, historical previews and other editor processes share no stale keys.
    const canCache = !pixelOverrides && this.#renderBudget > 0 && a.width * a.height * 4 <= this.#renderBudget / 4 &&
      (a.skeleton || a.rigs?.length || a.layers.length >= 4)
    const key = canCache && digest(JSON.stringify([a.width, a.height, a.layers, a.rigs, a.skeleton,
      f.overrides, f.layerOrder, f.rigAngles, f.bonePose, f.ikTargets, layerId]))
    if (key) {
      const cached = this.#renderCache.get(key)
      if (cached) {
        // A preview may have rendered blob IDs that were subsequently rolled back.
        // Prove the content still exists in this database before reusing its pixels.
        this.#renderCheck ??= this.db.prepare('SELECT count(*) AS n FROM json_each(?) WHERE value IN (SELECT id FROM blobs)')
        if (this.#renderCheck.get(cached.dependencies).n === cached.dependencyCount) {
          this.#renderHits++
          this.#renderCache.delete(key)
          this.#renderCache.set(key, cached)
          return copyBitmap(cached.image)
        }
        this.#dropRender(key, cached)
      }
      this.#renderMisses++
    }
    const image = bitmap(a.width, a.height)
    const dependencies = key && new Set()
    for (const part of framePlacements(a, f, layerId ? findLayer(a, layerId) : null)) {
      const { layer, over } = part
      const opacity = layerId ? 1 : layer.opacity * (over.opacity ?? 1)
      if (!layerId && (!layer.visible || opacity === 0)) continue
      const { image: pixels, x, y } = this.placedLayer(a, part, pixelOverrides?.get(layer.id))
      blit(image, pixels, x, y, opacity, layerId ? 'normal' : layer.blend)
      if (dependencies) {
        dependencies.add(over.pixels || layer.pixels)
        if (layer.mask) dependencies.add(layer.mask)
      }
    }
    if (key) {
      while (this.#renderBytes + image.data.length > this.#renderBudget || this.#renderCache.size >= renderCacheEntryLimit) {
        const [oldKey, oldest] = this.#renderCache.entries().next().value
        this.#dropRender(oldKey, oldest)
        this.#renderEvictions++
      }
      this.#renderCache.set(key, { image: copyBitmap(image), dependencies: JSON.stringify([...dependencies]), dependencyCount: dependencies.size })
      this.#renderBytes += image.data.length
    }
    return image
  }
}
