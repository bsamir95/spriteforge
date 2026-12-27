import { assetMatches } from './asset-search.js'
import { renderAssetCards } from './asset-library.js'
import {supportsMaterialBrushStudio} from './material-brush-studio.js'
import { supportsModularSpan } from './modular-span-panel.js'
import { openReferenceWindow } from './reference-window.js'
import { mirrorPoints, pencilPoints } from './draw-geometry.js'
import { renderFirstUse } from './guidance.js'
import { panelAction, supportsNumericBody } from './panels.js'
import { supportsComponentAssembly, supportsModularAssembly } from './component-assembly-panel.js'
import { supportsPixelEffects } from './pixel-effects-panel.js'
import { supportsNineSlice } from './nine-slice-panel.js'
import { bindMirrorGuides } from './mirror-guides.js'
import { t, setLocale, animationLabel, errorText } from './i18n.js'
import { readPreferences, applyTheme, browserValue, remember } from './preferences.js'
import { clipOrder, clipSettings } from './clips.js'
import { solveSkeleton, skeletonContacts, skeletonToLocal, skeletonToWorld } from './skeleton.js'
import { drawOnion, onionNeighbors, onionPreferences } from './onion-skin.js'
export const $ = (s) => document.querySelector(s)
export const esc = (x) =>
  String(x ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
export const I = (name, cls = '') => `<i class="${cls}" data-lucide="${name}"></i>`
export const B = (cmd, icon, title, cls = '', label = '') => {
  const message = !cmd.startsWith('switch:')
  if (message) {
    title = t(title)
    label = t(label)
  }
  return `<button type="button" class="${cls}" data-do="${esc(cmd)}" title="${esc(title)}" aria-label="${esc(title)}">${icon ? I(icon) : ''}${label ? `<span class="cut">${esc(label)}</span>` : ''}</button>`
}
export const grow = '<span class="grow"></span>',
  line = '<span class="line"></span>'
export const icons = () => lucide.createIcons({ attrs: { 'aria-hidden': 'true' } })
const params = new URLSearchParams(location.search)
const linked = params.get('asset')
const preferences = readPreferences()
export const playbackRates = [0.25, 0.5, 0.75, 1, 1.5, 2, 4]
const savedPlaybackRate = Number(browserValue('spriteforge.playbackRate'))
let savedOnion
try { savedOnion = JSON.parse(browserValue('spriteforge.onion')) } catch {}
export const directionLabels = {
  down: 'Front (down)', left: 'Left', right: 'Right', up: 'Back (up)',
  'down-left': 'Down-left', 'down-right': 'Down-right', 'up-left': 'Up-left', 'up-right': 'Up-right',
}
export const directionEntries = (a) => Object.entries(a?.directionSet?.members ?? {})
  .sort(([left], [right]) => Object.keys(directionLabels).indexOf(left) - Object.keys(directionLabels).indexOf(right))
setLocale(preferences.language)
applyTheme(preferences.theme)
export const s = {
  projectId: params.get('project') || browserValue('project') || 'woodland',
  id: linked || 'cottage',
  tabs: linked ? [linked] : ['cottage', 'oak', 'campfire'],
  layer: null,
  frame: 0,
  rasterClipboard: null,
  rasterCopyNonce: 0,
  frameSelection: new Set(),
  frameSelectionMode: false,
  frameAnchor: null,
  playbackRate: playbackRates.includes(savedPlaybackRate) ? savedPlaybackRate : 1,
  onionOptions: onionPreferences(savedOnion),
  mode: 'studio',
  ins: 'layers',
  inkMode: 'normal',
  shadeRamp: [],
  shadeStep: 1,
  tool: 'pencil',
  size: 1,
  opacity: 100,
  brush: {},
  radial: 1,
  mirror: 'none',
  pixelPerfect: false,
  selectMode: 'rectangle',
  tracks: true,
  rigEdit: false,
  rigOperation: 'move',
  fg: '#f7c453',
  bg: '#221e32',
  grid: preferences.grid,
  snap: preferences.snap,
  flat: !preferences.checkerboard,
  query: '',
  filter: 'All assets',
  zoom: 0,
  dx: 0,
  dy: 0,
  prompt: '',
  version: 0,
}
export const asset = () => s.p?.assets.find((a) => a.id === s.id)
export const layer = () => asset()?.layers.find((l) => l.id === s.layer)
export const preview = (id = s.id, frame = 0, layerId = '', extra = {}) =>
  '/api/preview?' +
  new URLSearchParams({
    projectId: s.projectId,
    assetId: id,
    frame,
    layerId,
    v: s.p.assets.find((a) => a.id === id)?.previewKey || s.version,
    ...extra,
  })
let timer,
  playing,
  playbackTimer,
  drag,
  loading = 0,
  writing = Promise.resolve()
export function toast(message) {
  clearTimeout(timer)
  $('#toast').textContent = t(message)
  timer = setTimeout(() => ($('#toast').textContent = ''), 4000)
}
export async function api(tool, args = {}, write = false) {
  const response = await fetch('/api/call', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Studio': 'editor' },
    body: JSON.stringify({
      tool,
      args: { projectId: s.projectId, ...(write ? { expectedVersion: s.version } : {}), ...args },
    }),
  })
  const out = await response.json()
  if (!out.ok) {
    if (out.error.code === 'CONFLICT') await load()
    throw Object.assign(new Error(errorText(out.error, out.error?.code)), { code: out.error?.code })
  }
  return out
}
export function change(tool, args = {}, open = false, msg = '') {
  const projectId = s.projectId
  const next = writing.then(() => {
    if (s.projectId !== projectId) throw Error(t('Project changed'))
    return applyChange(tool, args, open, msg)
  })
  writing = next.catch(() => {})
  return next
}
async function applyChange(tool, args, open, msg) {
  stop()
  let r = await api(tool, args, true)
  if (open && r.result.assetId) select(r.result.assetId)
  if (r.result.layerId) s.layer = r.result.layerId
  await load()
  if (msg) toast(msg)
  return r.result
}
export function select(id) {
  stop()
  if (drag?.tool === 'rig-joint' || drag?.tool === 'move') cancelCanvasDrag()
  s.rigEdit = false
  s.rigSelection = null
  s.rigOperation = 'move'
  s.rigChain = null
  s.clip = ''
  s.solo = false
  s.id = id
  s.frame = 0
  s.frameSelection.clear()
  s.frameAnchor = null
  const layers = asset()?.layers
  s.layer = (layers?.find(({ name }) => name === 'Cottage') ?? layers?.at(-1))?.id ?? null
  s.paintTiles = false
  s.ins = 'layers'
  fit()
  if (id && !s.tabs.includes(id)) s.tabs.push(id)
  document.body.classList.remove('mobile-left', 'mobile-right')
}
export async function load() {
  let ticket = ++loading
  let r = await api('workspace.inspect')
  if (ticket !== loading) return
  if (playing && (r.version !== s.version || r.result.id !== s.projectId)) stop()
  s.p = r.result
  s.version = r.version
  s.tabs = s.tabs.filter((id) => s.p.assets.some((a) => a.id === id))
  if (!asset()) select(s.tabs[0] || s.p.assets[0]?.id)
  let a = asset()
  if (a && !layer()) s.layer = (a.layers.find((l) => l.name === 'Cottage') || a.layers.at(-1)).id
  if (a && s.frame >= a.frames.length) s.frame = a.frames.length - 1
  if (a) s.frameSelection = new Set([...s.frameSelection].filter((index) => index < a.frames.length))
  drawUI()
}
export async function switchProject(id) {
  stop()
  if (params.has('project') || params.has('compare')) {
    history.replaceState(null, '', location.pathname)
    for (const k of ['project', 'asset', 'compare', 'kind']) params.delete(k)
  }
  remember('project', id)
  s.renderStyle = null
  if (drag?.tool === 'rig-joint' || drag?.tool === 'move') cancelCanvasDrag()
  s.rigEdit = false
  s.rigSelection = null
  s.rigOperation = 'move'
  s.rigChain = null
  s.rasterClipboard = null
  ++s.rasterCopyNonce
  s.projectId = id
  s.tabs = []
  s.id = null
  s.filter = 'All assets'
  s.query = ''
  $('#search').value = ''
  await load()
}
const logo = `<img src="/spriteforge.svg" alt="" width="36" height="36">`
export const tools = [
  ['move', 'move', 'Move', 'V'],
  ['select', 'square-dashed', 'Select', 'M'],
  null,
  ['pencil', 'pencil', 'Pencil', 'B'],
  ['eraser', 'eraser', 'Eraser', 'E'],
  ['fill', 'paint-bucket', 'Fill', 'G'],
  ['picker', 'pipette', 'Eyedropper', 'I'],
  null,
  ['line', 'slash', 'Line', 'L'],
  ['rectangle', 'square', 'Rectangle', 'R'],
  ['ellipse', 'circle', 'Ellipse', 'O'],
  ['gradient', 'blend', 'Gradient', 'D'],
  null,
  ['hand', 'hand', 'Pan', 'H'],
  ['zoom', 'zoom-in', 'Zoom', 'Z'],
]
export function drawUI() {
  const a = asset(),
    p = s.p
  $('#top').innerHTML = `<div class="group"><div class="brand">${logo}<span>Sprite<b>forge</b></span></div>${line}
   <button id="project" data-do="project">${I('folder')}<span class="cut">${esc(p.name)}</span>${I('chevron-down', 'tiny')}</button></div>
   <div class="nav">${[
     ['studio', 'pen-tool', 'Studio'],
     ['forge', 'wand-sparkles', 'Create'],
     ['animation', 'clapperboard', 'Animation'],
     ['environment', 'map', 'Environment'],
     ['center', 'sparkles', 'AI Center'],
   ]
     .map(([id, ic, n]) => B(id, ic, n, id === s.mode ? 'sel' : '', n))
     .join('')}</div>
   <div class="group">${B('undo', 'undo-2', 'Undo (Ctrl+Z)')}${B('redo', 'redo-2', 'Redo (Ctrl+Y)')}${line}${B('referenceWindow', 'image', 'Reference image')}${B('guide', 'circle-help', 'Help')}${B('settings', 'settings', 'Settings')}${B('export', 'download', 'Export asset', 'primary', 'Export')}</div>`
  renderFirstUse()
  $('[data-do=undo]').disabled = !p.undo
  $('[data-do=redo]').disabled = !p.redo
  renderAssets()
  $('#tabs').innerHTML =
    s.tabs
      .map((id) => {
        let doc = p.assets.find((v) => v.id === id)
        return `<div class="tab ${id === s.id ? 'current' : ''}" data-do="open:${id}"><img src="${preview(id)}" alt=""><span class="cut">${esc(doc.name)}</span>${B('close:' + id, 'x', 'Close tab')}</div>`
      })
      .join('') + B('new', 'plus', 'Add asset')
  if ($('.current')) $('.current').scrollIntoView({ block: 'nearest', inline: 'nearest' })
  $('#blank').innerHTML = a
    ? ''
    : `<h2>${esc(t('Start a new asset'))}</h2>${B('create', 'plus', 'Create canvas', 'primary', 'Create canvas')}${B('import', 'import', 'Import PNG', 'outline', 'Import PNG')}${B('guide', 'circle-help', 'Quick start', 'outline', 'Quick start')}`
  for (let el of ['#board', '#rail', '#view', '#options', '#dock']) $(el).hidden = !a
  inspector()
  renderPalette()
  if (a) {
    options()
    dock()
    renderImage()
    layout()
  }
  $('footer').innerHTML =
    `${B('toggleleft', 'panel-left', 'Toggle library')}${line}<button data-do="center"><i class="dot"></i>${esc(t('Engine ready'))}</button>${line}<button data-do="tools">${I('cable')}${esc(t('MCP tools'))}</button>${grow}
    ${a ? `<span>${a.width} × ${a.height} px</span>${line}<span class="wideOnly">RGBA</span>${line}<span class="wideOnly">${esc(t('Frame count: {count}', { count: a.frames.length }))}</span>${line}` : ''}
    <button data-do="history">${I('cloud-check')}${esc(t('Saved locally'))}</button>${line}${B('toggleright', 'panel-right', 'Toggle inspector')}`
  icons()
}
let assetFilterMarkup
function renderAssets() {
  let p = s.p
  const filter = $('#filter')
  const filterMarkup =
    `<button data-do="filter"><span class="cut">${esc(t(s.filter))}</span>${I('chevron-down')}</button>${grow}${B('thumbs', 'layout-grid', 'Grid view', s.list ? '' : 'selected')}${B('list', 'list', 'List view', s.list ? 'selected' : '')}`
  if (filterMarkup !== assetFilterMarkup) {
    const focused = filter.contains(document.activeElement) ? document.activeElement.dataset.do : null
    filter.innerHTML = filterMarkup
    assetFilterMarkup = filterMarkup
    if (focused) [...filter.querySelectorAll('button')].find(button => button.dataset.do === focused)?.focus({ preventScroll:true })
  }
  const inScope = p.assets.filter(
    (a) =>
      s.filter === 'All assets'
        ? a.status !== 'Archived'
        : s.filter === 'Favorites'
          ? a.favorite
          : s.filter === 'Archived'
            ? a.status === 'Archived'
            : a.category === s.filter,
  )
  const items = inScope.filter(a => assetMatches(a, s.query, t(a.category)))
  const count = t('{visible} of {total} assets', {visible:items.length,total:inScope.length})
  if ($('#asset-search-count').textContent !== count) $('#asset-search-count').textContent = count
  const container = $('#assets')
  if (container.classList.contains('list') !== !!s.list) container.classList.toggle('list', !!s.list)
  renderAssetCards(container, {
    projectId: p.id, assets: p.assets, items, selectedId: s.id, preview,
    favoriteLabel: t('Favorite'), emptyLabel: t('No assets found'),
    makeStar: () => lucide.createElement(lucide.Star, { class:'lucide lucide-star', 'aria-hidden':'true' }),
  })
}
const inkLabels={normal:'Normal ink', 'alpha-lock':'Alpha-lock ink', 'shade-ramp':'Shade-ramp ink'}
function options() {
  let [, ic, title] = tools.find((t) => t?.[0] === s.tool)
  if(s.tool==='select'){
    if(['rectangle-add','mask-add'].includes(s.selectMode)){ic='plus';title='Add to selection'}
    else if(['rectangle-remove','mask-remove'].includes(s.selectMode)){ic='minus';title='Subtract from selection'}
    else if(selectionLasso(s.selectMode)){ic='scan';title=s.selectMode==='lasso-add'?'Add with lasso':s.selectMode==='lasso-remove'?'Subtract with lasso':'Freehand lasso'}
  }
  let shape = ['rectangle', 'ellipse'].includes(s.tool)
  const axes = s.mirror !== 'none' && !asset().skeleton && ['x', 'y'].map(axis => (s.mirror === axis || s.mirror === 'both')
    ? '<input id="mirror-axis-' + axis + '" type="number" min="-4096" max="4096" step="0.5" value="' +
      (s['mirror' + axis.toUpperCase()] ?? '') + '" placeholder="' + esc(t('Center')) + '" style="width:5ch" aria-label="' +
      esc(t(axis === 'x' ? 'Mirror X axis' : 'Mirror Y axis')) + '" title="' + esc(t('Mirror axes use integer or half-pixel coordinates. Blank uses the layer center.')) + '">' : '').join('')

  $('#options').innerHTML =
    `<button class="toolname" data-do="toolsMenu">${I(ic)}<span>${esc(t(title))}</span>${I('chevron-down', 'tiny')}</button>${line}
  <div class="control"><span>${esc(t('Size'))}</span><div class="row step">${B('smaller', 'minus', 'Smaller')}<input id="size" type="number" min="1" max="64" value="${s.size}" aria-label="${esc(t('Brush size'))}"><span>px</span>${B('larger', 'plus', 'Larger')}</div></div>
  <div class="control"><span>${esc(t('Opacity'))}</span><input type="range" min="1" max="100" id="opacity" aria-label="${esc(t('Brush opacity'))}" value="${s.opacity}"><span id="pct">${s.opacity}%</span></div>
  ${s.tool === 'select' ? B('selectionOptions', 'scan', 'Selection controls', 'active') : B('brushSettings', 'brush', 'Brush settings', s.brush.name || s.radial > 1 ? 'active' : '')}
  ${['pencil','fill','line','rectangle','ellipse','gradient'].includes(s.tool)&&!s.paintTiles?B('inkMenu','droplet',inkLabels[s.inkMode],s.inkMode==='normal'?'':'active',inkLabels[s.inkMode]):''}
  ${supportsMaterialBrushStudio(asset(),layer())?B('materialBrushToolbar','brush','Material brush studio','','Material brush studio'):''}
  ${s.inkMode==='shade-ramp'&&['pencil','fill','line','rectangle','ellipse'].includes(s.tool)&&!s.paintTiles?B('shadeStep','arrow-up-down',s.shadeStep===1?'Lighten':'Darken','active',s.shadeStep===1?'Lighten':'Darken'):''}
  ${asset().grid ? B('paintTiles', 'map', 'Paint terrain · right click for background', s.paintTiles ? 'active' : '') : asset().tileset ? B('makeMap', 'map', 'Build tilemap', 'soft', 'Tilemap') : ''}
  ${shape ? B('filled', 'paint-bucket', 'Fill shape', s.filled ? 'active' : '') : ''}${grow}
  <div class="group">${s.tool === 'pencil' ? B('pixelPerfect', 'crosshair', 'Pixel Perfect', s.pixelPerfect ? 'active' : '') : ''}${B('mirror', 'flip-horizontal-2', 'Mirror drawing', s.mirror !== 'none' ? 'active' : '')}${axes || ''}${B('grid', 'grid-3x3', 'Pixel grid', s.grid ? 'active' : '')}${B('snap', 'magnet', 'Snap to tile grid', s.snap ? 'active' : '')}${line}${B('focus', 'maximize', 'Focus mode (F)')}</div>`
  $('#rail').innerHTML =
    tools
      .map((t) =>
        t
          ? B('tool:' + t[0], t[1], t[2] + ' (' + t[3] + ')', t[0] === s.tool ? 'active' : '')
          : '<div class="sep"></div>',
      )
      .join('') +
    B('nativePath','pentagon','Native polygon and path')+
    `<div class="sep"></div><button class="swatch" data-do="color" title="Foreground · X to swap" aria-label="${esc(t('Foreground color'))}" style="--fg:${s.fg};--bg:${s.bg}"></button>`
  if(s.inkMode==='shade-ramp'&&['pencil','fill','line','rectangle','ellipse'].includes(s.tool)&&!s.paintTiles){
    const opacity=$('#opacity');opacity.disabled=true;opacity.value=100;opacity.title=t('Shade mode always works at full opacity.');$('#pct').textContent='100%'
  }
  $('#size').onchange = (e) => {
    s.size = Math.max(1, Math.min(64, Math.round(+e.target.value || 1)))
    options()
    icons()
  }
  const perfect = $('#options [data-do=pixelPerfect]')
  if (perfect) {
    perfect.setAttribute('aria-pressed', String(s.pixelPerfect))
    perfect.title = t('Pixel Perfect works with an unmasked 1 px solid pencil.')
  }
  for (const axis of ['x','y']) {
    const input = $('#mirror-axis-' + axis)
    if (input) input.onchange = () => {
      const key = 'mirror' + axis.toUpperCase()
      if (!input.validity.valid) { input.value = s[key] ?? ''; return }
      setMirrorAxis(axis, input.value === '' ? undefined : Number(input.value))
    }
  }
  $('#opacity').oninput = (e) => {
    $('#pct').textContent = (s.opacity = +e.target.value) + '%'
  }
  $('#canvas').style.imageRendering = asset().renderer && asset().renderer !== 'pixel' ? 'auto' : 'pixelated'
  $('#board').style.cursor = rigEditing(asset()) ? 'move' :
    { hand: 'grab', move: 'move', zoom: 'zoom-in', picker: 'copy' }[s.tool] || 'crosshair'
  mirrorGuides.render()
}
function inspector() {
  const a = asset(),
    l = layer(),
    node = $('#insBody'),
    scroll = $('.layerlist')?.scrollTop || 0
  $('#insTabs').innerHTML =
    B('layers', 'layers', 'Layers', s.ins === 'layers' ? 'sel' : '', 'Layers') +
    B('properties', 'sliders-horizontal', 'Properties', s.ins === 'properties' ? 'sel' : '', 'Properties') +
    B('layerMenu', 'ellipsis', 'Layer actions')
  if (!a || !l) {
    node.innerHTML = ''
    return
  }
  if (s.ins === 'properties') {
    const aiDemo = a.source === 'Sample artwork' && a.provenance === 'Built-in image_gen · sample/PROMPTS.md'
    const localIllustration = a.source === 'Procedural' && !!a.generator?.kind && !!a.artVersion
    const origin = aiDemo ? 'Imported demo sample (AI-generated original)'
      : localIllustration ? 'Generated locally from a SpriteForge recipe' : a.source
    node.innerHTML = `<div class="props">
      <h3>${esc(a.name)}</h3>
      ${a.tileset ? B('makeMap', 'map', 'Build tilemap', 'outline', 'Build tilemap') : ''}
      ${a.buildingConstruction?B('editBuildingPlan','blocks','Edit building plan','outline','Edit building plan'):''}
      <div class="row muted">${a.width} × ${a.height} px ${grow}v${a.version}</div>
      <div class="row">${esc(t(a.category))} ${grow}<span class="accent">${esc(t(a.status))}</span></div>
      <small data-asset-origin>${esc(t(origin))} · ${esc(a.perspective)}</small>
      ${aiDemo ? `<small>${esc(t('This bundled illustration is not a local generator result.'))}</small>` : ''}
      ${B('metadata', 'pencil', 'Edit properties', 'outline', 'Edit properties')}${B('resize', 'scaling', 'Resize canvas', 'outline', 'Resize canvas')}
      ${B('adjust', 'sun', 'Color adjustments', 'outline', 'Color adjustments')}${B('quality', 'scan-line', 'Quality lab', 'outline', 'Quality lab')}
      ${supportsMaterialBrushStudio(a,l)?B('materialBrushStudio','brush','Material brush studio','outline','Material brush studio'):''}
      ${l?.hasNativeContour?B('editNativeContour','pentagon','Edit saved native contour','outline','Edit saved native contour'):''}
      ${supportsPixelEffects(a, l)
        ? B('pixelEffects', 'wand-sparkles', 'Pixel effects', 'outline', 'Pixel effects') : ''}
      ${supportsComponentAssembly(a)?B('componentAssembly','layers','Component assembly','outline','Component assembly'):''}
      ${supportsModularAssembly(a)?B('modularAssembly','layers','Modular construction','outline','Modular construction')+(supportsModularSpan(s.p.assets)?B('modularSpan','layers','Repeat modular span','outline','Repeat modular span'):'')+(!a.approved?B('modularComponent','link','Component sockets','outline','Component sockets'):''):''}
      ${supportsNineSlice(a) ? B('nineSlice','scan','9-Slice panel','outline','9-Slice panel') : ''}
      ${a.styleFamily
        ? B('styleFamily', 'shapes', 'Style Family', 'soft', 'Style Family')
        : a.layers.some(x=>x.vector?.paths?.length)
          ? B('adoptStyleFamily', 'shapes', 'Link styles from this drawing', 'outline', 'Link styles from this drawing') : ''}
      ${a.artVersion ? B('remix', 'wand-sparkles', 'Change style', 'soft', 'Change style') : ''}
      ${a.generator?.motion === 'modular-study' && a.skeleton ? B('characterAppearance', 'shirt', 'Swap appearance', 'soft', 'Swap appearance') + B('hairPalette', 'palette', 'Map hair colors', 'outline', 'Map hair colors') : a.source === 'Character template' && a.generator?.revision === 2 ? B('characterVariant', 'user-round', 'Create character variant', 'soft', 'Create character variant') : ''}
      ${a.generator?.motion === 'modular-study' && a.skeleton && (!a.generator.bodyShape || a.generator.bodyShape === 'standard') ? B('bodyVariant', 'person-standing', 'Create body variant', 'outline', 'Create body variant') : ''}
      ${supportsNumericBody(a) ? B('numericBody', 'person-standing', 'Custom body proportions', 'outline', 'Custom body proportions') : ''}
      ${a.generator?.motion === 'modular-study' && a.skeleton ? B('secondaryMotion', 'wind', 'Secondary motion', 'outline', 'Secondary motion') : ''}
      ${a.directionSet && Object.values(a.directionSet.members).includes(a.id) ? `<div class="row direction-nav">${directionEntries(a).map(([direction, id]) => B('open:' + id, '', directionLabels[direction] || direction, id === a.id ? 'active' : 'outline', directionLabels[direction] || direction)).join('')}</div>` + (a.generator?.motion === 'modular-study' ? B('directionAppearance', 'shirt', 'Swap appearance in all directions', 'soft', 'Swap appearance in all directions') : '') + B('duplicateDirectionSet', 'copy', 'Duplicate all directions', 'outline', 'Duplicate all directions') : ''}
      ${B('duplicate', 'copy', 'Duplicate asset', 'outline', 'Duplicate asset')}
      <small>Asset ID · ${a.id}</small></div>`
    return
  }
  node.innerHTML = `<div class="row blend"><select aria-label="${esc(t('Blend mode'))}" id="blend">${['Normal', 'Multiply', 'Screen', 'Add'].map((v) => `<option value="${v.toLowerCase()}" ${l.blend === v.toLowerCase() ? 'selected' : ''}>${esc(t(v))}</option>`).join('')}</select>${esc(t('Opacity'))}<label class="field"><input aria-label="${esc(t('Layer opacity'))}" id="alpha" type="number" min="0" max="100" value="${Math.round(l.opacity * 100)}">%</label></div>
  <div class="layerlist">${[...a.layers]
    .reverse()
    .map(
      (
        v,
      ) => `<div class="layer ${v.id === s.layer ? 'chosen' : ''} ${v.visible ? '' : 'hidden'}" data-do="selectLayer:${v.id}" data-layer="${v.id}" draggable="true">
    ${B('visible:' + v.id, v.visible ? 'eye' : 'eye-off', v.visible ? 'Hide layer' : 'Show layer', v.visible ? 'on' : '')}
    <div class="thumb"><img draggable="false" src="${preview(a.id, s.frame, v.id)}" alt=""></div><span class="cut grow">${esc(v.name)}</span>
    ${B('lock:' + v.id, v.locked ? 'lock' : 'lock-open', v.locked ? 'Unlock' : 'Lock', v.locked ? 'on' : '')}
  </div>`,
    )
    .join('')}</div>
  <div class="row layerActions">${B('newLayer', 'plus', 'New layer')}${B('copyLayer', 'copy', 'Duplicate layer')}${B('splitLayer', 'scissors', 'Separate selected pixels')}${B('up', 'arrow-up', 'Move up')}${B('down', 'arrow-down', 'Move down')}${grow}${B('deleteLayer', 'trash-2', 'Delete layer')}</div>`
  $('.layerlist').scrollTop = scroll
  $('#alpha').onchange = (e) => run(patchLayer({ opacity: +e.target.value / 100 }))
  $('#blend').onchange = (e) => run(patchLayer({ blend: e.target.value.toLowerCase() }))
}
function renderPalette() {
  const st = s.p.style
  $('#palette').innerHTML =
    `<div class="row heading">${I('palette')}${esc(t('Color Palette'))}${grow}${B('addColor', 'plus', 'Add foreground to palette')}${B('paletteMenu', 'ellipsis', 'Palette options')}</div>
  <button data-do="style" class="field"><span class="cut">${esc(st.name)}</span>${grow}<small>${st.palette.length}</small>${I('chevron-down', 'tiny')}</button>
  <div class="colors">${st.palette.map((c) => `<button style="background:${c}" class="${s.fg === c ? 'picked' : ''}" aria-label="${c}" title="${c}" data-do="pick:${c}"></button>`).join('')}</div>
  <div class="row colorpick"><button data-do="color" aria-label="${esc(t('Choose foreground'))}" style="background:${s.fg}"></button><input id="hex" value="${s.fg}" aria-label="${esc(t('Color hex'))}" maxlength="7">${B('tool:picker', 'pipette', 'Pick from canvas')}${B('swap', 'arrow-left-right', 'Swap foreground and background')}</div>`
  $('#hex').onchange = (e) => {
    let c = e.target.value.replace(/^#/, '')
    if (/^[0-9a-f]{6}$/i.test(c)) pick('#' + c.toLowerCase())
    else e.target.value = s.fg
  }
}
function pick(c) {
  s.fg = c
  renderPalette()
  if ($('.swatch')) $('.swatch').style.cssText = `--fg:${s.fg};--bg:${s.bg}`
  icons()
}
function dock() {
  const a = asset()
  $('#dock').className = s.fold ? 'folded' : ''
  if (s.mode === 'animation') {
    $('#dock').innerHTML =
      `<div class="row">${B('play', playing ? 'pause' : 'play', 'Play / pause', 'accent')}<strong>${esc(t('Timeline'))}</strong>${B('prev', 'skip-back', 'Previous frame')}<span id="frameNo">${playing?.noVisible ? '—' : s.frame + 1} / ${a.frames.length}</span><span id="playbackStatus" role="status">${playing?.waiting ? esc(t('Buffering animation frame…')) : ''}</span>${B('next', 'skip-forward', 'Next frame')}${B('time', 'timer', 'Frame settings', '', a.frames[s.frame].duration + ' ms')}${grow}${B('directionBoard', 'grid-2x2', 'Animation preview board')}${B('onion', 'layers', 'Onion skin', s.onion ? 'active' : '')}${B('onionSettings', 'settings-2', 'Onion skin settings')}${B('tracks', 'rows-3', 'Layer tracks', s.tracks ? 'active' : '')}${B('keyframe', 'diamond', 'Edit keyframe')}${B('timelineMenu', 'ellipsis', 'Timeline tools')}${B('ping', 'repeat', 'Ping-pong', s.ping ? 'active' : '')}${B('loop', 'wand-sparkles', 'Create loop', '', 'Loop')}${B('delFrame', 'trash-2', 'Delete frame')}</div>
    <div class="row timeline-selection-controls">
      <label class="timeline-rate">${esc(t('Preview speed'))}
        <select id="playbackRate" aria-label="${esc(t('Preview speed'))}">${playbackRates.map((rate) =>
          `<option value="${rate}"${rate === s.playbackRate ? ' selected' : ''}>${rate}×</option>`).join('')}</select>
      </label>
      ${!a.approved || a.skeleton ? B('rigMenu', 'bone', 'Rig tools', 'outline', 'Rig') : ''}
      ${canEditCanvasRig(a) ? `<button type="button" data-do="rigEdit" aria-pressed="${s.rigEdit}" class="${s.rigEdit ? 'active' : ''}">${I('move')}${esc(t('Canvas rig edit'))}</button>` : ''}
      <button type="button" data-do="frameSelectionMode" aria-pressed="${s.frameSelectionMode}">${esc(t('Select frames'))}</button>
      ${s.frameSelection.size ? B('editSelected', 'layers', 'Edit selected frames', 'soft', 'Edit selected frames') +
        B('clearFrameSelection', 'x', 'Clear frame selection') : ''}
      <output aria-live="polite">${s.frameSelection.size ? esc(t('{count} frames selected', { count: s.frameSelection.size })) : ''}</output>
    </div>
    <div class="frames" aria-label="${esc(t('Timeline frames'))}">${a.frames.map((f, i) => {
      const marked = s.frameSelection.has(i)
      return `<button data-do="frame:${i}" aria-label="${esc(t('Frame {number}', { number: i + 1 }))}" aria-pressed="${marked}" aria-current="${s.frame === i ? 'step' : 'false'}" class="${s.frame === i ? 'active ' : ''}${marked ? 'frame-marked' : ''}"><img loading="lazy" src="${preview(a.id, i)}" alt=""><span>${i + 1}</span></button>`
    }).join('')}${B('dupFrame', 'plus', 'Duplicate frame')}</div>`
    $('#playbackRate').onchange = ({ target }) => updatePlaybackRate(Number(target.value))
    if (rigEditing(a)) {
      const controls = document.createElement('div')
      controls.className = 'rig-edit-controls'
      const operation = rigOperation(a)
      controls.innerHTML = `<label>${esc(t('Rig canvas action'))}
        <select id="rigOperation" aria-label="${esc(t('Rig canvas action'))}" ${playing ? 'disabled' : ''}>
          <option value="move">${esc(t('Move joint'))}</option>
          <option value="rotate">${esc(t('Rotate FK bone'))}</option>
          ${a.skeleton.chains.length ? `<option value="ik">${esc(t('Drag IK target'))}</option>` : ''}
        </select></label>
        <label ${operation === 'ik' ? 'hidden' : ''}>${esc(t('Selected bone'))}
        <select id="rigBone" aria-label="${esc(t('Selected bone'))}" ${playing ? 'disabled' : ''}>
          <option value="">${esc(t('Select a visible joint'))}</option>
          ${a.skeleton.bones.map(b => `<option value="${esc(b.id)}">${esc(b.id)}</option>`).join('')}
        </select></label>
        ${operation === 'ik' ? `<label>${esc(t('IK chain'))}
          <select id="rigChain" aria-label="${esc(t('IK chain'))}" ${playing ? 'disabled' : ''}>
            <option value="">${esc(t('Choose an IK chain'))}</option>
            ${a.skeleton.chains.map(c => `<option value="${esc(c.id)}">${esc(c.id)}</option>`).join('')}
          </select></label>` : ''}
        ${operation !== 'ik' ? B('rigBonePose', 'bone', 'Edit selected bone pose', 'outline', 'Edit selected bone pose') : ''}
        ${a.skeleton.chains.length && operation !== 'rotate' ? B('ikTarget', 'crosshair', 'Edit IK target', 'outline', 'Edit IK target') : ''}
        <span class="rig-edit-hint" role="status"></span><output class="rig-live" aria-live="polite"></output>`
      $('#dock .timeline-selection-controls').after(controls)
      $('#rigOperation').value = operation
      $('#rigOperation').onchange = ({target}) => {
        if (drag?.tool === 'rig-joint' || drag?.tool === 'move') cancelCanvasDrag()
        s.rigOperation = target.value
        dock()
        layout()
        renderSkeletonOverlay(a)
        icons()
      }
      $('#rigBone').onchange = ({ target }) => {
        if (drag?.tool === 'rig-joint' || drag?.tool === 'move') cancelCanvasDrag()
        s.rigSelection = target.value ? { assetId: a.id, boneId: target.value } : null
        refreshRigControls(a)
        renderSkeletonOverlay(a)
      }
      if ($('#rigChain')) $('#rigChain').onchange = ({ target }) => {
        if (drag?.tool === 'rig-joint' || drag?.tool === 'move') cancelCanvasDrag()
        s.rigChain = target.value ? { assetId: a.id, chainId: target.value } : null
        refreshRigControls(a)
        renderSkeletonOverlay(a)
      }
      refreshRigControls(a)
    }
    $('#dock [data-do="time"]').insertAdjacentHTML(
      'afterend', B('frameSfx', 'volume-2', 'Frame sound', a.frames[s.frame].sfx ? 'active' : ''),
    )
    $('#dock [data-do="tracks"]').insertAdjacentHTML(
      'afterend', B('solo', 'scan-eye', 'Solo selected layer', s.solo ? 'active' : ''),
    )
    if (a.frames[s.frame].tag)
      $('#dock [data-do="time"]').insertAdjacentHTML('afterend', B('clipSettings', 'list-video', 'Clip settings'))
    if (a.skeleton)
      $('#dock [data-do="tracks"]').insertAdjacentHTML('afterend', B('skeletonOverlay', 'bone', 'Show skeleton', s.skeletonOverlay ? 'active' : ''))
    const tags = new Set(a.frames.map((f) => f.tag))
    if (s.clip && a.frames[s.frame].tag !== s.clip) s.clip = ''
    if (tags.size > 1) {
      const picker = document.createElement('select')
      picker.id = 'clip'
      picker.setAttribute('aria-label', t('Animation clip'))
      picker.add(new Option(t('All frames'), ''))
      for (const tag of tags) if (tag) picker.add(new Option(animationLabel(tag), tag))
      picker.value = s.clip || ''
      picker.onchange = () => {
        stop()
        s.clip = picker.value
        s.frameSelection.clear()
        s.frameAnchor = null
        setFrame(s.clip ? clipOrder(a, s.clip)[0] : 0)
      }
      $('#frameNo').after(picker)
    }
    if (s.tracks) {
      const tracks = document.createElement('div')
      tracks.className = 'tracks'
      tracks.innerHTML = [...a.layers]
        .reverse()
        .map(
          (l) =>
            `<div class="trackRow ${l.id === s.layer ? 'selected' : ''}"><button data-do="selectLayer:${l.id}"><span class="cut">${esc(l.name)}</span></button>${a.frames
              .map((f, i) => {
                const o = f.overrides[l.id]
                return `<button data-do="cel:${l.id}:${i}" data-index="${i}" title="${esc(l.name)} · ${i + 1} · ${esc(animationLabel(f.tag))} (${f.duration}ms)" class="${s.frame === i ? 'now' : ''}">${o?.cel ? '■' : o ? '◆' : '·'}</button>`
              })
              .join('')}</div>`,
        )
        .join('')
      $('#dock').append(tracks)
      const selected = tracks.querySelector('.selected .now')
      selected?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
      tracks.scrollLeft = Math.max(0, s.frame * 27 - tracks.clientWidth / 2 + 120)
    }
    $('.frames .active')?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    return
  }
  $('#dock').innerHTML =
    `<div class="row"><strong>${I('sparkles')}${esc(t('AI Assistant'))}</strong>${grow}<button data-do="provider">${I('cpu')} ${esc(t('Local generator'))} ${I('chevron-down')}</button>${line}${B('history', 'history', 'Operation history')}${B('fold', s.fold ? 'chevron-up' : 'chevron-down', 'Collapse assistant')}</div>
    ${s.fold ? '' : `<form id="prompt">${B('attach', 'plus', 'Input options')}<input id="task" autocomplete="off" placeholder="${esc(t('Describe an asset or edit the current one...'))}" aria-label="${esc(t('Describe a task'))}" value="${esc(s.prompt)}">${B('promptSettings', 'sliders-horizontal', 'Generation parameters')}<button class="primary" aria-label="${esc(t('Run task'))}">${I('arrow-up')}</button></form>`}`
  if ($('#task')) {
    $('#task').oninput = (e) => (s.prompt = e.target.value)
    $('#prompt').onsubmit = (e) => {
      e.preventDefault()
      run(action('submitPrompt'))
    }
  }
}
export function fit() {
  s.zoom = 0
  s.dx = 0
  s.dy = 0
}
function layout() {
  const a = asset()
  if (!a) return
  let w = $('#workspace').clientWidth,
    h = $('#workspace').clientHeight
  let factor = Math.max(0.04, Math.min((w - 110) / a.width, (h - 96) / a.height))
  let z = s.zoom || Math.max(0.04, Math.round(factor * 20) / 20)
  s.actual = z
  Object.assign($('#board').style, {
    width: Math.round(a.width * z) + 'px',
    height: Math.round(a.height * z) + 'px',
    left: Math.round(w / 2 + 20 + s.dx) + 'px',
    top: Math.round(h / 2 - 14 + s.dy) + 'px',
  })
  $('#board').classList.toggle('solid', !!s.flat)
  $('#grid').hidden = !s.grid
  let step = z < 4 ? a.tileSize : 1
  $('#grid').style.backgroundSize = `${(100 * step) / a.width}% ${(100 * step) / a.height}%`
  if ($('#view').dataset.z !== String(z)) {
    $('#view').dataset.z = z
    $('#view').innerHTML =
      B('out', 'minus', 'Zoom out') +
      `<button data-do="zoomMenu">${Math.round(z * 100)}% ${I('chevron-down')}</button>` +
      B('in', 'plus', 'Zoom in') +
      line +
      B('fit', 'scan', 'Fit to view (0)') +
      B('flat', 'blend', 'Toggle checkerboard')
    icons()
  }
  if (rigEditing(a) && drag?.tool !== 'rig-joint') renderSkeletonOverlay(a)
}
const pendingPreview = new WeakMap()
function showImage(url, canvas, alpha = 1) {
  if (canvas.dataset.url === url && (canvas.dataset.ready === url || pendingPreview.has(canvas))) return
  canvas.dataset.url = url
  delete canvas.dataset.ready
  const img = new Image()
  pendingPreview.set(canvas, img)
  img.onload = () => {
    if (canvas.dataset.url !== url || pendingPreview.get(canvas) !== img) return
    pendingPreview.delete(canvas)
    canvas.width = img.width
    canvas.height = img.height
    const ctx = canvas.getContext('2d')
    ctx.globalAlpha = alpha
    ctx.drawImage(img, 0, 0)
    canvas.dataset.ready = canvas.dataset.presented = url
  }
  img.onerror = () => {
    if (pendingPreview.get(canvas) === img) pendingPreview.delete(canvas)
  }
  img.src = url
}
export function applyOnionSettings(options) {
  s.onionOptions = onionPreferences(options)
  remember('spriteforge.onion', JSON.stringify(s.onionOptions))
  renderOnion(asset())
}
function renderOnion(a, solo = s.solo ? s.layer : '') {
  const container = $('#onion')
  if (!a || s.mode !== 'animation' || !s.onion || playing) return drawOnion(container, [], 0)
  // Even from the full timeline, the ghosts belong to the current clip.
  const tag = a.frames[s.frame].tag
  const sequence = clipOrder(a, tag)
  const position = activeClipTag(a) === tag ? clipPosition(sequence) : sequence.indexOf(s.frame)
  const { previous, next, opacity } = s.onionOptions
  drawOnion(container, onionNeighbors(sequence, position, previous, next),
    opacity, (frame) => preview(a.id, frame, solo))
}
function canEditCanvasRig(a) {
  return Boolean(a?.skeleton && !a.approved && !a.styleFamily)
}
function rigEditing(a = asset()) {
  return s.mode === 'animation' && s.rigEdit && canEditCanvasRig(a)
}
function selectedRigBone(a) {
  const id = s.rigSelection?.assetId === a.id ? s.rigSelection.boneId : null
  return a.skeleton?.bones.some(b => b.id === id) ? id : null
}
function activeRigTargets(a, index = s.frame) {
  return Object.keys(a.frames[index]?.ikTargets ?? {}).length > 0
}
function rigOperation(a) {
  return s.rigOperation === 'ik' && !a.skeleton?.chains.length ? 'move' : s.rigOperation
}
function selectedRigChain(a) {
  const id = s.rigChain?.assetId === a.id ? s.rigChain.chainId : null
  return a.skeleton?.chains.find(c => c.id === id) ?? null
}
const roundRig = v => Math.round(v * 1000) / 1000
const rigDegrees = r => r * 180 / Math.PI
const rigAngleDelta = (a,b) => Math.atan2(Math.sin(a-b), Math.cos(a-b))
function rigReadout(value = '') {
  const out = $('.rig-live')
  if (out) out.textContent = value
}
function refreshRigControls(a) {
  if (!rigEditing(a)) return
  const select = $('#rigBone'), edit = $('[data-do="rigBonePose"]'), hint = $('.rig-edit-hint')
  const id = selectedRigBone(a), op = rigOperation(a), chain = selectedRigChain(a)
  if (select) { select.value = id ?? ''; select.disabled = Boolean(playing) }
  if ($('#rigChain')) { $('#rigChain').value = chain?.id ?? ''; $('#rigChain').disabled = Boolean(playing) }
  if (edit) edit.disabled = !id || Boolean(playing)
  if (hint) hint.textContent = t(op === 'ik'
    ? 'Select a chain and drag its target. Unreachable poses are not saved.'
    : op === 'rotate'
      ? activeRigTargets(a)
        ? 'FK rotation is disabled while IK targets are active. Use Drag IK target.'
        : 'Select a bone and drag the rotation handle. Artwork updates on release.'
      : activeRigTargets(a)
        ? 'Joint translation is disabled while IK targets are active. Use Edit IK target.'
        : 'Drag a joint to translate its local offset. Artwork updates on release.')
  if (op === 'rotate' && id) {
    const limits=a.skeleton.bones.find(b=>b.id===id)?.rotationLimits
    const angle=a.frames[s.frame].bonePose?.[id]?.degrees??0
    rigReadout(t('Local angle: {angle}°',{angle:roundRig(Math.min(limits?.max??360,Math.max(limits?.min??-360,angle)))}))
  }
  else if (op === 'ik' && chain) rigReadout(t(a.frames[s.frame].ikTargets?.[chain.id] ? 'Pinned target' : 'Drag the end joint to pin a new target'))
  else rigReadout()
}
// The rotation handle has a screen-space radius, and is placed inside the
// artboard even for edge joints. Its orientation is only an interaction guide.
function rigRotationHandle(a, joint, rect) {
  const px = rect.width / a.width, py = rect.height / a.height
  if (!(px>0&&py>0)) return null
  const radius = Math.min(30, Math.max(12, Math.min(rect.width, rect.height) * .18))
  const inside = p => p.x + .5 >= 0 && p.y + .5 >= 0 && p.x + .5 < a.width && p.y + .5 < a.height
  if (!inside(joint)) return null
  for (const shift of [0, Math.PI, Math.PI/2, -Math.PI/2]) {
    const ang = joint.angle + shift
    const length = radius / Math.hypot(px * Math.cos(ang),py * Math.sin(ang))
    const point = {x:joint.x + Math.cos(ang)*length,y:joint.y + Math.sin(ang)*length}
    if (inside(point)) return point
  }
  return null
}
function rigIKPoint(frame, chain, joints) {
  const target = frame.ikTargets?.[chain.id]
  if (!target) { const j = joints.get(chain.endId); return [j.x,j.y] }
  return Array.isArray(target) ? target : skeletonToWorld({joint:joints.get(target.boneId),pivot:[0,0]},...target.offset)
}
function renderSkeletonOverlay(a, proposed, proposedFrame, invalid = false) {
  const bones = $('#skeleton-overlay')
  const editing = rigEditing(a), op = editing && rigOperation(a)
  $('#board').classList.toggle('rig-editing', editing)
  $('#board').dataset.rigOperation = op || ''
  delete bones.dataset.rigHandle
  bones.hidden = !((s.skeletonOverlay || editing) && s.mode === 'animation' && a?.skeleton)
  if (bones.hidden) return
  bones.width = a.width * 4
  bones.height = a.height * 4
  const ctx = bones.getContext('2d')
  ctx.scale(4, 4)
  ctx.lineWidth = 0.35
  ctx.strokeStyle = proposed ? '#8ed7f8' : '#fde58a'
  ctx.fillStyle = '#d4fbff'
  const frame = proposedFrame ?? a.frames[s.frame]
  const joints = proposed ?? solveSkeleton(a.skeleton, frame)
  for (const bone of a.skeleton.bones) {
    const { x, y } = joints.get(bone.id)
    const parent = joints.get(bone.parentId)
    if (parent) {
      ctx.beginPath()
      ctx.moveTo(parent.x + 0.5, parent.y + 0.5)
      ctx.lineTo(x + 0.5, y + 0.5)
      ctx.stroke()
    }
    ctx.fillRect(x + 0.2, y + 0.2, 0.6, 0.6)
  }
  const chosen = editing && op !== 'ik' && selectedRigBone(a)
  const rect = $('#board').getBoundingClientRect()
  if (chosen) {
    const {x,y} = joints.get(chosen)
    ctx.strokeStyle = '#ff835e'
    ctx.lineWidth = 0.35
    ctx.beginPath()
    ctx.arc(x + .5, y + .5, .85, 0, Math.PI * 2)
    ctx.stroke()
    ctx.fillStyle = '#ff835e'
    ctx.fillRect(x + .27, y + .27, .46, .46)
    if (op === 'rotate' && !playing && !activeRigTargets(a)) {
      const handle = rigRotationHandle(a,joints.get(chosen),rect)
      if (handle) {
        ctx.beginPath()
        ctx.moveTo(x+.5,y+.5); ctx.lineTo(handle.x+.5,handle.y+.5);ctx.stroke()
        ctx.beginPath(); ctx.arc(handle.x+.5,handle.y+.5,Math.max(.65,5*a.width/rect.width),0,Math.PI*2)
        ctx.fill();ctx.stroke()
        bones.dataset.rigHandle=JSON.stringify({operation:op,boneId:chosen,...handle})
      }
    }
  }
  if (op === 'ik' && !playing) {
    const chain = selectedRigChain(a)
    if (!chain) return
    const [x,y]=rigIKPoint(frame,chain,joints), end=joints.get(chain.endId)
    const r=Math.max(.65,5*a.width/Math.max(1,rect.width))
    ctx.strokeStyle=invalid?'#ff566e':'#9bf1b7';ctx.fillStyle=ctx.strokeStyle;ctx.lineWidth=.35
    ctx.beginPath();ctx.moveTo(end.x+.5,end.y+.5);ctx.lineTo(x+.5,y+.5);ctx.stroke()
    ctx.beginPath();ctx.moveTo(x+.5-r,y+.5);ctx.lineTo(x+.5+r,y+.5)
    ctx.moveTo(x+.5,y+.5-r);ctx.lineTo(x+.5,y+.5+r);ctx.stroke()
    ctx.beginPath();ctx.arc(x+.5,y+.5,r,0,Math.PI*2);ctx.stroke()
    if(x+.5>=0&&x+.5<a.width&&y+.5>=0&&y+.5<a.height)
      bones.dataset.rigHandle=JSON.stringify({operation:op,chainId:chain.id,x,y})
  }
}
function renderImage() {
  $('#canvas').style.visibility = ''
  delete $('#overlay').dataset.movePreview
  $('#board').removeAttribute('aria-busy')
  const a = asset()
  if (!a) return
  mirrorGuides.render()
  const solo = s.mode === 'animation' && s.solo ? s.layer : ''
  showImage(preview(a.id, s.frame, solo), $('#canvas'))
  let ov = $('#overlay')
  ov.dataset.url = ''
  ov.width = a.width
  ov.height = a.height
  if (a.hasSelection) showImage(preview(s.id, 0, '', { selection: true }), ov, 0.22)
  renderSkeletonOverlay(a)
  refreshRigControls(a)
  renderOnion(a, solo)
}

function stop() {
  clearTimeout(playbackTimer?.id)
  playbackTimer = null
  if (playing?.pending?.image) {
    const { image } = playing.pending
    image.onload = image.onerror = null
    if (playing.pending.state === 'loading') image.removeAttribute('src')
  }
  playing = null
  const status = $('#playbackStatus')
  if (status) status.textContent = ''
}
export function setFrame(i, refresh = true, position = null) {
  stop()
  return setVisibleFrame(i, refresh, position)
}
// A playback caller may update the timeline only after its frame raster has
// been drawn. Manual navigation still requests its own preview as before.
function setVisibleFrame(i, refresh = true, position = null) {
  if (drag?.tool === 'rig-joint' || drag?.tool === 'move') cancelCanvasDrag()
  let a = asset()
  s.frame = (i + a.frames.length) % a.frames.length
  s.clipPosition = position
  renderImage()
  if (refresh) {
    dock()
    inspector()
    icons()
  } else {
    $('#frameNo').textContent = `${s.frame + 1} / ${a.frames.length}`
    const was = $('.frames .active'), now = $('.frames').children[s.frame]
    was?.classList.remove('active')
    was?.setAttribute('aria-current', 'false')
    now?.classList.add('active')
    now?.setAttribute('aria-current', 'step')
    for (const el of document.querySelectorAll('.trackRow .now')) el.classList.remove('now')
    for (const el of document.querySelectorAll('.trackRow [data-index="' + s.frame + '"]'))
      el.classList.add('now')
  }
}
function activeClipTag(a) {
  const tag = a.frames[s.frame].tag
  return (s.clip === tag || a.frames.every((frame) => frame.tag === tag)) ? tag : ''
}
function clipFrames() {
  const a = asset()
  const tag = activeClipTag(a)
  return tag ? clipOrder(a, tag) : a.frames.map((_, index) => index)
}
function clipPosition(frames) {
  return frames[s.clipPosition] === s.frame ? s.clipPosition : frames.indexOf(s.frame)
}
function queuePlayback(callback, remaining) {
  const rate = s.playbackRate
  const timer = { callback, remaining, started: performance.now(), rate, id: null }
  playbackTimer = timer
  timer.id = setTimeout(() => {
    if (playbackTimer !== timer || !playing) return
    playbackTimer = null
    callback()
  }, Math.max(1, remaining / rate))
}
function updatePlaybackRate(rate) {
  if (!playbackRates.includes(rate)) return
  s.playbackRate = rate
  remember('spriteforge.playbackRate', String(rate))
  if (playbackTimer) {
    const { callback, remaining, started, rate: previous } = playbackTimer
    clearTimeout(playbackTimer.id)
    queuePlayback(callback, Math.max(0, remaining - (performance.now() - started) * previous))
  }
}
function chooseFrame(index, event, focus = false) {
  const a = asset()
  if (!a?.frames[index]) return
  if (event?.shiftKey) {
    const anchor = s.frameAnchor ?? s.frame
    if (!(event.ctrlKey || event.metaKey)) s.frameSelection.clear()
    for (let i = Math.min(anchor, index); i <= Math.max(anchor, index); i++) s.frameSelection.add(i)
    s.frameAnchor = anchor
  } else if (s.frameSelectionMode || event?.ctrlKey || event?.metaKey) {
    if (s.frameSelection.has(index)) s.frameSelection.delete(index)
    else s.frameSelection.add(index)
    s.frameAnchor = index
  } else {
    s.frameSelection.clear()
    s.frameAnchor = index
  }
  setFrame(index)
  if (focus) $(`[data-do="frame:${index}"]`)?.focus({ preventScroll: true })
}
// One image ahead, no atlas-sized preload. An image is prepared without
// touching canvas or timeline; at its turn both become visible together.
function preparePlaybackImage(url) {
  const image = new Image()
  const pending = { url, image, state: 'loading', complete: null }
  function finish(state) {
    if (pending.state !== 'loading') return
    pending.state = state
    image.onload = image.onerror = null
    pending.complete?.()
  }
  image.onload = () => finish('ready')
  image.onerror = () => finish('failed')
  image.src = url
  if (image.complete && image.naturalWidth) finish('ready')
  return pending
}
function showPlaybackImage(pending, canvas) {
  // Cancel any ordinary preview that was still in flight for this canvas.
  pendingPreview.delete(canvas)
  canvas.width = pending.image.naturalWidth
  canvas.height = pending.image.naturalHeight
  const ctx = canvas.getContext('2d')
  ctx.drawImage(pending.image, 0, 0)
  canvas.dataset.url = canvas.dataset.ready = canvas.dataset.presented = pending.url
}
function play() {
  if (drag?.tool === 'rig-joint' || drag?.tool === 'move') cancelCanvasDrag()
  if (playing) {
    setFrame(s.frame, true, s.clipPosition)
    return
  }
  const a = asset()
  const settings = clipSettings(a, activeClipTag(a))
  const loop = settings?.loop ?? true
  const frames = clipFrames()
  if (a.frames.length === 1 && frames.length === 1 && loop) return action('loop')
  if (frames.length < 2 && loop) return
  const solo = s.solo ? s.layer : ''
  const session = { project: s.projectId, asset: a.id, version: s.version,
    previewKey: a.previewKey, mode: s.mode, solo, pending: null, waiting: false }
  const valid = () => playing === session && s.projectId === session.project &&
    s.id === session.asset && s.version === session.version && asset()?.previewKey === session.previewKey &&
    s.mode === session.mode && (s.solo ? s.layer : '') === session.solo
  const waiting = value => {
    session.waiting = value
    const status = $('#playbackStatus')
    if (status) status.textContent = value ? t('Buffering animation frame…') : ''
  }
  function failed() {
    if (playing !== session) return
    stop()
    setFrame(s.frame, true, s.clipPosition)
    toast('Animation frame preview failed. Playback stopped.')
  }
  function nextAt(index, dir) {
    if (loop && s.ping && (index === frames.length - 1 || index === 0)) dir = index ? -1 : 1
    return { index: (index + dir + frames.length) % frames.length, dir }
  }
  function imageFor(index) {
    const url = preview(a.id, frames[index], solo)
    if ($('#canvas').dataset.ready === url)
      return { url, state: 'visible' }
    return preparePlaybackImage(url)
  }
  function hold(index, dir) {
    if (!valid()) return
    if (!loop && index === frames.length - 1) {
      queuePlayback(() => { if (valid()) setFrame(frames[index], true, index) }, a.frames[frames[index]].duration)
      return
    }
    const next = nextAt(index, dir)
    session.pending = imageFor(next.index)
    queuePlayback(() => commit(next.index, next.dir), a.frames[frames[index]].duration)
  }
  function commit(index, dir) {
    if (!valid()) return
    let pending = session.pending
    if (pending.state === 'visible' && $('#canvas').dataset.ready !== pending.url) {
      pending = session.pending = preparePlaybackImage(pending.url)
    }
    if (pending.state === 'loading') {
      waiting(true)
      pending.complete = () => commit(index, dir)
      return
    }
    if (pending.state === 'failed') return failed()
    try {
      if (pending.state !== 'visible') showPlaybackImage(pending, $('#canvas'))
      session.pending = null
      session.noVisible = false
      waiting(false)
      setVisibleFrame(frames[index], false, index)
    } catch { return failed() }
    hold(index, dir)
  }
  const index = loop ? Math.max(0, clipPosition(frames)) : 0
  // A user can press Play immediately after clicking a still-loading frame.
  // Do not let that ordinary image callback race the playback timeline.
  const canvas = $('#canvas'), requested = preview(a.id, frames[index], solo)
  if (canvas.dataset.ready !== requested) {
    const shown = canvas.dataset.presented
    const visibleIndex = shown ? Number(new URL(shown, location.origin).searchParams.get('frame')) : -1
    pendingPreview.delete(canvas)
    if (Number.isInteger(visibleIndex) && a.frames[visibleIndex] && preview(a.id, visibleIndex, solo) === shown) {
      canvas.dataset.url = canvas.dataset.ready = shown
      s.frame = visibleIndex
      // This is the previously displayed image, not an occurrence of the
      // new playback run yet.
      s.clipPosition = null
    } else {
      // An image belonging to a previous asset/layer/revision is not a
      // usable initial frame. Wait on blank rather than mislabel old pixels.
      canvas.width = a.width
      canvas.height = a.height
      delete canvas.dataset.presented
      delete canvas.dataset.ready
      canvas.dataset.url = ''
      session.noVisible = true
    }
  }
  playing = session
  renderOnion(a)
  mirrorGuides.render()
  dock()
  icons()
  session.pending = imageFor(index)
  commit(index, 1)
}
function zoom(delta) {
  s.zoom = Math.min(64, Math.max(0.04, s.actual * (delta > 0 ? 1.25 : 0.8)))
  layout()
}
export function menu(el, items, ev) {
  const pop = $('#popover'),
    r = el?.getBoundingClientRect() || { bottom: 50, left: 24 }
  pop.innerHTML = items
    .map((item) => (item ? B(item[0], item[1], item[2], item[3] || '', item[2]) : '<div class="sep"></div>'))
    .join('')
  icons()
  pop.showPopover()
  const left = Math.min(ev?.clientX ?? r.left, innerWidth - pop.offsetWidth - 8),
    top = Math.min(ev?.clientY ?? r.bottom + 4, innerHeight - pop.offsetHeight - 8)
  pop.style.left = Math.max(6, left) + 'px'
  pop.style.top = Math.max(6, top) + 'px'
}
export function patchLayer(patch, id = s.layer) {
  return change('layer.update', { assetId: s.id, layerId: id, patch })
}
export function run(promise) {
  Promise.resolve(promise).catch((e) => {
    if ($('dialog').open && $('#err')) $('#err').textContent = errorText(e)
    else toast(errorText(e))
  })
}
export async function action(cmd, el, event) {
  let [key, ...rest] = cmd.split(':'),
    v = rest.join(':'),
    p = s.p,
    a = asset(),
    l = layer()
  let args = { assetId: s.id, layerId: s.layer }
  if (playing && key !== 'play') {
    stop()
    dock()
    icons()
  }
  switch (key) {
    case 'studio':
    case 'animation':
      if (drag?.tool === 'rig-joint' || drag?.tool === 'move') cancelCanvasDrag()
      s.rigEdit = false
      s.mode = key
      s.frameSelection.clear()
      s.frameAnchor = null
      s.clip = ''
      s.solo = false
      s.fold = false
      s.frame = 0
      drawUI()
      break
    case 'open':
      select(v)
      drawUI()
      break
    case 'close':
      s.tabs = s.tabs.filter((id) => id !== v)
      if (v === s.id) select(s.tabs.at(-1))
      drawUI()
      break
    case 'cel':
      s.layer = rest[0]
      chooseFrame(Number(rest[1]), event)
      break
    case 'selectLayer':
      if(drag?.tool==='move')cancelCanvasDrag()
      s.layer = v
      if (s.solo) renderImage()
      else mirrorGuides.render()
      if (s.mode === 'animation') dock()
      inspector()
      icons()
      break
    case 'visible':
    case 'lock': {
      const k = key === 'lock' ? 'locked' : 'visible'
      await patchLayer({ [k]: !a.layers.find((l) => l.id === v)[k] }, v)
      break
    }
    case 'copyLayer':
    case 'deleteLayer':
      await change(key === 'copyLayer' ? 'layer.duplicate' : 'layer.delete', args)
      break
    case 'newLayer':
      await change('layer.create', { assetId: s.id, name: 'Layer ' + (a.layers.length + 1) })
      break
    case 'up':
    case 'down':
      await patchLayer({ index: Math.max(0, a.layers.indexOf(l) + (key === 'up' ? 1 : -1)) })
      break
    case 'properties':
    case 'layers':
      s.ins = key
      inspector()
      icons()
      break
    case 'filter':
      menu(
        el,
        ['All assets', 'Favorites', 'Archived', ...p.categories].map((n) => [
          'category:' + n,
          n === s.filter ? 'check' : 'folder',
          n,
        ]),
      )
      break
    case 'category':
      s.filter = v
      renderAssets()
      icons()
      break
    case 'thumbs':
    case 'list':
      s.list = key === 'list'
      renderAssets()
      icons()
      break
    case 'favorite':
      await change('asset.update', {
        assetId: v,
        patch: { favorite: !p.assets.find((x) => x.id === v).favorite },
      })
      break
    case 'pick':
      pick(v)
      if (['picker', 'eraser'].includes(s.tool)) return action('tool:pencil')
      break
    case 'swap':
      ;[s.fg, s.bg] = [s.bg, s.fg]
      pick(s.fg)
      break
    case 'referenceWindow':
      return openReferenceWindow(pick)
    case 'color':
      $('#color').value = s.fg
      $('#color').click()
      break
    case 'addColor':
      if (p.style.palette.includes(s.fg)) return toast('Already in this palette')
      await change('style.update', { patch: { palette: [...p.style.palette, s.fg] } })
      break
    case 'paintTiles':
      if (drag?.tool === 'rig-joint' || drag?.tool === 'move') cancelCanvasDrag()
      if (s.rigEdit) { s.rigEdit = false; dock(); renderImage() }
      s.paintTiles = !s.paintTiles
      if (s.paintTiles) {
        s.tool = 'pencil'
        s.layer = a.layers[0].id
        inspector()
        toast('Paint tiles · right click for background')
      }
      options()
      icons()
      break
    case 'tool':
      if (drag?.tool === 'rig-joint' || drag?.tool === 'move') cancelCanvasDrag()
      if (s.rigEdit) { s.rigEdit = false; dock(); renderImage() }
      s.paintTiles = false
      s.tool = v
      if(v==='eraser'||(v==='gradient'&&s.inkMode==='shade-ramp'))s.inkMode='normal'
      options()
      icons()
      break
    case 'inkMenu':
      return menu(el,[
        ['inkMode:normal','circle','Normal ink'],
        ['inkMode:alpha-lock','lock','Alpha-lock ink'],
        ['shadeRampSettings','palette','Shade-ramp ink'],
      ])
    case 'shadeStep':
      s.shadeStep=-s.shadeStep
      options()
      icons()
      break
    case 'inkMode':
      s.inkMode=v==='alpha-lock'?'alpha-lock':'normal'
      options()
      icons()
      if(s.inkMode!=='normal')toast('Ink path is a guide; the native result is drawn when released.')
      break
    case 'toolsMenu':
      menu(
        el,
        tools.map((t) => t && ['tool:' + t[0], t[1], t[2]]),
      )
      break
    case 'larger':
    case 'smaller':
      s.size = Math.max(1, Math.min(64, s.size + (key === 'larger' ? 1 : -1)))
      options()
      icons()
      break
    case 'mirror':
      return menu(el, [
        ['mirrorMode:none', 'circle-x', 'Mirror off'],
        ['mirrorMode:x', 'flip-horizontal-2', 'Mirror horizontally'],
        ['mirrorMode:y', 'flip-vertical-2', 'Mirror vertically'],
        ['mirrorMode:both', 'move', 'Mirror both axes'],
      ])
    case 'mirrorMode':
      s.mirror = v
      options()
      icons()
      break
    case 'pixelPerfect':
    case 'filled':
    case 'snap':
    case 'grid':
    case 'flat':
      s[key] = !s[key]
      options()
      layout()
      icons()
      break
    case 'fit':
      fit()
      layout()
      break
    case 'zoomMenu':
      menu(el, [
        ['fit', 'scan', 'Fit to view'],
        ...[50, 100, 200, 300, 400, 800, 1200].map((z) => ['zoom:' + z, 'zoom-in', z + '%']),
      ])
      break
    case 'zoom':
      s.zoom = +v / 100
      layout()
      break
    case 'in':
    case 'out':
      zoom(key === 'in' ? 1 : -1)
      break
    case 'undo':
    case 'redo':
      await change('history.' + key)
      break
    case 'focus':
      document.body.classList.toggle('focus')
      break
    case 'toggleleft':
    case 'toggleright': {
      let left = key === 'toggleleft'
      if (innerWidth <= 740) {
        document.body.classList.remove('mobile-' + (left ? 'right' : 'left'))
        document.body.classList.toggle('mobile-' + (left ? 'left' : 'right'))
      } else {
        let el = $(left ? '#library' : '#inspector')
        el.hidden = !el.hidden
      }
      break
    }
    case 'rigEdit':
      if (s.mode !== 'animation' || !canEditCanvasRig(a)) return
      if (drag?.tool === 'rig-joint' || drag?.tool === 'move') cancelCanvasDrag()
      s.rigEdit = !s.rigEdit
      if (s.rigEdit) s.skeletonOverlay = true
      dock()
      options()
      renderImage()
      icons()
      break
    case 'rigBonePose':
      if (rigEditing(a) && selectedRigBone(a)) return panelAction('bonePose', '', el)
      break
    case 'tracks':
    case 'fold':
    case 'solo':
    case 'ping':
    case 'onion':
    case 'skeletonOverlay':
      if(key==='solo'&&drag?.tool==='move')cancelCanvasDrag()
      s[key] = !s[key]
      if (key === 'skeletonOverlay' && !s[key]) {
        if (drag?.tool === 'rig-joint' || drag?.tool === 'move') cancelCanvasDrag()
        s.rigEdit = false
        options()
      }
      dock()
      renderImage()
      icons()
      break
    case 'play':
      return play()
    case 'next':
    case 'prev': {
      const frames = clipFrames()
      const index = (clipPosition(frames) + (key === 'next' ? 1 : -1) + frames.length) % frames.length
      setFrame(frames[index], true, index)
      break
    }
    case 'frame':
      chooseFrame(+v, event, Boolean(el))
      break
    case 'frameSelectionMode':
      s.frameSelectionMode = !s.frameSelectionMode
      dock()
      icons()
      $('[data-do="frameSelectionMode"]')?.focus()
      break
    case 'clearFrameSelection':
      s.frameSelection.clear()
      s.frameAnchor = null
      dock()
      icons()
      $('[data-do="frameSelectionMode"]')?.focus()
      break
    case 'dupFrame':
    case 'delFrame': {
      let dup = key === 'dupFrame'
      s.frameSelection.clear()
      s.frameAnchor = null
      await change('timeline.frame', { assetId: s.id, action: dup ? 'duplicate' : 'delete', index: s.frame })
      if (dup) setFrame(s.frame + 1)
      break
    }
    case 'import':
      $('#import').click()
      break
    case 'deselect':
      s.selectMode='rectangle'
      await change('selection.create_mask', { assetId: s.id, mode: 'clear' })
      break
    default:
      return panelAction(key, v, el)
  }
}
document.addEventListener('click', (e) => {
  let el = e.target.closest('[data-do]')
  if (!el) return
  if (el.closest('#matches')) $('dialog').close()
  if (el.closest('#popover')) $('#popover').hidePopover()
  run(action(el.dataset.do, el, e))
})
$('#color').oninput = (e) => pick(e.target.value)
$('#search').oninput = (e) => {
  s.query = e.target.value
  renderAssets()
  icons()
}
$('#import').onchange = () =>
  run(
    (async () => {
      for (let file of $('#import').files) {
        let png = await new Promise((resolve) => {
          let r = new FileReader()
          r.onload = () => resolve(r.result.split(',')[1])
          r.readAsDataURL(file)
        })
        await change('image.import', { name: file.name.replace(/\.png$/i, ''), png }, true)
      }
      $('#import').value = ''
    })(),
  )
document.addEventListener('contextmenu', (e) => {
  let row = e.target.closest('[data-layer]'),
    card = e.target.closest('.asset')
  if (!row && !card) return
  e.preventDefault()
  if (row) {
    s.layer = row.dataset.layer
    mirrorGuides.render()
    inspector()
    menu(
      null,
      [
        ['renameLayer', 'pencil', 'Rename'],
        ['copyLayer', 'copy', 'Duplicate'],
        ['deleteLayer', 'trash-2', 'Delete'],
      ],
      e,
    )
  }
  if (card) {
    select(card.dataset.id)
    drawUI()
    menu(
      null,
      [
        ['metadata', 'pencil', 'Edit properties'],
        ['duplicate', 'copy', 'Duplicate'],
        ['quality', 'scan-line', 'Quality lab'],
        ['export', 'download', 'Export'],
        ['delete', 'trash-2', 'Delete'],
      ],
      e,
    )
  }
})
document.ondblclick = (e) => {
  let row = e.target.closest('[data-layer]')
  if (row && !e.target.closest('button')) run(action('renameLayer'))
}
document.ondragstart = (e) => {
  let row = e.target.closest('[data-layer]'),
    card = e.target.closest('.asset')
  if (row) e.dataTransfer.setData('layer', row.dataset.layer)
  if (card) e.dataTransfer.setData('asset', card.dataset.id)
}
$('#insBody').ondragover = $('#workspace').ondragover = (e) => e.preventDefault()
$('#insBody').ondrop = (e) => {
  let row = e.target.closest('[data-layer]'),
    id = e.dataTransfer.getData('layer')
  if (row && id) run(patchLayer({ index: asset().layers.findIndex((l) => l.id === row.dataset.layer) }, id))
}
function pos(e, boundary=false) {
  let r = $('#board').getBoundingClientRect(),
    a = asset()
  const quantize=boundary?Math.round:Math.floor
  let x = quantize(((e.clientX - r.left) * a.width) / r.width),
    y = quantize(((e.clientY - r.top) * a.height) / r.height)
  if (boundary) return [Math.max(0,Math.min(x,a.width)),Math.max(0,Math.min(y,a.height))]
  if (s.snap) {
    x = Math.floor(x / a.tileSize) * a.tileSize
    y = Math.floor(y / a.tileSize) * a.tileSize
  }
  return [Math.max(0, Math.min(x, a.width - 1)), Math.max(0, Math.min(y, a.height - 1))]
}
$('#workspace').ondrop = (e) => {
  let id = e.dataTransfer.getData('asset')
  if (!id || !asset()) return
  let [x, y] = pos(e)
  run(
    change('scene.place', {
      assetId: s.id,
      source: id,
      x,
      y,
      width: Math.max(1, Math.floor(asset().width / 4)),
    }),
  )
}
for (const grip of document.querySelectorAll('.resize')) {
  const side = grip.dataset.side, key = 'spriteforge.panelWidth.' + side
  const css = document.documentElement.style, desktop = matchMedia('(min-width: 926px)')
  const clampWidth = (value) => Math.round(Math.min(innerWidth * .32, Math.max(204, value)))
  const actualWidth = () => Math.round(grip.parentElement.getBoundingClientRect().width)
  function setWidth(value, save = true) {
    if (!desktop.matches || !Number.isFinite(value)) return
    const next = clampWidth(value)
    css.setProperty('--' + side, next + 'px')
    grip.setAttribute('aria-valuenow', String(next))
    if (save) remember(key, String(next))
  }
  function syncWidth() {
    css.removeProperty('--' + side)
    grip.tabIndex = desktop.matches ? 0 : -1
    grip.setAttribute('aria-valuemin', '204')
    grip.setAttribute('aria-valuemax', String(Math.round(innerWidth * .32)))
    const saved = Number(browserValue(key))
    if (saved >= 204) setWidth(saved, false)
    grip.setAttribute('aria-valuenow', String(actualWidth()))
  }
  grip.setAttribute('role', 'separator')
  grip.setAttribute('aria-orientation', 'vertical')
  grip.setAttribute('aria-label', side === 'left' ? 'Resize asset library' : 'Resize inspector')
  syncWidth()
  addEventListener('resize', syncWidth)
  grip.onpointerdown = (e) => {
    if (!desktop.matches || e.button !== 0) return
    grip.setPointerCapture(e.pointerId)
    grip.onpointermove = (move) => setWidth(side === 'left' ? move.clientX : innerWidth - move.clientX, false)
    const release = () => {
      grip.onpointermove = null
      remember(key, String(actualWidth()))
    }
    grip.onpointerup = release
    grip.onpointercancel = release
  }
  grip.onkeydown = (e) => {
    if (!desktop.matches || !['ArrowLeft','ArrowRight','Home','End','Enter'].includes(e.key)) return
    e.preventDefault()
    e.stopPropagation()
    if (e.key === 'Enter') {
      remember(key, null)
      syncWidth()
    } else if (e.key === 'Home') setWidth(204)
    else if (e.key === 'End') setWidth(innerWidth * .32)
    else setWidth(actualWidth() + (e.key === 'ArrowRight' ? 1 : -1) * (side === 'left' ? 1 : -1) * (e.shiftKey ? 32 : 8))
  }
}
const ws = $('#workspace')
const board = $('#board')
function layerOrigin(a, l) {
  const index = s.mode === 'animation' ? s.frame : 0
  const override = a.frames[index]?.overrides?.[l.id]
  return [l.x + (override?.x ?? 0), l.y + (override?.y ?? 0)]
}
function describeMirrorAxis(axis) {
  const a = asset(), l = layer()
  if (!a || !l || a.skeleton || a.styleFamily || l.attachment ||
      a.rigs?.some(rig => rig.layers.includes(l.id)) || drag || playing ||
      (s.paintTiles && a.grid) || !['studio', 'animation'].includes(s.mode) ||
      !['pencil', 'eraser', 'line', 'rectangle', 'ellipse'].includes(s.tool) ||
      (s.mirror !== axis && s.mirror !== 'both')) return null
  const count = axis === 'x' ? a.width : a.height
  const value = s['mirror' + axis.toUpperCase()]
  return { count, automatic: value === undefined,
    value: value ?? layerOrigin(a, l)[axis === 'x' ? 0 : 1] + (count - 1) / 2,
    context: [s.projectId, a.id, l.id, s.mode, s.frame, a.width, a.height].join('/') }
}
function setMirrorAxis(axis, value) {
  s['mirror' + axis.toUpperCase()] = value
  const input = $('#mirror-axis-' + axis)
  if (input) input.value = value ?? ''
  mirrorGuides.render()
}
const mirrorGuides = bindMirrorGuides({ board, container: $('#mirror-guides'),
  describe: describeMirrorAxis, setValue: setMirrorAxis, t })
// Use continuous canvas coordinates for all rig modes, never paint/tile snapping.
function pointerRigPoint(e,d,a) {
  return [(e.clientX-d.rectLeft)*a.width/d.rectWidth-.5,(e.clientY-d.rectTop)*a.height/d.rectHeight-.5]
}
function rigHitDistance(e,rect,a,p) {
  return Math.hypot(e.clientX-rect.left-(p.x+.5)*rect.width/a.width,
    e.clientY-rect.top-(p.y+.5)*rect.height/a.height)
}
function beginRigJoint(e, a) {
  if (e.button !== 0) return
  const cv = $('#canvas')
  if (!cv.dataset.url || cv.dataset.ready !== cv.dataset.url) return
  e.preventDefault()
  const operation = rigOperation(a),rect=board.getBoundingClientRect(),frame=a.frames[s.frame],joints=solveSkeleton(a.skeleton,frame)
  const common={tool:'rig-joint',operation,pointerId:e.pointerId,projectId:s.projectId,assetId:a.id,
    version:s.version,frameIndex:s.frame,rectWidth:rect.width,rectHeight:rect.height,rectLeft:rect.left,rectTop:rect.top,
    startX:e.clientX,startY:e.clientY}
  if (operation === 'ik') {
    const chain=selectedRigChain(a)
    if(!chain) return
    const [x,y]=rigIKPoint(frame,chain,joints)
    if (x+.5<0||x+.5>=a.width||y+.5<0||y+.5>=a.height||rigHitDistance(e,rect,a,{x,y})>14) return
    const target=frame.ikTargets?.[chain.id]
    ws.setPointerCapture(e.pointerId)
    drag={...common,chainId:chain.id,point:{x,y},target:target?structuredClone(target):null,
      reference:target&&!Array.isArray(target)?{...joints.get(target.boneId)}:null,blocked:false}
    return
  }
  const current=selectedRigBone(a)
  if(operation==='rotate'&&current&&!activeRigTargets(a)){
    const bone=a.skeleton.bones.find(b=>b.id===current),point=joints.get(current),handle=rigRotationHandle(a,point,rect)
    if(handle&&rigHitDistance(e,rect,a,handle)<=12){
      const pose=frame.bonePose?.[current]??{}
      ws.setPointerCapture(e.pointerId)
      const [x,y]=pointerRigPoint(e,common,a)
      drag={...common,boneId:current,point,pose:{x:pose.x??0,y:pose.y??0,degrees:pose.degrees??0},
        startAngle:Math.atan2(y-point.y,x-point.x),limits:bone.rotationLimits,
        initialAngle:rigDegrees(point.angle-(joints.get(bone.parentId)?.angle??0)),blocked:false}
      return
    }
  }
  const hit = a.skeleton.bones.map(b => {
    const point = joints.get(b.id)
    return { b, point, distance:rigHitDistance(e,rect,a,point) }
  }).filter(({point,distance}) => point.x + .5 >= 0 && point.x + .5 <= a.width &&
    point.y + .5 >= 0 && point.y + .5 <= a.height && distance <= 12)
    .sort((x,y) => x.distance - y.distance || Number(y.b.id === selectedRigBone(a)) - Number(x.b.id === selectedRigBone(a)))[0]
  if (!hit) {
    s.rigSelection = null
    refreshRigControls(a)
    renderSkeletonOverlay(a)
    return
  }
  s.rigSelection = { assetId: a.id, boneId: hit.b.id }
  refreshRigControls(a)
  renderSkeletonOverlay(a)
  if(operation==='rotate') return // selection is read-only; drag the explicit handle next.
  ws.setPointerCapture(e.pointerId)
  const parent = joints.get(hit.b.parentId)
  const pose = frame.bonePose?.[hit.b.id] ?? {}
  drag = {...common,boneId:hit.b.id,point:hit.point,parentAngle:parent?.angle??0,
    pose:{x:pose.x??0,y:pose.y??0,degrees:pose.degrees??0},blocked:activeRigTargets(a)}
}
function sameRigDrag(d, a = asset()) {
  return rigEditing(a) && !playing && s.projectId === d.projectId && a.id === d.assetId &&
    s.version === d.version && s.frame === d.frameIndex && rigOperation(a)===d.operation &&
    (d.operation==='ik'?selectedRigChain(a)?.id===d.chainId:selectedRigBone(a)===d.boneId&&activeRigTargets(a)===d.blocked) &&
    Math.abs(board.getBoundingClientRect().width - d.rectWidth) < 0.1 &&
    Math.abs(board.getBoundingClientRect().height - d.rectHeight) < 0.1 &&
    Math.abs(board.getBoundingClientRect().left - d.rectLeft) < 0.1 &&
    Math.abs(board.getBoundingClientRect().top - d.rectTop) < 0.1
}
function rigDragProposal(d,e,a) {
  if (Math.hypot(e.clientX-d.startX,e.clientY-d.startY)<4) return null
  const frame=a.frames[d.frameIndex]
  const clamp=(v,max)=>Math.max(0,Math.min(max,v))
  if(d.operation==='ik'){
    const x=clamp(d.point.x+(e.clientX-d.startX)*a.width/d.rectWidth,a.width-1)
    const y=clamp(d.point.y+(e.clientY-d.startY)*a.height/d.rectHeight,a.height-1)
    const target=d.reference
      ? {...d.target,offset:skeletonToLocal({joint:d.reference,pivot:[0,0]},x,y).map(roundRig)}
      : [roundRig(x),roundRig(y)]
    if(JSON.stringify(target)===JSON.stringify(d.target)) return null
    const proposed={...frame,ikTargets:{...frame.ikTargets,[d.chainId]:target}}
    try{
      const joints=solveSkeleton(a.skeleton,proposed)
      const error=Math.max(0,...skeletonContacts(a.skeleton,proposed,joints).map(c=>c.error))
      // All active attachments, not only selected chain, must retain contact
      // and required alignment. An invalid constrained proposal is guide-only.
      const aligned=a.skeleton.chains.every(c=>{
        const t=proposed.ikTargets[c.id]
        return !t||Array.isArray(t)||!t.align||
          Math.abs(rigDegrees(rigAngleDelta(joints.get(c.endId).angle,joints.get(t.boneId).angle)))<=.01
      })
      const valid=Number.isFinite(error)&&error<=.01&&aligned
      return {frame:proposed,joints,target,valid,error}
    }catch{return {valid:false}}
  }
  let pose={...d.pose}
  if(d.operation==='rotate'){
    const [x,y]=pointerRigPoint(e,d,a)
    if(Math.hypot(x-d.point.x,y-d.point.y)<.2)return null
    const angle=Math.atan2(y-d.point.y,x-d.point.x)
    const proposed=d.initialAngle+rigDegrees(rigAngleDelta(angle,d.startAngle))
    pose.degrees=roundRig(Math.max(-360,d.limits?.min??-360,Math.min(360,d.limits?.max??360,proposed)))
    if(pose.degrees===d.pose.degrees)return null
  }else{
    const x=clamp(d.point.x+(e.clientX-d.startX)*a.width/d.rectWidth,a.width-1)-d.point.x
    const y=clamp(d.point.y+(e.clientY-d.startY)*a.height/d.rectHeight,a.height-1)-d.point.y
    const c=Math.cos(d.parentAngle),n=Math.sin(d.parentAngle)
    pose.x=roundRig(d.pose.x+x*c+y*n);pose.y=roundRig(d.pose.y-x*n+y*c)
    if(Math.abs(pose.x)>4096||Math.abs(pose.y)>4096||(pose.x===d.pose.x&&pose.y===d.pose.y))return null
  }
  const proposed={...frame,bonePose:{...frame.bonePose,[d.boneId]:pose}}
  return {pose,frame:proposed,joints:solveSkeleton(a.skeleton,proposed),valid:true}
}
ws.onwheel = (e) => {
  if (asset() && !e.target.closest('#rail')) {
    e.preventDefault()
    if (drag?.tool !== 'rig-joint') zoom(-e.deltaY)
  }
}
ws.onpointerdown = (e) => {
  if (!asset() || e.target.closest('button,#rail,#view') || playing || drag || mirrorGuides.dragging) return
  let tool = e.button === 1 || s.space ? 'hand' : s.tool
  if (!e.target.closest('#board') && tool !== 'hand') return
  if (tool === 'hand') e.preventDefault()
  if (rigEditing() && tool !== 'hand') return beginRigJoint(e, asset())
  let [x, y] = pos(e,tool==='select'&&selectionLasso(s.selectMode))
  if (tool === 'zoom') return zoom(e.shiftKey ? -1 : 1)
  const cv = $('#canvas')
  if (tool !== 'hand' && (!cv.dataset.url || cv.dataset.ready !== cv.dataset.url)) return
  if (tool === 'picker' || e.altKey) {
    let data = $('#canvas').getContext('2d').getImageData(x, y, 1, 1).data
    pick('#' + [...data.slice(0, 3)].map((n) => n.toString(16).padStart(2, '0')).join(''))
    return
  }
  if(tool==='select' && !asset().hasSelection && (selectionCombine(s.selectMode)||selectionBrush(s.selectMode))){
    s.selectMode='rectangle'
    options()
    icons()
  }
  if (asset().styleFamily && tool !== 'hand') {
    run(action('styleFamily', e.target, e))
    return
  }
  ws.setPointerCapture(e.pointerId)
  drag = {
    tool,
    pointerId: e.pointerId,
    selectMode:s.selectMode,
    previewUrl: cv.dataset.url,
    layerId: s.layer,
    ...(tool==='move'?{
      projectId:s.projectId,assetId:s.id,version:s.version,frameIndex:s.frame,
      animation:s.mode==='animation',solo:s.mode==='animation'&&s.solo,
      hasSelection:asset().hasSelection,layerX:layer().x,layerY:layer().y,
    }:{}),
    x: e.clientX,
    y: e.clientY,
    dx: s.dx,
    dy: s.dy,
    points: [[x, y]],
    right: e.button === 2,
    color: e.button === 2 ? s.bg : s.fg,
  }
  ghost()
}
ws.oncontextmenu = (e) => e.preventDefault()
ws.onpointermove = (e) => {
  if (!asset()) return
  let [x, y] = pos(e,selectionLasso(drag?.selectMode)&&drag?.tool==='select')
  $('#coords').textContent = e.target.closest('#board') ? `X ${x}   Y ${y}` : ''
  if (!drag || drag.pointerId!==e.pointerId) return
  if (drag.tool === 'rig-joint') {
    if (!sameRigDrag(drag)) return cancelCanvasDrag()
    if (drag.blocked) return
    const a=asset(),proposal=rigDragProposal(drag,e,a)
    renderSkeletonOverlay(a,proposal?.joints,proposal?.frame,proposal?.valid===false)
    if (!proposal) refreshRigControls(a)
    else if(drag.operation==='rotate') rigReadout(t('Local angle: {angle}°',{angle:proposal.pose.degrees}))
    else if(drag.operation==='ik') rigReadout(t(proposal.valid?'Contact error: {error} px':'IK target rejected',{error:roundRig(proposal.error??0)}))
    return
  }
  if (drag.tool === 'hand') {
    s.dx = drag.dx + e.clientX - drag.x
    s.dy = drag.dy + e.clientY - drag.y
    layout()
    return
  }
  let pts = drag.points
  if (pts.at(-1)[0] === x && pts.at(-1)[1] === y) return
  if (['pencil', 'eraser'].includes(drag.tool) || (drag.tool==='select' && (selectionBrush(drag.selectMode)||selectionLasso(drag.selectMode)))) pts.push([x, y])
  else pts[1] = [x, y]
  ghost()
}
const mirrorAxes = a => a.skeleton ? {} : {
  ...(['x','both'].includes(s.mirror) && s.mirrorX !== undefined ? { mirrorX: s.mirrorX } : {}),
  ...(['y','both'].includes(s.mirror) && s.mirrorY !== undefined ? { mirrorY: s.mirrorY } : {}),
}
const selectionBrush=mode=>['mask-add','mask-remove'].includes(mode)
const selectionLasso=mode=>['lasso','lasso-add','lasso-remove'].includes(mode)
const selectionCombine=mode=>['rectangle-add','lasso-add'].includes(mode)?'add':['rectangle-remove','lasso-remove'].includes(mode)?'subtract':undefined
function sameMoveDrag(d) {
  const cv=$('#canvas')
  return Boolean(drag===d && d.projectId===s.projectId && d.assetId===s.id &&
    d.version===s.version && d.layerId===s.layer && d.frameIndex===s.frame &&
    d.animation===(s.mode==='animation') && d.solo===(s.mode==='animation'&&s.solo) &&
    cv.dataset.ready===d.previewUrl && cv.dataset.url===d.previewUrl)
}
function moveArgs(d,dx,dy) {
  const args={projectId:d.projectId,expectedVersion:d.version,assetId:d.assetId,layerId:d.layerId}
  return d.hasSelection ? {tool:'selection.transform',
    args:{...args,mode:d.right?'copy':'move',x:dx,y:dy,...(d.animation?{frame:d.frameIndex}:{})}}
    : {tool:'layer.update',args:{...args,patch:{x:d.layerX+dx,y:d.layerY+dy}}}
}
function clearMoveStage() {
  $('#canvas').style.visibility=''
  const cv=$('#overlay')
  delete cv.dataset.movePreview
  $('#board').removeAttribute('aria-busy')
  cv.getContext('2d').clearRect(0,0,cv.width,cv.height)
}
function previewMove(d,dx,dy) {
  if (!sameMoveDrag(d)) return cancelCanvasDrag()
  d.desired = {dx,dy}
  clearMoveStage()
  if (d.previewUnavailable || (!dx&&!dy)) return
  $('#board').setAttribute('aria-busy','true')
  if(d.previewBusy)return
  const run=async()=>{
    d.previewBusy=true
    try {
      // Only one request in flight per drag; intermediate positions are dropped.
      // Commit does not depend on this preview arriving or on image decoding.
      while(sameMoveDrag(d)) {
        const desired=d.desired
        if(!desired || (!desired.dx&&!desired.dy))break
        const response=await fetch('/api/canvas-move-preview',{
          method:'POST',headers:{'Content-Type':'application/json','X-Studio':'editor'},
          signal:(d.previewAbort=new AbortController()).signal,
          body:JSON.stringify({...moveArgs(d,desired.dx,desired.dy),displayFrame:d.frameIndex,solo:d.solo})
        })
        if(!response.ok){d.previewUnavailable=true;break}
        const image=await createImageBitmap(await response.blob())
        try {
          if(sameMoveDrag(d) && desired===d.desired) {
            const cv=$('#overlay'),ctx=cv.getContext('2d')
            ctx.clearRect(0,0,cv.width,cv.height);ctx.globalAlpha=1
            ctx.drawImage(image,0,0)
            // Exact staged composite (including transparency), not an overlay of
            // moved composite art. Display it atomically instead of the source.
            $('#canvas').style.visibility='hidden'
            cv.dataset.movePreview=desired.dx+','+desired.dy
          }
        }finally{image.close()}
        if(desired===d.desired)break
      }
    }catch {
      // Preview failure is not a write, nor a reason to show misleading art.
    }finally{d.previewBusy=false;if(drag===d)$('#board').removeAttribute('aria-busy')}
  }
  void run()
}
function ghost() {
  let { points, tool, color, selectMode } = drag
  if (tool === 'hand') return
  if(tool==='move') {
    const [x,y]=points[0],[u,v]=points.at(-1)
    return previewMove(drag,u-x,v-y)
  }
  let cv = $('#overlay'),
    ctx = cv.getContext('2d'),
    [x, y] = points[0],
    [u, v] = points.at(-1)
  ctx.clearRect(0, 0, cv.width, cv.height)
  const specialInk=s.inkMode!=='normal'&&['pencil','fill','line','rectangle','ellipse','gradient'].includes(tool)&&!s.paintTiles
  ctx.globalAlpha = tool === 'select' ? 0.35 : specialInk ? .35 : s.opacity / 100
  ctx.strokeStyle = ctx.fillStyle = tool === 'eraser' ? '#777777' : tool === 'select' ? '#bb9aff' : specialInk?'#bb9aff':color
  const a = asset(), l = layer()
  if(tool==='select' && selectionLasso(selectMode)) {
    ctx.save()
    ctx.lineWidth=.4
    ctx.lineJoin='round'
    ctx.beginPath()
    for(const [px,py] of points) ctx.lineTo(px,py)
    if(points.length>2) { ctx.closePath(); ctx.fill('evenodd') }
    ctx.globalAlpha=.95
    ctx.stroke()
    ctx.restore()
    return
  }
  if(tool==='select' && selectionBrush(selectMode)) {
    ctx.globalAlpha=.65
    ctx.fillStyle=selectMode==='mask-add' ? '#75e0aa' : '#ff898c'
    pencilPoints(points,false,(x,y)=>ctx.fillRect(x,y,1,1))
    return
  }
  if (tool === 'pencil' && !specialInk && !s.paintTiles && l && !l.hasMask && !a.hasSelection && !a.skeleton && !l.attachment &&
      !a.rigs?.some(rig => rig.layers.includes(l.id)) && s.size === 1 && (s.brush.spacing ?? 1) === 1 &&
      (s.brush.pattern ?? 'solid') === 'solid' && s.radial === 1 && (s.pixelPerfect || s.mirror !== 'none')) {
    const [lx, ly] = layerOrigin(a, l)
    const { mirrorX = lx + (a.width-1)/2, mirrorY = ly + (a.height-1)/2 } = mirrorAxes(a)
    const drawn = new Set()
    pencilPoints(points, s.pixelPerfect, (x,y) => mirrorPoints(x,y,s.mirror,mirrorX,mirrorY,(u,v) => {
      if (u < lx || u >= lx+a.width || v < ly || v >= ly+a.height ||
          u < 0 || u >= cv.width || v < 0 || v >= cv.height) return
      const key = v * cv.width + u
      if (!drawn.has(key)) { drawn.add(key); ctx.fillRect(u,v,1,1) }
    }))
    return
  }
  ctx.lineWidth = s.size
  ctx.lineCap = s.brush.round ? 'round' : 'square'
  ctx.beginPath()
  if (tool === 'select') {
    const minX=Math.min(x,u), minY=Math.min(y,v), w=Math.abs(x-u)+1,h=Math.abs(y-v)+1
    const combine=selectionCombine(selectMode)
    if(combine)ctx.fillStyle=combine==='add'?'#75e0aa':'#ff898c'
    if(selectMode==='ellipse')ctx.ellipse(minX+w/2,minY+h/2,w/2,h/2,0,0,7)
    else ctx.rect(minX,minY,w,h)
  }
  else if (tool === 'rectangle') ctx.rect(x, y, u - x + 1, v - y + 1)
  else if (tool === 'ellipse')
    ctx.ellipse((x + u) / 2, (y + v) / 2, Math.abs(x - u) / 2, Math.abs(y - v) / 2, 0, 0, 7)
  else if (points.length === 1)
    ctx.fillRect(x - Math.floor(s.size / 2), y - Math.floor(s.size / 2), s.size, s.size)
  else for (let [a, b] of points) ctx.lineTo(a + 0.5, b + 0.5)
  if (tool === 'select' || (!specialInk&&s.filled && ['rectangle', 'ellipse'].includes(tool))) ctx.fill()
  else ctx.stroke()
}
function cancelCanvasDrag() {
  if(!drag) return
  const {pointerId,tool,selectMode,previewAbort}=drag
  drag=null
  if (tool==='move') {previewAbort?.abort();clearMoveStage()}
  if(ws.hasPointerCapture(pointerId)) ws.releasePointerCapture(pointerId)
  if(tool==='select'&&selectionLasso(selectMode)) resetLasso()
  renderImage()
}
function resetLasso() {
  if(!selectionLasso(s.selectMode)) return
  s.selectMode='rectangle'
  options()
  icons()
}
ws.onpointercancel = e => {
  if(drag?.pointerId===e.pointerId) cancelCanvasDrag()
}
ws.onlostpointercapture = e => {
  if(drag?.pointerId===e.pointerId&&(drag.tool==='rig-joint'||drag.tool==='move'||(drag.tool==='select'&&selectionLasso(drag.selectMode)))) cancelCanvasDrag()
}
ws.onpointerup = e => {
  if (!drag || drag.pointerId!==e.pointerId) return
  if (drag.tool === 'rig-joint') {
    const d = drag, a = asset()
    drag = null
    if (ws.hasPointerCapture(e.pointerId)) ws.releasePointerCapture(e.pointerId)
    if (!sameRigDrag(d, a)) {
      renderImage()
      return toast('Rig edit cancelled because the project or frame changed.')
    }
    renderSkeletonOverlay(a)
    if (d.blocked) {
      if (Math.hypot(e.clientX - d.startX, e.clientY - d.startY) >= 4)
        toast('Joint translation is disabled while IK targets are active. Use Edit IK target.')
      return
    }
    const proposal=rigDragProposal(d,e,a)
    refreshRigControls(a)
    if (!proposal) return
    if(!proposal.valid)return toast('Unreachable or misaligned IK target; release cancels.')
    // Captured version intentionally disallows a stale write even if queued.
    const args={assetId:d.assetId,index:d.frameIndex,expectedVersion:d.version}
    return run(d.operation==='ik'
      ? change('skeleton.target',{...args,chainId:d.chainId,target:proposal.target})
      : change('skeleton.pose',{...args,boneId:d.boneId,...proposal.pose}))
  }
  if(drag.tool==='move') {
    const d=drag,valid=sameMoveDrag(d),[x,y]=d.points[0],[u,v]=d.points.at(-1)
    drag=null
    d.previewAbort?.abort()
    clearMoveStage()
    if(ws.hasPointerCapture(e.pointerId))ws.releasePointerCapture(e.pointerId)
    if(!valid||(!((u-x)||(v-y))))return renderImage()
    const {tool,args}=moveArgs(d,u-x,v-y)
    return run(change(tool,args).catch(error=>{renderImage();throw error}))
  }
  let { tool, points, color, right, previewUrl, layerId, selectMode } = drag
  drag = null
  if (tool === 'hand') return
  if ($('#canvas').dataset.ready !== previewUrl || $('#canvas').dataset.url !== previewUrl || s.layer !== layerId) {
    renderImage()
    return
  }
  if(tool==='select'&&selectionLasso(selectMode)){
    const end=pos(e,true)
    if(end[0]!==points.at(-1)[0]||end[1]!==points.at(-1)[1]) points.push(end)
    // Drop intermediate points on a straight segment, but preserve turns and reversals.
    const path=[]
    for(const point of points){
      const a=path.at(-2), b=path.at(-1)
      if(a&&b&&(b[0]-a[0])*(point[1]-b[1])===(b[1]-a[1])*(point[0]-b[0])&&
        (b[0]-a[0])*(point[0]-b[0])+(b[1]-a[1])*(point[1]-b[1])>0) path.pop()
      path.push(point)
    }
    const [first,second]=path
    const valid=second&&path.slice(2).some(([x,y])=>
      (second[0]-first[0])*(y-first[1])!==(second[1]-first[1])*(x-first[0]))
    renderImage()
    if(!valid) return toast('Trace around an area instead of drawing a line.')
    if(path.length>2048||path.length*asset().width*asset().height>1e8) return toast('Simplify this lasso')
    resetLasso()
    return run(change('selection.polygon',{assetId:s.id,points:path,combine:selectionCombine(selectMode)}))
  }
  let [x, y] = points[0],
    [u, v] = points.at(-1),
    a = asset(),
    l = layer()
  let job =
    s.paintTiles && a.grid && tool === 'pencil'
      ? change('tilemap.paint', {
          assetId: s.id,
          terrain: right ? 0 : 1,
          continuous: true,
          points: points.map((xy) => xy.map((x) => Math.floor(x / a.tileSize)))
            .filter(([x, y], i, cells) => !i || x !== cells[i - 1][0] || y !== cells[i - 1][1]),
        })
      : tool === 'select'
        ? selectionBrush(selectMode)
          ? change('selection.paint_mask', {assetId:s.id,mode:selectMode==='mask-add'?'add':'subtract',points})
          : change('selection.create_mask', {
            assetId: s.id,
            mode: selectionCombine(selectMode)?'rectangle':selectMode,
            combine:selectionCombine(selectMode),
            x: selectMode === 'wand' ? x : Math.min(x, u),
            y: Math.min(y, v),
            width: Math.abs(x - u) + 1,
            height: Math.abs(y - v) + 1,
          })
        : change('draw.stroke', {
              assetId: a.id,
              layerId: l.id,
              kind: tool,
              points,
              color,
              endColor: s.bg,
              opacity: s.opacity / 100,
              size: s.size,
              hardness: s.brush.hardness,
              pattern: s.brush.pattern,
              spacing: s.brush.spacing,
              round: s.brush.round,
              radial: s.radial,
              mirror: s.mirror,
              pixelPerfect: s.pixelPerfect,
              ...(!['eraser'].includes(tool)&&s.inkMode==='alpha-lock'?{inkMode:'alpha-lock'}:{}),
              ...(!['eraser','gradient'].includes(tool)&&s.inkMode==='shade-ramp'?{inkMode:'shade-ramp',shadeRamp:s.shadeRamp,shadeStep:right?-s.shadeStep:s.shadeStep,hardness:1,pattern:'solid',opacity:1}:{}),
              ...mirrorAxes(a),
              filled: !!s.filled,
              frame: s.mode === 'animation' ? s.frame : undefined,
            })
  run(
    job.catch((e) => {
      renderImage()
      throw e
    }),
  )
}
document.onkeydown = (e) => {
  if (e.isComposing || e.altKey || $('dialog').open) return
  let k = e.key.toLowerCase()
  if(k==='escape'&&(drag?.tool==='rig-joint'||drag?.tool==='move'||(drag?.tool==='select'&&selectionLasso(drag.selectMode)))){
    e.preventDefault()
    return cancelCanvasDrag()
  }
  if(e.target.closest('input,select,textarea,[contenteditable=true]'))return
  if(k==='escape'&&rigEditing()) { e.preventDefault(); return run(action('rigEdit')) }
  const timelineFrame = e.target.closest('.frames [data-do^="frame:"]')
  if (timelineFrame && (k === 'arrowleft' || k === 'arrowright') && asset()) {
    e.preventDefault()
    stop()
    const index = Number(timelineFrame.dataset.do.slice(6)) + (k === 'arrowleft' ? -1 : 1)
    chooseFrame(Math.min(asset().frames.length - 1, Math.max(0, index)), e, true)
    return
  }
  // Keep letter shortcuts usable with Cyrillic layouts while respecting Latin layouts.
  if (!/^[a-z]$/.test(k) && /^Key[A-Z]$/.test(e.code)) k = e.code.slice(3).toLowerCase()
  if (k === ' ' && e.target.closest('button,summary')) return
  if ((k === 'enter' || k === ' ') && e.target.matches('.asset')) {
    e.preventDefault()
    return e.target.click()
  }
  if (e.shiftKey && !e.metaKey && !e.ctrlKey && k === 'g') {
    e.preventDefault()
    run(action('generate'))
    return
  }
  let cmd =
    e.ctrlKey || e.metaKey
      ? { z: e.shiftKey ? 'redo' : 'undo', y: 'redo', k: 'commands', d: 'deselect', s: 'export' }[k]
      : {
          0: 'fit',
          '+': 'in',
          '=': 'in',
          '-': 'out',
          '[': 'smaller',
          ']': 'larger',
          x: 'swap',
          f: 'focus',
          escape: document.body.classList.contains('focus')
            ? 'focus'
            : asset()?.hasSelection
              ? 'deselect'
              : null,
          ' ': s.mode === 'animation' ? 'play' : null,
        }[k]
  if (!cmd && !e.ctrlKey && !e.metaKey) {
    let t = tools.find((t) => t?.[3] === k.toUpperCase())
    if (t) cmd = 'tool:' + t[0]
    if (k === ' ') {
      e.preventDefault()
      s.space = true
    }
  }
  if (cmd) {
    e.preventDefault()
    if (asset() || ['undo', 'redo', 'commands', 'focus', 'guide', 'settings'].includes(cmd)) run(action(cmd))
  }
}
document.onkeyup = (e) => {
  if (e.key === ' ') s.space = false
}
window.addEventListener('blur', () => (s.space = false))
new ResizeObserver(layout).observe(ws)
run(
  load()
    .then(() => {
      if (params.has('compare')) run(action('forge'))
    })
    .catch(() => {
      remember('project', null)
      s.projectId = 'woodland'
      return load()
    }),
)
setInterval(async () => {
  if (
    drag ||
    !s.p ||
    $('dialog').open ||
    document.hidden ||
    document.activeElement.matches('input,select,textarea')
  )
    return
  try {
    const project = s.projectId, checkedVersion = s.version
    const { version } = await (await fetch('/api/version?projectId=' + project)).json()
    if (project !== s.projectId || checkedVersion !== s.version) return
    if (version !== s.version) {
      stop()
      s.frameSelection.clear()
      s.frameAnchor = null
      await load()
    }
    if ($('.dot')) {
      $('.dot').style.background = ''
      $('.dot').nextSibling.textContent = t('Engine ready')
    }
  } catch {
    if ($('.dot')) {
      $('.dot').style.background = '#e88'
      $('.dot').nextSibling.textContent = t('Offline')
    }
  }
}, 2000)
