import { id, register, z } from './registry.js'
import { check, png } from './raster.js'
import { findAsset } from './store.js'
import { jsonFile, zip } from './pack.js'
import { describeAssetContract } from './asset-contract.js'
import { addReusableAsset, decodeReusableZip, metadataLimit, parseReusableMetadata, readPackage,
  reusableData, verifyReusablePixels, zipLimit } from './reusable-asset-import.js'

const limit = 12
const expandedLimit = 24_000_000
const pixelsLimit = 12_000_000
const manifestLimit = 4096
const paths = (count) => Array.from({ length: count }, (_, i) => {
  const dir = String(i + 1).padStart(2, '0')
  return { image: dir + '/asset.png', metadata: dir + '/asset.json' }
})

register(
  'export.reusable_pack',
  'Export 1–12 selected assets in order, one full-canvas first frame per asset.',
  { assetIds: z.array(id).min(1).max(limit) },
  { assetIds: ['cottage', 'oak'] },
  ({ p, store }, { assetIds }) => {
    check(new Set(assetIds).size === assetIds.length, 'Duplicate reusable pack selections')
    const originals = assetIds.map((assetId) => findAsset(p, assetId))
    check(originals.every((a) => a.width <= 2048 && a.height <= 2048) &&
      originals.reduce((sum, a) => sum + a.width * a.height, 0) <= pixelsLimit, 'Reusable pack exceeds canvas limits')
    const assets = paths(originals.length)
    const manifest = { schemaVersion: 1, assets }
    const files = { 'manifest.json': jsonFile(manifest) }
    let expanded = files['manifest.json'].length
    for (const [i, a] of originals.entries()) {
      const image = store.render(a, 0)
      const pixels = png(image)
      const json = jsonFile(describeAssetContract(a, image, pixels, p.style, 0))
      check(json.length <= metadataLimit && pixels.length <= zipLimit, 'Oversized reusable pack entry')
      expanded += pixels.length + json.length
      check(expanded <= expandedLimit, 'Reusable pack exceeds expanded-size limit')
      files[assets[i].image] = pixels
      files[assets[i].metadata] = json
    }
    const bytes = zip(files)
    check(bytes.length <= zipLimit, 'Reusable pack ZIP exceeds 18 MB')
    return { fileName: 'spriteforge-assets.zip', mimeType: 'application/zip', data: bytes.toString('base64'), metadata: manifest, count: assets.length }
  },
  'read',
)

const packManifest = z.strictObject({
  schemaVersion: z.literal(1),
  assets: z.array(z.strictObject({ image: z.string(), metadata: z.string() })).min(1).max(limit),
})

register(
  'import.reusable_pack',
  'Validate and import a reusable pack into the current project in one transaction, without replacing any assets.',
  { data: reusableData },
  { data: '<base64 ZIP from export.reusable_pack>' },
  ({ p, store }, { data }) => {
    const files = readPackage(decodeReusableZip(data), (count) => {
      check(count >= 3 && count <= limit * 2 + 1 && count % 2 === 1, 'Invalid reusable pack entry count')
      return new Map([['manifest.json', manifestLimit], ...paths((count - 1) / 2)
        .flatMap(({ image, metadata }) => [[image, zipLimit], [metadata, metadataLimit]])])
    }, expandedLimit)
    let raw
    try { raw = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(files['manifest.json'])) }
    catch { check(false, 'Invalid reusable pack manifest') }
    const parsed = packManifest.safeParse(raw)
    check(parsed.success && Object.keys(files).length === parsed.data.assets.length * 2 + 1, 'Invalid reusable pack manifest')
    const staged = paths(parsed.data.assets.length).map(({ image, metadata }, i) => {
      const entry = parsed.data.assets[i]
      check(entry.image === image && entry.metadata === metadata, 'Unexpected reusable pack paths or order')
      return { image, meta: parseReusableMetadata(files[metadata]) }
    })
    check(staged.reduce((sum, { meta }) => sum + meta.width * meta.height, 0) <= pixelsLimit, 'Reusable pack exceeds canvas limits')
    const verified = staged.map(({ image, meta }) => ({ meta, pixels: verifyReusablePixels(files[image], meta) }))
    const assetIds = verified.map(({ meta, pixels }) => addReusableAsset(p, store, meta, pixels).id)
    return { assetIds, count: assetIds.length }
  },
)
