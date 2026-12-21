import { writeFile } from 'node:fs/promises'
import { Engine } from './core/index.js'
import { compose, buildPack } from './core/studio.js'
import { png, check } from './core/raster.js'
import { zip } from './core/pack.js'

export { styles, subjects } from './core/illustration.js'

// These two functions are stateless. They open no database and perform no file or network I/O.
export function render(options, profile = {}) {
  const art = compose(options, profile)
  return {
    png: png(art.image),
    svg: art.svg,
    recipe: art.config,
    ...(art.geometry?{geometry:art.geometry}:{}),
    validation: art.validation,
    layers: art.parts.map(({ name, image, material }) => ({ name, png: png(image), ...(material ? {material} : {}) })),
  }
}
export function renderPack(items) {
  check(Array.isArray(items) && items.length > 0 && items.length <= 32, 'Choose 1–32 recipes')
  check(
    items.reduce((a, i) => a + (i.width ?? 192) * (i.height ?? 192), 0) <= 4194304,
    'Limit packs to 4 megapixels',
  )
  return zip(buildPack(items.map((item) => compose(item))).files)
}
export function studio({ projectId = 'woodland', database } = {}) {
  const engine = new Engine(database)
  async function call(tool, args = {}) {
    const r = await engine.execute(tool, { projectId, ...args }, 'sdk')
    if (!r.ok) throw Object.assign(new Error(r.error.message), r.error, { operationId: r.operationId })
    return r
  }
  return {
    call,
    async save(tool, args, path, { overwrite = false } = {}) {
      const { result, ...meta } = await call(tool, args)
      check(result.data && result.mimeType, 'Tool did not return a downloadable file')
      await writeFile(path, Buffer.from(result.data, 'base64'), { flag: overwrite ? 'w' : 'wx' })
      return { ...meta, file: path, mimeType: result.mimeType }
    },
    close() {
      engine.store.db.close()
    },
  }
}
