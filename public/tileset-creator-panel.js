import { t, errorText } from './i18n.js'

export function openTilesetCreator({ dialog, esc, api, change, download, s, selectedAsset }) {
  const label = key => esc(t(key))
  const projectId = s.projectId
  let draft, source, accepted, waterOptions, stroke, authored, authoredData, selectedSlot, busy = false
  const undo = []
  const projectCurrent = () => projectId === s.projectId
  const button = (name, key) => '<button type="button" data-terrain="' + name + '">' + label(key) + '</button>'
  dialog('Tileset Creator', 'grid-2x2',
    '<p>' + label('Build a terrain tileset. Change the map, preview its seams, and download the tile images and map data.') + '</p>' +
    '<label class="control">' + label('Terrain materials') + '<select name="terrainPair" aria-label="' + label('Terrain materials') + '">' +
    '<option value="grass-water">' + label('Grass and water') + '</option><option value="grass-stone">' + label('Mossy stone path') + '</option>' +
    '<option value="grass-flagstone">' + label('Weathered flagstone path') + '</option>' +
    '<option value="grass-soil">' + label('Worn soil path') + '</option></select></label>' +
    '<p class="muted">' + label('Changing terrain materials resets the practice map.') + '</p>' +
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
    '<details id="base-tiles-panel"><summary>' + label('Build atlas from two PNG tiles') + '</summary>' +
    '<p class="muted">' + label('Choose two opaque 32 × 32 PNGs. In each tile, left and right edges must match exactly, and top and bottom edges must match exactly. Spriteforge creates 47 Blob transitions; you can then edit their roles.') + '</p>' +
    '<label class="control">' + label('Foreground tile PNG') + '<input name="baseForeground" type="file" accept=".png,image/png"></label>' +
    '<label class="control">' + label('Background tile PNG') + '<input name="baseBackground" type="file" accept=".png,image/png"></label>' +
    '<label class="toggle"><input type="checkbox" name="repairBaseEdges">' + label('Repair mismatched outer edges') + '</label>' +
    '<p class="muted">' + label('Only the outermost pixels change. Review both versions before saving or downloading.') + '</p>' +
    '<label class="toggle"><input type="checkbox" name="generateVariants">' + label('Add alternate tile artwork') + '</label>' +
    button('baseTiles', 'Generate 47-tile atlas') + '</details>' +
    '<details id="base-tile-repair" hidden><summary>' + label('Review edge repair') + '</summary><div></div></details>' +
    '<details id="authored-atlas-panel"><summary>' + label('Import own atlas PNG') + '</summary>' +
    '<p class="muted">' + label('Use a 256 × 224 PNG with 8 × 7 cells of 32 px. Slots 0–46 are Blob 47 masks; slot 48 is the default background.') + '</p>' +
    '<label class="control">' + label('Open atlas PNG') + '<input name="authoredPng" type="file" accept=".png,image/png"></label>' +
    '<div id="authored-atlas-editor" hidden><div id="authored-atlas-cells" aria-label="' + label('Source atlas cells') + '"></div>' +
    '<p class="muted">' + label('Assigning a cell already in use swaps the two roles.') + '</p>' +
    '<p id="authored-atlas-selection" role="status"></p><div class="row terrain-actions"><label class="control">' + label('Tile role') +
    '<select name="authoredRole" aria-label="' + label('Tile role') + '"></select></label>' +
    button('authoredRole', 'Assign selected cell') + button('authoredExit', 'Use generated atlas') + '</div></div></details>' +
    '<div class="terrain-workbench"><section><h3>' + label('Map layout') + '</h3>' +
    '<p class="muted">' + label('Click a cell to switch materials. Preview terrain to update the result.') + '</p>' +
    '<div class="row terrain-actions"><label class="control">' + label('Map brush') +
    '<select name="terrainBrush" aria-label="' + label('Map brush') + '"><option value="toggle">' + label('Toggle cells') +
    '</option><option value="draw">' + label('Draw foreground') + '</option><option value="erase">' + label('Erase to background') + '</option></select></label>' +
    button('undo', 'Undo map stroke') + button('blank', 'Blank map') + '</div>' +
    '<p id="terrain-legend" class="muted"></p><div id="terrain-map" aria-label="' + label('Map layout') + '"></div>' +
    '<details><summary>' + label('Edit map rows (0 or 1)') + '</summary><label class="control">' + label('Map rows') +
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
  const { terrainPair, terrainSystem, terrainEdge, terrainSurface, terrainPreset } = form.elements
  const path = () => !authoredData && terrainPair.value !== 'grass-water'
  const presetLabels = { 'grass-water': 'Grass and water', 'grass-stone': 'Mossy stone path',
    'grass-flagstone': 'Weathered flagstone path', 'grass-soil': 'Worn soil path' }
  const material = bit => authoredData ? t(bit === '1' ? 'Foreground' : 'Background')
    : path() ? (bit === '1' ? terrainPair.value === 'grass-soil' ? 'Soil' : 'Stone' : 'Grass') : (bit === '1' ? 'Grass' : 'Water')
  const status = (key, params) => { if (form.isConnected) $('#terrain-status').textContent = t(key, params) }
  const error = e => { if (form.isConnected) $('#err').textContent = errorText(e) }
  function controls() {
    const fresh = accepted && accepted.version === s.version && projectCurrent()
    const natural = terrainSurface.querySelector('[value=natural]')
    $('#terrain-surface-hint').textContent = t(authoredData ? 'The authored PNG supplies the tile artwork. Select a cell and assign its role.' : path()
      ? (terrainPair.value === 'grass-stone' ? 'Mossy stone path uses Blob 47, rounded edges and natural detail.'
        : 'Includes five ground and five path variations with matching borders.')
      : 'Natural shoreline detail is available with rounded edges. Switch surfaces to compare without changing your map.')
    $('#terrain-legend').textContent = t('0 = {background} · 1 = {foreground}', { background: t(material('0')), foreground: t(material('1')) })
    map.dataset.pair = terrainPair.value
    terrainPreset.querySelector('[value=shore]').textContent = t(presetLabels[terrainPair.value])
    natural.disabled = form.elements.terrainEdge.value !== 'rounded' && !source
    if (natural.disabled && natural.selected) form.elements.terrainSurface.value = 'original'
    for (const el of form.querySelectorAll('[data-terrain], input, select, textarea, [data-terrain-cell], [data-authored-cell]')) {
      const linkedSetting = !!(source || authoredData) && /^(terrainPair|terrainSystem|terrainSeed|terrainEdge|terrainPreset|terrainSurface)$/.test(el.name)
      const pathSetting = path() && /^(terrainSystem|terrainEdge|terrainSurface)$/.test(el.name)
      const locked = linkedSetting || pathSetting
      const noBaseTiles = el.dataset.terrain === 'baseTiles' && (!form.elements.baseForeground.files[0] || !form.elements.baseBackground.files[0])
      const noAuthoredSelection = el.dataset.terrain === 'authoredRole' &&
        (selectedSlot === undefined || !authoredData?.assignments?.length || isAlternate(selectedSlot))
      el.disabled = busy || locked || noAuthoredSelection || noBaseTiles || (['save', 'export'].includes(el.dataset.terrain) && !fresh) || (el.dataset.terrain === 'undo' && !undo.length) || (el.dataset.terrain === 'blank' && !draft?.length)
    }
    const detach = $('[data-terrain=detach]')
    if (detach) detach.hidden = !source || !!authoredData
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
    return t('{surface}, column {column}, row {row}', { surface: t(material(bit)), column: x + 1, row: y + 1 })
  }
  function remember(before) {
    if (!before) return
    undo.push(before)
    if (undo.length > 32) undo.shift()
  }
  function paintCell(cell, color) {
    const position = cell?.dataset.terrainCell
    if (!position || !draft) return false
    const [x, y] = position.split(',').map(Number)
    const row = draft[y]
    const bit = color ?? (row[x] === '1' ? '0' : '1')
    if (bit === row[x]) return false
    draft[y] = row.slice(0, x) + bit + row.slice(x + 1)
    rows.value = draft.join('\n')
    cell.dataset.bit = bit
    cell.setAttribute('aria-label', cellLabel(x, y, bit))
    cell.title = cell.getAttribute('aria-label')
    // Do not collapse the preview during a drag: that moves the grid under the pointer.
    if (stroke) accepted = undefined
    else invalidate()
    return true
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
        surface: t(result.tileset.authored ? 'Authored atlas' : recipe.rendererRevision === 6 ? 'Weathered flagstone path' : recipe.rendererRevision === 7 ? 'Worn soil path' : recipe.foreground === 'stone' ? 'Mossy stone path' : recipe.rendererRevision === 2 ? 'Natural shoreline' : 'Original'),
        revision: recipe.rendererRevision,
      })
      panel.append(renderer)
      if (source) {
        terrainPair.value = recipe.rendererRevision === 6 ? 'grass-flagstone' : recipe.rendererRevision === 7 ? 'grass-soil'
          : recipe.foreground === 'stone' && recipe.background === 'grass' ? 'grass-stone' : 'grass-water'
        terrainSurface.value = recipe.rendererRevision >= 2 ? 'natural' : 'original'
        form.elements.terrainEdge.value = recipe.edgeStyle
        form.elements.terrainSystem.value = recipe.system
        form.elements.terrainPreset.value = recipe.preset
        form.elements.terrainSeed.value = recipe.seed
      }
    }
    if (qa.variants) {
      const details = document.createElement('p')
      details.textContent = t(recipe?.foreground === 'soil'
        ? 'Variants: {soil} soil, {grass} grass · Variant pairs checked: {pairs} · Seams: {seams}'
        : recipe?.foreground === 'stone'
        ? 'Variants: {stone} stone, {grass} grass · Variant pairs checked: {pairs} · Seams: {seams}'
        : 'Variants: {grass} grass, {water} water · Variant pairs checked: {pairs} · Seams: {seams}', {
        grass: qa.variants.distinctGrass, water: qa.variants.distinctWater, stone: qa.variants.distinctStone, soil: qa.variants.distinctSoil,
        pairs: qa.variants.pairsChecked, seams: qa.variants.seams,
      })
      panel.append(details)
    }
    if (result.tileset?.authored && qa.backgroundSeams !== undefined) {
      const background = document.createElement('p')
      background.textContent = t('Foreground-to-background seams: {background} · Background repeat seams: {repeat}', {
        background: qa.backgroundSeams, repeat: qa.repeatSeams,
      })
      panel.append(background)
    }
    if (result.tileset?.authored && qa.examples?.length) {
      const details = document.createElement('details')
      const summary = document.createElement('summary')
      summary.textContent = t('Locate seam mismatches in source atlas')
      details.append(summary)
      details.open = true
      const list = document.createElement('ul')
      for (const seam of qa.examples) {
        // Foreground-to-foreground diagnostics use canonical tile IDs; background diagnostics
        // already include source slot IDs, which can differ after a role has been assigned.
        const slot = seam.sourceTile ?? authoredData?.assignments[seam.tile]?.tileId
        const neighbor = seam.sourceTile !== undefined ? seam.neighbor : authoredData?.assignments[seam.neighbor]?.tileId
        if (!Number.isInteger(slot) || !Number.isInteger(neighbor)) continue
        const row = document.createElement('li')
        const jump = document.createElement('button')
        jump.type = 'button'
        jump.dataset.terrain = 'authoredSeam'
        jump.dataset.slot = slot
        jump.textContent = t('Slot {slot} → {neighbor} · {side}, edge pixel {pixel}', {
          slot, neighbor, side: t(seam.side), pixel: seam.offset + 1,
        })
        row.append(jump)
        list.append(row)
      }
      details.append(list)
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
  function maskLabel(mask) {
    const inner = { 239: 'NE', 223: 'SE', 191: 'SW', 127: 'NW' }
    if (inner[mask]) return t('Inner corner {direction} (mask {mask})', { direction: inner[mask], mask })
    const bits = ['N', 'E', 'S', 'W', 'NE', 'SE', 'SW', 'NW']
    const neighbors = bits.filter((_, i) => mask & (1 << i)).join(' + ') || t('Isolated')
    return t('Mask {mask}: {neighbors}', { mask, neighbors })
  }
  const isAlternate = slot => !!authoredData?.variants?.some(variant => variant.tileId === slot)
  const alternateSource = contract => contract.variants?.length ? { variants: contract.variants } : {}
  function authoritativeAuthored(result) {
    const contract = result.tileset?.authored
    if (!contract) return
    authoredData = { ...contract, png: result.sourceAtlasData || authoredData?.png || authored?.png }
    $('#authored-atlas-panel').open = true
    drawAuthored()
  }
  function drawAuthored() {
    const editor = $('#authored-atlas-editor')
    editor.hidden = !authoredData?.png
    if (editor.hidden) return
    const sheet = $('#authored-atlas-cells')
    sheet.style.backgroundImage = 'url("data:image/png;base64,' + authoredData.png + '")'
    const bySlot = new Map((authoredData.assignments ?? []).map(({ mask, tileId }) => [tileId, maskLabel(mask)]))
    if (authoredData.backgroundTileId !== undefined) bySlot.set(authoredData.backgroundTileId, t('Background'))
    for (const { mask, tileId } of authoredData.variants ?? [])
      bySlot.set(tileId, t('Alternate for {role}', { role: maskLabel(mask) }))
    sheet.innerHTML = Array.from({ length: 56 }, (_, slot) => {
      const description = t('Slot {slot}: {role}', { slot, role: bySlot.get(slot) ?? t('Unused') })
      return '<button type="button" data-authored-cell="' + slot + '" aria-pressed="' + (slot === selectedSlot) +
        '" aria-label="' + esc(description) + '" title="' + esc(description) + '">' + slot + '</button>'
    }).join('')
    const role = form.elements.authoredRole
    const current = role.value
    role.innerHTML = '<option value="background">' + label('Background') + '</option>' +
      [...(authoredData.assignments ?? [])].sort((a, b) => a.mask - b.mask).map(({ mask }) =>
        '<option value="' + mask + '">' + esc(maskLabel(mask)) + '</option>').join('')
    if ([...role.options].some(option => option.value === current)) role.value = current
    $('#authored-atlas-selection').textContent = selectedSlot === undefined ? t('Select a source cell.') :
      (t('Slot {slot}: {role}', { slot: selectedSlot, role: bySlot.get(selectedSlot) ?? t('Unused') }) +
        (isAlternate(selectedSlot) ? ' ' + t('Alternate slots are reserved and cannot be assigned a normal role.') : ''))
  }
  function clearAuthored() {
    authored = authoredData = selectedSlot = undefined
    showBaseTileRepair()
    form.elements.authoredPng.value = ''
    drawAuthored()
  }
  function assignRole() {
    if (!authoredData?.png || selectedSlot === undefined || isAlternate(selectedSlot)) return
    const role = form.elements.authoredRole.value
    const assignments = authoredData.assignments.map(x => ({ mask: x.mask, tileId: x.tileId }))
    let backgroundTileId = authoredData.backgroundTileId
    const target = role === 'background' ? null : assignments.find(x => x.mask === Number(role))
    if (role !== 'background' && !target) return
    const previous = target?.tileId ?? backgroundTileId
    if (previous === selectedSlot) return
    const occupied = assignments.find(x => x.tileId === selectedSlot)
    if (occupied) occupied.tileId = previous
    if (backgroundTileId === selectedSlot || role === 'background') backgroundTileId = role === 'background' ? selectedSlot : previous
    if (target) target.tileId = selectedSlot
    authored = { png: authoredData.png, assignments, backgroundTileId, ...alternateSource(authoredData) }
    authoredData = { ...authoredData, ...authored }
    source = undefined
    drawAuthored()
    void preview()
  }
  function showBaseTileRepair(repair) {
    const panel = $('#base-tile-repair')
    const content = panel.querySelector('div')
    content.replaceChildren()
    panel.hidden = !repair
    if (!repair) return
    panel.open = true
    for (const [part, name] of [['foreground', 'Foreground'], ['background', 'Background']]) {
      const data = repair[part]
      if (!data) continue
      const section = document.createElement('section')
      const title = document.createElement('h3')
      title.textContent = t('{material}: {count} changed pixels', { material: t(name), count: data.changedPixels })
      const comparison = document.createElement('div')
      comparison.className = 'row base-repair-preview'
      for (const [key, text] of [['beforePng', 'Before repair'], ['afterPng', 'After repair']]) {
        const figure = document.createElement('figure')
        const caption = document.createElement('figcaption')
        caption.textContent = t(text)
        figure.append(image(data[key], text), caption)
        comparison.append(figure)
      }
      section.append(title, comparison)
      content.append(section)
    }
  }
  function request(baseTiles) {
    const { terrainSystem, terrainSeed, terrainEdge, terrainPreset, terrainSurface } = form.elements
    if (!baseTiles && !source && !authored && !form.reportValidity()) return
    const grid = rows.value.trim().split(/\s+/)
    if (rows.value.trim() && (grid.some(row => !/^[01]+$/.test(row)) ||
      grid.some(row => row.length !== grid[0].length))) throw Error(t('Map rows must use only 0 and 1 and have equal lengths.'))
    return {
      ...(baseTiles ? { baseTiles } : source ? { assetId: source } : authored ? { authored } : { system: terrainSystem.value, seed: Number(terrainSeed.value),
        edgeStyle: terrainEdge.value, preset: terrainPreset.value, surface: terrainSurface.value, materialPair: terrainPair.value }),
      ...(rows.value.trim() ? { grid } : {}),
    }
  }
  async function preview(baseTiles) {
    invalidate()
    try {
      let args = request(baseTiles)
      if (!args) return
      busy = true
      controls()
      status('Rendering…')
      const version = s.version
      const { result } = await api('tileset.preview', args)
      if (!form.isConnected || !projectCurrent()) return
      if (baseTiles) {
        const { authored: contract } = result.tileset
        if (!contract || !result.sourceAtlasData) throw Error(t('Generated atlas is missing editable source data.'))
        source = undefined
        selectedSlot = undefined
        authored = { png: result.sourceAtlasData, assignments: contract.assignments, backgroundTileId: contract.backgroundTileId, ...alternateSource(contract) }
        showBaseTileRepair(result.baseTileRepair)
        args = { authored, grid: result.map.grid }
        $('#base-tiles-panel').open = false
      }
      draft = result.map.grid
      rows.value = draft.join('\n')
      authoritativeAuthored(result)
      render(result)
      paintGrid()
      if (!result.validation.errors?.length && result.validation.seams === 0 && version === s.version) accepted = { args, version }
      status(accepted ? 'Preview ready.' : 'Check the terrain before downloading.')
      if (baseTiles && result.baseTileRepair) $('#base-tile-repair').scrollIntoView({ block: 'nearest' })
    } catch (e) {
      status('')
      error(e)
    } finally { busy = false; if (form.isConnected) controls() }
  }
  async function readBaseTile(file) {
    if (file.size > 32000) throw Error(t('Choose valid 32 × 32 PNG tiles.'))
    const header = new DataView(await file.slice(0, 24).arrayBuffer())
    if (header.byteLength !== 24 || header.getUint32(0) !== 0x89504e47 ||
        header.getUint32(4) !== 0x0d0a1a0a || header.getUint32(12) !== 0x49484452 ||
        header.getUint32(16) !== 32 || header.getUint32(20) !== 32) throw Error(t('Choose valid 32 × 32 PNG tiles.'))
    const bytes = new Uint8Array(await file.arrayBuffer())
    return btoa(String.fromCharCode(...bytes))
  }
  async function generateBaseTiles() {
    const foreground = form.elements.baseForeground.files[0]
    const background = form.elements.baseBackground.files[0]
    if (!foreground || !background) return
    busy = true
    $('#err').textContent = ''
    controls()
    try {
      const [foregroundPng, backgroundPng] = await Promise.all([readBaseTile(foreground), readBaseTile(background)])
      if (!form.isConnected || !projectCurrent()) return
      // The upload is only a construction step; subsequent previews and exports use its editable atlas.
      busy = false
      const repairEdges = form.elements.repairBaseEdges.checked
      const variants = form.elements.generateVariants.checked
      await preview({ foregroundPng, backgroundPng, ...(repairEdges ? { repairEdges: true } : {}), ...(variants ? { variants: true } : {}) })
    } catch (e) { error(e) }
    finally { busy = false; if (form.isConnected) controls() }
  }
  form.addEventListener('submit', event => event.preventDefault())
  form.elements.authoredPng.addEventListener('change', async event => {
    const input = event.target
    const file = input.files[0]
    if (!file || busy || !projectCurrent()) return
    busy = true
    controls()
    try {
      const header = new DataView(await file.slice(0, 24).arrayBuffer())
      if (file.size > 1_000_000 || header.byteLength !== 24 || header.getUint32(0) !== 0x89504e47 ||
          header.getUint32(4) !== 0x0d0a1a0a || header.getUint32(12) !== 0x49484452 ||
          header.getUint32(16) !== 256 || header.getUint32(20) !== 224)
        throw Error(t('Choose a valid 256 × 224 PNG atlas.'))
      const png = await new Promise((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => resolve(String(reader.result).split(',')[1])
        reader.onerror = reader.onabort = () => reject(Error(t('Could not read atlas PNG.')))
        reader.readAsDataURL(file)
      })
      if (!form.isConnected || !projectCurrent()) return
      clearAuthored()
      source = undefined
      authored = authoredData = { png }
      await preview()
    } catch (e) {
      error(e)
    } finally {
      input.value = ''
      busy = false
      if (form.isConnected) controls()
    }
  })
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
      clearAuthored()
      source = result.assetId
      undo.length = 0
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

  const brush = form.elements.terrainBrush
  const brushBit = () => brush.value === 'draw' ? '1' : '0'
  map.addEventListener('pointerdown', event => {
    const cell = event.target.closest('[data-terrain-cell]')
    if (!cell || !draft || busy || stroke || event.button !== 0 || brush.value === 'toggle') return
    stroke = { before: [...draft], id: event.pointerId, changed: false, last: cell.dataset.terrainCell }
    map.setPointerCapture(event.pointerId)
    stroke.changed = paintCell(cell, brushBit())
  })
  map.addEventListener('pointermove', event => {
    if (stroke?.id !== event.pointerId) return
    const cell = document.elementFromPoint(event.clientX, event.clientY)?.closest('[data-terrain-cell]')
    if (!cell || !map.contains(cell)) return
    let [x, y] = stroke.last.split(',').map(Number)
    const [endX, endY] = cell.dataset.terrainCell.split(',').map(Number)
    const dx = Math.abs(endX - x), dy = -Math.abs(endY - y)
    const stepX = x < endX ? 1 : -1, stepY = y < endY ? 1 : -1
    let err = dx + dy
    while (x !== endX || y !== endY) {
      const step = 2 * err
      if (step >= dy) { err += dy; x += stepX }
      if (step <= dx) { err += dx; y += stepY }
      stroke.changed = paintCell(map.querySelector('[data-terrain-cell="' + x + ',' + y + '"]'), brushBit()) || stroke.changed
    }
    stroke.last = cell.dataset.terrainCell
  })
  function finishStroke(event) {
    if (stroke?.id !== event.pointerId) return
    const { before, changed } = stroke
    stroke = undefined
    if (changed) { remember(before); void preview() }
  }
  map.addEventListener('pointerup', finishStroke)
  map.addEventListener('pointercancel', finishStroke)
  map.addEventListener('lostpointercapture', finishStroke)
  form.addEventListener('input', event => {
    if (['baseForeground', 'baseBackground', 'repairBaseEdges', 'generateVariants'].includes(event.target.name)) { controls(); return }
    if (['terrainImport', 'authoredPng', 'authoredRole'].includes(event.target.name) || event.target === brush) return
    if (event.target === rows) {
      undo.length = 0
      draft = undefined
      paintGrid()
    }
    if (event.target === terrainPair) {
      if (path()) {
        waterOptions ??= [terrainSystem.value, terrainEdge.value, terrainSurface.value]
        terrainSystem.value = 'blob47'
        terrainEdge.value = 'rounded'
        terrainSurface.value = 'natural'
      } else if (waterOptions) {
        terrainSystem.value = waterOptions[0]
        terrainEdge.value = waterOptions[1]
        terrainSurface.value = waterOptions[2]
        waterOptions = undefined
      }
      rows.value = ''
      undo.length = 0
      draft = undefined
      paintGrid()
      void preview()
      return
    }
    if (event.target.name === 'terrainSurface') { void preview(); return }
    invalidate()
  })
  form.addEventListener('click', async event => {
    if (busy || !projectCurrent()) return
    const clicked = event.target.closest('button')
    const key = clicked?.dataset.terrain
    const position = clicked?.dataset.terrainCell
    if (clicked?.dataset.authoredCell !== undefined || key === 'authoredSeam') {
      selectedSlot = Number(clicked.dataset.authoredCell ?? clicked.dataset.slot)
      $('#authored-atlas-panel').open = true
      drawAuthored()
      $('[data-authored-cell="' + selectedSlot + '"]')?.focus()
      controls()
      return
    }
    if (key === 'baseTiles') return generateBaseTiles()
    if (key === 'authoredRole') return assignRole()
    if (key === 'authoredExit') {
      source = undefined
      clearAuthored()
      return preview()
    }
    if (position) {
      if (brush.value !== 'toggle' && event.detail !== 0) return
      const before = draft ? [...draft] : undefined
      if (paintCell(clicked, brush.value === 'toggle' ? undefined : brushBit())) {
        remember(before)
        controls()
        if (brush.value !== 'toggle') void preview()
      }
      return
    }
    if (key === 'blank' && draft?.some(row => row.includes('1'))) {
      remember([...draft])
      draft = draft.map(row => '0'.repeat(row.length))
      rows.value = draft.join('\n')
      paintGrid()
      await preview()
      return
    }
    if (key === 'undo' && undo.length) {
      draft = undo.pop()
      rows.value = draft.join('\n')
      paintGrid()
      await preview()
      return
    }
    if (key === 'reset' || key === 'existing') {
      if (key === 'existing') { clearAuthored(); source = selectedAsset.id }
      rows.value = ''
      undo.length = 0
      draft = undefined
      paintGrid()
      await preview()
    } else if (key === 'detach') {
      source = undefined
      clearAuthored()
      undo.length = 0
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
