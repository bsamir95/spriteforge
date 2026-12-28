import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
import { Engine, list } from './core/index.js'
import { projectRequestLimit } from './core/project-file-limits.js'
import { downloadWorkspaceBackup, readWorkspaceBackup, workspaceBackupLimit } from './core/workspace-backup.js'

let port = Number(process.env.PORT || 4173)
if (!Number.isInteger(port) || port < 0 || port > 65535)
  throw Error('PORT must be an integer from 0 to 65535')
const engine = new Engine()
const files = {
  '/': ['public/index.html', 'text/html'],
  '/spriteforge.svg': ['public/spriteforge.svg', 'image/svg+xml'],
  '/touch-icon.png': ['public/touch-icon.png', 'image/png'],
  '/locales.js': ['public/locales.js', 'text/javascript'],
  '/i18n.js': ['public/i18n.js', 'text/javascript'],
  '/asset-search.js': ['public/asset-search.js', 'text/javascript'],
  '/asset-library.js': ['public/asset-library.js', 'text/javascript'],
  '/core/library-search.js': ['core/library-search.js', 'text/javascript'],
  '/preferences.js': ['public/preferences.js', 'text/javascript'],
  '/guidance.js': ['public/guidance.js', 'text/javascript'],
  '/reference-guide-target.js': ['public/reference-guide-target.js', 'text/javascript'],
  '/preferences.css': ['public/preferences.css', 'text/css'],
  '/reference-window.js': ['public/reference-window.js', 'text/javascript'],
  '/reference-window.css': ['public/reference-window.css', 'text/css'],
  '/inter-cyrillic.woff2': [
    import.meta.resolve('@fontsource-variable/inter/files/inter-cyrillic-wght-normal.woff2'),
    'font/woff2',
  ],
  '/inter-latin-ext.woff2': [
    import.meta.resolve('@fontsource-variable/inter/files/inter-latin-ext-wght-normal.woff2'),
    'font/woff2',
  ],
  '/forge.css': ['public/forge.css', 'text/css'],
  '/style-family.css': ['public/style-family.css', 'text/css'],
  '/generator.js': ['public/generator.js', 'text/javascript'],
  '/studio.css': ['public/studio.css', 'text/css'],
  '/app.js': ['public/app.js', 'text/javascript'],
  '/draw-geometry.js': ['public/draw-geometry.js', 'text/javascript'],
  '/raster-clipboard.js': ['public/raster-clipboard.js', 'text/javascript'],
  '/native-path-panel.js': ['public/native-path-panel.js', 'text/javascript'],
  '/mirror-guides.js': ['public/mirror-guides.js', 'text/javascript'],
  '/onion-skin.js': ['public/onion-skin.js', 'text/javascript'],
  '/clip-cleanup-panel.js': ['public/clip-cleanup-panel.js', 'text/javascript'],
  '/pixel-effects-panel.js': ['public/pixel-effects-panel.js', 'text/javascript'],
  '/component-assembly-panel.js': ['public/component-assembly-panel.js', 'text/javascript'],
  '/modular-span-panel.js': ['public/modular-span-panel.js', 'text/javascript'],
  '/building-constructor-panel.js': ['public/building-constructor-panel.js', 'text/javascript'],
  '/material-courses-panel.js': ['public/material-courses-panel.js', 'text/javascript'],
  '/material-brush-studio.js': ['public/material-brush-studio.js', 'text/javascript'],
  '/style-profile-panel.js': ['public/style-profile-panel.js', 'text/javascript'],
  '/material-examples-panel.js': ['public/material-examples-panel.js', 'text/javascript'],
  '/material-regions-panel.js': ['public/material-regions-panel.js', 'text/javascript'],
  '/editable-asset-panel.js': ['public/editable-asset-panel.js', 'text/javascript'],
  '/selection-colors-panel.js': ['public/selection-colors-panel.js', 'text/javascript'],
  '/reference-component-panel.js': ['public/reference-component-panel.js', 'text/javascript'],
  '/component-reshape-panel.js': ['public/component-reshape-panel.js', 'text/javascript'],
  '/detail-contrast-panel.js': ['public/detail-contrast-panel.js', 'text/javascript'],
  '/part-preview-corrections.js': ['public/part-preview-corrections.js', 'text/javascript'],
  '/part-suggestions-panel.js': ['public/part-suggestions-panel.js', 'text/javascript'],
  '/pixel-diagnostics-panel.js': ['public/pixel-diagnostics-panel.js', 'text/javascript'],
  '/adaptive-palette-panel.js': ['public/adaptive-palette-panel.js', 'text/javascript'],
  '/pixel-refinement-panel.js': ['public/pixel-refinement-panel.js', 'text/javascript'],
  '/approx-grid-panel.js': ['public/approx-grid-panel.js', 'text/javascript'],
  '/reference-multiface-panel.js': ['public/reference-multiface-panel.js', 'text/javascript'],
  '/reference-rectify-panel.js': ['public/reference-rectify-panel.js', 'text/javascript'],
  '/reference-plane-panel.js': ['public/reference-plane-panel.js', 'text/javascript'],
  '/reference-repair-panel.js': ['public/reference-repair-panel.js', 'text/javascript'],
  '/reference-style-adapt-panel.js': ['public/reference-style-adapt-panel.js', 'text/javascript'],
  '/reference-style-fit-panel.js': ['public/reference-style-fit-panel.js', 'text/javascript'],
  '/reference-segmentation-panel.js': ['public/reference-segmentation-panel.js', 'text/javascript'],
  '/reference-studio-panel.js': ['public/reference-studio-panel.js', 'text/javascript'],
  '/reference-guided-panel.js': ['public/reference-guided-panel.js', 'text/javascript'],
  '/reference-multipart-panel.js': ['public/reference-multipart-panel.js', 'text/javascript'],
  '/reference-vision-panel.js': ['public/reference-vision-panel.js', 'text/javascript'],
  '/reference-material-panel.js': ['public/reference-material-panel.js', 'text/javascript'],
  '/reference-style-panel.js': ['public/reference-style-panel.js', 'text/javascript'],
  '/reference-vision-refinement.js': ['public/reference-vision-refinement.js', 'text/javascript'],
  '/material-ramp-panel.js': ['public/material-ramp-panel.js', 'text/javascript'],
  '/project-material-panel.js': ['public/project-material-panel.js', 'text/javascript'],
  '/protected-regions-panel.js': ['public/protected-regions-panel.js', 'text/javascript'],
  '/material-finish-panel.js': ['public/material-finish-panel.js', 'text/javascript'],
  '/nine-slice-panel.js': ['public/nine-slice-panel.js', 'text/javascript'],
  '/nine-slice-panel.css': ['public/nine-slice-panel.css', 'text/css'],
  '/frame-sfx-panel.js': ['public/frame-sfx-panel.js', 'text/javascript'],
  '/clips.js': ['core/clips.js', 'text/javascript'],
  '/skeleton.js': ['core/skeleton.js', 'text/javascript'],
  '/body-roles.js': ['core/body-roles.js', 'text/javascript'],
  '/panels.js': ['public/panels.js', 'text/javascript'],
  '/project-file-limits.js': ['core/project-file-limits.js','text/javascript'],
  '/game-metadata-panel.js': ['public/game-metadata-panel.js', 'text/javascript'],
  '/curve-path-panel.js': ['public/curve-path-panel.js', 'text/javascript'],
  '/terrain-world-panel.js': ['public/terrain-world-panel.js', 'text/javascript'],
  '/tileset-creator-panel.js': ['public/tileset-creator-panel.js', 'text/javascript'],
  '/scene-editor-panel.js': ['public/scene-editor-panel.js', 'text/javascript'],
  '/scene-world-panel.js': ['public/scene-world-panel.js', 'text/javascript'],
  '/scene-player-clips.js': ['public/scene-player-clips.js', 'text/javascript'],
  '/frame-artwork-copy.js': ['public/frame-artwork-copy.js', 'text/javascript'],
  '/scene-prop-animation.js': ['public/scene-prop-animation.js', 'text/javascript'],
  '/scene-terrain-collision.js': ['public/scene-terrain-collision.js', 'text/javascript'],
  '/kit-edit-panel.js': ['public/kit-edit-panel.js', 'text/javascript'],
  '/variant-overlay-panel.js': ['public/variant-overlay-panel.js', 'text/javascript'],
  '/style-family.js': ['public/style-family.js', 'text/javascript'],
  '/vector-sketch.js': ['public/vector-sketch.js', 'text/javascript'],
  '/style-palette.js': ['public/style-palette.js', 'text/javascript'],
  '/style-finish.js': ['public/style-finish.js', 'text/javascript'],
  '/style-lettering.js': ['public/style-lettering.js', 'text/javascript'],
  '/style-family-example.svg': ['public/style-family-example.svg', 'image/svg+xml'],
  '/style-svg-import.js': ['public/style-svg-import.js', 'text/javascript'],
  '/mesh-panel.js': ['public/mesh-panel.js', 'text/javascript'],
  '/workspace-recovery-panel.js': ['public/workspace-recovery-panel.js', 'text/javascript'],
  '/icons.js': ['core/vendor/lucide/lucide.min.js', 'text/javascript'],
  '/inter.woff2': [
    import.meta.resolve('@fontsource-variable/inter/files/inter-latin-wght-normal.woff2'),
    'font/woff2',
  ],
}
let backupBusy = false
const server = createServer(async (req, res) => {
  function send(code, body, type = 'application/json', immutable = false) {
    res.writeHead(code, {
      'Content-Type': type,
      'Cache-Control': immutable ? 'private, max-age=86400, immutable' : 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy':
        "default-src 'self'; img-src 'self' blob: data:; media-src 'self' blob:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'",
    })
    res.end(type === 'application/json' ? JSON.stringify(body) : body)
  }
  try {
    let host = req.headers.host
    if (
      !['localhost:' + port, '127.0.0.1:' + port].includes(host) ||
      (req.headers.origin && req.headers.origin !== 'http://' + host)
    )
      return send(403, { error: 'Local origin required' })
    const { pathname: path, searchParams: q } = new URL(req.url, 'http://' + host)
    if (
      (req.method === 'GET' && path === '/api/workspace-backup') ||
      (req.method === 'POST' && path === '/api/workspace-recover')
    ) {
      // Keep full-database backup/recovery out of generic MCP/REST tools.
      if (req.headers['x-studio'] !== 'editor') return send(403, { error: 'Studio editor required' })
      if (backupBusy) return send(409, { error: 'Another backup or recovery is in progress' })
      backupBusy = true
      try {
        if (req.method === 'GET') return send(200, await downloadWorkspaceBackup(engine.store), 'application/octet-stream')
        if (req.headers['content-type'] !== 'application/octet-stream')
          return send(415, { error: 'Expected a Spriteforge SQLite backup' })
        if (Number(req.headers['content-length']) > workspaceBackupLimit)
          return send(413, { error: 'Workspace backup exceeds the 64 MiB browser limit' })
        const chunks = []
        let size = 0
        for await (const chunk of req) {
          size += chunk.length
          if (size > workspaceBackupLimit)
            return send(413, { error: 'Workspace backup exceeds the 64 MiB browser limit' })
          chunks.push(chunk)
        }
        const file = Buffer.concat(chunks)
        chunks.length = 0
        const selected = q.get('project')
        const result = await readWorkspaceBackup(file, selected)
        if (!selected) return send(200, result)
        // A normal validated project import creates a fresh ID and runs transactionally.
        const requestedName = q.get('name')?.trim()
        const imported = engine.call('project.import_file', {
          data: result.data,
          name: requestedName || result.name.slice(0, 84) + ' (recovered)',
        }, 'ui')
        return send(imported.ok ? 200 : 400, imported.ok ? imported.result : imported)
      } finally {
        backupBusy = false
      }
    }
    if (req.method === 'POST' && path === '/api/canvas-move-preview') {
      // Private editor route, fixed operation scope; no history, blobs or metadata
      // survive the preview transaction. Limit input independently of general API.
      if (req.headers['x-studio'] !== 'editor') return send(403, { error: 'Studio editor required' })
      const chunks = []
      let size = 0
      for await (const chunk of req) {
        size += chunk.length
        if (size > 4096) return send(413, { error: 'Drag preview request too large' })
        chunks.push(chunk)
      }
      const { tool, args, displayFrame, solo } = JSON.parse(Buffer.concat(chunks))
      const r = engine.previewCanvasMove(tool,args,displayFrame,solo)
      return r.ok
        ? send(200,Buffer.from(r.result.data,'base64'),'image/png')
        : send(r.error.code === 'CONFLICT' ? 409 : 400,r)
    }
    if (req.method === 'GET') {
      if (Object.hasOwn(files, path)) {
        let [f, mime] = files[path]
        return send(200, readFileSync(new URL(f, import.meta.url)), mime)
      }
      if (path === '/api/tools') return send(200, list())
      if (path === '/api/version')
        return send(200, { version: engine.store.row(q.get('projectId') || 'woodland')?.version })
      if (path === '/api/preview') {
        let r = engine.call(
          'render.preview',
          {
            projectId: q.get('projectId') || 'woodland',
            assetId: q.get('assetId'),
            frame: Number(q.get('frame') || 0),
            layerId: q.get('layerId') || undefined,
            head: Number(q.get('head')) || undefined,
            selection: q.get('selection') === 'true',
          },
          'ui',
        )
        if (!r.ok) return send(400, r)
        return send(
          200,
          Buffer.from(r.result.data, 'base64'),
          'image/png',
          r.result.previewKey === q.get('v') && !q.has('head'),
        )
      }
    }
    if (req.method === 'POST' && path === '/api/call') {
      if (req.headers['content-type']?.split(';')[0] !== 'application/json')
        return send(415, { error: 'Expected JSON' })
      if(Number(req.headers['content-length'])>projectRequestLimit)return send(413,{error:'Request too large'})
      let chunks = [],
        size = 0
      for await (let chunk of req) {
        size += chunk.length
        if (size > projectRequestLimit) return send(413, { error: 'Request too large' })
        chunks.push(chunk)
      }
      const { tool, args } = JSON.parse(Buffer.concat(chunks))
      chunks.length=0
      if(size>26000000&&!(tool==='project.import_file'||tool==='system.invoke'&&args?.tool==='project.import_file'))
        return send(413,{error:'Request too large'})
      let r = await engine.execute(tool, args, req.headers['x-studio'] === 'editor' ? 'ui' : 'rest')
      return send(r.ok ? 200 : r.error.code === 'CONFLICT' ? 409 : 400, r)
    }
    send(404, { error: 'Not found' })
  } catch (e) {
    send(400, { error: { message: e.message } })
  }
})
server.on('error', (error) => {
  engine.store.db.close()
  console.error(
    error.code === 'EADDRINUSE' ? `Port ${port} is busy. Set PORT=0 to use a free port.` : error.message,
  )
  process.exitCode = 1
})
server.listen(port, '127.0.0.1', () => {
  port = server.address().port
  console.log('Spriteforge running at http://127.0.0.1:' + port)
})
