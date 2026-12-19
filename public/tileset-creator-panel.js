import { t, errorText } from './i18n.js'

export function openTilesetCreator({ dialog, esc, api, change, download, s, selectedAsset }) {
  const label = key => esc(t(key))
  const projectId = s.projectId
  let draft, source, accepted, busy = false
  const projectCurrent = () => projectId === s.projectId
  const button = (name, key) => '<button type="button" data-terrain="' + name + '">' + label(key) + '</button>'
  dialog('Tileset Creator', 'grid-2x2',
    '<p>' + label('Build a grass and water tileset. Change the map, preview its seams, and download the tile images and map data.') + '</p>' +
    '<div class="split"><label class="control">' + label('Terrain system') + '<select name="terrainSystem"><option value="blob47">Blob 47</option><option value="edge16">Edge 16</option></select></label>' +
    '<label class="control">' + label('Terrain edges') + '<select name="terrainEdge"><option value="rounded">' + label('Rounded') +
    '</option><option value="classic">' + label('Classic') + '</option></select></label>' +
    '<label class="control">' + label('Surface detail') + '<select name="terrainSurface" aria-label="' + label('Surface detail') + '"><option value="natural">' +
    label('Natural shoreline') + '</option><option value="original">' + label('Original') + '</option></select></label>' +
    '<label class="control">' + label('Terrain palette') + '<select name="terrainPreset"><option value="shore">' + label('Grass and water') + '</option><option value="project">' + label('Project palette') + '</option></select></label>' +
    '<label class="control">' + label('Seed') + '<input name="terrainSeed" type="number" min="0" max="2147483647" required value="37"></label></div>' +
    '<p class="muted" id="terrain-surface-hint">' + label('Natural shoreline detail is available with rounded edges. Switch surfaces to compare without changing your map.') + '</p>' +
    '<div class="row terrain-actions">' + button('preview', 'Preview terrain') + button('reset', 'Reset practice map') +
    (selectedAsset?.grid ? button('existing', 'Use selected tilemap layout') : '') + button('detach', 'Generate a new atlas') +
    button('save', 'Save editable tileset') + button('export', 'Download tileset ZIP') + '</div>' +
    '<details><summary>' + label('Import tileset ZIP') + '</summary><label class="control">' + label('Open tileset ZIP') +
    '<input name="terrainImport" type="file" accept=".zip,application/zip"></label></details>' +
    '<div class="terrain-workbench"><section><h3>' + label('Map layout') + '</h3>' +
    '<p class="muted">' + label('Click a cell to switch grass and water. Preview terrain to update the result.') + '</p>' +
    '<div id="terrain-map" aria-label="' + label('Map layout') + '"></div>' +
    '<details><summary>' + label('Edit map rows (0 water, 1 grass)') + '</summary><label class="control">' + label('Map rows') +
    '<textarea name="terrainRows" rows="7" spellcheck="false"></textarea></label></details></section>' +
    '<section><h3>' + label('Terrain preview') + '</h3><div id="terrain-preview"></div>' +
    '<details hidden id="terrain-atlas"><summary>' + label('Tileset atlas') + '</summary><div></div></details>' +
    '<h3>' + label('Technical checks') + '</h3><div id="terrain-qa"></div></section></div>' +
    '<p id="terrain-status" role="status" aria-live="polite"></p>',
    undefined, undefined, true)
  const form = document.querySelector('#dialog-title').closest('form')
  const $ = q => form.querySelector(q)
  const rows = form.elements.terrainRows
  const map = $('#terrain-map')
  const status = (key, params) => { if (form.isConnected) $('#terrain-status').textContent = t(key, params) }
  const error = e => { if (form.isConnected) $('#err').textContent = errorText(e) }
  function controls() {
    const fresh = accepted && accepted.version === s.version && projectCurrent()
    const natural = form.elements.terrainSurface.querySelector('[value=natural]')
    natural.disabled = form.elements.terrainEdge.value !== 'rounded' && !source
    if (natural.disabled && natural.selected) form.elements.terrainSurface.value = 'original'
    for (const el of form.querySelectorAll('[data-terrain], input, select, textarea, [data-terrain-cell]')) {
      const locked = !!source && /^(terrainSystem|terrainSeed|terrainEdge|terrainPreset|terrainSurface)$/.test(el.name)
      el.disabled = busy || locked || (['save', 'export'].includes(el.dataset.terrain) && !fresh)
    }
    const detach = $('[data-terrain=detach]')
    if (detach) detach.hidden = !source
  }
  function invalidate() {
    accepted = undefined
    $('#terrain-preview').replaceChildren()
    $('#terrain-qa').replaceChildren()
    $('#terrain-atlas').hidden = true
    $('#terrain-atlas div').replaceChildren()
    $('#err').textContent = ''
    status('Preview required before download.')
    controls()
  }
  function cellLabel(x, y, bit) {
    return t('{surface}, column {column}, row {row}', { surface: t(bit === '1' ? 'Grass' : 'Water'), column: x + 1, row: y + 1 })
  }
  function paintGrid() {
    map.replaceChildren()
    if (!draft?.length) return
    map.style.setProperty('--terrain-cols', draft[0].length)
    const fragment = document.createDocumentFragment()
    for (const [y, row] of draft.entries()) {
      for (const [x, bit] of [...row].entries()) {
        const cell = document.createElement('button')
        cell.type = 'button'
        cell.dataset.terrainCell = x + ',' + y
        cell.dataset.bit = bit
        cell.setAttribute('aria-label', cellLabel(x, y, bit))
        cell.title = cell.getAttribute('aria-label')
        cell.disabled = busy
        fragment.append(cell)
      }
    }
    map.append(fragment)
  }
  function image(data, key) {
    const img = document.createElement('img')
    img.alt = t(key)
    img.src = 'data:image/png;base64,' + data
    return img
  }
  function render(result) {
    $('#terrain-preview').replaceChildren(image(result.data, 'Terrain preview'))
    $('#terrain-atlas').hidden = !result.atlasData
    if (result.atlasData) $('#terrain-atlas div').replaceChildren(image(result.atlasData, 'Tileset atlas'))
    const qa = result.validation
    const panel = $('#terrain-qa')
    panel.replaceChildren()
    const counts = document.createElement('p')
    counts.textContent = t('Status: {status} · Tiles: {tiles} · Pairs checked: {pairs}', {
      status: t(String(qa.status)), tiles: qa.unique, pairs: qa.pairsChecked,
    })
    panel.append(counts)
    const recipe = result.tileset?.recipe
    if (recipe?.rendererRevision) {
      const renderer = document.createElement('p')
      renderer.textContent = t('Surface: {surface} · Renderer revision: {revision}', {
        surface: t(recipe.rendererRevision === 2 ? 'Natural shoreline' : 'Original'),
        revision: recipe.rendererRevision,
      })
      panel.append(renderer)
      if (source) {
        form.elements.terrainSurface.value = recipe.rendererRevision === 2 ? 'natural' : 'original'
        form.elements.terrainEdge.value = recipe.edgeStyle
        form.elements.terrainSystem.value = recipe.system
        form.elements.terrainPreset.value = recipe.preset
        form.elements.terrainSeed.value = recipe.seed
      }
    }
    if (qa.variants) {
      const details = document.createElement('p')
      details.textContent = t('Variants: {grass} grass, {water} water · Variant pairs checked: {pairs} · Seams: {seams}', {
        grass: qa.variants.distinctGrass, water: qa.variants.distinctWater,
        pairs: qa.variants.pairsChecked, seams: qa.variants.seams,
      })
      panel.append(details)
    }
    if (qa.seams !== undefined) {
      const seams = document.createElement('p')
      seams.textContent = t('Seams: {seams}', { seams: typeof qa.seams === 'object' ? JSON.stringify(qa.seams) : qa.seams })
      panel.append(seams)
    }
    if (qa.errors?.length) {
      const list = document.createElement('ul')
      for (const entry of qa.errors) {
        const line = document.createElement('li')
        line.textContent = typeof entry === 'string' ? entry : entry.message || JSON.stringify(entry)
        list.append(line)
      }
      panel.append(list)
    }
  }
  function request() {
    const { terrainSystem, terrainSeed, terrainEdge, terrainPreset, terrainSurface } = form.elements
    if (!form.reportValidity()) return
    const grid = rows.value.trim().split(/\s+/)
    if (rows.value.trim() && (grid.some(row => !/^[01]+$/.test(row)) ||
      grid.some(row => row.length !== grid[0].length))) throw Error(t('Map rows must use only 0 and 1 and have equal lengths.'))
    return {
      ...(source ? { assetId: source } : { system: terrainSystem.value, seed: Number(terrainSeed.value),
        edgeStyle: terrainEdge.value, preset: terrainPreset.value, surface: terrainSurface.value }),
      ...(rows.value.trim() ? { grid } : {}),
    }
  }
  async function preview() {
    invalidate()
    try {
      const args = request()
      if (!args) return
      busy = true
      controls()
      status('Rendering…')
      const version = s.version
      const { result } = await api('tileset.preview', args)
      if (!form.isConnected || !projectCurrent()) return
      draft = result.map.grid
      rows.value = draft.join('\n')
      paintGrid()
      render(result)
      if (!result.validation.errors?.length && result.validation.seams === 0 && version === s.version) accepted = { args, version }
      status(accepted ? 'Preview ready.' : 'Check the terrain before downloading.')
    } catch (e) {
      status('')
      error(e)
    } finally { busy = false; if (form.isConnected) controls() }
  }
  form.addEventListener('submit', event => event.preventDefault())
  form.elements.terrainImport.addEventListener('change', async event => {
    const input = event.currentTarget, [file] = input.files
    if (!file || busy || !projectCurrent()) return
    const version = s.version
    busy = true
    invalidate()
    status('Verifying tileset ZIP…')
    try {
      if (file.size > 8_000_000) throw Error(t('Tileset ZIP exceeds 8 MB.'))
      const data = await new Promise((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => resolve(String(reader.result).split(',')[1])
        reader.onerror = () => reject(reader.error)
        reader.readAsDataURL(file)
      })
      if (!form.isConnected || !projectCurrent()) return
      const result = await change('tileset.import', { data, expectedVersion: version }, true)
      if (!form.isConnected || !projectCurrent()) return
      source = result.assetId
      rows.value = ''
      await preview()
      status('Tileset imported as editable assets.')
    } catch (e) {
      status('')
      error(e)
    } finally {
      input.value = ''
      busy = false
      if (form.isConnected) controls()
    }
  })

  form.addEventListener('input', event => {
    if (event.target.name === 'terrainImport') return
    if (event.target === rows) {
      draft = undefined
      paintGrid()
    }
    if (event.target.name === 'terrainSurface') { void preview(); return }
    invalidate()
  })
  form.addEventListener('click', async event => {
    if (busy || !projectCurrent()) return
    const clicked = event.target.closest('button')
    const key = clicked?.dataset.terrain
    const position = clicked?.dataset.terrainCell
    if (position) {
      const [x, y] = position.split(',').map(Number)
      const row = draft[y]
      const bit = row[x] === '1' ? '0' : '1'
      draft[y] = row.slice(0, x) + bit + row.slice(x + 1)
      rows.value = draft.join('\n')
      clicked.dataset.bit = bit
      clicked.setAttribute('aria-label', cellLabel(x, y, bit))
      clicked.title = clicked.getAttribute('aria-label')
      invalidate()
      return
    }
    if (key === 'reset' || key === 'existing') {
      source = key === 'existing' ? selectedAsset.id : undefined
      rows.value = ''
      draft = undefined
      paintGrid()
      await preview()
    } else if (key === 'detach') {
      source = undefined
      await preview()
    } else if (key === 'preview') await preview()
    else if (key === 'save' || key === 'export') {
      if (!accepted || accepted.version !== s.version) return invalidate()
      busy = true
      controls()
      try {
        if (key === 'save') {
          await change('tileset.save', { ...accepted.args, expectedVersion: accepted.version }, true)
          if (!form.isConnected) return
          accepted.version = s.version
          return status('Editable tileset saved to Asset Library.')
        }
        const { result } = await api('tileset.export', { ...accepted.args, expectedVersion: accepted.version })
        if (!form.isConnected || !projectCurrent()) return
        download(result)
        status('Tileset ZIP downloaded.')
      } catch (e) { error(e) }
      finally { busy = false; if (form.isConnected) controls() }
    }
  })
  preview()
}
