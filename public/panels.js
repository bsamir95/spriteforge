import { bindAssetPickerSearch } from './asset-search.js'
import {rasterClipboardLayer,decodeBytes,selectionAlpha,selectedArtwork,targetPlacement,artworkPasteSteps} from './raster-clipboard.js'
import { projectFileLimit } from './project-file-limits.js'
import { frameArtworkCopyPlan } from './frame-artwork-copy.js'
import {openMaterialBrushStudio,supportsMaterialBrushStudio} from './material-brush-studio.js'
import { openNativePath,supportsNativePath,supportsEditableNativeContour } from './native-path-panel.js'
import { openBuildingConstructor } from './building-constructor-panel.js'
import { openModularSpan, supportsModularSpan } from './modular-span-panel.js'
import {
  $,
  B,
  I,
  s,
  esc,
  api,
  asset,
  layer,
  preview,
  change,
  select,
  load,
  drawUI,
  menu,
  action,
  icons,
  grow,
  line,
  run,
  toast,
  patchLayer,
  switchProject,
  tools,
  directionEntries,
  directionLabels,
  playbackRates,
  setFrame,
  applyOnionSettings,
} from './app.js'
import { t, optionLabel, animationLabel, formatDate, errorText, localeTag } from './i18n.js'
import { openPreferences, openGuide } from './guidance.js'
import { clipFrameIndices, clipSettings, clipOrder } from './clips.js'
import { solveSkeleton } from './skeleton.js'
import { resolveBodyRoles, canDeclareBodyRoles } from './body-roles.js'
import { openGameMetadataPanel } from './game-metadata-panel.js'
import { openWorkspaceRecovery } from './workspace-recovery-panel.js'
import { openMeshPanel } from './mesh-panel.js'
import { openKitEdit } from './kit-edit-panel.js'
import { openMaterialExamples } from './material-examples-panel.js'
import { openPartSuggestions, supportsPartSuggestions } from './part-suggestions-panel.js'
import { openMaterialRegions } from './material-regions-panel.js'
import { openDetailContrast,supportsDetailContrast } from './detail-contrast-panel.js'
import { openProtectedRegions } from './protected-regions-panel.js'
import { openMaterialRamp } from './material-ramp-panel.js'
import { openReferenceStudio } from './reference-studio-panel.js'
import {openReferenceSegmentation,supportsReferenceSegmentation} from './reference-segmentation-panel.js'
import {openReferenceMultiface} from './reference-multiface-panel.js'
import {openReferenceRectify} from './reference-rectify-panel.js'
import {openReferencePlane,supportsReferencePlane} from './reference-plane-panel.js'
import {openReferenceRepair,supportsReferenceRepair} from './reference-repair-panel.js'
import {openReferenceStyleAdapt,supportsReferenceStyleAdapt} from './reference-style-adapt-panel.js'
import {openReferenceStyleFit,supportsReferenceStyleFit} from './reference-style-fit-panel.js'
import { openPixelRefinement } from './pixel-refinement-panel.js'
import { openApproxGrid } from './approx-grid-panel.js'
import { openAdaptivePalette } from './adaptive-palette-panel.js'
import { openPixelDiagnostics } from './pixel-diagnostics-panel.js'
import { openComponentReshape,supportsComponentReshape } from './component-reshape-panel.js'
import { openReferenceComponent,supportsReferenceComponent } from './reference-component-panel.js'
import { openManualMultipart } from './reference-multipart-panel.js'
import { openReferenceVision } from './reference-vision-panel.js'
import { openReferenceMaterial } from './reference-material-panel.js'
import { openReferenceStyle } from './reference-style-panel.js'
import { openSelectionColors } from './selection-colors-panel.js'
import { openEditableAssetImport, openEditableKitExport, supportsEditableAssetExport } from './editable-asset-panel.js'
import { openMaterialFinish, supportsMaterialFinish } from './material-finish-panel.js'
import { openComponentAssembly, supportsComponentAssembly,openModularAssembly,supportsModularAssembly,openModularComponent } from './component-assembly-panel.js'
import { openPixelEffects, supportsPixelEffects } from './pixel-effects-panel.js'
import { openNineSlice, supportsNineSlice } from './nine-slice-panel.js'
import { openFrameSfx } from './frame-sfx-panel.js'
import { openClipCleanup } from './clip-cleanup-panel.js'
import { openCurvePath } from './curve-path-panel.js'
import { openTerrainWorld } from './terrain-world-panel.js'
import { openTilesetCreator } from './tileset-creator-panel.js'
import { openSceneEditor } from './scene-editor-panel.js'
import { openVectorSketch } from './vector-sketch.js'
import { openStyleFamily } from './style-family.js'
import { openStyleProfile } from './style-profile-panel.js'
import { openProjectMaterials } from './project-material-panel.js'
import { openStylePalette } from './style-palette.js'
import { openStyleFinish } from './style-finish.js'
const field = (name, text, val = '', type = 'text', attrs = '') =>
  `<label class="control">${esc(t(text))}<input name="${name}" type="${type}" value="${esc(val)}" ${attrs}></label>`
const num = (key, title, v, min = 1, max = 2048) =>
  field(key, title, v, 'number', `min="${min}" max="${max}" required`)
const opts = (key, title, items, val, display=optionLabel) =>
  `<label class="control">${esc(t(title))}<select name="${key}">${items
    .map((item) => {
      let [v, t] = Array.isArray(item) ? item : [item, item]
      return `<option value="${esc(v)}" ${v === val ? 'selected' : ''}>${esc(display(t, v))}</option>`
    })
    .join('')}</select></label>`
const clipOpts = (key, title, items, val) => opts(key, title, items, val, (label, value) => value === '' ? t(label) : animationLabel(value))
const area = (name, title, val, rows = 4) =>
  `<label class="control">${esc(t(title))}<textarea name="${name}" rows="${rows}" required>${esc(val)}</textarea></label>`
const tick = (name, text, v) =>
  `<label class="toggle"><input type="checkbox" name="${name}" ${v ? 'checked' : ''}>${esc(t(text))}</label>`
const split = (...items) => `<div class="split">${items.join('')}</div>`
const travelerDirections = [
  'right', 'left', ['down', 'Front (down)'], ['up', 'Back (up)'], ['all', 'All four directions'],
]
const rigCharacters = [['forest-traveler', 'Forest Traveler'], ['orchard-keeper', 'Orchard Keeper']]
const skeletalMotions = ['rig-study', 'tool-study', 'farm-study', 'modular-study']
const skeletalDirections = ['right', 'left']
const linkedDirectionSet = (a) => Boolean(a?.directionSet && Object.values(a.directionSet.members).includes(a.id))
export function supportsNumericBody(a) {
  return !!resolveBodyRoles(a?.skeleton) || canDeclareBodyRoles(a?.skeleton)
}
function validIkTriples(rig) {
  if (!rig || rig.chains.length >= 64) return []
  const bones = new Map(rig.bones.map(b => [b.id, b]))
  const occupied = new Set(rig.chains.flatMap(c => [c.upperId, c.lowerId]))
  return rig.bones.flatMap(end => {
    const lower = bones.get(end.parentId), upper = bones.get(lower?.parentId)
    if (!lower || !upper || occupied.has(lower.id) || occupied.has(upper.id) ||
      !Math.hypot(...lower.offset) || !Math.hypot(...end.offset)) return []
    return [[upper.id, lower.id, end.id]]
  })
}
const rememberRigBone = (a, id) => { s.rigSelection = { assetId: a.id, boneId: id } }
function preferredBone(a, l) {
  const bones = a.skeleton?.bones ?? []
  const bound = a.skeleton?.bindings.find(b => b.layerId === l?.id)?.boneId
  const remembered = s.rigSelection?.assetId === a.id ? s.rigSelection.boneId : null
  if(s.rigEdit && bones.some(b=>b.id===remembered))return remembered
  return bound ?? (bones.some(b => b.id === remembered) ? remembered : bones[0]?.id)
}
function restPoint(a, id) {
  const p = solveSkeleton(a.skeleton, {}).get(id)
  return [Math.round(p.x), Math.round(p.y)]
}
function childOffset(a, id) {
  const [x, y] = restPoint(a, id), length = Math.max(1, Math.round(Math.min(a.width, a.height) / 8))
  // Point the initial segment toward the canvas interior, including when
  // the root anchor lies on the ground boundary at y == canvas height.
  const clamp = (v, size) => Math.max(0, Math.min(size - 1, v))
  const tx = clamp(x, a.width)
  const ty = clamp(y + (y > (a.height - 1) / 2 ? -length : length), a.height)
  if (tx !== x || ty !== y) return [tx - x, ty - y]
  const hx = clamp(x + (x > (a.width - 1) / 2 ? -length : length), a.width)
  if (hx !== x) return [hx - x, 0]
  // A one-pixel canvas cannot contain two distinct integer points.
  return [0, -1]
}
function rigEntries(a, l, p) {
  return [
    ...(!a.approved ? [['addBone', 'bone', 'Add bone']] : []),
    ...(p.assets.some(candidate => candidate.skeleton && candidate.id !== a.id && candidate.width === a.width && candidate.height === a.height)
      ? [['reuseSkeleton', 'copy', 'Reuse skeleton']] : []),
    ...(a.skeleton ? [
      ['skeletonOverlay', 'bone', 'Show skeleton'],
      ...(!a.approved ? [
        ['poseLibrary', 'library', 'Pose library'],
        ['boneLimits', 'bone', 'Bone rotation limits'],
        ...(a.skeleton.chains.some(({ id }) => id.endsWith('foot')) ? [['lockFoot', 'crosshair', 'Lock a planted foot']] : []),
        ...(a.skeleton.chains.some(({ id }) => !id.endsWith('foot')) ? [['lockContact', 'crosshair', 'Lock IK contact']] : []),
        ['boneRest', 'bone', 'Edit rest offset'],
        ...(!a.generator ? [['renameBone', 'pencil', 'Rename bone'], ...(a.skeleton.chains.length ? [['renameChain', 'pencil', 'Rename IK chain']] : [])] : []),
        ...(l ? [['bindBone', 'link', 'Bind layer to bone']] : []),
        ...(a.skeleton.bones.length > 1 && a.skeleton.bindings.some(({ layerId }) => layerId === l?.id)
          ? [['layerMesh', 'grid-3x3', 'Layer mesh']] : []),
        ...(validIkTriples(a.skeleton).length ? [['addIkChain', 'crosshair', 'Add IK chain']] : []),
        ['bonePose', 'bone', 'Edit bone pose'],
        ['motionPack','package-open','Append motion pack'],
        ...(p.assets.some(x=>x.id!==a.id&&x.skeleton&&x.width===a.width&&x.height===a.height)?[['frameAppearance','shirt','Swap selected frame artwork']]:[]),
        ...(clipOrder(a, a.frames[s.frame].tag).length >= 2 && motionSources(p.assets, a, a.frames[s.frame].tag).length
          ? [['clipMotion', 'copy', 'Copy skeletal motion']] : []),
        ...(a.frames.length > 2 ? [['boneCurve', 'activity', 'Bone curve editor']] : []),
        ...(a.skeleton.chains.length ? [['ikTarget', 'crosshair', 'Edit IK target']] : []),
      ] : []),
    ] : []),
  ]
}

const groupName = (a) => a.name.replace(/ · (Front|Left|Right|Back)$/, '')
const info = (text) => `<p class="muted">${esc(t(text))}</p>`
const view = (id = s.id, head) =>
  `<img class="preview" src="${preview(id, 0, '', head ? { head } : {})}" alt="${esc(t('Preview'))}">`
const command = (cmd, ic, t) => B(cmd, ic, t, 'command', t)
const seed = () => Math.floor(Math.random() * 1000000)
const seedField = () => num('seed', 'Seed', s.seed ?? seed(), 0, 2147483647)
const dims = (w, h) => split(num('width', 'Width · px', w), num('height', 'Height · px', h))
const json = (v) => `<pre>${esc(JSON.stringify(v, null, 2))}</pre>`
function dialog(title, ic, body, label, submit, wide = false) {
  let dialog = $('dialog')
  dialog.className = wide ? 'wide' : ''
  dialog.setAttribute('aria-labelledby', 'dialog-title')
  dialog.innerHTML = `<form><div class="row dh">${I(ic)}<h2 id="dialog-title">${esc(t(title))}</h2>${grow}${B('dismiss', 'x', 'Close')}</div><div class="content">${body}<div class="danger" id="err"></div></div>
   ${label ? `<div class="row actions">${B('dismiss', '', 'Cancel', 'outline', 'Cancel')}<button class="primary">${esc(t(label))}</button></div>` : ''}</form>`
  icons()
  const form = $('dialog form')
  form.onsubmit = async (e) => {
    e.preventDefault()
    const f = Object.fromEntries(new FormData(form))
    for (let el of form.querySelectorAll('[type=number]')) f[el.name] = Number(el.value)
    for (let el of form.querySelectorAll('[type=checkbox]')) f[el.name] = el.checked
    const btn = form.querySelector('.actions .primary')
    if (!btn || !submit) return
    try {
      btn.disabled = true
      let keep = await submit(f)
      if (keep !== false && form.isConnected) dialog.close()
    } catch (e) {
      if (form.isConnected) $('#err').textContent = errorText(e)
    } finally {
      btn.disabled = false
    }
  }
  if (!dialog.open) dialog.showModal()
  dialog.onclose = () => {
    if (!dialog.open) {
      dialog.removeAttribute('aria-labelledby')
      dialog.replaceChildren()
    }
  }
  dialog.onclick = (e) => {
    if (e.target === dialog) dialog.close()
  }
}
function download({ data, mimeType, fileName }) {
  const binary=atob(data),bytes=new Uint8Array(binary.length)
  for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i)
  const blob=new Blob([bytes],{type:mimeType})
  let a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = fileName
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 5000)
}
async function openStyleRasterCopy(id) {
  await load()
  select(id)
  drawUI()
  $('dialog').close()
  toast('Editable raster copy opened.')
}
function linkedStyleDialog(asset,initialStyle) {
  return openStyleFamily({asset,initialStyle,api,dialog,toast,refresh:load,download,openRasterCopy:openStyleRasterCopy,
    openFinish:(assetId,style)=>openStyleFinish({assetId,initialStyle:style,api,dialog,download,refresh:load,back:next=>linkedStyleDialog(assetId,next)})})
}
async function exportDialog() {
  let a = asset()
  if (!a) return toast('Select an asset first')
  const projectId = s.projectId
  dialog(
    'Export Center',
    'download',
    view(s.id) +
      info(
        a.name +
          ' · ' +
          t('{count} × {height} px · {frames} frames · {status}', {
            count: a.width,
            height: a.height,
            frames: a.frames.length,
            status: t(a.status),
          }),
      ) +
      info('Use Editable asset to move one layered sprite. Save an editable project to keep the full project or a rig.') +
      '<div class="row">' +
      '<button id="export-keep-project" class="outline" type="button">' + esc(t('Save editable project')) + '</button>' +
      '<button id="export-open-recovery" class="outline" type="button">' + esc(t('Backup & recovery')) + '</button>' +
      (s.p.assets.filter(supportsEditableAssetExport).length>=2 ? '<button id="export-editable-kit" class="outline" type="button">' + esc(t('Export editable kit ZIP')) + '</button>' : '') + '</div>' +
      opts('format', 'Format', [
        ['png', 'PNG · current frame'],
        ...(supportsEditableAssetExport(a)?[['editable-asset', 'Editable asset · keep layers (ZIP)']]:[]),
        ['reusable', 'Reusable asset · PNG + JSON'],
        ['svg', 'SVG · vector paths and embedded raster layers'],
        ['sheet', 'Sprite sheet · PNG + JSON'],
        ...(linkedDirectionSet(a) ? [['directions', directionEntries(a).length === 8 ? 'Eight-direction sprite sheet · PNG + JSON' : 'Four-direction sprite sheet · PNG + JSON'], ['godot-set', 'Godot 4 · all directions']] : []),
        ['clips', 'One sprite sheet per clip · ZIP'],
        ['parts', 'Parts atlas · PNG + JSON'],
        ['frames', 'Individual frames · ZIP'],
        ['gif', 'Animated GIF'],
        ['apng', 'Animated PNG'],
        ['json', 'Metadata · JSON'],
        ['atlas', 'Project atlas · PNG + JSON'],
        ['phaser', 'Phaser · atlas and loader'],
        ['unity', 'Unity · atlas and player'],
        ['godot', 'Godot 4 · SpriteFrames loader'],
        ['project', 'Project pack · ZIP'],
        ['approved', 'Approved assets · ZIP'],
      ]) +
      '<p id="export-format-scope" class="muted" aria-live="polite"></p>' +
      '<div id="exportClip" hidden>' +
      clipOpts('tag', 'Animation clip', [
        ['', 'All frames'],
        ...[...new Set(a.frames.map((f) => f.tag).filter(Boolean))],
      ]) +
      '</div>' +
      '<div id="directionExportHelp" hidden>' +
      info('Directional export includes blank and repeated views as-is. Preview every direction and match clip tags before shipping; use a single-view sheet for unfinished sets.') +
      '</div>' +
      '<div id="scale">' +
      num('scale', 'Nearest-neighbor scale', 1, 1, 16) +
      '</div><div id="packing" hidden>' +
      split(
        num('columns', 'Columns · 0 for auto', 0, 0, 240),
        num('padding', 'Padding', 1, 0, 64),
        num('extrude', 'Extrusion', 0, 0, 16),
      ) +
      tick('trim', 'Trim transparent margins', true) +
      '</div>',
    'Download',
    async (f) => {
      let { format, tag, ...args } = f,
        r
      if(s.projectId!==projectId)throw Error(t('Project changed'))
      if (format === 'editable-asset') r=await api('editable_asset.export',{assetId:a.id})
      else if (format === 'reusable') r = await api('export.reusable_asset', { assetId: s.id, frame: s.frame })
      else if (format === 'svg') r = await api('export.svg', { assetId: s.id, frame: s.frame })
      else if (format === 'directions') r = await api('character.export_direction_set', { assetId: s.id, columns: args.columns || 16, ...(tag ? { tags: [tag] } : {}) })
      else if (format === 'godot-set') r = await api('export.engine', { engine: 'godot', ids: directionEntries(a).map(([, id]) => id) })
      else if (['godot', 'phaser', 'unity'].includes(format))
        r = await api('export.engine', { engine: format, ids: [s.id] })
      else if (format === 'atlas') r = await api('atlas.pack', { ids: s.p.assets.map((a) => a.id), ...args })
      else if (['project', 'approved'].includes(format))
        r = await api('export.export_project', { approvedOnly: format === 'approved' })
      else {
        if (!tag || !['sheet', 'gif', 'apng', 'frames'].includes(format)) delete f.tag
        r = await api('export.asset', { assetId: s.id, frame: s.frame, ...f })
      }
      download(r.result)
      toast('Export created')
    },
  )
  $('#export-keep-project').onclick = () => {
    if (s.projectId === projectId) run(action('saveProjectFile'))
  }
  $('#export-open-recovery').onclick = () => {
    if (s.projectId === projectId) run(action('workspaceRecovery'))
  }
  const kitButton=$('#export-editable-kit')
  if(kitButton)kitButton.onclick=()=>{
    if(s.projectId!==projectId)return
    $('dialog').close()
    run(action('exportEditableKit'))
  }
  const format = $('[name=format]')
  const updateFormat = () => {
    const value = format.value
    const guidance = value==='editable-asset'
      ? 'Keeps one static sprite and its layers. Does not include the project, history, animation or rig.'
      : ['sheet','directions','clips','frames','atlas'].includes(value)
      ? 'Frames and metadata only. The editable layers and rig are not included.'
      : ['godot','godot-set','phaser','unity'].includes(value)
        ? 'Runtime images and animation metadata. This does not save the editable project.'
        : ['project','approved'].includes(value)
          ? 'Asset delivery ZIP. For a restorable project or version history, use the save or backup options above.'
          : value === 'parts'
            ? 'Rendered parts and placements. This is not an editable rig backup.'
            : 'This format does not include your editable project or version history.'
    $('#export-format-scope').textContent = t(guidance)
    $('#packing').hidden = !['atlas', 'sheet', 'clips', 'directions'].includes(value)
    $('#exportClip').hidden = !['sheet', 'gif', 'apng', 'frames', 'directions'].includes(value)
    $('#directionExportHelp').hidden = value !== 'directions'
    $('#scale').hidden = ['project', 'approved', 'json', 'svg', 'godot', 'phaser', 'unity', 'directions', 'godot-set', 'reusable', 'editable-asset'].includes(value)
    $('[name=columns]').parentElement.hidden = value === 'atlas'
    for (const key of ['padding', 'extrude', 'trim']) $(`[name=${key}]`).parentElement.hidden = value === 'directions'
  }
  format.onchange = updateFormat
  updateFormat()
}
const materialNames = [
  'grass',
  'water',
  'stone',
  'wood',
  'soil',
  'snow',
  'sand',
  'brick',
  'ice',
  'metal',
  'glass',
  'fabric',
  'leather',
  'ceramic',
  'leaves',
  'bark',
  'mud',
  'marble',
]
async function generateDialog(characterPreset = false) {
  let a = asset()
  dialog(
    'More generators',
    'blocks',
    opts('kind', 'Generator', [
      ['tree', 'Tree · procedural'],
      ['character', 'Character Creator · woodland traveler'],
      ['particle', 'Particles · loop'],
      ['texture', 'Seamless material'],
      ['tiles', 'Autotile atlas'],
      ['building', 'Cottage · procedural'],
      ...(a ? [['variants', t('Color variants') + ' · ' + a.name]] : []),
    ]) +
      '<div id="params"></div>' +
      seedField(),
    'Generate',
    async (f) => {
      let { kind, ...params } = f
      let tool = {
        character: 'generator.create_character',
        particle: 'particle.create_loop',
        variants: 'asset.generate_variants',
        tree: 'generator.create_tree',
        texture: 'texture.create_seamless',
        building: 'generator.create_building',
        tiles: 'autotile.build',
      }[kind]
      if (kind === 'variants') params.assetId = s.id
      if (kind === 'character') {
        delete params.seed
        if (!params.archetype) delete params.archetype
        else if (params.outfit === '#368782') delete params.outfit
      }
      if (kind === 'particle') {
        params.kind = params.kindOfEffect
        delete params.kindOfEffect
      }
      if (kind === 'tree') {
        params.density /= 100
        params.trunk /= 100
      }
      await change(tool, params, true, 'Generated locally · ready for review')
      if (kind === 'character' || kind === 'particle') await action('animation')
    },
  )
  function params() {
    let v = $('[name=kind]').value
    $('#params').innerHTML = {
      character:
        split(
          opts('motion', 'Motion', [
            ['set', 'All cycles'], ['farming', 'Farming set'], ['rig-study', 'Skeletal walk and water'],
            ['tool-study', 'Skeletal tool study'], ['farm-study', 'Skeletal farming set'],
            ['modular-study', 'Modular character study'],
            'idle', 'walk', 'run', ['water', 'Watering'], 'still',
          ]),
          opts('facing', 'Facing', travelerDirections),
          num('scale', 'Scale', 1, 1, 8),
        ) +
        opts('character', 'Rig character', rigCharacters, 'forest-traveler') +
        split(opts('archetype', 'Character archetype', [['', 'Custom'], ['male', 'Male traveler'], ['female', 'Female traveler'], 'farmer', 'warrior', ['temple-knight', 'Temple Knight'], 'orc']),
          opts('actionPack', 'Animation library', [['standard', 'Standard actions'], ['extended', 'Extended actions']])) +
        opts('handProp', 'Hand prop', ['none', 'lantern', 'parcel'], 'none') +
        opts('bodyShape', 'Body proportions', ['standard', 'compact', 'slender'], 'standard') +
        info('Choose a clip in the timeline to preview that action.') +
        split(
          field('hood', 'Hood', '#368782', 'color'),
          field('outfit', 'Outfit color', '#368782', 'color'),
          field('scarf', 'Scarf', '#c94736', 'color'),
          field('skin', 'Skin', '#ffc88a', 'color'),
          field('hair', 'Hair', '#895039', 'color'),
        ) +
        opts('hairstyle', 'Hairstyle', ['short', 'long']) +
        split(
          tick('backpack', 'Backpack', true),
          tick('feather', 'Feather', true),
          tick('showScarf', 'Show scarf', true),
        ),
      particle:
        split(
          opts('kindOfEffect', 'Effect', ['fireflies', 'snow', 'rain', 'embers']),
          num('count', 'Count', 30, 1, 400),
        ) +
        dims(96, 96) +
        split(num('frames', 'Frames', 20, 4, 60), num('fps', 'FPS', 12, 1, 60)),
      tree:
        split(
          opts('species', 'Species', ['oak', 'pine']),
          opts('season', 'Season', ['summer', 'spring', 'autumn', 'winter']),
        ) +
        dims(96, 96) +
        split(num('density', 'Leaf density %', 100, 10, 200), num('trunk', 'Trunk height %', 46, 36, 54)),
      texture: opts('material', 'Material', materialNames) + dims(32, 32),
      tiles:
        split(
          opts('system', 'Mask set', ['blob47', 'edge16', 'raw256']),
          num('tileSize', 'Tile size', 16, 8, 64),
        ) +
        opts('edgeStyle', 'Terrain edges', ['rounded', 'classic']) +
        split(
          opts('foreground', 'Foreground', materialNames),
          opts('background', 'Background', materialNames, 'water'),
        ),
      building: dims(192, 144) + info('Builds a house with editable roof, window, wall and garden layers.'),
      variants: split(num('count', 'Variants', 3, 1, 16), num('hueRange', 'Hue range °', 55, 1, 180)),
    }[v]
    $('[name=seed]').parentElement.hidden = v === 'character'
    if (v === 'character') {
      const motion = $('[name=motion]'), facing = $('[name=facing]'), character = $('[name=character]'), handProp = $('[name=handProp]'), bodyShape = $('[name=bodyShape]')
      const updateRigFields = () => {
        const rigged = skeletalMotions.includes(motion.value)
        const directions = motion.value === 'modular-study' ? travelerDirections.map((entry) => Array.isArray(entry) ? entry[0] : entry) : skeletalDirections
        for (const option of facing.options) option.disabled = rigged && !directions.includes(option.value)
        character.disabled = !rigged
        character.parentElement.hidden = !rigged
        handProp.disabled = motion.value !== 'modular-study'
        handProp.parentElement.hidden = handProp.disabled
        bodyShape.disabled = handProp.disabled
        bodyShape.parentElement.hidden = bodyShape.disabled
        for (const field of ['archetype', 'actionPack']) {
          const control = $('[name=' + field + ']')
          control.disabled = motion.value !== 'modular-study'
          control.parentElement.hidden = control.disabled
        }
        if (rigged && !directions.includes(facing.value)) facing.value = 'right'
      }
      motion.onchange = updateRigFields
      updateRigFields()
    }
    $('#params').style = 'display:grid;gap:13px'
  }
  const kind = $('[name=kind]')
  if (characterPreset) kind.value = 'character'
  kind.onchange = params
  params()
  if (characterPreset) {
    const motion = $('[name=motion]')
    motion.value = 'modular-study'
    motion.onchange()
    $('[name=facing]').value = 'all'
  }
}
async function center() {
  let [{ result: r }, { result: cap }] = await Promise.all([api('history.list'), api('system.capabilities')])
  const audit = r.audit
    .slice(0, 20)
    .map(
      (row) =>
        `<details class="item"><summary>${esc(row.tool)} · ${esc(row.actor)} · ${formatDate(row.at, true)}</summary>${json(row)}</details>`,
    )
    .join('')
  dialog(
    'AI Control Center',
    'sparkles',
    `<div class="row"><span class="dot"></span>${esc(t('Local engine'))}${grow}<small>${esc(t('{count} tools', { count: cap.tools.length }))}</small></div>` +
      info(
        'Use the local prompt router for supported sprites and materials. A connected MCP client can inspect previews and operate every registered tool.',
      ) +
      split(
        B('tools', 'terminal', 'Tool registry', 'outline', 'Tool registry'),
        B('workflow', 'workflow', 'Run workflow', 'outline', 'Run workflow'),
      ) +
      split(
        B('quality', 'scan-line', 'Quality lab', 'outline', 'Quality lab'),
        B('skills', 'book-open', 'Art guides', 'outline', 'Art guides'),
      ) +
      command('providers', 'image-plus', 'Image providers') +
      (cap.tools.includes('python_analysis.inspect') ? command('python-analysis', 'scan-line', 'Python analysis (optional)') : '') +
      `<h3>${esc(t('Operation history'))}</h3><div>` +
      (audit || info('Changes from the editor, CLI, REST and MCP will appear here.')) +
      '</div>',
    null,
    null,
    true,
  )
}
async function pythonAnalysis() {
  const a = asset()
  const {result: health} = await api('python_analysis.health', {}, false)
  if (!health.available || !a) {
    return dialog('Python analysis (optional)', 'scan-line', info(!health.available ? 'Python analysis is unavailable. See the optional installation guide.' : 'Select an asset first.'))
  }
  let requestEpoch=0
  const clipTags=[...new Set(a.frames.map(f=>f.tag).filter(Boolean))]
  const chosenFrames=f=>f.analysisClip?clipOrder(a,f.analysisClip).slice(f.start-1,f.start-1+f.count):
    Array.from({length:f.mode==='terrain'?1:f.count},(_,i)=>f.start-1+i)
  dialog('Python analysis (optional)', 'scan-line',
    info('Local contour and frame analysis. Source pixels are not changed.') +
    `<p class="muted">${esc(a.name)} · OpenCV ${esc(health.opencv)}</p>` +
    opts('analysisLayer','Analysis source', [['','Full composite'],...a.layers.map(l=>[l.id,l.name])], '', (text,value)=>value?text:t(text)) +
    info('An isolated layer includes its mask and native frame placement, ignoring visibility and layer opacity.') +
    opts('mode','Analysis mode', [['inspect','Contour overview'],['grid','Shared pixel lattice'],['palette','Palette stability'],['motion','Motion review'],['anatomy','Skeletal and pixel anatomy'],['terrain','Terrain raster review']], 'inspect') +
    clipOpts('analysisClip','Frame sequence',[['','Raw timeline frames'],...clipTags.map(tag=>[tag,tag])], '') +
    split(num('start', 'Starting frame', s.frame+1, 1, a.frames.length), num('count', 'Frames to inspect', 1, 1, Math.min(8,a.frames.length))) +
    '<p class="muted" data-analysis-order aria-live="polite"></p>' +
    '<div data-review-mode="inspect">'+num('threshold', 'Alpha threshold', 128, 1, 255)+'</div>'+
    '<div data-review-mode="grid" hidden>'+info('Enter a reviewed grid scale and phase; this does not infer the original grid.')+
      num('scale','Reviewed scale',2,2,16)+split(num('phaseX','Grid phase X',0,0,15),num('phaseY','Grid phase Y',0,0,15))+'</div>'+
    '<div data-review-mode="palette" hidden>'+info('Review three or more ordered frames against an approved RGB palette.')+
      area('palette','Approved RGB palette',(s.p.style?.palette??[]).join(' '),3)+tick('paletteLoop','Treat as complete looping clip',false)+'</div>'+
    '<div data-review-mode="motion" hidden>'+info('Small transient changes and loop jumps are review candidates, not confirmed defects.')+
      tick('motionLoop','Treat as complete looping clip',false)+tick('binaryAlpha','Require binary alpha',false)+num('artifactSize','Maximum candidate size (px)',2,1,4)+
      field('motionPhases','Declared phases (optional)','','text','placeholder="contact compression push-off suspension …" maxlength="264"')+info('Use one phase label per frame of the full loop. Leave empty if the phases are unknown.')+'</div>'+
    '<div data-review-mode="anatomy" hidden>'+info('Anatomy review uses declared rig bindings and native pixels. No automatic species or body-part recognition.')+
      (a.skeleton?info('Existing bone bindings are used by default. Unbound or occluded parts may be unmeasurable.'):
        info('No authored skeleton. Choose known body-part layers for pixel-only evidence; joint geometry cannot be measured.')+
        a.layers.map((l,i)=>'<div class="item">'+tick('anatomyPart'+i,l.name,false)+'</div>').join(''))+
      '</div>'+
    '<div data-review-mode="terrain" hidden>'+info('Select a complete, aligned terrain map raster (not an atlas). Only one frame is analyzed.')+num('tileSize','Tile size',32,8,128)+'</div>'+
    info('Frame differences can be intentional. Human visual review is required.') +
    '<div id="python-analysis-result" role="status"></div>', 'Analyze frames', async f => {
      const panel = $('dialog form'), target = panel.querySelector('#python-analysis-result')
      const epoch=++requestEpoch
      target.textContent=t('Analyzing…')
      const frames=chosenFrames(f)
      if(!frames.length||frames.some(i=>i>=a.frames.length)||(f.analysisClip&&frames.length!==f.count)) {target.textContent=t('Choose existing frames.');return false}
      if(f.mode!=='anatomy'&&new Set(frames).size!==frames.length){target.textContent=t('Repeated clip occurrences require anatomy review or a window with distinct frames.');return false}
      const completeLoop=f.analysisClip?f.start===1&&frames.length===clipOrder(a,f.analysisClip).length&&clipSettings(a,f.analysisClip)?.loop!==false:undefined
      if(f.mode!=='inspect'){
        let options
        if(f.mode==='grid')options={mode:f.mode,scale:f.scale,phaseX:f.phaseX,phaseY:f.phaseY}
        else if(f.mode==='palette'){
          const colors=[...new Set(f.palette.trim().split(/[\s,;]+/).map(x=>x.toLowerCase()))]
          if(!colors.every(x=>/^#[0-9a-f]{6}$/.test(x))||frames.length<3){target.textContent=t('Enter valid RGB colors and at least three frames.');return false}
          options={mode:f.mode,approvedPalette:colors.map(x=>[1,3,5].map(i=>parseInt(x.slice(i,i+2),16))),loop:completeLoop??f.paletteLoop}
        }else if(f.mode==='motion'){
          const phases=f.motionPhases?.trim().split(/[\s,;]+/).filter(Boolean)
          options={mode:f.mode,loop:completeLoop??f.motionLoop,binaryAlpha:f.binaryAlpha,maxArtifactPixels:f.artifactSize}
          if(phases?.length){
            if(!options.loop||phases.length!==frames.length||!phases.every(p=>/^[A-Za-z0-9][A-Za-z0-9_-]{0,31}$/.test(p))){target.textContent=t('Phase comparison needs one phase per frame of a complete looping clip');return false}
            options.phases=phases
          }
        }
        else if(f.mode==='anatomy'){
          const parts=a.skeleton?undefined:a.layers.flatMap((l,i)=>f['anatomyPart'+i]?[{role:l.name,layerIds:[l.id]}]:[])
          if(parts&&!parts.length){target.textContent=t('Select at least one known body-part layer.');return false}
          options={mode:'anatomy',...(f.analysisClip?{clip:{tag:f.analysisClip,start:f.start-1,count:f.count}}:{}),...(parts?{parts}:{})}
        }else options={mode:'terrain',tileSize:f.tileSize}
        let r
        try {({result:r}=await api('python_analysis.review',{assetId:a.id,...(f.mode!=='anatomy'&&f.analysisLayer?{layerId:f.analysisLayer}:{}),frames:f.mode==='anatomy'&&f.analysisClip?[0]:frames,options},false))}
        catch(e){if(panel.isConnected&&epoch===requestEpoch)target.textContent='';throw e}
        if(!panel.isConnected||epoch!==requestEpoch)return false
        const q=r.analysis.report
        let summary='', evidence=[]
        const frameNo=ordinal=>r.analysis.sources[ordinal].index+1
        const percent=v=>v==null?'—':(v*100).toFixed(1)+'%'
        if(f.mode==='grid'){
          summary=t('Grid compatibility')+': '+t(q.status)+' · '+q.nativeWidth+' × '+q.nativeHeight+' px'
          evidence=q.frames.map(x=>t('Frame')+' '+frameNo(x.index)+' · '+t(x.status)+' · '+t('Nonuniform cells')+': '+x.nonUniformBlocks+' · '+t('Unresolved cells')+': '+x.unresolvedBlocks)
        }else if(f.mode==='palette'){
          summary=t('Out-of-palette pixels')+': '+q.frames.reduce((n,x)=>n+x.outOfPalettePixels,0)+' / '+q.frames.reduce((n,x)=>n+x.visiblePixels,0)+' · '+t('Review candidates')+': '+q.triples.reduce((n,x)=>n+x.isolatedSubtleOutOfPaletteCandidates,0)
          evidence=q.frames.map(x=>t('Frame')+' '+frameNo(x.index)+' · '+t('Out-of-palette pixels')+': '+x.outOfPalettePixels+' / '+x.visiblePixels)
          for(const x of q.triples.flatMap(t=>t.reviewExamples.map(x=>({...x,frame:t.frames[1]}))).slice(0,8))evidence.push(t('Frame')+' '+frameNo(x.frame)+' · ('+x.x+', '+x.y+') · '+x.from+' → '+x.middle)
        }else if(f.mode==='motion'){
          summary=t('Review candidates')+': '+q.temporal.candidateCount+' · '+t('Loop boundary outlier')+': '+t(q.boundary?.outlierCandidate===true?'Yes':q.boundary?.outlierCandidate===false?'No':'Not measured')
          evidence=q.temporal.frames.flatMap(x=>x.examples).slice(0,8).map(x=>t('Frame')+' '+(x.index+1)+' · '+t(x.kind)+' · '+x.coordinates.map(p=>'('+p.join(', ')+')').join(', '))
          if(q.boundary)evidence.push(t('Loop boundary change')+': '+percent(q.boundary.changedFraction)+' · '+t('Interior median')+': '+percent(q.boundary.interiorMedian))
          if(q.boundary?.phaseComparison){
            const p=q.boundary.phaseComparison
            evidence.push(t('Declared phase comparison')+': '+p.fromPhase+' → '+p.toPhase+' · '+t('Independent comparable transitions')+': '+p.samples.length+' · '+t(p.status==='measured'?'Measured':'Not measured'))
          }
        }else if(f.mode==='anatomy'){
          const unknown=x=>['hidden','occluded','ambiguous-visibility'].includes(x.state)
          summary=t('Anatomy frames checked')+': '+q.frames.length+' · '+t('Review candidates')+': '+q.candidateCount+' · '+t('Unmeasurable parts')+': '+q.frames.reduce((n,x)=>n+x.parts.filter(unknown).length,0)
          evidence=[t(q.scope==='skeletal-pixel'?'Declared skeletal and pixel measurements':'Declared pixel parts only')]
          for(const x of q.frames){
            const prefix=t('Frame')+' '+(x.index+1)+' ('+t('Playback position')+' '+(x.position+1)+') · '
            evidence.push(prefix+t('Review candidates')+': '+x.candidateCount+' · '+t('Unmeasurable parts')+': '+x.parts.filter(unknown).length)
            const issues=[...x.parts.flatMap(p=>p.issues.map(issue=>p.role+': '+t(issue))),
              ...x.bones.filter(b=>b.candidate).map(b=>b.boneId+': '+t('Bone length change')+' '+b.posedLength+' px'),
              ...x.connections.filter(c=>c.candidate).map(c=>c.child+' → '+c.parent+': '+t('Part separation')+' '+c.distance+' px'),
              ...x.contacts.filter(c=>c.candidate).map(c=>c.chainId+': '+t('IK target distance')+' '+c.error+' px')]
            evidence.push(...issues.slice(0,4).map(i=>prefix+i))
          }
        }else{
          summary=t('Grid edge candidates')+': '+q.gridEdgeCandidates.candidateSegments+' · '+t('Opaque cells')+': '+q.repetition.opaqueCells
          evidence=q.repetition.offsets.map(x=>'Δ '+x.offsetTiles.join(', ')+' · '+t('Exact repeats')+': '+x.exactPairs+'/'+x.opaquePairs+' · '+t('Similar texture patterns')+': '+x.patternPairs+'/'+x.informativePairs)
          evidence.push(...q.gridEdgeCandidates.examples.slice(0,8).map(x=>t('Grid edge candidates')+' · '+x.cell.join(', ')+' · '+percent(x.excessFraction)))
        }
        target.innerHTML='<div class="item"><strong>'+esc(summary)+'</strong></div>'+
          (evidence.length?'<details><summary>'+esc(t('Review locations and counts'))+'</summary>'+evidence.map(x=>'<div class="item">'+esc(x)+'</div>').join('')+'</details>':'')+
          '<details><summary>'+esc(t('Detailed measurements'))+'</summary>'+json(r.analysis)+'</details>'
        return false
      }
      const {result:r}=await api('python_analysis.inspect',{assetId:a.id,...(f.analysisLayer?{layerId:f.analysisLayer}:{}),frames,alphaThreshold:f.threshold},false)
      if (!panel.isConnected||epoch!==requestEpoch) return false
      const rows=r.analysis.frames.map(x=>`<div class="item"><strong>${esc(t('Frame'))} ${x.index+1}</strong> · ${esc(t('Visible pixels'))}: ${x.visible} · ${esc(t('Components'))}: ${x.components8} · ${esc(t('Enclosed holes'))}: ${x.holes4}<br><small>${esc(t('Partial alpha'))}: ${x.partialAlpha} · ${esc(t('Colors'))}: ${x.paletteColors} · ${esc(t('Baseline Y'))}: ${x.baselineY??'—'}</small></div>`).join('')
      const comparisons=r.analysis.comparisons.map(x=>`<div class="item"><strong>${esc(t('Frame comparison'))}: ${x.from+1} → ${x.to+1}</strong><br><small>${esc(t('Silhouette overlap'))}: ${x.silhouetteIoU===null?'—':`${Math.round(x.silhouetteIoU*100)}%`} · ${esc(t('Baseline change'))}: ${x.baselineDelta??'—'} px · ${esc(t('Centroid change'))}: ${x.centroidDelta?.join(', ')??'—'} px</small></div>`).join('')
      target.innerHTML=rows+comparisons+`<details><summary>${esc(t('Detailed measurements'))}</summary>${json(r.analysis)}</details>`
      return false
    }, true)
  const panel=$('dialog form')
  const sync=()=>{
    requestEpoch++
    const mode=panel.elements.mode.value
    for(const box of panel.querySelectorAll('[data-review-mode]')){
      box.hidden=box.dataset.reviewMode!==mode
      for(const input of box.querySelectorAll('input,textarea,select'))input.disabled=box.hidden
    }
    const raw=mode==='terrain'
    panel.elements.analysisClip.disabled=raw
    panel.elements.analysisLayer.disabled=mode==='anatomy'
    panel.elements.count.disabled=raw
    panel.elements.motionLoop.disabled=mode!=='motion'||Boolean(panel.elements.analysisClip.value)
    panel.elements.paletteLoop.disabled=mode!=='palette'||Boolean(panel.elements.analysisClip.value)
    const order=panel.elements.analysisClip.value&&!raw?clipOrder(a,panel.elements.analysisClip.value):null
    panel.elements.start.max=order?.length??a.frames.length
    if(Number(panel.elements.start.value)>Number(panel.elements.start.max))panel.elements.start.value='1'
    panel.elements.count.max=Math.min(8,(order?.length??a.frames.length)-Number(panel.elements.start.value)+1)
    if(Number(panel.elements.count.value)>Number(panel.elements.count.max))panel.elements.count.value=panel.elements.count.max
    const frames=chosenFrames({mode,analysisClip:raw?'':panel.elements.analysisClip.value,start:Number(panel.elements.start.value),count:Number(panel.elements.count.value)})
    panel.querySelector('[data-analysis-order]').textContent=t('Source frame order')+': '+frames.map(i=>i+1).join(' → ')+(order&&frames.length<order.length?' · '+t('Partial clip window'):'')
    panel.querySelector('#python-analysis-result').textContent=''
    panel.querySelector('#err').textContent=''
  }
  panel.elements.mode.onchange=sync
  panel.elements.analysisClip.onchange=()=>{
    const tag=panel.elements.analysisClip.value
    panel.elements.start.value=tag?'1':String(s.frame+1)
    panel.elements.count.value=tag?Math.min(8,clipOrder(a,tag).length):'1'
    sync()
  }
  sync()
  panel.addEventListener('input',e=>{
    if(e.target===panel.elements.start||e.target===panel.elements.count)sync()
    else {requestEpoch++;panel.querySelector('#python-analysis-result').textContent='';panel.querySelector('#err').textContent=''}
  })
}
async function registry() {
  const items = await (await fetch('/api/tools')).json()
  dialog(
    'Tool registry',
    'terminal',
    opts(
      'tool',
      'Tool',
      items.map((t) => t.name),
      'workspace.inspect',
    ) +
      '<p class="muted" id="desc"></p>' +
      area('args', 'JSON arguments', '{}', 6) +
      `<details><summary>${esc(t('Schema and example'))}</summary><div id="schema"></div></details><div id="output"></div>`,
    'Run tool',
    async (f) => {
      let tool = items.find((t) => t.name === f.tool)
      if (!tool.annotations.readOnlyHint && !confirm(t('Apply {tool} to this project?', { tool: tool.name })))
        return false
      const args = JSON.parse(f.args)
      delete args.projectId
      let r = await api(tool.name, args, !tool.annotations.readOnlyHint)
      if (!tool.annotations.readOnlyHint) await loadCurrent()
      const { data, ...out } = r.result
      if (data && out.mimeType === 'image/png')
        $('#output').innerHTML = `<img class="preview" src="data:image/png;base64,${data}">` + json(out)
      else {
        if (data) download(r.result)
        $('#output').innerHTML = json(out)
      }
      $('#output').scrollIntoView({ block: 'nearest' })
      return false
    },
    true,
  )
  function schema() {
    let t = items.find((t) => t.name === $('[name=tool]').value)
    $('#desc').textContent = t.description
    $('#schema').innerHTML = json(t)
    let args = { ...t.inputSchema.examples[0] }
    if (args.assetId) args.assetId = s.id
    $('[name=args]').value = JSON.stringify(args, null, 2)
    $('#output').innerHTML = ''
  }
  $('[name=tool]').onchange = schema
  schema()
}
async function loadCurrent() {
  const { load } = await import('./app.js')
  await load()
}

async function compareCelDialog(a, l, index) {
  dialog('Compare frame pixels', 'columns-2',
    info('Both sides use the current pose. Only the selected layer’s painted pixels differ.') +
    '<div class="split"><strong>' + esc(t('Painted frame')) + '</strong><strong>' +
    esc(t('Base pixels')) + '</strong></div>' +
    '<div data-cel-comparison role="status">' + esc(t('Loading preview…')) + '</div>', null)
  const panel = $('dialog form')
  const result = panel.querySelector('[data-cel-comparison]')
  try {
    const { result: comparison } = await api('timeline.preview_cel', { assetId: a.id, layerId: l.id, index })
    if (!panel.isConnected || !$('dialog').open) return
    const img = document.createElement('img')
    img.className = 'preview'
    img.alt = t('Painted frame on the left, base pixels on the right')
    img.style.cssText = 'width:100%;height:auto;image-rendering:pixelated'
    img.src = 'data:image/png;base64,' + comparison.data
    result.replaceChildren(img)
  } catch (error) {
    if (panel.isConnected && $('dialog').open) result.textContent = errorText(error)
  }
}

function clipMotionDialog(a, candidates, tag, apply) {
  let reviewed, generation = 0
  dialog('Copy skeletal motion', 'copy',
    info('Transfer only bone and IK keys. The destination keeps its artwork, frame timing and events.') +
    opts('sourceAssetId', 'Motion source', candidates.map(asset => [asset.id, asset.name])) +
    opts('sampling', 'Motion sampling', [['frame-index', 'Matching frame count'], ['normalized-time', 'Match playback time (held poses)']]) +
    info(t('Destination clip: {tag}', { tag })) +
    '<button data-motion-preview class="outline" type="button">' + esc(t('Preview')) + '</button>' +
    '<div data-motion-output role="status"></div>', 'Apply motion', async ({ sourceAssetId, sampling }) => {
      if (!reviewed || reviewed.sourceAssetId !== sourceAssetId || reviewed.sampling !== sampling || asset()?.id !== a.id) return false
      await apply('timeline.apply_clip_motion', { sourceAssetId, tag, sampling, expectedVersion: reviewed.version })
    }, true)
  const form = $('dialog form')
  const submit = form.querySelector('.primary'), previewButton = form.querySelector('[data-motion-preview]')
  const output = form.querySelector('[data-motion-output]')
  const err = form.querySelector('#err')
  function reset() {
    generation++
    reviewed = undefined
    submit.disabled = true
    output.replaceChildren()
    err.textContent = ''
  }
  reset()
  form.elements.sourceAssetId.onchange = reset
  form.elements.sampling.onchange = reset
  previewButton.onclick = async () => {
    reset()
    const serial = generation, sourceAssetId = form.elements.sourceAssetId.value, sampling = form.elements.sampling.value
    previewButton.disabled = true
    try {
      const { result } = await api('timeline.preview_clip_motion', { assetId: a.id, sourceAssetId, tag, sampling })
      if (!form.isConnected || generation !== serial) return
      const note = document.createElement('p')
      note.textContent = t('Top: current motion. Bottom: proposed motion.')
      const image = document.createElement('img')
      image.className = 'preview'
      image.style.cssText = 'width:100%;height:auto;image-rendering:pixelated'
      image.alt = t('Current and proposed skeletal motion')
      image.src = 'data:image/png;base64,' + result.data
      output.append(note, image)
      if (result.edgeFrames.length) {
        const edge = document.createElement('p')
        edge.textContent = t('Some sampled frames touch the canvas edge. Check them before export.')
        output.append(edge)
      }
      if (result.maxContactError > .01) {
        err.textContent = t('The source motion contains an unreachable IK contact')
        return
      }
      reviewed = { sourceAssetId, sampling, version: result.reviewedVersion }
      submit.disabled = false
    } catch (error) {
      if (form.isConnected && generation === serial) err.textContent = errorText(error)
    } finally {
      previewButton.disabled = false
    }
  }
}

const motionSources = (assets, a, tag) => assets.filter(other => other.id !== a.id &&
  other.skeleton && other.width === a.width && other.height === a.height &&
  !!other.skeleton.mirrorX === !!a.skeleton.mirrorX && clipOrder(other, tag).length >= 2 && clipOrder(a, tag).length >= 2)

const rigGeometry = a => JSON.stringify([a.width,a.height,!!a.skeleton?.mirrorX,
  (a.skeleton?.bones??[]).map(b=>[b.id,b.parentId,b.offset,b.rotationLimits?.min,b.rotationLimits?.max]).sort(([x],[y])=>x.localeCompare(y)),
  (a.skeleton?.chains??[]).map(c=>[c.id,c.upperId,c.lowerId,c.endId,c.bend]).sort(([x],[y])=>x.localeCompare(y)),
])
const motionPackTags=(source,target)=>[...new Set(source.frames.map(f=>f.tag).filter(Boolean))].filter(tag=>
  !target.frames.some(f=>f.tag===tag)&&clipOrder(source,tag).some(i=>Object.keys(source.frames[i].bonePose??{}).length||Object.keys(source.frames[i].ikTargets??{}).length))
const motionPackSources=(assets,a)=>a.skeleton?assets.filter(other=>other.id!==a.id&&other.skeleton&&
  other.skeleton.bones.length===a.skeleton.bones.length&&!!other.skeleton.mirrorX===!!a.skeleton.mirrorX&&motionPackTags(other,a).length)
  .sort((x,y)=>Number(rigGeometry(y)===rigGeometry(a))-Number(rigGeometry(x)===rigGeometry(a))):[]
function motionPackDialog(a,candidates,apply){
  let reviewed,generation=0
  const neutral=a.frames.flatMap((f,i)=>Object.values(f.bonePose??{}).every(p=>!(p.x||p.y||p.degrees))&&!Object.keys(f.ikTargets??{}).length?[[String(i),t('Frame {number}',{number:i+1})+' · '+animationLabel(f.tag)]]:[])
  if(!neutral.length)return dialog('Append motion pack','package-open',info('Choose or create a neutral frame without active IK targets first.'),null)
  dialog('Append motion pack','package-open',
    info('Append selected skeletal clips to your own layered character. Existing clips and artwork stay unchanged.')+
    opts('sourceAssetId','Motion source',candidates.map(x=>[x.id,x.name]),candidates[0].id,label=>label)+
    opts('targetFrame','Neutral artwork frame',neutral,String(neutral.some(([i])=>Number(i)===s.frame)?s.frame:Number(neutral[0][0])),label=>label)+
    '<div data-pack-mapping></div><div data-pack-tags></div><div data-pack-artwork></div>'+
    tick('packStripEvents','Remove affected events when donor artwork is incomplete (pose only)',false)+
    '<p class="muted" data-pack-event-status role="status" hidden></p>'+
    '<p class="muted" data-pack-artwork-note>'+esc(t('Source cel drawings, equipment and other per-frame effects are not copied. Review the actual target preview before adding the motion.'))+'</p>'+
    '<button type="button" class="outline" data-pack-preview>'+esc(t('Preview'))+'</button>'+
    '<div data-pack-output role="status"></div>','Append selected clips',async f=>{
      const current=packArgs()
      if(!reviewed||JSON.stringify(current)!==reviewed.key||asset()?.id!==a.id||s.projectId!==projectId)return false
      const r=await apply('timeline.apply_motion_pack',{...current,expectedVersion:reviewed.version,reviewToken:reviewed.token})
      const first=r.rows?.[0]?.destinationOrder?.[0]
      if(Number.isInteger(first))setFrame(first)
    },true)
  const projectId=s.projectId,form=$('dialog form'),output=form.querySelector('[data-pack-output]'),submit=form.querySelector('.primary'),previewButton=form.querySelector('[data-pack-preview]'),err=form.querySelector('#err'),packTags=form.querySelector('[data-pack-tags]'),mapping=form.querySelector('[data-pack-mapping]'),artwork=form.querySelector('[data-pack-artwork]'),artNote=form.querySelector('[data-pack-artwork-note]'),eventStatus=form.querySelector('[data-pack-event-status]')
  const source=()=>candidates.find(x=>x.id===form.elements.sourceAssetId.value)
  const needsMapping=()=>rigGeometry(source())!==rigGeometry(a)
  const artPairs=()=>[...artwork.querySelectorAll('[data-pack-art-pair]')].map(row=>({sourceLayerId:row.querySelector('[data-pack-art-source]').value,targetLayerId:row.querySelector('[data-pack-art-target]').value})).filter(pair=>pair.sourceLayerId||pair.targetLayerId)
  const artOn=()=>!needsMapping()&&!!form.elements.packArtOn?.checked
  let artSerial=0
  function artEligible(asset,l){const binding=asset.skeleton.bindings.find(b=>b.layerId===l.id);return !l.vector&&!l.attachment&&!l.hasNativeContour&&!binding?.mesh&&!asset.layers.some(child=>child.attachment?.parentId===l.id)&&!asset.rigs?.some(r=>r.layers.includes(l.id))&&(asset.id!==a.id||!l.locked)}
  function completeArtMap(pairs){return pairs.length===a.layers.length&&pairs.length===source().layers.length&&pairs.every(p=>p.sourceLayerId&&p.targetLayerId)&&new Set(pairs.map(p=>p.sourceLayerId)).size===pairs.length&&new Set(pairs.map(p=>p.targetLayerId)).size===pairs.length}
  function refreshArtOrder(){const cb=form.elements.packArtOrder;if(!cb)return;const pairs=artPairs();cb.disabled=!completeArtMap(pairs);if(cb.disabled)cb.checked=false;const count=artwork.querySelector('[data-pack-art-count]');if(count)count.textContent=t('Mapped layer pairs: {count}',{count:pairs.filter(p=>p.sourceLayerId&&p.targetLayerId).length})}
  function addArtPair(from='',to=''){
    const box=artwork.querySelector('[data-pack-art-pairs]');if(!box||box.children.length>=256)return
    const n=artSerial++,row=document.createElement('fieldset')
    row.dataset.packArtPair=''
    const options=asset=>[['',t('Choose artwork layer')],...asset.layers.filter(l=>artEligible(asset,l)).map(l=>[l.id,l.name])]
    row.innerHTML=opts('packArtSource'+n,'Source artwork layer',options(source()),from,x=>x)+
      opts('packArtTarget'+n,'Target artwork layer',options(a),to,x=>x)+
      '<button type="button" class="outline" data-remove-art>'+esc(t('Remove pair'))+'</button>'
    row.querySelector('[name=packArtSource'+n+']').dataset.packArtSource=''
    row.querySelector('[name=packArtTarget'+n+']').dataset.packArtTarget=''
    box.append(row);row.querySelector('[data-remove-art]').onclick=()=>{row.remove();refreshArtOrder();reset()}
    refreshArtOrder()
  }
  function drawArtwork(){
    artwork.innerHTML=needsMapping()?'':tick('packArtOn','Include chosen authored artwork',false)+
      '<fieldset data-pack-art-controls hidden disabled>'+info('Only explicitly mapped source artwork and frame placement are copied into new frames. Existing target frames stay unchanged. Match existing rigid raster layers; no new parts are created.')+
      '<details open data-pack-art-details><summary data-pack-art-count>'+esc(t('Mapped layer pairs: {count}',{count:0}))+'</summary><div data-pack-art-pairs></div></details><div class="split"><button type="button" class="outline" data-pack-art-add>'+esc(t('Add layer pair'))+'</button><button type="button" class="outline" data-pack-art-match>'+esc(t('Map matching layer names'))+'</button></div>'+
      tick('packArtOrder','Copy complete source layer order',false)+
      info('Layer order can be copied only when all source and target layers are mapped.')+'</fieldset>'
    artSerial=0
    if(needsMapping())return
    addArtPair()
    artwork.querySelector('[data-pack-art-add]').onclick=()=>{addArtPair();reset()}
    artwork.querySelector('[data-pack-art-match]').onclick=()=>{
      const box=artwork.querySelector('[data-pack-art-pairs]');box.replaceChildren();artSerial=0
      for(const l of source().layers){
        const matches=a.layers.filter(b=>b.name===l.name&&artEligible(a,b))
        if(artEligible(source(),l)&&source().layers.filter(b=>b.name===l.name).length===1&&matches.length===1)addArtPair(l.id,matches[0].id)
      }
      if(!box.children.length)addArtPair()
      refreshArtOrder();if(completeArtMap(artPairs()))artwork.querySelector('[data-pack-art-details]').open=false;reset()
    }
  }
  function refreshArtwork(){
    const fs=artwork.querySelector('[data-pack-art-controls]')
    if(fs){fs.hidden=fs.disabled=!artOn();refreshArtOrder()}
    artNote.textContent=t(artOn()?'Only selected source artwork is copied; unmapped details and gameplay are not transferred. Review the actual target preview.':'Source cel drawings, equipment and other per-frame effects are not copied. Review the actual target preview before adding the motion.')
  }
  const boneOptions=()=>[['',t('Choose target bone')],...a.skeleton.bones.map(b=>[b.id,b.id])]
  const chainOptions=()=>[['',t('Not mapped')],...a.skeleton.chains.map(c=>[c.id,c.id])]
  const packArgs=()=>{
    const args={sourceAssetId:source().id,targetFrame:Number(form.elements.targetFrame.value),tags:[...packTags.querySelectorAll('input:checked')].map(el=>el.value)}
    if(needsMapping())args.retarget={
      boneMap:source().skeleton.bones.map((b,i)=>({sourceBoneId:b.id,targetBoneId:form.elements['packBone'+i].value})),
      chainMap:source().skeleton.chains.flatMap((c,i)=>form.elements['packChain'+i].value?[{sourceChainId:c.id,targetChainId:form.elements['packChain'+i].value}]:[]),
      rootScale:Number(form.elements.packRootScale.value),
      ...(form.elements.packLinkBasis?.checked?{restBasis:'link'}:{})
    }
    if(artOn())args.artwork={layerPairs:artPairs(),copyLayerOrder:!!form.elements.packArtOrder?.checked}
    if(form.elements.packStripEvents?.checked)args.eventPolicy='strip-affected'
    return args
  }
  const mappingError=()=>{
    if(artOn()){
      const pairs=artPairs()
      if(!pairs.length||pairs.some(p=>!p.sourceLayerId||!p.targetLayerId))return 'Choose both layers in each pair.'
      if(new Set(pairs.map(p=>p.sourceLayerId)).size!==pairs.length||new Set(pairs.map(p=>p.targetLayerId)).size!==pairs.length)return 'Layer pairs must be one-to-one'
      if(form.elements.packArtOrder.checked&&!completeArtMap(pairs))return 'Layer order can be copied only when all source and target layers are mapped.'
    }
    if(!needsMapping())return ''
    const {boneMap,chainMap,rootScale}=packArgs().retarget
    if(boneMap.some(b=>!b.targetBoneId)||new Set(boneMap.map(b=>b.targetBoneId)).size!==boneMap.length)return 'Map every source bone to a different target bone.'
    if(new Set(chainMap.map(c=>c.targetChainId)).size!==chainMap.length)return 'Each IK chain must have a different target.'
    if(!Number.isFinite(rootScale)||rootScale<.125||rootScale>8)return 'Root motion scale must be between 0.125 and 8.'
    return ''
  }
  const reset=()=>{generation++;reviewed=undefined;submit.disabled=true;output.replaceChildren();err.textContent='';eventStatus.hidden=true;eventStatus.textContent='';previewButton.disabled=!packTags.querySelector('input:checked')}
  const updateTags=()=>{
    mapping.innerHTML=needsMapping()?info('Different rest geometry: check the bone and IK mapping before preview. By default only matching anatomy and rest directions are supported.')+
      tick('packLinkBasis','Allow different rest-link directions (FK only)',false)+
      info('FK link basis adapts local movement to new rest directions. It never transfers active IK contacts or donor pixels.')+
      '<details open><summary>'+esc(t('Bone mapping'))+'</summary>'+
      source().skeleton.bones.map((b,i)=>opts('packBone'+i,b.id,boneOptions(),a.skeleton.bones.some(x=>x.id===b.id)?b.id:'',x=>x)).join('')+
      '</details><details><summary>'+esc(t('IK chain mapping'))+'</summary>'+
      info('Map the chains used by the chosen clips. Unmapped active IK is rejected.')+
      source().skeleton.chains.map((c,i)=>opts('packChain'+i,c.id,chainOptions(),a.skeleton.chains.some(x=>x.id===c.id)?c.id:'',x=>x)).join('')+
      '</details>'+field('packRootScale','Root motion scale',1,'number','min="0.125" max="8" step="any" required'):''
    drawArtwork();refreshArtwork()
    packTags.innerHTML='<h3>'+esc(t('Available missing clips'))+'</h3>'+motionPackTags(source(),a).map(tag=>
      '<label class="toggle"><input type="checkbox" value="'+esc(tag)+'">'+esc(animationLabel(tag))+' · '+clipOrder(source(),tag).length+' '+esc(t('frames'))+'</label>').join('')
    reset()
  }
  form.elements.sourceAssetId.onchange=updateTags
  form.elements.targetFrame.onchange=reset
  form.elements.packStripEvents.onchange=reset
  packTags.addEventListener('change',reset)
  mapping.addEventListener('change',reset)
  mapping.addEventListener('input',reset)
  artwork.addEventListener('change',()=>{refreshArtwork();reset()})
  updateTags()
  previewButton.onclick=async ()=>{
    reset()
    const serial=generation,args=packArgs()
    if(!args.tags.length)return
    const problem=mappingError();if(problem){err.textContent=t(problem);return}
    previewButton.disabled=true
    try{
      const {result}=await api('timeline.preview_motion_pack',{assetId:a.id,...args},false)
      if(!form.isConnected||serial!==generation)return
      const summary=document.createElement('p');summary.textContent=t('Clips in preview')+': '+result.rows.length+' · '+t('Frames')+': '+result.frameCount;output.append(summary)
      if(result.artwork){const note=document.createElement('p');note.textContent=t('Selected authored artwork included')+' · '+(args.artwork?.layerPairs.length??0)+' '+t('Layers');output.append(note)}
      if(result.retarget){const note=document.createElement('p');note.textContent=t(result.retarget.method==='link-basis-fk-v1'?'Retargeted local FK link basis; inspect the target silhouette.':'Retargeted bone motion; check shape and contact on your own artwork.');output.append(note)}
      if(result.targetCelLinksDetached){const note=document.createElement('p');note.textContent=t('New clip cel links are detached to preserve existing frames.');output.append(note)}
      const img=document.createElement('img');img.className='preview';img.alt=t('Motion pack preview on destination artwork');img.style.cssText='width:100%;height:auto;image-rendering:pixelated';img.src='data:image/png;base64,'+result.data;output.append(img)
      for(const row of result.rows){
        const item=document.createElement('div');item.className='item';item.textContent=animationLabel(row.tag)+' · '+row.destinationOrder.length+' '+t('frames')+' · '+row.distinctRenders+' '+t('Distinct native drawings')+(row.rasterDependent?' · '+t(result.artwork?'Some donor raster details omitted':'Pose only: source raster details omitted'):'')
        if(row.warnings?.includes('partial-artwork-transfer'))item.textContent+=' · '+t('Only mapped artwork is included')
        if(row.warnings?.includes('donor-layer-order-not-copied'))item.textContent+=' · '+t('Source layer order is not copied')
        if(row.warnings?.includes('unreachable-ik-alignment'))item.textContent+=' · '+t('IK orientation cannot be preserved')
        if(row.warnings?.includes('retargeted-ik-not-world-lock'))item.textContent+=' · '+t('IK reach adapted; world contact is not locked')
        if(row.eventsAtRisk?.length)item.textContent+=' · '+t(row.warnings.includes('affected-events-stripped')?'Affected events removed: {count}':'Affected events require review: {count}',{count:row.eventsAtRisk.length})
        if(row.distinctRenders<=1)item.textContent+=' · '+t('No visible pose change in this preview')
        if(row.blankFrames?.length||row.edgeFrames?.length)item.textContent+=' · '+t('Review blank or edge-touching frames')
        output.append(item)
      }
      if(result.eventReview?.blocked){const message=t('Cannot copy affected events with missing artwork. Map complete artwork or choose event removal, then preview again.');err.textContent=message;eventStatus.textContent=message;eventStatus.hidden=false;eventStatus.scrollIntoView({block:'nearest'});return}
      if(result.eventReview?.strippedOccurrences){eventStatus.textContent=t('Affected events removed: {count}',{count:result.eventReview.strippedOccurrences});eventStatus.hidden=false}
      if(result.maxContactError>.01){err.textContent=t('The source motion contains an unreachable IK contact');return}
      if(result.maxAlignmentError>.01){err.textContent=t('IK orientation cannot be preserved');return}
      if(result.rows.some(row=>row.blankFrames?.length)){err.textContent=t('The proposed pack has blank frames; review target drawing and pose before applying');return}
      await img.decode()
      if(!form.isConnected||serial!==generation)return
      summary.scrollIntoView({block:'start'})
      reviewed={key:JSON.stringify(args),version:result.reviewedVersion,token:result.reviewToken}
      submit.disabled=false
    }catch(e){if(form.isConnected&&serial===generation)err.textContent=errorText(e)}
    finally{if(form.isConnected&&serial===generation)previewButton.disabled=false}
  }
}

function reuseRigDialog(a,templates,apply){
  dialog('Reuse skeleton','copy',
    opts('templateId','Rig template',templates.map(x=>[x.id,x.name]),templates[0].id,label=>label)+
    field('name','Asset name',(a.name+' rig').slice(0,96),'text','required maxlength="96"')+
    info('Creates a separate asset with your artwork and the selected template poses. No donor pixels are imported.')+
    '<label class="toggle"><input name="rigOnly" type="checkbox">'+esc(t('Prepare skeleton only (no motion clips)'))+'</label>'+
    info('Skeleton-only preparation keeps one neutral frame for manual binding. Motion reuse needs visible artwork on at least one bound layer.')+
    '<div data-rig-mapping></div><div data-rig-tags></div>'+
    info('A single flat image cannot articulate independently. Separate body parts into editable layers before binding them.')+
    '<p class="muted" data-rig-coverage aria-live="polite"></p>',
    'Create',async f=>{
      const donor=templates.find(x=>x.id===f.templateId)
      const layerMap=Object.fromEntries(a.layers.flatMap((l,i)=>f['rigLayer'+i]?[[l.id,f['rigLayer'+i]]]:[]))
      const tags=[...form.querySelectorAll('[data-rig-tags] input:checked')].map(x=>x.value)
      if(!f.rigOnly&&!tags.length){form.querySelector('#err').textContent=t('Select at least one motion clip.');return false}
      if(new Set(Object.values(layerMap)).size!==Object.values(layerMap).length){form.querySelector('#err').textContent=t('Choose one artwork layer for each template slot');return false}
      const matches=a.layers.some(l=>donor.layers.filter(x=>x.name===l.name).length===1&&a.layers.filter(x=>x.name===l.name).length===1&&donor.skeleton.bindings.some(b=>donor.layers.find(x=>x.id===b.layerId)?.name===l.name))
      if(!f.rigOnly&&!Object.keys(layerMap).length&&!matches){form.querySelector('#err').textContent=t('Bind at least one artwork layer to a template bone.');return false}
      await apply('skeleton.reuse',{templateId:donor.id,name:f.name,layerMap,...(f.rigOnly?{rigOnly:true}:{tags})},true)
    },true)
  const form=$('dialog form'),mapping=form.querySelector('[data-rig-mapping]'),tagsPanel=form.querySelector('[data-rig-tags]'),coverage=form.querySelector('[data-rig-coverage]')
  function rebuild(){
    const donor=templates.find(x=>x.id===form.elements.templateId.value)
    const bound=donor.layers.filter(l=>donor.skeleton.bindings.some(b=>b.layerId===l.id))
    const count=(arr,name)=>arr.filter(l=>l.name===name).length
    mapping.innerHTML='<h3>'+esc(t('Bind your artwork layers'))+'</h3>'+a.layers.map((l,i)=>{
      const exact=bound.find(x=>x.name===l.name&&count(donor.layers,l.name)===1&&count(a.layers,l.name)===1)
      return opts('rigLayer'+i,l.name,[['','Automatic name match / unbound'],...bound.map(x=>[x.id,x.name+' · '+donor.skeleton.bindings.find(b=>b.layerId===x.id).boneId])],exact?.id??'',(label,value)=>value?label:t(label))
    }).join('')
    const tags=[...new Set(donor.frames.map(f=>f.tag).filter(Boolean))]
    tagsPanel.innerHTML='<h3>'+esc(t('Motion clips to reuse'))+'</h3>'+tags.map(tag=>'<label class="toggle"><input type="checkbox" value="'+esc(tag)+'" checked>'+esc(animationLabel(tag))+' · '+clipOrder(donor,tag).length+' '+esc(t('frames'))+'</label>').join('')
    const refresh=()=>{
      const selected=[...mapping.querySelectorAll('select')].map(x=>x.value).filter(Boolean)
      const automatic=a.layers.filter((l,i)=>!form.elements['rigLayer'+i].value&&bound.some(x=>x.name===l.name&&count(donor.layers,l.name)===1&&count(a.layers,l.name)===1)).length
      coverage.textContent=t('Explicitly selected bindings')+': '+new Set(selected).size+'/'+bound.length+(automatic?' · '+t('Automatic name matches')+': '+automatic:'')
    }
    mapping.onchange=refresh;refresh()
  }
  const mode=()=>{
    tagsPanel.hidden=form.elements.rigOnly.checked
    form.querySelector('.actions .primary').textContent=t(form.elements.rigOnly.checked?'Prepare skeleton only':'Create')
    form.querySelector('#err').textContent=''
  }
  form.elements.rigOnly.onchange=mode
  form.elements.templateId.onchange=rebuild;rebuild();mode()
}

function referenceImportDialog() {
  const projectId = s.projectId
  let reviewed, sequence = 0, running = false
  dialog('Prepare reference image', 'image',
    info('Start with a transparent PNG, or remove a single solid edge color from a PNG or JPEG. The tool does not redraw the subject.') +
    '<label class="control">' + esc(t('Reference PNG or JPEG file')) +
    '<input name="reference" type="file" accept=".png,.jpg,.jpeg,image/png,image/jpeg" required></label>' +
    field('name', 'Asset name', 'Prepared reference', 'text', 'required maxlength="96"') +
    split(num('width', 'Width · px', 32, 8, 128), num('height', 'Height · px', 32, 8, 128)) +
    split(num('padding', 'Padding · px', 2, 0, 16), num('alphaThreshold', 'Alpha cutoff', 128, 1, 255)) +
    split(opts('background', 'Background', [['transparent','Keep existing transparency'], ['flat-edge','Remove solid edge color']], 'transparent'),
      opts('layerMode', 'Layer layout', [['single','One raster layer'], ['by-color','Separate by palette color']], 'single')) +
    '<div data-edge-tolerance hidden>' + num('edgeTolerance', 'Edge tolerance', 12, 0, 40) +
    info('Only the edge-connected color is removed. Check the preview if the subject shares that color.') + '</div>' +
    '<button type="button" class="outline" data-reference-preview>' + esc(t('Preview')) + '</button>' +
    '<div data-reference-result aria-live="polite"></div>', 'Save editable sprite',
    async ({ name }) => {
      if (!reviewed || s.projectId !== projectId) return false
      try {
        await change('reference.prepare_asset', { ...reviewed.args, name, expectedVersion: reviewed.version,
          fingerprint: reviewed.fingerprint }, true)
      } catch (error) {
        if (error.code === 'CONFLICT') {
          invalidate()
          requestAnimationFrame(sync)
        }
        throw error
      }
    }, true)
  const form = $('dialog form')
  const button = form.querySelector('[data-reference-preview]')
  const save = form.querySelector('.primary')
  const output = form.querySelector('[data-reference-result]')
  const err = form.querySelector('#err')
  function sync() {
    const remove = form.elements.background.value === 'flat-edge'
    form.querySelector('[data-edge-tolerance]').hidden = !remove
    form.elements.edgeTolerance.disabled = !remove
    button.disabled = running
    save.disabled = !reviewed || running
  }
  function invalidate() {
    sequence++
    reviewed = undefined
    output.replaceChildren()
    err.textContent = ''
    sync()
  }
  form.addEventListener('input', event => {
    if (event.target.name !== 'name') invalidate()
  })
  form.elements.reference.addEventListener('change', invalidate)
  form.elements.background.addEventListener('change', invalidate)
  form.elements.layerMode.addEventListener('change', invalidate)
  button.onclick = async () => {
    if (!form.reportValidity() || s.projectId !== projectId) return
    invalidate()
    const current = sequence, file = form.elements.reference.files[0]
    const args = Object.fromEntries(['width', 'height', 'padding', 'alphaThreshold']
      .map(key => [key, form.elements[key].valueAsNumber]))
    args.background = form.elements.background.value
    args.layerMode = form.elements.layerMode.value
    if (args.background === 'flat-edge') args.edgeTolerance = form.elements.edgeTolerance.valueAsNumber
    running = true
    sync()
    try {
      if (file.size > 9000000) throw Error(t('Reference image exceeds 9 MB'))
      args.data = await new Promise((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => resolve(String(reader.result).split(',')[1])
        reader.onerror = reader.onabort = () => reject(Error(t('Could not read the reference image')))
        reader.readAsDataURL(file)
      })
      if (!form.isConnected || current !== sequence || s.projectId !== projectId) return
      const { version, result } = await api('reference.prepare_preview', args)
      if (!form.isConnected || current !== sequence || s.projectId !== projectId) return
      const columns = document.createElement('div')
      columns.className = 'split'
      for (const [label, data, pixelated] of [['Input reference', args.data, false], ['Prepared sprite', result.data, true]]) {
        const pane = document.createElement('div')
        const title = document.createElement('p')
        title.textContent = t(label)
        const image = document.createElement('img')
        image.className = 'preview'
        image.alt = t(label)
        image.style.cssText = 'display:block;width:100%;max-height:180px;object-fit:contain' +
          (pixelated ? ';image-rendering:pixelated' : '')
        const type = label === 'Input reference' ? result.metrics.inputFormat : 'png'
        image.src = 'data:image/' + type + ';base64,' + data
        pane.append(title, image)
        columns.append(pane)
      }
      const metrics = document.createElement('p')
      metrics.textContent = t('{width} × {height} px · {colors} project colors', {
        ...result.metrics.output, colors: result.metrics.paletteUsed.length,
      })
      output.append(columns, metrics)
      if (result.metrics.layerMode === 'by-color') {
        const layers = document.createElement('p')
        layers.textContent = t('{count} editable color layers', { count: result.metrics.layerCount }) + ': ' +
          result.metrics.layerColors.join(' · ')
        output.append(layers)
      }
      if (result.metrics.backgroundRemovedPixels) {
        const removed = document.createElement('p')
        removed.textContent = t('Removed {count} background pixels · {color}', {
          count: result.metrics.backgroundRemovedPixels, color: result.metrics.backgroundColor,
        })
        output.append(removed)
      }
      reviewed = { args, version, fingerprint: result.fingerprint }
      output.scrollIntoView({ block: 'nearest' })
    } catch (error) {
      if (form.isConnected && current === sequence) err.textContent = errorText(error)
    } finally {
      running = false
      sync()
    }
  }
  sync()
}

function boneCurveDialog(a, apply) {
  const chosen = [...s.frameSelection].sort((x, y) => x - y)
  const version = s.version
  const firstBone = a.skeleton.bones.find(({ id }) => a.frames.filter(({ bonePose }) => bonePose?.[id]?.degrees !== undefined).length > 1)?.id
    ?? a.skeleton.bones[0].id
  const starterKeys = a.frames.flatMap(({ bonePose }, i) => bonePose?.[firstBone]?.degrees !== undefined ? [i + 1] : [])
  const first = chosen.length > 1 ? chosen[0] + 1 : starterKeys[0] ?? 1
  const last = chosen.length > 1 ? chosen.at(-1) + 1 : starterKeys.at(-1) ?? a.frames.length
  const names = { x: 'Offset X', y: 'Offset Y', degrees: 'Angle · degrees' }
  const presets = { linear: [0, 0, 100, 100], smooth: [42, 0, 58, 100], in: [42, 0, 100, 100], out: [0, 0, 58, 100] }
  const inputKeys = ['x1', 'y1', 'x2', 'y2']
  let plan
  dialog('Bone curve editor', 'activity',
    info('Bake just one bone channel. Start and end need authored keys. Existing middle keys stay unless you enable replacement.') +
    split(opts('boneId', 'Bone', a.skeleton.bones.map(({ id }) => [id, id]), firstBone),
      opts('channel', 'Bone channel', Object.entries(names), 'degrees')) +
    split(num('start', 'First frame', first, 1, a.frames.length), num('end', 'Last frame', last, 1, a.frames.length)) +
    opts('preset', 'Curve preset', [['linear','Linear'], ['smooth','Ease in and out'], ['in','Ease in'], ['out','Ease out'], ['custom','Custom']], 'smooth') +
    split(num('x1', 'Control 1 X %', 42, 0, 100), num('y1', 'Control 1 Y %', 0, 0, 100),
      num('x2', 'Control 2 X %', 58, 0, 100), num('y2', 'Control 2 Y %', 100, 0, 100)) +
    tick('replace', 'Replace existing keys between endpoints', false) +
    '<p class="muted" role="status" data-bone-curve-status></p><div data-bone-curve-result></div>',
    'Bake bone curve', async () => {
      if (!plan) return false
      await apply('timeline.ease_bone', { ...plan, expectedVersion: version })
    }, true)
  const form = $('dialog form')
  const status = form.querySelector('[data-bone-curve-status]')
  const resultNode = form.querySelector('[data-bone-curve-result]')
  const submit = form.querySelector('.actions .primary')
  let generation = 0, timer
  const n = (key) => Number(form.elements[key].value)
  const displayValue = (value) => String(Math.round(value * 100) / 100)
  function draw({ points, duration, writes, ikFrames, limitedFrames }) {
    const extent = points.flatMap(({ existing, value }) => existing === null ? [value] : [value, existing])
    const lo = Math.min(...extent), hi = Math.max(...extent)
    const px = (time) => 44 + time / duration * 386
    const py = (value) => hi === lo ? 66 : 110 - (value - lo) / (hi - lo) * 88
    const geometry = (key) => points.filter((point) => point[key] !== null)
      .map((point) => px(point.time) + ',' + py(point[key])).join(' ')
    resultNode.innerHTML = '<svg class="bone-curve-graph" viewBox="0 0 450 142" role="img" aria-label="' + esc(t('Bone curve by elapsed time')) +
      '"><path class="curve-axis" d="M44 18V114H430"/><text x="38" y="26" text-anchor="end">' + displayValue(hi) +
      '</text><text x="38" y="114" text-anchor="end">' + displayValue(lo) + '</text><text x="44" y="136">0 ms</text>' +
      '<text x="430" y="136" text-anchor="end">' + duration + ' ms</text>' +
      '<polyline class="curve-original" points="' + geometry('existing') + '"/>' +
      '<polyline class="curve-baked" points="' + geometry('value') + '"/>' +
      points.map(({ index, time, key, value }) => '<circle cx="' + px(time) + '" cy="' + py(value) + '" r="' + (key ? 4 : 2.5) +
        '" class="' + (key ? 'curve-key' : 'curve-sample') + '"><title>' + esc(t('Frame {number}', { number: index + 1 })) + ': ' +
        displayValue(value) + '</title></circle>').join('') + '</svg>' +
      info('Dashed: original keys. Solid: baked values. Larger dots: retained keys.') +
      (ikFrames.length ? info('Active IK can override the displayed local pose on these frames:') + '<p>' + ikFrames.map((i) => i + 1).join(', ') + '</p>' : '') +
      (limitedFrames.length ? info('Rotation limits clamp the rendered angle on these frames:') + '<p>' + limitedFrames.map((i) => i + 1).join(', ') + '</p>' : '') +
      '<details><summary>' + esc(t('Frame values')) + '</summary><table class="curve-values"><thead><tr>' +
      ['Frame', 'Elapsed time', 'Original key', 'Baked value'].map((key) => '<th scope="col">' + esc(t(key)) + '</th>').join('') +
      '</tr></thead><tbody>' + points.map(({ index, time, existing, value }) =>
        '<tr><th scope="row">' + (index + 1) + '</th><td>' + time + ' ms</td><td>' + (existing === null ? '–' : displayValue(existing)) +
        '</td><td>' + displayValue(value) + '</td></tr>').join('') + '</tbody></table></details>'
    status.textContent = writes ? t('{count} frames to bake', { count: writes }) : t('No unkeyed frames. Choose a wider range or allow key replacement.')
  }
  function refresh(event) {
    if (event?.target.name === 'preset' && presets[form.elements.preset.value]) {
      presets[form.elements.preset.value].forEach((v, i) => { form.elements[inputKeys[i]].value = v })
    } else if (event && inputKeys.includes(event.target.name)) form.elements.preset.value = 'custom'
    if (['boneId', 'channel'].includes(event?.target.name)) {
      const keys = a.frames.flatMap(({ bonePose }, index) => bonePose?.[form.elements.boneId.value]?.[form.elements.channel.value] !== undefined ? [index + 1] : [])
      if (keys.length > 1) {
        form.elements.start.value = keys[0]
        form.elements.end.value = keys.at(-1)
      }
    }
    const ticket = ++generation
    clearTimeout(timer)
    submit.disabled = true
    plan = null
    resultNode.replaceChildren()
    if (!form.checkValidity()) { status.textContent = t('Correct the frame or curve values to preview.'); return }
    status.textContent = t('Preparing curve preview')
    timer = setTimeout(async () => {
      if (!form.isConnected || ticket !== generation) return
      const options = { boneId: form.elements.boneId.value, channel: form.elements.channel.value,
        start: n('start') - 1, end: n('end') - 1, curve: inputKeys.map((key) => n(key) / 100), replace: form.elements.replace.checked }
      try {
        const { result } = await api('timeline.preview_bone_curve', { assetId: a.id, ...options, expectedVersion: version })
        if (!form.isConnected || ticket !== generation) return
        draw(result)
        if (result.writes) { plan = options; submit.disabled = false }
      } catch (error) {
        if (form.isConnected && ticket === generation) status.textContent = errorText(error)
      }
    }, 100)
  }
  form.addEventListener('input', refresh)
  refresh()
}

function animationBoard(a, project) {
  const byId = new Map(project.assets.map((item) => [item.id, item]))
  const views = directionEntries(a).flatMap(([key, id]) => byId.has(id) ? [[key, byId.get(id)]] : [])
  if (!views.length) views.push(['', a])
  const tags = [...new Set(views.flatMap(([, item]) => item.frames.map((frame) => frame.tag).filter(Boolean)))]
  const rate = s.playbackRate
  dialog('Animation preview board', 'grid-2x2',
    info('Compare matching clips at the same elapsed time without changing any frame.') +
    '<div class="split animation-board-settings">' +
    clipOpts('tag', 'Clip', [['', 'All frames'], ...tags.map((tag) => [tag, tag])], tags.includes(s.clip) ? s.clip : '') +
    opts('rate', 'Preview speed', playbackRates.map((value) => [String(value), value + '×']), String(rate)) +
    opts('zoom', 'Pixel scale', [['1','1×'], ['2','2×'], ['3','3×'], ['4','4×']], '2') + '</div>' +
    '<div class="row board-controls"><button type="button" class="soft" data-board-play aria-pressed="false">' + esc(t('Play preview')) +
    '</button><label class="control">' + esc(t('Preview time')) +
    '<input name="seek" type="range" value="0" min="0" max="1" step="1"></label><output data-board-time></output></div>' +
    '<p data-board-coverage role="status" hidden></p>' +
    '<div class="animation-board">' + views.map(([key, item]) => '<figure><figcaption>' +
      esc(key ? t(directionLabels[key] || key) : item.name) + '</figcaption><div class="board-stage"><img alt=""></div>' +
      '<p data-frame></p></figure>').join('') + '</div>',
    '', null, true)
  const form = $('dialog form')
  const cards = [...form.querySelectorAll('figure')]
  const seek = form.elements.seek
  const button = form.querySelector('[data-board-play]')
  const output = form.querySelector('[data-board-time]')
  let time = 0, max = 1, tracks = [], last = 0, raf = 0
  function draw() {
    // For synchronized equal-duration loops, show the actual current phase
    // on the ruler without changing any track's continuous elapsed time.
    // A paused/manual seek at its exact end keeps its explicit value.
    const active = tracks.filter(track => track.frames.length)
    const syncedLoop = raf && active.length && active.every(track => track.repeat && track.duration === max)
    const rulerTime = syncedLoop ? Math.floor(time % max) : Math.min(max, Math.floor(time))
    seek.value = rulerTime
    output.textContent = rulerTime + ' / ' + max + ' ms'
    tracks.forEach(({ frames, duration, repeat }, i) => {
      const card = cards[i]
      const img = card.querySelector('img')
      const caption = card.querySelector('p[data-frame]')
      img.hidden = !frames.length
      if (!frames.length) { caption.textContent = t('Clip unavailable in this direction'); return }
      const local = repeat ? time % duration : Math.min(time, duration - 1)
      const current = frames.find(({ end }) => end > local) ?? frames.at(-1)
      if (img.dataset.frame !== String(current.index)) {
        img.src = preview(views[i][1].id, current.index)
        img.dataset.frame = String(current.index)
      }
      caption.textContent = t('Frame {frame} · {duration} ms', { frame: current.index + 1, duration })
    })
  }
  function reset() {
    const tag = form.elements.tag.value
    tracks = views.map(([, item]) => {
      const order = tag ? clipOrder(item, tag) : item.frames.map((_, index) => index)
      let duration = 0
      const frames = order.map((index) => ({ index, end: duration += item.frames[index].duration }))
      return { frames, duration, repeat: !tag || clipSettings(item, tag)?.loop !== false }
    })
    const coverage = form.querySelector('[data-board-coverage]')
    const available = tracks.filter(({ frames }) => frames.length).length
    coverage.hidden = !tag || available === views.length
    coverage.textContent = coverage.hidden ? '' : t('Clip available in {available} of {total} directions', { available, total: views.length })
    max = Math.max(1, ...tracks.map(({ duration }) => duration))
    seek.max = max
    time = 0
    draw()
  }
  function pause() {
    cancelAnimationFrame(raf)
    raf = 0
    button.textContent = t('Play preview')
    button.setAttribute('aria-pressed', 'false')
  }
  function tick(now) {
    if (!form.isConnected || !$('dialog').open) { pause(); return }
    time += Math.max(0, now - last) * Number(form.elements.rate.value)
    last = now
    if (time >= max && !tracks.some(({ frames, repeat }) => repeat && frames.length)) {
      time = max
      draw()
      pause()
      return
    }
    draw()
    raf = requestAnimationFrame(tick)
  }
  function zoom() {
    const scale = Number(form.elements.zoom.value)
    cards.forEach((card, i) => { card.querySelector('img').width = views[i][1].width * scale })
  }
  button.onclick = () => {
    if (raf) { pause(); return }
    if (time >= max && !tracks.some(({ frames, repeat }) => repeat && frames.length)) time = 0
    last = performance.now()
    button.textContent = t('Pause preview')
    button.setAttribute('aria-pressed', 'true')
    raf = requestAnimationFrame(tick)
  }
  form.elements.tag.onchange = reset
  form.elements.zoom.onchange = zoom
  seek.oninput = () => { time = Number(seek.value); draw() }
  reset()
  zoom()
}

const customViews = () => Object.entries(directionLabels)
const directionPreviewLabel = (count) => count === 8 ? 'Preview eight views' : 'Preview four views'
function pngData(file) {
  if (file.size > 3700000) throw Error(t('Choose a PNG under 3.7 MB.'))
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(Error(t('Could not read this PNG.')))
    reader.onload = () => resolve(String(reader.result).split(',')[1])
    reader.readAsDataURL(file)
  })
}
function customCharacterDialog(project) {
  const assetMap = new Map(project.assets.map((a) => [a.id, a]))
  const sources = project.assets.map((a) => [a.id, a.name])
  const templates = project.assets.filter((a) => a.skeleton && a.directionSet?.members?.down === a.id)
  let review, revision = 0
  dialog('Build your character', 'user-round-plus',
    B('quickCharacterTemplate', 'copy', 'Start from a built-in template', 'outline', 'Start from a built-in template') +
    field('name', 'Asset name', 'New character', 'text', 'required maxlength="96"') +
    info('Choose existing artwork, upload a PNG, or start with a blank canvas for each direction.') +
    opts('directionCount', 'Directions', [['4', 'Four views'], ['8', 'Eight views']], '4') +
    '<p id="custom-sources" aria-live="polite"></p>' +
    customViews().map(([direction, label], index) => `<fieldset class="custom-view" ${index >= 4 ? 'data-diagonal hidden disabled' : ''}><legend>${esc(t(label))}</legend>` +
      split(opts(direction, label + ' · source', [['', 'Blank canvas'], ...sources], ''),
        `<label class="control">${esc(t('Or upload PNG'))}<input type="file" name="png_${direction}" accept="image/png,.png"></label>`) +
      '<div data-mapping="' + direction + '"></div></fieldset>').join('') +
    '<details><summary>' + esc(t('Canvas and optional rig')) + '</summary>' +
    info('Blank canvases use the size below. All views need the same size.') +
    split(num('width', 'Width', 32, 8, 512), num('height', 'Height', 32, 8, 512)) +
    opts('templateId', 'Rig template', [['', 'Keep existing animation'], ...templates.map((a) => [a.id, groupName(a)])], '') +
    info('A rig template needs static layered assets. It transfers idle and walk, not tool artwork.') + '</details>' +
    '<section id="custom-review" aria-live="polite"></section>',
    'Preview four views', async (f) => {
      const directionCount = Number(f.directionCount)
      if (review) {
        if (s.projectId !== project.id) throw Error(t('Project changed'))
        try {
          await change('character.create_direction_set', { ...review.args, expectedVersion: review.version }, true)
        } catch (error) {
          if (error.code === 'CONFLICT') {
            review = null
            $('#custom-review').replaceChildren()
            form.querySelector('.primary').textContent = t(directionPreviewLabel(directionCount))
          }
          throw error
        }
        return
      }
      const generation = revision
      const views = Object.fromEntries(await Promise.all(customViews().slice(0, directionCount).map(async ([direction]) => {
        const file = f['png_' + direction]
        if (file?.size) return [direction, { kind: 'png', png: await pngData(file) }]
        if (!f[direction]) return [direction, { kind: 'blank' }]
        const layerMap = Object.fromEntries(Object.entries(f)
          .filter(([key, value]) => key.startsWith('map_' + direction + '_') && value)
          .map(([key, value]) => [key.slice(('map_' + direction + '_').length), value]))
        return [direction, { kind: 'asset', assetId: f[direction], ...(f.templateId ? { layerMap } : {}) }]
      })))
      const args = { name: f.name, directionCount, views, width: f.width, height: f.height, ...(f.templateId ? { templateId: f.templateId } : {}) }
      const { result, version } = await api('character.preview_direction_set', args)
      if (generation !== revision || !form.isConnected || project.id !== s.projectId) return false
      review = { args, version }
      const diagnostics = result.diagnostics
      $('#custom-review').innerHTML =
        `<img class="preview" style="width:100%;image-rendering:pixelated" alt="${esc(t(directionCount === 8 ? 'All eight directions' : 'Front, left, right and back'))}" src="data:image/png;base64,${result.data}">` +
        '<p role="status">' + esc(t('{count}/{total} distinct, nonempty first views', { count: diagnostics.distinctArtwork, total: directionCount })) + '</p>' +
        (diagnostics.distinctArtwork < directionCount
          ? info('Editable draft: replace blank or repeated views before using this as a finished directional sheet.')
          : info('All first views contain distinct artwork. Verify facing, shared clips and motion before a game export.')) +
        '<ul>' + diagnostics.views.map((row) => {
          const title = customViews().find(([direction]) => direction === row.direction)[1]
          const duplicate = customViews().find(([direction]) => direction === row.duplicateOf)?.[1]
          const status = row.artwork === 'blank' ? t('Blank draft')
            : row.artwork === 'empty' ? t('Empty first frame')
            : duplicate ? t('Same first frame as {view}', { view: t(duplicate) }) : t('Distinct artwork')
          return '<li><strong>' + esc(t(title)) + '</strong>: ' + esc(status) + ' · ' + esc(row.size) +
            (row.unboundLayers.length ? ' · ' + esc(t('Unbound layers')) + ': ' + esc(row.unboundLayers.join(', ')) : '') + '</li>'
        }).join('') + '</ul>' +
        (diagnostics.anchorsDiffer ? info('The foot anchors differ between views.') : '') +
        (diagnostics.commonClips.length ? info(t('Shared clips') + ': ' + diagnostics.commonClips.join(', ')) :
          info('No shared animation tag yet. Match tags before exporting.'))
      form.querySelector('.primary').textContent = t('Create editable set')
      return false
    }, true)
  const form = $('dialog form')
  const refreshMaps = () => {
    const before = new FormData(form)
    const template = assetMap.get(form.elements.templateId.value)
    for (const [direction] of customViews()) {
      const target = form.querySelector('[data-mapping="' + direction + '"]')
      const source = assetMap.get(form.elements[direction].value)
      const donor = assetMap.get(template?.directionSet?.members?.[direction])
      if (!source || !donor?.skeleton) { target.innerHTML = ''; continue }
      const bound = new Set(donor.skeleton.bindings.map(({ layerId }) => layerId))
      const slots = donor.layers.filter(({ id }) => bound.has(id)).map(({ id, name }) => [id, name])
      target.innerHTML = '<details><summary>' + esc(t('Match artwork layers')) + '</summary>' +
        source.layers.map((layer) => {
          const key = 'map_' + direction + '_' + layer.id
          const prior = before.get(key)
          return opts(key, layer.name, [['', 'Match by name'], ...slots], prior && bound.has(prior) ? prior : '')
        }).join('') + '</details>'
    }
  }
  const refreshSources = () => {
    const total = Number(form.elements.directionCount.value)
    const count = customViews().slice(0, total).filter(([direction]) =>
      form.elements[direction].value || form.elements['png_' + direction].files.length).length
    form.querySelector('#custom-sources').textContent = t('{count}/{total} views have sources. Remaining views are blank drafts.', { count, total })
  }
  form.addEventListener('input', () => {
    refreshSources()
    revision++
    review = null
    $('#custom-review').replaceChildren()
    form.querySelector('.primary').textContent = t(directionPreviewLabel(Number(form.elements.directionCount.value)))
  })
  function refreshDirections() {
    const count = Number(form.elements.directionCount.value)
    for (const view of form.querySelectorAll('[data-diagonal]')) view.hidden = view.disabled = count !== 8
    for (const option of form.elements.templateId.options) {
      option.hidden = option.disabled = Boolean(option.value && directionEntries(assetMap.get(option.value)).length !== count)
    }
    if (form.elements.templateId.selectedOptions[0]?.disabled) form.elements.templateId.value = ''
    refreshMaps()
  }
  form.addEventListener('change', (event) => {
    if (event.target.name === 'directionCount') refreshDirections()
    else if (event.target.name === 'templateId' || customViews().some(([d]) => d === event.target.name)) refreshMaps()
  })
  refreshDirections()
  refreshSources()
}

const actionItems = [
  ['customCharacter', 'user-round-plus', 'Build your character'],
  ['buildingConstructor', 'blocks', 'Building Constructor'],
  ['create', 'file-plus', 'New canvas'],
  ['metadata', 'pencil', 'Edit asset properties'],
  ['generate', 'sparkles', 'Generator Lab'],
  ['advanced', 'blocks', 'Animation, tiles and textures'],
  ['remix', 'wand-sparkles', 'Remix style'],
  ['style', 'palette', 'Style Lab'],
  ['environment', 'map', 'Environment Lab'],
  ['tilesetCreator', 'grid-2x2', 'Tileset Creator'],
  ['curvePath', 'map', 'Curve Path Studio'],
  ['terrainWorld', 'map', 'Terrain World'],
  ['sceneEditor', 'map', 'Scene Editor'],
  ['loop', 'clapperboard', 'Create animation loop'],
  ['brushSettings', 'brush', 'Brush studio'],
  ['nativePath', 'pentagon', 'Native polygon and path'],
  ['vector', 'pen-tool', 'Vector paths'],
  ['slice', 'grid-2x2', 'Slice sprite sheet'],
  ['restoreSheet', 'file-json', 'Restore sprite sheet JSON'],
  ['materialBrushStudio','brush','Material brush studio'],
  ['quality', 'scan-line', 'Quality Lab'],
  ['center', 'sparkles', 'AI Control Center'],
  ['tools', 'terminal', 'Tool registry'],
  ['workflow', 'workflow', 'Workflow Builder'],
  ['history', 'history', 'Version history'],
  ['export', 'download', 'Export Center'],
  ['settings', 'settings', 'Settings'],
  ['guide', 'circle-help', 'Quick start'],
]
export async function panelAction(key, v, el) {
  let p = s.p,
    a = asset(),
    l = layer(),
    st = p.style,
    id = s.id,
    ref = { assetId: id }
  let apply = (tool, args, open = false) => change(tool, { ...ref, ...args }, open)
  const update = (patch) => apply('asset.update', { patch })
  const style = (patch) => change('style.update', { patch })
  const canvasForm =
    field('name', 'Asset name', 'Untitled', 'text', 'required maxlength="96"') +
    dims(64, 64) +
    field('category', 'Category', 'Items')
  switch (key) {
    case 'dismiss':
      $('dialog').close()
      break
    case 'new':
      return menu(el, [
        ['create', 'file-plus', 'New canvas'],
        ['customCharacter', 'user-round-plus', 'Build your character'],
        ['buildingConstructor', 'blocks', 'Building Constructor'],
        ['generate', 'sparkles', 'Generate asset'],
        ['import', 'import', 'Import PNG'],
        ['importEditableAsset', 'package-open', 'Import editable asset ZIP'],
        ['importEditableKit', 'package-open', 'Import editable kit ZIP'],
        ['referenceImport', 'image', 'Prepare reference image'],
        ['referenceStudio', 'scan', 'Reference Studio'],
        ['importStyleSVG', 'shapes', 'Import SVG as linked styles'],
        ['newProject', 'folder-plus', 'New project'],
      ])
    case 'referenceStudio':
      return openReferenceStudio({asset:a,layer:l,assets:p?.assets,t,go:key=>run(action(key))})
    case 'referenceSelect':
    case 'referenceLasso':
    case 'referenceLassoAdd':
    case 'referenceLassoRemove':
    case 'referenceSelectAdd':
    case 'referenceSelectRemove':
      if(['referenceSelectAdd','referenceSelectRemove','referenceLassoAdd','referenceLassoRemove'].includes(key)&&!a?.hasSelection)return
      if(s.mode!=='studio')await action('studio')
      s.selectMode=key==='referenceLassoAdd'?'lasso-add':key==='referenceLassoRemove'?'lasso-remove':key==='referenceLasso'?'lasso':key==='referenceSelectAdd'?'rectangle-add':key==='referenceSelectRemove'?'rectangle-remove':'rectangle'
      await action('tool:select')
      document.body.classList.remove('mobile-left','mobile-right')
      return toast(t(key==='referenceLassoAdd'?'Trace an area to add to the selection. Escape cancels.':key==='referenceLassoRemove'?'Trace an area to subtract from the selection. No pixels are erased. Escape cancels.':key==='referenceLasso'?'Trace around the part, then release to close the selection. Escape cancels.':key==='referenceSelectAdd'?'Drag over the area to include it in the selection.':key==='referenceSelectRemove'?'Drag across the unwanted area to remove it from the selection, not the image.':'Drag over the area to select it. Reopen Reference Studio afterward.'))
    case 'pixelDiagnostics': {
      const projectId=s.projectId,assetId=a?.id
      return openPixelDiagnostics({asset:a,api,change,getVersion:()=>s.version,sameProject:()=>s.projectId===projectId,sameTarget:()=>s.projectId===projectId&&s.id===assetId,t})
    }
    case 'adaptivePalette': {
      const projectId=s.projectId,assetId=a?.id
      return openAdaptivePalette({asset:a,assets:p.assets,style:p.style,api,change,getVersion:()=>s.version,sameTarget:()=>s.projectId===projectId&&s.id===assetId,t})
    }
    case 'approxGrid': {
      const projectId=s.projectId
      return openApproxGrid({api,change,sameProject:()=>s.projectId===projectId,getVersion:()=>s.version,t})
    }
    case 'pixelRefinement': {
      const projectId=s.projectId
      return openPixelRefinement({api,change,sameProject:()=>s.projectId===projectId,getVersion:()=>s.version,t})
    }
    case 'referenceImport':
      return referenceImportDialog()
    case 'editBuildingPlan':
    case 'buildingConstructor': {
      const projectId=s.projectId
      return openBuildingConstructor({api,change,getVersion:()=>s.version,sameProject:()=>s.projectId===projectId,projectId,style:p.style,initialRecipe:key==='editBuildingPlan'?a?.buildingConstruction?.recipe:undefined,t})
    }
    case 'customCharacter':
      return customCharacterDialog(p)
    case 'quickCharacterTemplate':
      return generateDialog(true)
    case 'project':
      return menu(el, [
        ...p.projects.map((x) => ['switch:' + x.id, x.id === p.id ? 'check' : 'folder', x.name]),
        null,
        ['newProject', 'folder-plus', 'New project'],
        ['renameProject', 'pencil', 'Rename project'],
        ['saveProjectFile', 'download', 'Save editable project'],
        ...(a ? [['exportSelectedProjectFile', 'package', 'Export selected asset and dependencies']] : []),
        ['exportEditableKit', 'package', 'Export editable kit ZIP'],
        ['openProjectFile', 'upload', 'Open editable project'],
        ['stylePalette', 'palette', 'Linked style palettes'],
        ['styleRecipe', 'palette', 'Project style recipes'],
        ['workspaceRecovery', 'shield-check', 'Backup & recovery'],
        ['history', 'history', 'History'],
        ['commands', 'command', 'Commands'],
      ])
    case 'switch':
      return switchProject(v)
    case 'workspaceRecovery':
      return openWorkspaceRecovery({ dialog, esc, switchProject, toast })
    case 'renameProject':
      return dialog('Rename project', 'folder', field('name', 'Project name', p.name), 'Save', (f) =>
        change('project.update', f),
      )
    case 'saveProjectFile': {
      const r = await api('project.export_file')
      download(r.result)
      toast('Editable project saved')
      break
    }
    case 'exportSelectedProjectFile': {
      if (!a) return
      // Explicit partial archive. The full save above deliberately stays
      // unchanged. Review a read-only snapshot before downloading its bytes.
      const projectId=s.projectId,assetId=a.id,version=s.version
      const matches=()=>s.projectId===projectId&&s.id===assetId&&s.version===version
      const bytes=n=>new Intl.NumberFormat(localeTag()).format(n)+' B'
      const metaRows=[
        ['selectedCount','Selected assets'],
        ['retainedCount','Retained assets (including dependencies)'],
        ['omittedCount','Omitted assets'],
        ['rawBytes','Raw blob size'],
        ['portableBytes','Archive file size'],
      ]
      const optionalRows=[
        ['omittedPropBrushPresetCount','Omitted prop brush presets'],
        ['omittedMaterialBrushPresetCount','Omitted material brush presets'],
      ]
      const summaryRows=metaRows.map(([k,label])=>'<dt>'+esc(t(label))+'</dt><dd data-selected-export-stat="'+k+'"></dd>').join('')+
        optionalRows.map(([k,label])=>'<dt data-selected-export-optional="'+k+'" hidden>'+esc(t(label))+'</dt><dd data-selected-export-stat="'+k+'" hidden></dd>').join('')
      let prepared=null
      dialog(
        'Export selected asset and dependencies',
        'package',
        '<p id="selected-export-target"><strong>'+esc(t('Selected asset'))+'</strong><br>'+esc(a.name)+'</p>'+
        info('Only the selected asset and its required dependencies will be included. Other assets are omitted. Export does not change the source project.')+
        info('The file opens as a new project. Your existing projects are preserved.')+
        info('Use Save editable project for the complete project.')+
        '<dl id="selected-export-summary" aria-live="polite" hidden>'+summaryRows+'</dl>'+
        '<p id="selected-export-preset-notice" class="muted" hidden>'+esc(t('Presets referring to assets outside the retained set are omitted.'))+'</p>'+
        '<p id="selected-export-status" role="status" class="muted"></p>',
        'Prepare archive',
        async () => {
          if(!matches())throw Error(t('Project or selection changed. Reopen selected export.'))
          if(prepared){
            download(prepared)
            toast('Selected editable archive saved')
            return
          }
          const {result}=await api('project.export_file',{projectId,assetIds:[assetId],expectedVersion:version})
          if(!form.isConnected)return false
          if(!matches())throw Error(t('Project or selection changed. Reopen selected export.'))
          const m=result.selection
          if(!m||m.selectedCount!==1||!m.assetIds?.includes(assetId)||
             !metaRows.every(([k])=>Number.isSafeInteger(m[k])&&m[k]>=0)||!result.data)
            throw Error(t('Could not prepare selected archive'))
          for(const [key] of metaRows){
            form.querySelector('[data-selected-export-stat="'+key+'"]').textContent=
              key.endsWith('Bytes')?bytes(m[key]):new Intl.NumberFormat(localeTag()).format(m[key])
          }
          let omittedPresets=false
          for(const [key] of optionalRows){
            const count=m[key]??0
            if(!Number.isSafeInteger(count)||count<0)throw Error(t('Could not prepare selected archive'))
            const row=form.querySelector('[data-selected-export-optional="'+key+'"]')
            const value=form.querySelector('[data-selected-export-stat="'+key+'"]')
            row.hidden=value.hidden=count===0
            value.textContent=new Intl.NumberFormat(localeTag()).format(count)
            omittedPresets ||= count>0
          }
          prepared=result
          form.querySelector('#selected-export-preset-notice').hidden=!omittedPresets
          form.querySelector('#selected-export-summary').hidden=false
          form.querySelector('#selected-export-status').textContent=t('Archive ready. Review the counts and download.')
          form.querySelector('.actions .primary').textContent=t('Download selected archive')
          return false
        },
      )
      const form=$('dialog form')
      $('dialog').classList.add('selected-project-export')
      return
    }
    case 'openProjectFile':
      return dialog(
        'Open editable project',
        'upload',
        info('The file opens as a new project. Your existing projects are preserved.') +
          '<label class="control">' +
          esc(t('Spriteforge project file')) +
          '<input name="projectFile" type="file" accept=".spriteforge,application/json" required></label>',
        'Open project',
        async (f) => {
          if (f.projectFile.size > projectFileLimit) throw Error(t('Project file is too large'))
          const data = await new Promise((resolve, reject) => {
            const reader = new FileReader()
            reader.onload = () => resolve(String(reader.result).split(',')[1])
            reader.onerror = () => reject(Error(t('Could not read project file')))
            reader.readAsDataURL(f.projectFile)
          })
          const r = await api('project.import_file', { data })
          await switchProject(r.result.id)
        },
      )
    case 'newProject':
      return dialog(
        'New project',
        'folder-plus',
        field('name', 'Project name', '', 'text', 'required autofocus'),
        'Create',
        async (f) => {
          let r = await api('project.create', f)
          await switchProject(r.result.id)
        },
      )
    case 'createVectorCanvas':
      return dialog('New vector canvas','pen-tool',
        info('Start with a small blank canvas. The vector tool opens automatically.') +
        field('name','Asset name','Untitled vector','text','required maxlength="96"') + dims(48,48),
        'Create and draw',async f=>{
          if(f.width<16||f.height<16||f.width>512||f.height>512)
            throw Error(t('Choose a canvas from 16 to 512 pixels on each side.'))
          await change('asset.create',{...f,category:'Items'},true)
          await panelAction('vectorSketch')
          return false
        })
    case 'create':
      return dialog('New canvas', 'file-plus', canvasForm, 'Create', (f) => change('asset.create', f, true))
    case 'generate':
    case 'remix':
    case 'forge':
      return (await import('./generator.js')).openGenerator(download, key === 'remix')
    case 'characterVariant': {
      if (a.source !== 'Character template' || a.generator?.revision !== 2) return
      const g = a.generator
      return dialog(
        'Create character variant',
        'user-round',
        info(
          'Creates a new character using the original generator settings. Hand-painted edits are not copied.',
        ) +
          field('name', 'Asset name', a.name + ' variant', 'text', 'required maxlength="96"') +
          opts('facing', 'Facing', skeletalMotions.includes(g.motion) ? skeletalDirections : travelerDirections, g.facing || 'right') +
          (a.skeleton ? opts('character', 'Rig character', rigCharacters, g.character || 'forest-traveler') : '') +
          split(
            field('hood', 'Hood', g.hood, 'color'),
            field('outfit', 'Outfit color', g.outfit || g.hood, 'color'),
            field('scarf', 'Scarf', g.scarf, 'color'),
          ) +
          split(
            field('skin', 'Skin', g.skin, 'color'),
            field('hair', 'Hair', g.hair || '#895039', 'color'),
            opts('hairstyle', 'Hairstyle', ['short', 'long'], g.hairstyle || 'short'),
          ) +
          split(
            tick('backpack', 'Backpack', g.backpack ?? true),
            tick('feather', 'Feather', g.feather ?? true),
            tick('showScarf', 'Show scarf', g.showScarf ?? true),
          ),
        'Create variant',
        async (f) => {
          const { projectId, expectedVersion, ...settings } = g
          await change('generator.create_character', { ...settings, ...f }, true)
          await action('animation')
        },
      )
    }
    case 'frameAppearance': {
      const candidates=p.assets.filter(x=>x.id!==a.id&&x.skeleton&&x.width===a.width&&x.height===a.height&&!!x.skeleton.mirrorX===!!a.skeleton.mirrorX)
      if(!candidates.length)return toast('Create another compatible character to use as an appearance source.')
      const indices=s.frameSelection.size?[...s.frameSelection].sort((x,y)=>x-y):[s.frame],version=s.version
      const ordinaryRaster=l=>!l.vector&&!l.attachment&&!l.mesh
      const targets=a.layers.filter(l=>ordinaryRaster(l)&&!l.locked)
      if(!targets.length)return toast('No editable raster layers for this operation.')
      dialog('Swap selected frame artwork','shirt',
        info(t('{count} frames selected',{count:indices.length}))+
        opts('sourceAssetId','Appearance source',candidates.map(x=>[x.id,x.name]),candidates[0].id,x=>x)+
        '<div data-appearance-frame></div><div data-appearance-pairs></div><button type="button" class="outline" data-appearance-add>'+esc(t('Add layer pair'))+'</button>'+
        tick('replaceCels','Replace painted cels in this slot',false)+
        info('Only selected frame pixels change. Bone poses, layer order, base art and other frames stay unchanged.')+
        info('Match the artwork layers to the same rest skeleton and pivot. An incompatible source is rejected.'),
        'Apply to selection',async f=>{
          const layerPairs=[...form.querySelectorAll('[data-appearance-pair]')].map(row=>({targetLayerId:row.querySelector('[data-appearance-target]').value,sourceLayerId:row.querySelector('[data-appearance-source]').value})).filter(pair=>pair.targetLayerId||pair.sourceLayerId)
          if(layerPairs.some(pair=>!pair.targetLayerId||!pair.sourceLayerId)){$('#err').textContent=t('Choose both layers in each pair.');return false}
          if(new Set(layerPairs.map(x=>x.targetLayerId)).size!==layerPairs.length||new Set(layerPairs.map(x=>x.sourceLayerId)).size!==layerPairs.length){$('#err').textContent=t('Layer pairs must be one-to-one');return false}
          if(!layerPairs.length){$('#err').textContent=t('Choose at least one layer replacement.');return false}
          await change('character.swap_attachment',{assetId:a.id,expectedVersion:version,slot:'custom',sourceAssetId:f.sourceAssetId,sourceFrame:f.sourceFrame-1,layerPairs,indices,replaceCels:f.replaceCels})
          setFrame(indices[0])
        },true)
      const form=$('dialog form'),pairs=form.querySelector('[data-appearance-pairs]'),addPair=form.querySelector('[data-appearance-add]')
      let pairSerial=0
      function appendPair(initialTarget=''){
        if(pairs.children.length>=32)return
        const source=candidates.find(x=>x.id===form.elements.sourceAssetId.value),ls=source.layers.filter(ordinaryRaster)
        const key=pairSerial++,row=document.createElement('fieldset');row.dataset.appearancePair=''
        const targetOptions=[['',t('Choose target layer')],...targets.map(l=>[l.id,l.name])]
        const sourceOptions=[['',t('Choose source layer')],...ls.map(l=>[l.id,l.name])]
        row.innerHTML=opts('appearanceTarget'+key,'Target artwork layer',targetOptions,initialTarget,x=>x)+
          opts('appearanceSource'+key,'Source artwork layer',sourceOptions,'',x=>x)+
          '<button type="button" class="outline" data-pair-remove>'+esc(t('Remove pair'))+'</button>'
        row.querySelector('[name=appearanceTarget'+key+']').dataset.appearanceTarget=''
        row.querySelector('[name=appearanceSource'+key+']').dataset.appearanceSource=''
        pairs.append(row)
        row.querySelector('[data-pair-remove]').onclick=()=>{row.remove();addPair.disabled=false}
        addPair.disabled=pairs.children.length>=32
      }
      const drawMapping=()=>{
        const source=candidates.find(x=>x.id===form.elements.sourceAssetId.value)
        form.querySelector('[data-appearance-frame]').innerHTML=num('sourceFrame','Source frame',1,1,source.frames.length)
        pairs.replaceChildren();pairSerial=0;appendPair(targets.some(l=>l.id===s.layer)?s.layer:'');$('#err').textContent=''
      }
      addPair.onclick=()=>appendPair();form.elements.sourceAssetId.onchange=drawMapping
      form.addEventListener('change',()=>{$('#err').textContent=''})
      drawMapping()
      return
    }
    case 'characterAppearance': {
      const sources = p.assets.filter((other) => other.id !== id && other.skeleton &&
        other.width === a.width && other.height === a.height &&
        Boolean(other.skeleton.mirrorX) === Boolean(a.skeleton.mirrorX) &&
        other.clips?.[0]?.direction === a.clips?.[0]?.direction &&
        (other.generator?.bodyShape || 'standard') === (a.generator?.bodyShape || 'standard'))
      if (!sources.length) {
        toast('Create another compatible character to use as an appearance source.')
        return
      }
      return dialog('Swap appearance', 'shirt',
        opts('sourceAssetId', 'Appearance source', sources.map((other) => [other.id, other.name])) +
        opts('slot', 'Appearance slot', ['hair', 'outfit', 'headwear', 'footwear', 'trousers', 'scarf', 'backpack', 'prop', 'weapon']) +
        tick('replaceCels', 'Replace painted cels in this slot', false) +
        info('Uses the source artwork with this character’s existing rig and clip timings.'),
        'Apply', (f) => apply('character.swap_attachment', f))
    }
    case 'directionAppearance': {
      const sources = p.assets.filter((other) => other.generator?.facing === 'down' && linkedDirectionSet(other) &&
        other.directionSet.id !== a.directionSet.id && other.width === a.width && other.height === a.height &&
        (other.generator?.bodyShape || 'standard') === (a.generator?.bodyShape || 'standard'))
      if (!sources.length) return toast('Create another compatible four-direction set first.')
      return dialog('Swap appearance in all directions', 'shirt',
        opts('sourceAssetId', 'Appearance source', sources.map((other) => [other.id, groupName(other)])) +
        opts('slot', 'Appearance slot', ['hair', 'outfit', 'headwear', 'footwear', 'trousers', 'scarf', 'backpack', 'prop', 'weapon']) +
        tick('replaceCels', 'Replace painted cels in this slot', false),
        'Apply', ({ slot, ...f }) => apply('character.swap_direction_set', { ...f, slots: [slot] }))
    }
    case 'duplicateDirectionSet':
      return dialog('Duplicate all directions', 'copy',
        field('name', 'Asset name', groupName(a) + ' variant', 'text', 'required maxlength="96"'),
        'Create variant', (f) => apply('character.duplicate_direction_set', f, true))
    case 'hairPalette': {
      const hair = a.layers.filter(({ name }) => ['Hair', 'Braid upper', 'Braid end'].includes(name))
      return dialog('Map hair colors', 'palette',
        info('Enter one original and replacement hex color per line. Only hair layers and their painted cels are changed.') +
        area('mapping', 'Original and replacement colors', '#895039 #6a4f8d', 4) +
        (linkedDirectionSet(a) ? tick('allDirections', 'Apply to all four directions', true) : ''),
        'Apply', ({ mapping, allDirections }) => {
          const colors = mapping.trim().split(/\r?\n/).filter((line) => line.trim()).map((line) => {
            const [from, to, ...rest] = line.trim().split(/\s+/)
            if (!from || !to || rest.length) throw Error('Enter two hex colors per line')
            return { from, to }
          })
          return allDirections ? apply('character.map_hair_direction_set', { mapping: colors }) :
            apply('palette.map_layers', { layerIds: hair.map(({ id }) => id), mapping: colors })
        })
    }
    case 'advanced':
      return generateDialog()
    case 'export':
      return exportDialog()
    case 'center':
      return center()
    case 'tools':
      return registry()
    case 'python-analysis':
      return pythonAnalysis()
    case 'commands': {
      dialog(
        'Commands',
        'command',
        field('query', 'Search', '', 'search', 'autofocus') + '<div id="matches"></div>',
      )
      const search = () => {
        $('#matches').innerHTML = actionItems
          .filter((item) =>
            [t(item[2]), item[2]].some((label) =>
              label.toLowerCase().includes($('[name=query]').value.toLowerCase()),
            ),
          )
          .map((item) => command(...item))
          .join('')
        icons()
      }
      $('[name=query]').oninput = search
      search()
      break
    }
    case 'settings':
      return openPreferences(v)
    case 'guide':
      return openGuide()
    case 'projectBundle': {
      const { result } = await api('export.export_project', {})
      download(result)
      toast('Export created')
      return
    }
    case 'makeMap':
      return dialog(
        'Tilemap',
        'map',
        view() +
          area(
            'grid',
            'Map · 1 foreground, 0 background',
            [
              '000000000000',
              '011100011110',
              '011100010010',
              '001111110010',
              '001101011110',
              '000100010000',
              '000111111100',
              '000000000000',
            ].join('\n'),
            8,
          ) +
          info('Each row must have the same length. Use the map brush to repaint and update adjacent tiles.'),
        'Create map',
        async (f) => {
          await apply('tilemap.create', { grid: f.grid.trim().split(/\s+/) }, true)
          await action('paintTiles')
        },
      )
    case 'curvePath':
      return openCurvePath({dialog,esc,api,change,download,s,selectedAsset:a,preview})
    case 'terrainWorld':
      return openTerrainWorld({ dialog, esc, api, change, download, s, selectedAsset: a,openScene:mapId=>panelAction('sceneEditor',mapId) })
    case 'tilesetCreator':
      return openTilesetCreator({ dialog, esc, api, change, download, s, selectedAsset: a,
        openScene: mapId => panelAction('sceneEditor', mapId) })
    case 'sceneEditor':
    case 'sceneEditorSaved':
      return openSceneEditor({ dialog, esc, api, change, load, download, s, project: p,
        selected: v ? p.assets.find(asset => asset.id === v) : a, openSavedOnStart:key==='sceneEditorSaved', openTileset: () => panelAction('tilesetCreator') })
    case 'environment':
      return dialog(
        'Environment Lab',
        'map',
        info(
          'Compose a layered environment using nature sprites from this project. Drag library assets onto the resulting scene to place more objects.',
        ) +
          B('tilesetCreator', 'grid-2x2', 'Tileset Creator', 'outline', 'Tileset Creator') +
          B('terrainWorld', 'map', 'Terrain World', 'outline', 'Terrain World') +
          B('sceneEditor', 'map', 'Scene Editor', 'outline', 'Scene Editor') +
          B('curvePath', 'map', 'Curve Path Studio', 'outline', 'Curve Path Studio') +
          field('name', 'Scene name', 'River valley') +
          split(
            num('cols', 'Columns', 24, 4, 64),
            num('rows', 'Rows', 16, 4, 64),
            num('tileSize', 'Tile size', 16, 8, 32),
          ) +
          split(num('water', 'River width %', 16, 0, 100), num('density', 'Vegetation %', 9, 0, 100)) +
          opts('edgeStyle', 'Terrain edges', ['rounded', 'classic']) +
          tick('extend', 'Extend terrain to map edges', true) +
          seedField(),
        'Create scene',
        async (f) => {
          f.water /= 100
          f.density /= 100
          await change('scene.generate_environment', f, true)
        },
      )
    case 'workflow':
      return dialog(
        'Workflow Builder',
        'workflow',
        info('Run an atomic transaction. $last refers to the previous asset.') +
          area(
            'steps',
            'Tool calls',
            JSON.stringify(
              [
                { tool: 'generator.create_tree', args: { name: 'Autumn oak', seed: 21, season: 'autumn' } },
                { tool: 'animation.create_loop', args: { assetId: '$last', frames: 8, amount: 1 } },
              ],
              null,
              2,
            ),
            15,
          ),
        'Run batch',
        (f) => change('workflow.batch', { steps: JSON.parse(f.steps) }, true),
        true,
      )
    case 'skills': {
      let r = await api('knowledge.list')
      dialog(
        'Art guides',
        'book-open',
        r.result.guides
          .map(
            (g) =>
              `<details class="item guide-entry"><summary>${esc(t(g.title))}</summary><p>${esc(t(g.purpose))}</p><p>${esc(t(g.rules))}</p><div><strong>${esc(t('Review'))}</strong><p>${esc(t(g.criteria))}</p></div><code>${esc(g.tool)}</code></details>`,
          )
          .join(''),
      )
      break
    }
    case 'provider':
      return menu(el, [
        ['local', 'check', 'Local generator'],
        ['providers', 'image-plus', 'Image providers'],
        ['center', 'sparkles', 'AI Control Center'],
        ['tools', 'terminal', 'MCP tool registry'],
      ])
    case 'providers': {
      let {
        result: { providers },
      } = await api('provider.list')
      const enabled = providers.filter((v) => v.enabled)
      const summary = providers
        .map(
          (v) =>
            '<div class="row item">' +
            esc(v.name) +
            grow +
            '<small>' +
            esc(v.enabled ? v.model : 'Not configured') +
            '</small></div>',
        )
        .join('')
      if (!enabled.length)
        return dialog(
          'Image providers',
          'image-plus',
          summary +
            info(
              'External generation is off. Choose a model and configure its environment variables before starting Spriteforge. See README.md for setup.',
            ),
        )
      dialog(
        'Image providers',
        'image-plus',
        summary +
          opts(
            'provider',
            'Provider',
            enabled.map((v) => [v.id, v.name + ' · ' + v.model]),
          ) +
          area('prompt', 'Image prompt', s.prompt) +
          tick('source', 'Send current PNG as reference', false) +
          tick('useSelection', 'Mask from current selection', false) +
          tick('removeBorder', 'Remove solid border and trim', false) +
          tick('normalize', 'Map to active palette', st.locked) +
          info(
            'This sends your prompt, style and any selected image to the chosen provider. Charges may apply. The result is saved as a draft.',
          ),
        'Send request',
        async (f) => {
          let adapter = enabled.find((v) => v.id === f.provider),
            { source, ...opts } = f
          await change(
            'image.generate',
            {
              ...opts,
              model: adapter.model,
              confirm: true,
              sourceId: source ? id : undefined,
              seed: s.seed ?? seed(),
            },
            true,
            'Draft ready for visual review',
          )
        },
      )
      break
    }
    case 'local':
      return dialog(
        'Local generator',
        'cpu',
        info(
          'Try “cartoon cherry tree”, “watercolor cottage”, “neon potion” or “ink mushroom”. Use Create for style previews or More generators for textures and animation. Use “autumn”, “winter”, “brighten”, “darken”, “duplicate” or “animate” alone to edit. No model or API key is needed.',
        ) + command('generate', 'sparkles', 'Open Generator Lab'),
      )
    case 'promptSettings':
      return dialog(
        'Generation parameters',
        'sliders-horizontal',
        seedField() +
          tick('random', 'Randomize seed each time', s.seed === undefined) +
          info('The current style profile controls palette locking, material colors and tree lighting.'),
        'Apply',
        (f) => {
          s.seed = f.random ? undefined : f.seed
        },
      )
    case 'attach':
      return menu(el, [
        ['import', 'import', 'Import PNG'],
        ['generate', 'sparkles', 'Generator Lab'],
        ['style', 'palette', 'Style profile'],
        ['local', 'circle-help', 'Supported prompts'],
      ])
    case 'submitPrompt': {
      let prompt = s.prompt.trim()
      if (!prompt) return panelAction('local')
      let task = prompt.toLowerCase()
      if (['animate', 'animasiya'].includes(task)) return action('loop')
      if (task === 'duplicate') return action('duplicate')
      let edits = {
        autumn: { hue: -40 },
        winter: { saturation: 0.35, brightness: 50 },
        brighten: { brightness: 22 },
        darken: { brightness: -22 },
      }
      if (Object.hasOwn(edits, task)) await apply('palette.adjust', edits[task])
      else
        await change(
          'asset.create_from_description',
          { prompt, seed: s.seed ?? seed(), style: s.renderStyle || st.renderer },
          true,
          'Created with local generator',
        )
      s.prompt = ''
      if ($('#task')) $('#task').value = ''
      break
    }
    case 'paletteMenu':
      return menu(el, [
        ['style', 'palette', 'Style Lab'],
        ['projectMaterials', 'palette', 'Project material ramps'],
        ['portableStyle', 'package-open', 'Portable style profile'],
        ['extract', 'pipette', 'Extract from asset'],
        ['normalize', 'swatch-book', 'Map to palette'],
        ['adjust', 'sun', 'Adjust colors'],
        ['downloadPalette', 'download', 'Save palette JSON'],
      ])
    case 'projectMaterials': {
      const projectId=s.projectId
      return openProjectMaterials({dialog, api, change, sameProject:()=>s.projectId===projectId})
    }
    case 'portableStyle': {
      const projectId=s.projectId
      return openStyleProfile({dialog,api,change,download,sameProject:()=>s.projectId===projectId,
        afterApply:style=>{s.renderStyle=style.renderer}})
    }
    case 'downloadPalette':
      return download({
        data: btoa(JSON.stringify(st.palette)),
        mimeType: 'application/json',
        fileName: 'palette.json',
      })
    case 'style':
      return dialog(
        'Style Lab',
        'palette',
        split(field('name', 'Profile name', st.name), field('primary', 'Art style', st.primary)) +
          opts(
            'renderer',
            'Default local renderer',
            ['pixel', 'flat', 'cartoon', 'watercolor', 'ink', 'neon'],
            st.renderer || 'pixel',
          ) +
          split(
            field('atmosphere', 'Atmosphere', st.atmosphere),
            field('perspective', 'Perspective', st.perspective, 'text', 'list="style-camera-options"') +
              '<datalist id="style-camera-options"><option value="Three-quarter"><option value="Front"></datalist>',
          ) +
          split(
            field('lighting', 'Lighting direction', st.lighting),
            field('shading', 'Shading', st.shading),
          ) +
          split(
            num('pixelScale', 'Pixel scale', st.pixelScale),
            num('worldScale', 'World scale', st.worldScale),
            num('tileSize', 'Tile size', st.tileSize),
          ) +
          split(num('outline', 'Outline width', st.outline, 0, 64),
            field('outlineColor', 'Outline color', st.outlineColor, 'color')) +
          info('Project contour uses 1–4 px; other widths remain profile settings only.') +
          info('Item Kit supports Three-quarter or Front, with pixel scale 1 or 2. Other camera notes are still saved in the profile.') +
          area('palette', 'Palette · hex codes', st.palette.join(' '), 4) +
          tick('locked', 'Constrain generated colors and brush ink', st.locked) +
          info(
            t(
              'Version {version}. Edits apply to this project. Use Map to palette to update existing pixels.',
              { version: st.version },
            ),
          ),
        'Save profile',
        async (f) => {
          await style({ ...f, palette: f.palette.trim().split(/[\s,]+/) })
          s.renderStyle = f.renderer
        },
        true,
      )
    case 'extract': {
      let {
        result: { colors },
      } = await api('palette.extract', ref)
      if (!colors.length) throw Error('Asset has no visible pixels')
      return dialog(
        'Extract palette',
        'pipette',
        view() +
          `<div class="colors">${colors.map((c) => `<span style="background:${c};aspect-ratio:1;border-radius:4px" title="${c}"></span>`).join('')}</div>` +
          info('Replace the active palette and keep this asset as a style reference.'),
        'Use palette',
        () => apply('style.from_reference', { count: 32, lock: st.locked }),
      )
    }
    case 'bodyVariant':
      return dialog('Create body variant', 'person-standing',
        field('name', 'Asset name', (linkedDirectionSet(a) ? groupName(a) : a.name) + ' variant', 'text', 'required maxlength="96"') +
        opts('shape', 'Body proportions', ['compact', 'slender'], 'compact') +
        (linkedDirectionSet(a) ? tick('allDirections', 'Apply to all four directions', true) : '') +
        info('Retargets the current standard character and its appearance to a new editable body. The master stays available.'),
        'Create variant', ({ allDirections, ...f }) => apply(allDirections ? 'character.retarget_direction_set' : 'character.retarget_body', f, true))
    case 'secondaryMotion': {
      const settings = a.secondaryMotion || { hair: 100, coat: 100, scarf: 100 }
      return dialog('Secondary motion', 'wind',
        info('Recalculates hair, coat and scarf keys using the existing body poses and clip timing.') +
        num('hair', 'Hair motion %', settings.hair, 0, 150) +
        num('coat', 'Coat motion %', settings.coat, 0, 150) +
        num('scarf', 'Scarf motion %', settings.scarf, 0, 150) +
        (linkedDirectionSet(a) ? tick('allDirections', 'Apply to all four directions', true) : ''),
        'Apply', ({ allDirections, ...f }) => apply(allDirections ? 'character.secondary_direction_set' : 'character.secondary_motion', f))
    }
    case 'normalize':
      return apply('style.normalize')
    case 'adjust':
      return dialog(
        'Color adjustments',
        'sun',
        view() +
          split(num('hue', 'Hue °', 0, -360, 360), num('brightness', 'Brightness', 0, -255, 255)) +
          split(num('contrast', 'Contrast %', 100, 0, 400), num('saturation', 'Saturation %', 100, 0, 400)),
        'Apply to asset',
        (f) => apply('palette.adjust', { ...f, contrast: f.contrast / 100, saturation: f.saturation / 100 }),
      )
    case 'editNativeContour':
    case 'nativePath': {
      if(!supportsNativePath(a,l)&&!supportsEditableNativeContour(a))return toast('Native path requires an aligned visible static normal-blend raster layer without transforms, masks or overrides (max 256px)')
      const projectId=s.projectId
      return openNativePath({asset:a,layer:l,api,change,getVersion:()=>s.version,sameProject:()=>s.projectId===projectId,foreground:s.fg,t})
    }
    case 'shadeRampSettings': {
      const materialRamps=Object.entries(p.style.materials??{}).filter(([,colors])=>Array.isArray(colors)&&colors.length>=2&&colors.length<=16)
      dialog('Shade-ramp ink','palette',
        info('Choose an ordered ramp from darkest to lightest. Each stroke changes an existing ramp pixel exactly one step and preserves its alpha. Right-click reverses direction. Shade mode uses a hard solid full-opacity brush without changing your normal brush settings.')+
        opts('direction','Shade direction',[['1','Lighten'],['-1','Darken']],String(s.shadeStep))+
        (materialRamps.length?opts('material','Project material ramp',[['','Choose material ramp'],...materialRamps.map(([name])=>[name,name])],''):'')+
        area('colors','Ramp colors (darkest to lightest)',(s.shadeRamp.length?s.shadeRamp:p.style.palette.slice(0,4)).join(', '),3)+
        '<div class="ink-ramp-swatches" aria-hidden="true"></div>',
        'Use shade ramp',f=>{
          const colors=f.colors.split(/[\s,;]+/).filter(Boolean).map(v=>v.toLowerCase())
          if(colors.length<2||colors.length>16||new Set(colors).size!==colors.length||colors.some(v=>!/^#[0-9a-f]{6}$/.test(v)))throw Error(t('Choose 2–16 unique six-digit hex colors for the shade ramp.'))
          if(p.style.locked&&colors.some(c=>!p.style.palette.some(x=>x.toLowerCase()===c)))throw Error(t('Shade-ramp colors must belong to the locked project palette.'))
          s.shadeRamp=colors;s.shadeStep=Number(f.direction);s.inkMode='shade-ramp';if(s.tool==='gradient'||s.tool==='eraser')s.tool='pencil';drawUI()
          toast('Ink path is a guide; the native result is drawn when released.')
        })
      const colors=$('[name=colors]'),material=$('[name=material]')
      const swatches=()=>{
        const node=$('.ink-ramp-swatches');node.replaceChildren(...colors.value.split(/[\s,;]+/).filter(v=>/^#[0-9a-f]{6}$/i.test(v)).map(c=>{const n=document.createElement('span');n.style.backgroundColor=c;n.title=c;return n}))
      }
      colors.oninput=swatches
      if(material)material.onchange=()=>{const ramp=materialRamps.find(([k])=>k===material.value)?.[1];if(ramp){colors.value=ramp.join(', ');swatches()}}
      swatches();return
    }
    case 'brushSettings': {
      const {
        result: { presets },
      } = await api('brush.list')
      const active = presets.find((v) => v.name === s.brush.name) || presets[0]
      dialog(
        'Brush studio',
        'brush',
        opts(
          'preset',
          'Preset',
          presets.map((p) => p.name),
          active.name,
        ) +
          split(
            num('size', 'Diameter · px', s.size, 1, 64),
            num('spacing', 'Spacing', s.brush.spacing || 1, 1, 64),
            num('hardness', 'Hardness %', Math.round((s.brush.hardness ?? 1) * 100), 0, 100),
          ) +
          split(
            opts('pattern', 'Texture', ['solid', 'dither', 'spray', 'hatch'], s.brush.pattern),
            num('radial', 'Radial copies', s.radial, 1, 16),
          ) +
          tick('round', 'Round tip', s.brush.round) +
          info(
            'Dither alternates the foreground and background colors. X swaps them. Radial copies rotate around the layer center.',
          ),
        'Use brush',
        (f) => {
          s.brush = {
            name: f.preset,
            pattern: f.pattern,
            round: f.round,
            hardness: f.hardness / 100,
            spacing: f.spacing,
          }
          s.radial = f.radial
          s.size = f.size
          s.tool = 'pencil'
          s.paintTiles = false
          drawUI()
        },
      )
      $('[name=preset]').onchange = (e) => {
        const p = presets.find((p) => p.name === e.target.value)
        for (let name of ['size', 'spacing', 'pattern']) $('[name=' + name + ']').value = p[name]
        $('[name=round]').checked = p.round
        $('[name=hardness]').value = Math.round(p.hardness * 100)
      }
      return
    }
    case 'copySelectedRaster': {
      const version=s.version,projectId=s.projectId,nonce=++s.rasterCopyNonce
      if(!rasterClipboardLayer(a,l)||!a.hasSelection)throw Error(t('Choose an aligned static raster layer and select its pixels.'))
      const args={projectId,assetId:id,expectedVersion:version,frame:0}
      const [source,mask]=await Promise.all([
        api('canvas.read_region',{...args,layerId:l.id,x:0,y:0,width:a.width,height:a.height}),
        api('render.preview',{...args,selection:true}),
      ])
      const artwork=selectedArtwork(decodeBytes(source.result.rgba),await selectionAlpha(mask.result.data,a.width,a.height),a.width,a.height)
      if(s.projectId!==projectId||s.version!==version||s.id!==id||s.layer!==l.id||s.rasterCopyNonce!==nonce)
        throw Error(t('Source changed. Copy the selection again.'))
      s.rasterClipboard={...artwork,projectId,sourceId:id,sourceName:a.name,layerName:l.name}
      toast(t('Copied {count} native pixels to the local editor clipboard.',{count:artwork.pixels}))
      return
    }
    case 'pasteSelectedRaster': {
      const c=s.rasterClipboard,projectId=s.projectId,version=s.version
      if(!c||c.projectId!==projectId||c.sourceId===id)throw Error(t('Copy selected pixels from another sprite in this project first.'))
      if(!rasterClipboardLayer(a,l,{target:true}))throw Error(t('Paste requires an aligned unlocked static raster layer, without active selection or protected areas.'))
      if(c.w>a.width||c.h>a.height)throw Error(t('The copied pixels must fit entirely inside the target canvas.'))
      const sourceLabel=c.sourceName+' / '+c.layerName+' · '+c.w+' × '+c.h+' · '+c.pixels+' px'
      return dialog('Paste copied pixels','clipboard',
        '<p>'+esc(sourceLabel)+'</p><p>'+esc(a.name+' / '+l.name)+'</p>'+
        info('Local editor clipboard · same project only. Only selected visible source pixels are placed on the active layer. Transparent holes and all other layers stay unchanged. Existing visible pixels are never overwritten.')+
        split(num('x','Left · px',Math.min(c.x,a.width-c.w),0,a.width-c.w),num('y','Top · px',Math.min(c.y,a.height-c.h),0,a.height-c.h)),
        'Paste',async ({x,y})=>{
          if(s.projectId!==projectId||s.version!==version||s.id!==id||s.layer!==l.id||s.rasterClipboard!==c)
            throw Error(t('Target changed. Reopen Paste copied pixels.'))
          targetPlacement(c,a,x,y)
          const {result}=await api('canvas.read_region',{projectId,assetId:id,layerId:l.id,frame:0,x,y,width:c.w,height:c.h,expectedVersion:version})
          const steps=artworkPasteSteps(c,decodeBytes(result.rgba),a,l,x,y,st)
          if(s.projectId!==projectId||s.version!==version||s.id!==id||s.layer!==l.id||s.rasterClipboard!==c)
            throw Error(t('Target changed. Reopen Paste copied pixels.'))
          const message=t('Pasted {count} native pixels. One Undo restores the target layer.',{count:c.pixels})
          return steps.length===1
            ?change(steps[0].tool,{...steps[0].args,projectId,expectedVersion:version},false,message)
            :change('workflow.batch',{steps,projectId,expectedVersion:version},false,message)
        })
    }
    case 'selectionOptions':
      return menu(el, [
        ...(rasterClipboardLayer(a,l)&&a.hasSelection?[['copySelectedRaster','copy','Copy selected pixels']]:[]),
        ...(s.rasterClipboard?.projectId===s.projectId&&s.rasterClipboard.sourceId!==id?[['pasteSelectedRaster','clipboard','Paste copied pixels']]:[]),
        ['selectMode:rectangle', 'square-dashed', 'Rectangle'],
        ['selectMode:lasso', 'scan', 'Freehand lasso'],
        ['selectMode:ellipse', 'circle-dashed', 'Ellipse'],
        ['selectMode:wand', 'wand', 'Magic wand'],
        ['filterSelection', 'pipette', 'Select foreground color'],
        ...(a.hasSelection
          ? [
              null,
              ['selectMode:lasso-add', 'plus', 'Add with lasso'],
              ['selectMode:lasso-remove', 'minus', 'Subtract with lasso'],
              ['selectMode:rectangle-add', 'plus', 'Add rectangle to selection'],
              ['selectMode:rectangle-remove', 'minus', 'Remove rectangle from selection'],
              ['selectMode:mask-add', 'plus', 'Selection brush: add pixels'],
              ['selectMode:mask-remove', 'eraser', 'Selection brush: remove pixels'],
              ['referenceTrimTransparent', 'scissors', 'Trim transparent from selection'],
              ['refine', 'scan', 'Grow, shrink or feather'],
              ['invert', 'flip-vertical', 'Invert'],
              ['clearPixels', 'eraser', 'Clear pixels'],
              ['deselect', 'x', 'Deselect'],
            ]
          : []),
      ])
    case 'selectMode':
      s.selectMode = v
      await action('tool:select')
      toast(t(v==='lasso-add'?'Trace an area to add to the selection. Escape cancels.':v==='lasso-remove'?'Trace an area to subtract from the selection. No pixels are erased. Escape cancels.':v==='lasso'?'Trace around the part, then release to close the selection. Escape cancels.':v==='rectangle-add'?'Add rectangle to selection':v==='rectangle-remove'?'Remove rectangle from selection':v==='mask-add'?'Selection brush: add pixels':v==='mask-remove'?'Selection brush: remove pixels':
        '{type} selection', { type: optionLabel(v) }))
      return
    case 'referenceTrimTransparent':
      if(!a?.hasSelection)return
      document.body.classList.remove('mobile-left','mobile-right')
      return change('selection.trim_transparent',{assetId:id,frame:s.frame},false,'Only the selection changed. Undo restores it.')
    case 'filterSelection':
      return apply('selection.color', { color: s.fg, frame: s.frame })
    case 'refine':
      return dialog(
        'Refine selection',
        'scan',
        opts('mode', 'Operation', ['grow', 'contract', 'feather']) + num('radius', 'Radius · px', 2, 1, 32),
        'Apply',
        (f) => apply('selection.refine', f),
      )
    case 'invert':
      return apply('selection.create_mask', { mode: 'invert' })
    case 'clearPixels':
      return apply('selection.transform', {
        layerId: s.layer,
        mode: 'clear',
        frame: s.mode === 'animation' ? s.frame : undefined,
      })
    case 'vectorSketch':
      if (!a || a.styleFamily || a.frames.length!==1 || a.width>512 || a.height>512) return
      return openVectorSketch({asset:a,fg:s.fg,background:preview(a.id),dialog,esc,
        save:paths=>apply('vector.draw',{name:t('Drawn shapes'),paths})})
    case 'vector': {
      const paths = l.vector?.paths || [
        {
          d: 'M4 4 Q' + Math.floor(a.width / 2) + ' ' + Math.floor(a.height / 2) + ' ' + (a.width - 4) + ' 4',
          stroke: s.fg,
          width: 2,
        },
      ]
      return dialog(
        'Vector paths',
        'pen-tool',
        info('Edit paths in canvas coordinates. SVG export preserves the curves.') +
          area('paths', 'Paths', JSON.stringify(paths, null, 2), 10) +
          tick('replace', 'Replace the selected vector layer', !!l.vector?.paths),
        'Apply paths',
        (f) => apply('vector.draw', { layerId: f.replace ? l.id : undefined, paths: JSON.parse(f.paths) }),
      )
    }
    case 'stylePalette':
      return openStylePalette({ api, dialog, refresh:load, download })
    case 'styleRecipe':
      return openStyleFinish({api,dialog,download,refresh:load})
    case 'styleFamily':
      return linkedStyleDialog(a)
    case 'importStyleSVG': {
      dialog('Import SVG as linked styles', 'shapes',
        info('Import a drawing, edit one shared shape, then download all five styles together.') +
        '<label class="control">' + esc(t('SVG file')) + '<input name="styleSVG" type="file" accept=".svg,image/svg+xml" required></label>' +
        '<label class="row"><input type="checkbox" name="example">' + esc(t('Use the included Glass Harbor example instead')) + '</label>' +
        '<p class="muted">' + esc(t('Supported effects: gradients, clips, masks, Gaussian blur and drop shadows. Simple Inter text becomes editable outlines. Style palettes recolor the source.')) + '</p>' +
        field('name','Asset name','', 'text','maxlength="96"') +
        num('edge','Long edge · px',64,16,512),
        'Import linked styles', async f => {
          let file=f.styleSVG
          if(f.example){
            const response=await fetch('./style-family-example.svg')
            if(!response.ok)throw Error(t('The example could not be loaded.'))
            file=new File([await response.text()],'Glass Harbor.svg',{type:'image/svg+xml'})
          }
          if (!file?.size) throw Error(t('Choose a valid SVG file.'))
          if (file.size>256000) throw Error(t('SVG file exceeds 256 KB.'))
          const { importStyleSVG }=await import('./style-svg-import.js')
          const shape=importStyleSVG(await file.text(),{longEdge:f.edge})
          const name=(f.name.trim()||file.name.replace(/\.svg$/i,'')||'SVG artwork').slice(0,96)
          const created=await change('style_family.create',{...shape,name,origin:'svg'},true)
          await linkedStyleDialog(created.assetId)
        })
      const example=$('dialog input[name=example]'), file=$('dialog input[name=styleSVG]')
      example.onchange=()=>{file.disabled=example.checked;file.required=!example.checked}
      return
    }
    case 'adoptStyleFamily':
      return dialog('Link styles from this drawing', 'shapes',
        info('Creates a new asset using the same vector shapes. The original stays unchanged.') +
        field('name', 'Asset name', a.name.slice(0, 78) + ' / linked styles', 'text', 'required maxlength="96"'),
        'Create linked styles', async f => {
          await change('style_family.adopt', {assetId: a.id, name: f.name}, true)
        })
    case 'layerMenu':
      return menu(el, [
        ['referenceStudio', 'scan', 'Reference Studio'],
        ...(a?.styleFamily ? [['styleFamily', 'shapes', 'Style Family'], null]
          : a?.layers.some(x=>x.vector?.paths?.length) ? [['adoptStyleFamily', 'shapes', 'Link styles from this drawing'], null] : []),
        ['newLayer', 'plus', 'New layer'],
        ['renameLayer', 'pencil', 'Rename layer'],
        ...(l && !l.vector && !l.locked && !a.approved && !a.styleFamily && !a.grid && !a.tileset
          ? [['mapSingleLayerColor', 'palette', 'Replace a color in this layer']] : []),
        ...(l && a.layers.length > 1 ? [['attachLayer', 'link', 'Attach layer']] : []),
        ...(l?.attachment ? [['detachLayer', 'unlink', 'Detach layer']] : []),
        ...(a && !a.styleFamily && a.frames.length===1 && a.width<=512 && a.height<=512
          ? [['vectorSketch','pen-tool','Draw vector shape']] : []),
        ['vector', 'pen-tool', 'Vector paths'],
        ...(supportsComponentReshape(a,l) ? [['componentReshape', 'scan', 'Reshape component']] : []),
        ...(supportsReferenceComponent(a,l) ? [['referenceComponent', 'scissors', 'Separate component']] : []),
        ...(supportsMaterialBrushStudio(a,l)?[['materialBrushStudio','brush','Material brush studio']]:[]),
        ...(supportsDetailContrast(a,l) ? [['detailContrast', 'scan-line', 'Detail contrast'], ['materialRamp', 'palette', 'Material tones'], ...(!a.approved ? [['protectedRegions', 'lock', 'Protected areas']] : [])] : []),
        ...(supportsMaterialFinish(a, l) ? [
          ...(!a.approved ? [['materialRegions', 'scan', 'Suggest material areas'], ['materialExamples', 'book-open', 'Material examples']] : []),
          ['materialFinish', 'palette', 'Material finish'],
        ] : []),
        ...(supportsPixelEffects(a, l)
          ? [['pixelEffects', 'wand-sparkles', 'Pixel effects']] : []),
        ...(supportsComponentAssembly(a)?[['componentAssembly','layers','Component assembly']]:[]),
        ...(supportsModularAssembly(a)?[['modularAssembly','layers','Modular construction'],...(supportsModularSpan(p.assets)?[['modularSpan','layers','Repeat modular span']]:[]),...(!a.approved?[['modularComponent','link','Component sockets']]:[])]:[]),
        ...(supportsNineSlice(a) ? [['nineSlice','scan','9-Slice panel']] : []),
        ['flip', 'flip-horizontal', 'Flip horizontal'],
        ['rotate', 'rotate-cw', 'Rotate layer'],
        ['merge', 'layers', 'Merge down'],
        ['mask', 'scan', 'Mask from selection'],
        ['unmask', 'square', 'Remove mask'],
        ['deselect', 'square-dashed', 'Clear selection'],
        null,
        ['materialBrushStudio','brush','Material brush studio'],
  ['quality', 'scan-line', 'Quality Lab'],
      ])
    case 'mapSingleLayerColor': {
      const layerId = l.id
      const originalColor = /^Source (#[0-9a-f]{6})$/i.exec(l.name)?.[1] ?? s.fg
      const inks = p.style.palette
      const hasSelection = a.hasSelection
      const version = s.version
      const scoped = hasSelection && a.frames.length === 1 && !a.skeleton && !a.rigs?.length && !l.attachment
      return dialog('Replace a color in this layer', 'palette',
        info('Only matching pixels on the selected layer change; all other layers stay the same.') +
        (scoped ? tick('selectionOnly', 'Limit to the canvas selection', true) : hasSelection
          ? info('Selection-only recolor is available for static raster sprites. This edit affects the whole layer.') : '') +
        split(field('from', 'Current color', originalColor, 'text', 'required pattern="#[0-9a-fA-F]{6}" maxlength="7"'),
          opts('to', 'New color', inks, inks.find(ink => ink !== originalColor))),
        'Apply', ({ from, to, selectionOnly }) => {
          if (from.toLowerCase() === to.toLowerCase()) throw Error(t('Choose a different replacement color.'))
          const scope = selectionOnly ? { selectionOnly: true, expectedVersion: version } : {}
          return apply('palette.map_layers', { layerIds: [layerId], mapping: [{ from, to }], ...scope })
        })
    }
    case 'rotate':
      return dialog(
        'Rotate layer',
        'rotate-cw',
        num('degrees', 'Angle · degrees', 90, -360, 360) + info('Pixels outside the canvas will be clipped.'),
        'Rotate',
        (f) => apply('transform.rotate', { layerId: s.layer, ...f }),
      )
    case 'merge':
      return apply('layer.merge_down', { layerId: s.layer })
    case 'flip':
      return apply('transform.flip', { layerId: s.layer, axis: 'x' })
    case 'mask':
    case 'unmask':
      return apply('layer.mask', { layerId: s.layer, clear: key === 'unmask' })
    case 'renameLayer':
      return dialog('Rename layer', 'pencil', field('name', 'Layer name', l.name), 'Save', (patchLayerName) =>
        patchLayer(patchLayerName),
      )
    case 'metadata':
      return dialog(
        'Asset properties',
        'sliders-horizontal',
        field('name', 'Name', a.name) +
          split(
            field('category', 'Category', a.category),
            field('tags', 'Tags · comma separated', a.tags.join(', ')),
          ) +
          field('description', 'Description', a.description) +
          split(
            field('assetPivotX', 'Asset pivot X · px', (a.pivot?.[0] ?? .5) * a.width, 'number', `min="0" max="${a.width}" step="any" required`),
            field('assetPivotY', 'Asset pivot Y · px', (a.pivot?.[1] ?? .5) * a.height, 'number', `min="0" max="${a.height}" step="any" required`),
          ) +
          field('license', 'License', a.license) +
          split(
            num('pixelScale', 'Pixel scale', a.pixelScale),
            num('worldScale', 'World scale', a.worldScale),
          ) +
          field('perspective', 'Perspective', a.perspective) +
          opts('status', 'Review status', ['Draft', 'Under Review', 'Needs Revision', 'Archived'], a.status),
        'Save',
        ({ assetPivotX, assetPivotY, ...f }) =>
          update({
            ...f,
            pivot: [assetPivotX / a.width, assetPivotY / a.height],
            tags: f.tags
              .split(',')
              .map((t) => t.trim())
              .filter(Boolean),
          }),
      )
    case 'resize':
      return dialog(
        'Resize canvas',
        'scaling',
        dims(a.width, a.height) + info('All layers and frames use nearest-neighbor scaling.'),
        'Resize',
        (f) => apply('transform.resize', f),
      )
    case 'duplicate':
      return apply('asset.duplicate', {}, true)
    case 'splitLayer':
      return dialog(
        'Separate selected pixels',
        'scissors',
        info('Select an area on the canvas first. Selected pixels move to a new layer across all frames.') +
          field('name', 'New layer name', 'Separated part', 'text', 'required maxlength="96"') +
          info(
            'This works with raster layers without masks. Semi-transparent selections use a 50% threshold.',
          ),
        'Separate',
        (f) => apply('layer.split_selection', { layerId: s.layer, name: f.name }),
      )
    case 'delete':
      return dialog(
        'Delete asset',
        'trash-2',
        info(t('Delete {name} from this project?', { name: a.name })),
        'Delete',
        () => apply('asset.delete'),
      )
    case 'loop':
      return dialog(
        'Create animation loop',
        'clapperboard',
        opts(
          'layerId',
          'Motion layer',
          a.layers.map((l) => [l.id, l.name]),
          s.layer,
        ) +
          opts('mode', 'Motion', ['sway', 'bob', 'pulse']) +
          split(
            num('frames', 'Frames', 8, 2, 120),
            num('fps', 'FPS', 8, 1, 60),
            num('amount', 'Travel · px', 2, 1, 64),
          ) +
          field('tag', 'Tag', 'Loop') +
          info('This replaces the timeline. Other layers keep their base pixels.'),
        'Create loop',
        async (f) => {
          await apply('animation.create_loop', f)
          await action('animation')
        },
      )
    case 'gameMetadata':
      return openGameMetadataPanel({
        assetId: a.id, index: s.frame, t,
        run: async (tool, args) => (await api(tool, args, tool !== 'game.inspect')).result,
        changed: loadCurrent,
      })
    case 'directionBoard':
      return animationBoard(a, p)
    case 'editSelected': {
      const indices = [...s.frameSelection].sort((x, y) => x - y)
      if (!indices.length) return
      const version = s.version, projectId = s.projectId
      const artworkLayers=a.layers.filter(l=>!a.approved&&!a.styleFamily&&!l.locked&&!l.vector)
      const artworkSources=a.frames.map((_,i)=>i).filter(i=>!indices.includes(i))
      const artworkAvailable=artworkLayers.length>0&&artworkSources.length>0
      const rigged=!!(a.skeleton||a.rigs?.length)
      const bones=a.skeleton?.bones??[],chains=a.skeleton?.chains??[],rigs=a.rigs??[]
      const scopeList=(items,prefix)=>items.map((item,i)=>'<label class="toggle"><input name="'+prefix+i+'" type="checkbox">'+esc(item.id)+'</label>').join('')
      const scopeControls=rigged?'<fieldset data-select-scope hidden disabled>'+
        tick('scopeEnabled','Choose specific pose channels',false)+
        '<div data-scope-choices hidden>'+
        (bones.length?'<details open><summary>'+esc(t('Bones'))+'</summary>'+scopeList(bones,'scopeBone')+
          '<div class="split">'+tick('scopeX','Translate X',true)+tick('scopeY','Translate Y',true)+tick('scopeDegrees','Rotation',true)+'</div></details>':'')+
        (chains.length?'<details><summary>'+esc(t('IK chains'))+'</summary>'+scopeList(chains,'scopeChain')+'</details>':'')+
        (rigs.length?'<details><summary>'+esc(t('Legacy rig angles'))+'</summary>'+scopeList(rigs,'scopeRig')+'</details>':'')+
        info('Existing IK can override selected FK angles. Unselected channels and drawings are preserved.')+'</div></fieldset>':''
      dialog('Edit selected frames', 'layers',
        info(t('{count} frames selected', { count: indices.length })) +
        opts('operation', 'Operation', [['update', 'Set frame timing or tag'], ['duplicate', 'Duplicate selected frames'],
          ...(artworkAvailable?[['copy-artwork','Copy artwork to selected frames']]:[]),
          ...(rigged?[['apply-pose', 'Copy pose to selected frames'],['reset-pose','Reset selected poses']]:[]), ['delete', 'Delete selected frames']], 'update') +
        '<fieldset data-select-op="update">' + tick('setDuration', 'Set duration', true) +
          num('duration', 'Duration (ms)', a.frames[s.frame].duration, 10, 10000) +
          tick('setTag', 'Set tag', false) + field('tag', 'Tag', a.frames[s.frame].tag || '', 'text', 'maxlength="64"') + '</fieldset>' +
        (artworkAvailable?'<fieldset data-select-op="copy-artwork" hidden disabled>'+
          opts('artworkLayer','Raster layer',artworkLayers.map(l=>[l.id,l.name]),artworkLayers.find(l=>l.id===s.layer)?.id??artworkLayers[0].id,(label)=>label)+
          opts('artworkSource','Source frame',artworkSources.map(i=>[String(i),t('Frame {index}',{index:i+1})]),String(artworkSources[0]),(label)=>label)+
          info('Replaces the selected cels’ artwork on this layer only. Their timing, events, poses and layer keys stay unchanged. Each copied cel is independent.')+
          '<p data-artwork-copy-count aria-live="polite"></p></fieldset>':'')+
        '<fieldset data-select-op="apply-pose" hidden disabled>' +
          num('source', 'Source frame', s.frame + 1, 1, a.frames.length) + info('Copies only the pose, not timing or artwork.') + '</fieldset>' +
        '<p data-select-op="reset-pose" hidden>'+esc(t('Reset selected pose keys to the rest pose; drawings, timing and events stay unchanged.'))+'</p>'+
        scopeControls+
        '<p data-select-op="delete" class="danger" hidden>' + esc(t('Deletes these frames. One Undo restores the entire selection.')) + '</p>',
        'Apply to selection', async (f) => {
          if(f.operation==='copy-artwork'){
            if(s.projectId!==projectId||s.id!==a.id)throw Error(t('Project changed'))
            const plan=frameArtworkCopyPlan(a,f.artworkLayer,Number(f.artworkSource),indices)
            await change('workflow.batch',{expectedVersion:version,steps:plan.steps})
            s.frameSelection=new Set(plan.indices)
            setFrame(plan.indices[0])
            return
          }
          const poseOp=['apply-pose','reset-pose'].includes(f.operation)
          let poseScope
          if(poseOp&&f.scopeEnabled){
            const boneIds=bones.filter((_,i)=>f['scopeBone'+i]).map(b=>b.id),chainIds=chains.filter((_,i)=>f['scopeChain'+i]).map(c=>c.id),rigIds=rigs.filter((_,i)=>f['scopeRig'+i]).map(r=>r.id)
            const channels=[...(f.scopeX?['x']:[]),...(f.scopeY?['y']:[]),...(f.scopeDegrees?['degrees']:[])]
            if((!boneIds.length&&!chainIds.length&&!rigIds.length)||(boneIds.length&&!channels.length)){
              $('#err').textContent=t('Select at least one pose channel.');return false
            }
            poseScope={...(boneIds.length?{boneIds,channels}:{}),...(chainIds.length?{chainIds}:{}),...(rigIds.length?{rigIds}:{})}
          }
          const result = await change('timeline.selection', { assetId: a.id, expectedVersion: version, indices,
            operation: f.operation, ...(f.operation === 'update'
              ? { ...(f.setDuration ? { duration: f.duration } : {}), ...(f.setTag ? { tag: f.tag } : {}) }
              : f.operation === 'apply-pose' ? { source: f.source - 1 } : {}),...(poseScope?{poseScope}:{}) })
          s.frameSelection = new Set(result.indices)
          setFrame(result.indices[0] ?? Math.min(indices[0], asset().frames.length - 1))
          if(result.poseReview?.ikControlled?.length||result.poseReview?.constrainedRotations?.length)toast('Some selected rotations are controlled by IK or limits; review the poses.')
        })
      const form = $('dialog form')
      const refresh = () => {
        for (const node of form.querySelectorAll('[data-select-op]')) {
          node.hidden = node.dataset.selectOp !== form.elements.operation.value
          if (node.matches('fieldset')) node.disabled = node.hidden
        }
        form.elements.duration.disabled = !form.elements.setDuration.checked
        form.elements.tag.disabled = !form.elements.setTag.checked
        const artwork=form.querySelector('[data-artwork-copy-count]')
        const submit=form.querySelector('.actions .primary')
        if(artwork&&form.elements.operation.value==='copy-artwork'){
          try{
            const plan=frameArtworkCopyPlan(a,form.elements.artworkLayer.value,Number(form.elements.artworkSource.value),indices)
            artwork.textContent=t('{count} target frames · one Undo',{count:plan.indices.length})
            submit.disabled=false
          }catch(error){artwork.textContent=error.limit?t('{count} target frames maximum for one artwork copy',{count:error.limit}):t(error.message);submit.disabled=true}
        }else submit.disabled=false
        const scope=form.querySelector('[data-select-scope]')
        if(scope){scope.hidden=!['apply-pose','reset-pose'].includes(form.elements.operation.value);scope.disabled=scope.hidden
          const choices=scope.querySelector('[data-scope-choices]');choices.hidden=!form.elements.scopeEnabled.checked}
      }
      form.addEventListener('change', refresh)
      refresh()
      return
    }
    case 'motionPack': {
      const candidates=motionPackSources(p.assets,a)
      if(candidates.length)return motionPackDialog(a,candidates,apply)
      return dialog('Append motion pack','package-open',info('No compatible source with missing clips in this project. Open an editable action pack or create a compatible rig first.'),null)
    }
    case 'clipMotion': {
      const tag = a.frames[s.frame].tag
      const candidates = motionSources(p.assets, a, tag)
      if (candidates.length) return clipMotionDialog(a, candidates, tag, apply)
      return
    }
    case 'boneCurve':
      return boneCurveDialog(a, apply)
    case 'easeLayer': {
      const chosen = [...s.frameSelection].sort((x, y) => x - y)
      const start = chosen[0] ?? Math.max(0, Math.min(s.frame, a.frames.length - 3))
      const end = Math.max(start + 2, chosen.at(-1) ?? Math.min(s.frame + 2, a.frames.length - 1))
      dialog('Ease between layer keys', 'activity',
        info('Interpolates offset and opacity. Cel pixels and both endpoint keys stay unchanged.') +
        split(num('start', 'First frame', start + 1, 1, a.frames.length), num('end', 'Last frame', end + 1, 1, a.frames.length)) +
        '<svg class="easing-preview" viewBox="0 0 100 100" role="img" aria-label="' + esc(t('Easing curve')) +
        '"><path d="M0 100L100 0" class="easing-guide"/><path id="easing-line"/></svg>' +
        split(num('x1', 'Control 1 X %', 42, 0, 100), num('y1', 'Control 1 Y %', 0, 0, 100)) +
        split(num('x2', 'Control 2 X %', 58, 0, 100), num('y2', 'Control 2 Y %', 100, 0, 100)),
        'Apply easing', (f) => apply('timeline.ease_layer', { layerId: l.id, start: f.start - 1, end: f.end - 1,
          curve: [f.x1, f.y1, f.x2, f.y2].map((v) => v / 100) }))
      const form = $('dialog form')
      const draw = () => {
        const [x1, y1, x2, y2] = ['x1', 'y1', 'x2', 'y2'].map((key) => Math.min(100, Math.max(0, Number(form.elements[key].value))))
        form.querySelector('#easing-line').setAttribute('d', 'M0 100C' + [x1, 100 - y1, x2, 100 - y2, 100, 0].join(' '))
      }
      form.addEventListener('input', draw)
      draw()
      return
    }
    case 'clipCleanup':
      return openClipCleanup({ asset: a, api, change, t })
    case 'idleBounce': {
      const tags = [...new Set(a.frames.map(({ tag }) => tag).filter((tag) => /^idle$/i.test(tag ?? '')))]
      if (!tags.length) return
      const version = s.version
      dialog('Idle bounce', 'activity',
        clipOpts('tag', 'Clip', tags, a.frames[s.frame]?.tag) +
        opts('pixels', 'Lift', [['1', '1 px'], ['2', '2 px']], '1') +
        info('Adds a small lift to the Idle clip. The first and last frames stay unchanged.') +
        '<button type="button" class="outline" data-bounce-preview>' + esc(t('Preview idle bounce')) + '</button>' +
        '<div data-bounce-result aria-live="polite"></div>',
        'Apply idle bounce', async ({ tag, pixels }) => {
          if (review !== JSON.stringify([tag, Number(pixels)])) return false
          await change('timeline.idle_bounce', { assetId: a.id, tag, pixels: Number(pixels), expectedVersion: version })
        }, true)
      const form = $('dialog form')
      const resultNode = form.querySelector('[data-bounce-result]')
      const submit = form.querySelector('.actions .primary')
      const previewButton = form.querySelector('[data-bounce-preview]')
      let review, generation = 0
      submit.disabled = true
      form.addEventListener('change', () => {
        review = undefined
        generation++
        submit.disabled = true
        resultNode.replaceChildren()
        form.querySelector('#err').textContent = ''
      })
      previewButton.onclick = async () => {
        const current = ++generation
        const tag = form.elements.tag.value, pixels = Number(form.elements.pixels.value)
        submit.disabled = true
        review = undefined
        resultNode.replaceChildren()
        form.querySelector('#err').textContent = ''
        previewButton.disabled = true
        try {
          const { result } = await api('timeline.preview_idle_bounce', { assetId: a.id, tag, pixels })
          if (!form.isConnected || current !== generation) return
          if (result.data) {
            const img = document.createElement('img')
            img.className = 'preview'
            img.style.cssText = 'width:100%;image-rendering:pixelated'
            img.alt = t('Idle bounce preview')
            img.src = 'data:image/png;base64,' + result.data
            resultNode.append(img)
          }
          const values = document.createElement('p')
          const pictured = result.shown ?? result.frames.slice(0, 8).map(({ index }) => index)
          values.textContent = result.frames.filter(({ index }) => pictured.includes(index))
            .map(({ index, lift }) => (index + 1) + ': ' + lift + ' px').join(' · ')
          resultNode.append(values)
          review = JSON.stringify([tag, pixels])
          submit.disabled = false
        } catch (error) {
          if (form.isConnected && current === generation) form.querySelector('#err').textContent = errorText(error)
        } finally {
          previewButton.disabled = false
        }
      }
      return
    }
    case 'rigMenu':
      return menu(el, rigEntries(a, l, p))
    case 'timelineMenu':
      return menu(el, [
        ['auditAnimation', 'scan-line', 'Animation quality audit'],
        ['frameSfx', 'volume-2', 'Frame sound'],
        ...(a.frames.some(({ tag }) => tag) ? [['clipCleanup', 'scissors', 'Batch cleanup']] : []),
        ...(a.frames.some(({ tag }) => /^idle$/i.test(tag ?? '') && clipOrder(a, tag).length >= 3)
          ? [['idleBounce', 'activity', 'Idle bounce']] : []),
        ...(a.frames.length > 1 ? [['transitionPreview', 'blend', 'Preview a transition']] : []),
        ['gameMetadata', 'boxes', 'Hitboxes and sockets'],
        ...(a.frames[s.frame].tag ? [['clipSettings', 'list-video', 'Clip settings']] : []),
        ...rigEntries(a, l, p).filter(([key]) => key !== 'skeletonOverlay'),
        ['range', 'between-horizontal-start', 'Frame range & FPS'],
        ...(l && a.frames.length > 2 ? [['easeLayer', 'activity', 'Ease between layer keys']] : []),
        ...(l && a.layers.length > 1
          ? [
              ['attachLayer', 'link', 'Attach layer'],
              ['frameLayerOrder', 'layers', 'Frame layer order'],
              ...(l.attachment ? [['detachLayer', 'unlink', 'Detach layer']] : []),
            ]
          : []),
        ['rotateGroup', 'rotate-cw', 'Rotate layers together'],
        ['bindJoint', 'link', 'Bind layers to joint'],
        ...(a.rigs?.length
          ? [
              ['poseJoint', 'move', 'Pose joint'],
              ['unbindJoint', 'unlink', 'Remove joint'],
            ]
          : []),
        ['insertFrame', 'plus', 'Insert base frame'],
        ['copyCel', 'copy', 'Copy previous cel'],
        ['clearCel', 'eraser', 'Blank cel'],
        ...(l && a.frames[s.frame].overrides[l.id]?.cel ? [['compareCel', 'columns-2', 'Compare frame pixels']] : []),
        ['resetCel', 'refresh-ccw', 'Restore base pixels'],
        ['resetAllCel', 'rotate-ccw', 'Restore base pixels and keys'],
        ...(s.frame ? [['linkCel', 'link', 'Link cel pixels to a frame']] : []),
        ...(l && a.frames[s.frame].overrides[l.id]?.celLink ? [['unlinkCel', 'unlink', 'Unlink cel pixels']] : []),
      ])

    case 'numericBody': {
      if (!supportsNumericBody(a)) return
      const decimal = (name, title) => field(name, title, 1, 'number', 'min="0.7" max="1.3" step="0.01" required')
      const inferred = resolveBodyRoles(a.skeleton)
      const bones = [['', 'Choose bone'], ...a.skeleton.bones.map(b => [b.id, b.id])]
      const chains = [['', 'Choose IK chain'], ...a.skeleton.chains.map(c => [c.id, c.id + ' → ' + c.endId])]
      const roles = {head: 'Head bone', hips: 'Hips bone', nearFoot: 'Near foot chain',
        farFoot: 'Far foot chain', nearHand: 'Near hand chain', farHand: 'Far hand chain'}
      const manual = inferred ? '' : info('Declare the actual humanoid roles; these are not inferred from the drawing.') +
        Object.entries(roles).map(([key, label]) => opts(key, label, ['head','hips'].includes(key) ? bones : chains, '', (label, value) => value ? label : t(label))).join('')
      return dialog('Custom body proportions', 'person-standing',
        field('name', 'Asset name', groupName(a).slice(0, 70) + ' proportions', 'text', 'required maxlength="96"') +
        split(decimal('scaleX', 'Width ratio'), decimal('scaleY', 'Height ratio')) +
        manual + (linkedDirectionSet(a) ? tick('allDirections', 'Apply to all directions', !!inferred) : '') +
        info('Creates a copy. Existing artwork, animation and the original rig stay in the project.'),
        'Create variant', ({ allDirections, name, scaleX, scaleY, ...f }) => apply(allDirections
          ? 'character.retarget_dimensions_set' : 'skeleton.retarget_dimensions',
          { name, scaleX, scaleY, ...(!inferred ? { roles: f } : {}) }, true))
    }
    case 'onionSettings':
      return dialog('Onion skin settings', 'layers',
        split(num('previous', 'Previous ghosts (red)', s.onionOptions.previous, 0, 3),
          num('next', 'Next ghosts (blue)', s.onionOptions.next, 0, 3)) +
        num('opacity', 'Ghost opacity %', s.onionOptions.opacity, 0, 100) +
        info('Ghosts are a preview only. They stop at the clip boundary and hide during playback.'),
        'Apply', applyOnionSettings)
    case 'transitionPreview': {
      return dialog('Preview a transition', 'blend',
        split(num('from', 'From frame', s.frame + 1, 1, a.frames.length), num('to', 'To frame',
          s.frame === a.frames.length - 1 ? 1 : s.frame + 2, 1, a.frames.length)) +
        opts('mode', 'Preview mode', a.skeleton ? [['pose', 'Blend skeleton poses'], ['crossfade', 'Crossfade pixels']]
          : [['crossfade', 'Crossfade pixels']]) +
        '<div id="transitionResult" aria-live="polite"></div>', 'Preview', async ({ from, to, mode }) => {
          const { result } = await api('timeline.preview_transition', { assetId: a.id, from: from - 1, to: to - 1, mode })
          $('#transitionResult').innerHTML = `<img class="preview" style="width:100%;image-rendering:pixelated" alt="${esc(t('Transition samples'))}" src="data:image/png;base64,${result.data}">` +
            info('This preview does not add or change frames.') +
            (result.snappedTargets.length ? info(t('Targets that switch at the midpoint') + ': ' + result.snappedTargets.join(', ')) : '')
          return false
        }, true)
    }
    case 'auditAnimation': {
      const tags = [...new Set(a.frames.map(({tag}) => tag).filter(Boolean))]
      const clipLength = (asset, tag) => asset ? clipOrder(asset, tag).length : 0
      const bones = [...(a.skeleton?.bones ?? [])].sort((first, second) =>
        Number(/foot|ankle/i.test(second.id)) - Number(/foot|ankle/i.test(first.id)))
      const vx = (key, label) => field(key, label, 0, 'number', 'min="-4096" max="4096" step="any" required')
      const contactPanel = bones.length ? tick('measureFoot', 'Measure planted-foot drift', false) +
        '<fieldset id="footAuditFields" hidden disabled>' +
        opts('boneId', 'Planted bone', bones.map(({ id }) => id), bones[0].id) +
        split(num('stanceStart', 'First planted position', 1), num('stanceEnd', 'Last planted position', 2)) +
        split(vx('vx', 'World speed X · px/s'), vx('vy', 'World speed Y · px/s')) +
        opts('axis', 'Drift axis', [['xy', 'X and Y'], ['x', 'X only'], ['y', 'Y only']], 'xy') +
        info('Use inclusive positions in clip playback order, starting at 1, and signed world speed in sprite pixels per second. Leave both speeds at 0 for a stationary stance.') +
        info('This measures one bone in the selected view only, with a 0.5 px tolerance. With all directions on, the other views still get the visual checks.') +
        tick('measureSole','Check visible boot sole too',false)+
        '<fieldset id="soleAuditFields" hidden disabled>'+opts('soleLayer','Declared boot layer',[], '')+
        field('soleTolerance','Visible sole tolerance · px',1,'number','min="0" max="64" step="0.1" required')+
        info('Measures the lowest visible pixel row of the declared boot layer. Hidden or clipped soles are not comparable; physical contact is not inferred.')+'</fieldset>'+
        '</fieldset>' : ''
      const viewsFor = linked => linked
        ? Object.values(a.directionSet.members).map(id => p.assets.find(x => x.id === id)) : [a]
      const commonLayerNames = linked => [...new Set(a.layers.map(x => x.name))]
        .filter(name => viewsFor(linked).every(view => view?.layers.filter(x => x.name === name).length === 1))
      const localNames = commonLayerNames(false)
      const anatomyPanel = localNames.length ? tick('measureAnatomy', 'Review part visibility', false) +
        '<fieldset id="anatomyAuditFields" hidden disabled>' +
        opts('anatomyLayer1', 'First part layer', localNames, l?.name) +
        opts('anatomyLayer2', 'Second part layer', [['', 'No second layer'], ...localNames], '') +
        opts('anatomyMin', 'Minimum visible layers', ['1', '2'], '1') +
        info('Use the selected clip and views. Choose a lower minimum for natural overlap; this is a review, not anatomical approval.') +
        '</fieldset>' : ''
      let request = 0
      dialog('Animation quality audit', 'scan-line',
        clipOpts('tag', 'Animation clip', tags, a.frames[s.frame]?.tag) +
        (linkedDirectionSet(a) ? tick('linkedSet', 'Apply to all directions', true) : '') +
        tick('jitter', 'Look for single-frame shifts', true) + contactPanel + anatomyPanel +
        '<section id="animationAuditResult" aria-live="polite"></section>',
        'Check', async ({ tag, linkedSet, jitter, measureFoot, boneId, stanceStart, stanceEnd, vx, vy, axis, measureSole,soleLayer,soleTolerance,
          measureAnatomy, anatomyLayer1, anatomyLayer2, anatomyMin }) => {
          const ticket = ++request
          const args = { assetId: a.id, tags: [tag], linkedSet: Boolean(linkedSet) }
          if (measureFoot) {
            if (!bones.some(b => b.id === boneId) || !Number.isInteger(stanceStart) ||
              !Number.isInteger(stanceEnd) || stanceStart < 1 || stanceEnd > clipLength(a, tag) || stanceStart >= stanceEnd)
              throw Error(t('Choose two or more planted positions within this clip.'))
            if(measureSole&&(!a.skeleton.bindings.some(b=>b.layerId===soleLayer&&b.boneId===boneId)||!Number.isFinite(soleTolerance)||soleTolerance<0||soleTolerance>64))
              throw Error(t('Choose a boot layer bound to this bone and a valid tolerance.'))
            args.contacts = [{ tag, boneId, start: stanceStart - 1, end: stanceEnd - 1, velocity: [vx, vy], axis,
              ...(measureSole?{sole:{layerId:soleLayer,tolerance:soleTolerance}}:{}) }]
          }
          if (jitter) args.jitter = {}
          if (measureAnatomy) {
            const layerNames = [anatomyLayer1, anatomyLayer2].filter(Boolean), minimum = Number(anatomyMin)
            const available = commonLayerNames(Boolean(linkedSet))
            if (!layerNames.length || new Set(layerNames).size !== layerNames.length || !layerNames.every(name => available.includes(name)) ||
              !Number.isInteger(minimum) || minimum < 1 || minimum > layerNames.length)
              throw Error(t('Choose distinct layers common to the selected views and a valid minimum.'))
            args.anatomy = { parts: [{ name: 'Selected artwork', layerNames, tags: [tag], minVisibleLayers: minimum }] }
          }
          const all = viewsFor(Boolean(linkedSet))
          const length = Math.min(...all.map((x) => clipLength(x, tag)))
          if (length > 0) args.preview = { tag, positions: Array.from({ length: Math.min(length, 6) }, (_, i) =>
            Math.round(i * (length - 1) / Math.max(1, Math.min(length, 6) - 1))) }
          const output = $('#animationAuditResult')
          const { result } = await api('quality.audit_animation', args)
          if (request !== ticket || !output?.isConnected) return false
          const q = result.validation, preview = result.data
            ? `<img class="preview" style="width:100%;image-rendering:pixelated" alt="${esc(t('Animation audit samples'))}" src="data:image/png;base64,${result.data}">` : ''
          const shifts = q.jitter?.candidates ?? []
          const shiftReview = shifts.length ? info('Possible frame shifts (review only)') + '<ul>' +
            shifts.slice(0, 40).map(({ direction, tag, index, offset, before, after }) =>
              '<li>' + esc([direction, tag, t('Frame') + ' ' + (index + 1),
                '(' + offset.map((value) => value > 0 ? '+' + value : value).join(', ') + ') px',
                t('Compare frames') + ' ' + (before.index + 1) + ' / ' + (after.index + 1)].filter(Boolean).join(' · ')) +
              '</li>').join('') + '</ul>' + info('Only exact whole-sprite shifts are reported. Intentional motion can match.') +
            (shifts.length > 40 ? info(String(shifts.length) + ' ' + t('candidates in total')) : '') : ''
          const format = (n) => new Intl.NumberFormat(document.documentElement.lang || undefined, { maximumFractionDigits: 3 }).format(n)
          const contactReview = q.contacts?.length ? q.contacts.map((m) => info(t(
            'Planted-foot drift: {drift} px / {tolerance} px at position {position} ({view}, {bone}, {axis}).',
            { drift: format(m.drift), tolerance: format(m.tolerance), position: m.position + 1, view: t(m.direction),
              bone: m.boneId, axis: m.axis.toUpperCase() },
          ))+(m.sole?'<section data-sole-review>'+
            (m.sole.status==='measured'?info(t('Visible sole drift: {drift} px / {tolerance} px at position {position}.',{drift:format(m.sole.drift),tolerance:format(m.sole.tolerance),position:m.sole.worstPosition+1})):
              info(t('Visible sole not comparable: {unknown} positions have no reliable measurement.',{unknown:m.sole.unknownPositions})))+
            '<details><summary>'+esc(t('Measured sole positions'))+'</summary><ul>'+
            m.sole.records.map(r=>'<li>'+esc(t('Playback position {position}',{position:r.position+1})+': '+(r.state==='measured'?r.native.map(format).join(', ')+' px · '+r.world.map(format).join(', ')+' px':t(r.reason)))+'</li>').join('')+'</ul></details></section>':'')).join('') : info('Planted-foot drift not checked.')
          const visibilityStates = { visible: 'visible', hidden: 'hidden', 'partly-occluded': 'partly occluded',
            occluded: 'fully occluded', 'empty-source': 'empty source', 'placed-empty': 'empty placed layer' }
          const directions = { down: 'Front (down)', up: 'Back (up)', left: 'Left', right: 'Right' }
          const anatomyIssueNames = { 'part-visibility-below-expectation': 'Part visibility below minimum',
            'anatomy-not-comparable': 'Visibility not comparable', 'part-color-reversal-candidate': 'Possible color reversal',
            'small-fragment-candidate': 'Possible small disconnected fragment', 'sole-drift':'Visible sole drift above tolerance','sole-contact-not-comparable':'Visible sole not comparable' }
          const visibilityReview = q.anatomy ? '<section id="anatomyAuditReview">' + info('Part visibility (review only)') +
            q.anatomy.parts.map(part => info(part.layerNames.join(' / ')) + '<p><strong>' + esc(t(
              'Below minimum: {below}/{checked} positions; not comparable: {unavailable}.',
              { below: part.belowThreshold, checked: part.framesChecked, unavailable: part.framesNotComparable }
            )) + '</strong></p>' + (part.framesChecked ? info(t('Minimum observed: {layers} visible layers, {pixels} visible pixels.',
              { layers: part.minObservedVisibleLayers, pixels: part.minObservedVisiblePixels })) : '') +
            (part.examples.length ? '<ul>' + part.examples.map(f => '<li>' + esc(
              t(directions[f.direction] ?? f.direction) + ' · ' + animationLabel(f.tag) + ' · ' +
              t('Playback position {position}', { position: f.position + 1 }) + ': ' +
              f.layers.map(part => part.layerName + ': ' + t(visibilityStates[part.state] ?? part.state) + ' (' + part.visiblePixels + '/' + part.placedPixels + ' px)').join('; ')
            ) + '</li>').join('') + '</ul>' : '') +
            (part.omittedExamples ? info(t('More positions below minimum: {count}', { count: part.omittedExamples })) : '')).join('') +
            info('Visibility counts do not infer anatomy, direction or the artistic quality of a pose.') + '</section>' : ''
          output.innerHTML = preview + info(t(q.status) + ' · ' + t(q.visual)) + contactReview + visibilityReview +
            (q.issues.length ? '<ul>' + q.issues.slice(0, 40).map((issue) =>
              '<li>' + esc([issue.direction, issue.tag, issue.index !== undefined ? t('Frame') + ' ' + (issue.index + 1) : null,
                t(anatomyIssueNames[issue.code] ?? issue.code)].filter(Boolean).join(' · ')) + '</li>').join('') + '</ul>' : info('No issue detected by these checks.')) +
            (q.issues.length > 40 ? info(String(q.issues.length) + ' ' + t('issues in total')) : '') + shiftReview
          return false
        }, true)
      const form = $('dialog form')
      const reset = () => {
        request++
        if (form.isConnected) { $('#animationAuditResult').replaceChildren(); $('#err').textContent = '' }
      }
      const updateContact = () => {
        if (!bones.length) return
        const { tag, measureFoot, stanceStart, stanceEnd } = form.elements
        const max = clipLength(a, tag.value)
        measureFoot.disabled = max < 2
        if (max < 2) measureFoot.checked = false
        const fields = $('#footAuditFields')
        fields.hidden = fields.disabled = !measureFoot.checked
        stanceStart.max = stanceEnd.max = max
        if (+stanceEnd.value > max || +stanceStart.value >= +stanceEnd.value) {
          stanceStart.value = 1
          stanceEnd.value = Math.min(2, max)
        }
        const {boneId,measureSole,soleLayer}=form.elements
        const bound=new Set(a.skeleton.bindings.filter(b=>b.boneId===boneId.value).map(b=>b.layerId))
        const available=a.layers.filter(l=>bound.has(l.id)&&!l.vector),prior=soleLayer.value
        soleLayer.innerHTML=available.map(l=>'<option value="'+esc(l.id)+'">'+esc(l.name)+'</option>').join('')
        if(available.some(l=>l.id===prior))soleLayer.value=prior
        measureSole.disabled=!measureFoot.checked||!available.length
        if(measureSole.disabled)measureSole.checked=false
        const soleFields=$('#soleAuditFields');soleFields.hidden=soleFields.disabled=!measureSole.checked
      }
      const updateAnatomy = () => {
        if (!localNames.length) return
        const { linkedSet, measureAnatomy, anatomyLayer1, anatomyLayer2, anatomyMin } = form.elements
        const names = commonLayerNames(Boolean(linkedSet?.checked))
        measureAnatomy.disabled = !names.length
        if (!names.length) measureAnatomy.checked = false
        const first = names.includes(anatomyLayer1.value) ? anatomyLayer1.value : names[0] ?? ''
        anatomyLayer1.innerHTML = names.map(name => '<option value="' + esc(name) + '">' + esc(name) + '</option>').join('')
        anatomyLayer1.value = first
        const second = names.includes(anatomyLayer2.value) && anatomyLayer2.value !== first ? anatomyLayer2.value : ''
        anatomyLayer2.innerHTML = '<option value="">' + esc(t('No second layer')) + '</option>' +
          names.filter(name => name !== first).map(name => '<option value="' + esc(name) + '">' + esc(name) + '</option>').join('')
        anatomyLayer2.value = second
        anatomyMin.querySelector('[value="2"]').disabled = !second
        if (!second) anatomyMin.value = '1'
        const fields = $('#anatomyAuditFields')
        fields.hidden = fields.disabled = !measureAnatomy.checked
      }
      form.addEventListener('input', reset)
      form.addEventListener('change', ({ target }) => {
        if (['tag','measureFoot','boneId','measureSole'].includes(target.name)) updateContact()
        if (['linkedSet', 'measureAnatomy', 'anatomyLayer1', 'anatomyLayer2'].includes(target.name)) updateAnatomy()
      })
      updateContact()
      updateAnatomy()
      return
    }
    case 'boneLimits': {
      const bones = a.skeleton.bones, selected = preferredBone(a, l)
      const degree = (key, title, value) => field(key, title, value, 'number', 'min="-360" max="360" step="any" required')
      dialog('Bone rotation limits', 'bone',
        opts('boneId', 'Bone', bones.map(({ id }) => [id, id]), selected) +
        split(degree('min', 'Minimum degrees', -45), degree('max', 'Maximum degrees', 45)) +
        tick('disable', 'Remove limits', false), 'Save',
        async ({ boneId, min, max, disable }) => {
          if (!disable && min > max) throw new Error(t('Minimum rotation cannot exceed maximum rotation'))
          await apply('skeleton.rotation_limits', { boneId, limits: disable ? null : { min, max } })
          rememberRigBone(a, boneId)
        })
      const form = $('dialog form'), syncDisabled = () => {
        form.elements.min.disabled = form.elements.max.disabled = form.elements.disable.checked
      }, fillLimits = () => {
        const limits = bones.find(b => b.id === form.elements.boneId.value).rotationLimits
        form.elements.min.value = limits?.min ?? -45
        form.elements.max.value = limits?.max ?? 45
        form.elements.disable.checked = !limits
        syncDisabled()
      }
      form.elements.disable.onchange = syncDisabled
      form.elements.boneId.onchange = fillLimits
      fillLimits()
      return
    }
    case 'lockContact':
    case 'lockFoot': {
      const chains = a.skeleton.chains.filter(({ id }) => key==='lockFoot'?id.endsWith('foot'):!id.endsWith('foot'))
      if(!chains.length)return
      return dialog(key==='lockFoot'?'Lock a planted foot':'Lock IK contact', 'crosshair',
        opts('chainId', 'IK chain', chains.map(({ id }) => [id, id])) +
        split(num('start', 'First frame', s.frame + 1, 1, a.frames.length), num('end', 'Last frame', s.frame + 1, 1, a.frames.length)) +
        split(num('vx', 'World speed X · px/s', 0, -4096, 4096), num('vy', 'World speed Y · px/s', 0, -4096, 4096)) +
        info('Uses the first frame as the contact point. An unreachable edit does not save.'),
        'Apply', ({ chainId, start, end, vx, vy }) =>
          apply('skeleton.lock_contact', { chainId, start: start - 1, end: end - 1, velocity: [vx, vy] }))
    }
    case 'poseLibrary': {
      const index = s.frame
      const { result: { poses } } = await api('skeleton.list_poses', { assetId: a.id })
      const names = poses.map((pose) => pose.name)
      dialog('Pose library', 'library',
        opts('operation', 'Operation', [['save', 'Save current pose'],
          ...(names.length ? [['apply', 'Apply saved pose'], ['delete', 'Delete saved pose']] : [])], 'save') +
        '<fieldset data-pose-op="save">' + field('name', 'Pose name', '', 'text', 'required maxlength="64"') +
          tick('replace', 'Replace pose with the same name', false) + '</fieldset>' +
        (names.length ? '<fieldset data-pose-op="saved" hidden disabled>' +
          opts('saved', 'Saved pose', names.map((name) => [name, name]), names[0]) + '</fieldset>' +
          '<fieldset data-pose-op="apply" hidden disabled>' +
          num('through', 'Through frame', index + 1, index + 1, a.frames.length) +
          opts('mode', 'Pose application', ['replace', 'merge'], 'replace') +
          opts('mirror', 'Mirror pose', ['no', 'auto', 'yes'], 'no') + '</fieldset>' : ''),
        'Update pose library', (f) => f.operation === 'save' ? apply('skeleton.save_pose', { name: f.name, index, replace: f.replace })
          : f.operation === 'delete' ? apply('skeleton.delete_pose', { name: f.saved })
          : apply('skeleton.apply_pose', { name: f.saved, index, through: f.through - 1, mode: f.mode, mirror: f.mirror }))
      const form = $('dialog form')
      form.elements.operation.onchange = () => {
        const operation = form.elements.operation.value
        for (const node of form.querySelectorAll('[data-pose-op]')) {
          const kind = node.dataset.poseOp
          node.disabled = node.hidden = kind === 'saved' ? operation === 'save' : kind !== operation
        }
      }
      return
    }
    case 'addBone': {
      const bones = a.skeleton?.bones ?? [], selected = preferredBone(a, l)
      const root = (a.anchor ?? [.5, 1]).map((v, i) => Math.round(v * [a.width, a.height][i]))
      const [x, y] = bones.length ? childOffset(a, selected) : root
      dialog(
        'Add bone', 'bone',
        info('Root coordinates are canvas pixels. Child offsets are relative to the parent bone.') +
        field('boneId', 'Bone ID', bones.length ? 'new-bone' : 'root', 'text', 'required maxlength="64" pattern="[a-zA-Z0-9_-]+"') +
          (bones.length ? opts('parentId', 'Parent bone', bones.map(({ id }) => [id, id]), selected) : '') +
          split(num('x', 'Offset X', x, -4096, 4096), num('y', 'Offset Y', y, -4096, 4096)) +
          (bones.length ? '<p id="rigParentPosition" class="muted"></p>' : ''),
        'Add bone',
        async ({ x, y, ...values }) => {
          await apply('skeleton.add_bone', { ...values, offset: [x, y] })
          rememberRigBone(a, values.boneId)
        },
      )
      const form = $('dialog form')
      if (bones.length) {
        const showParent = (reset = false) => {
          const p = form.elements.parentId.value, [px, py] = restPoint(a, p)
          $('#rigParentPosition').textContent = t('Parent rest position: {x}, {y} px', { x: px, y: py })
          if (reset) [form.elements.x.value, form.elements.y.value] = childOffset(a, p)
        }
        form.elements.parentId.onchange = () => showParent(true)
        showParent()
      }
      return
    }
    case 'boneRest': {
      const bones = a.skeleton.bones
      dialog(
        'Edit rest offset', 'bone',
        opts('boneId', 'Bone', bones.map(({ id }) => [id, id]), preferredBone(a, l)) +
          split(num('x', 'Offset X', 0, -4096, 4096), num('y', 'Offset Y', 0, -4096, 4096)) + '<p id="rigRestPosition" class="muted"></p>',
        'Save',
        async ({ boneId, x, y }) => { await apply('skeleton.rest_pose', { boneId, offset: [x, y] }); rememberRigBone(a, boneId) },
      )
      const form = $('dialog form')
      const showRest = () => {
        const [x, y] = bones.find(({ id }) => id === form.elements.boneId.value).offset
        form.elements.x.value = Math.round(x)
        form.elements.y.value = Math.round(y)
        const [px, py] = restPoint(a, form.elements.boneId.value)
        $('#rigRestPosition').textContent = t('Bone rest position: {x}, {y} px', { x: px, y: py })
      }
      form.elements.boneId.onchange = showRest
      showRest()
      return
    }
    case 'layerMesh':
      return openMeshPanel({ asset: a, layer: l, frame: s.frame, t,
        run: async (args) => (await api('skeleton.preview_layer_mesh', args)).result,
        save: (mesh) => apply('skeleton.layer_mesh', { layerId: l.id, mesh }),
      })
    case 'bindBone': {
      if (!l) return
      const current = a.skeleton.bindings.find(({ layerId }) => layerId === l.id)
      const selected = current?.boneId ?? preferredBone(a, l)
      const [x, y] = current?.pivot ?? restPoint(a, selected)
      dialog(
        'Bind layer to bone', 'link',
        info(l.name) + info('Pivot is a source-canvas point. Selecting a different bone suggests its rest position.') +
          opts('boneId', 'Bone', [['', 'Unbound'], ...a.skeleton.bones.map(({ id }) => [id, id])], selected) +
          split(num('x', 'Pivot X', Math.round(x), -4096, 4096), num('y', 'Pivot Y', Math.round(y), -4096, 4096)),
        'Save',
        async ({ boneId, x, y }) => {
          await apply('skeleton.bind_layer', { layerId: l.id, ...(boneId ? { boneId, pivot: [x, y] } : {}) })
          if (boneId) rememberRigBone(a, boneId)
        },
      )
      const form = $('dialog form')
      form.elements.boneId.onchange = () => {
        const boneId = form.elements.boneId.value
        if (!boneId) return
        const [px, py] = current?.boneId === boneId ? current.pivot : restPoint(a, boneId)
        form.elements.x.value = Math.round(px)
        form.elements.y.value = Math.round(py)
      }
      return
    }
    case 'addIkChain': {
      const triples = validIkTriples(a.skeleton)
      if (!triples.length) return
      const selected = preferredBone(a, l)
      const chosen = triples.find(triple => triple.includes(selected)) ?? triples[0]
      return dialog(
        'Add IK chain', 'crosshair',
        info('Choose three consecutive bones with nonzero segments. Already driven IK joints are excluded.') +
        field('chainId', 'IK chain', 'new-chain', 'text', 'required maxlength="64" pattern="[a-zA-Z0-9_-]+"') +
        opts('chain', 'Consecutive bones', triples.map(ids => [ids.join('|'), ids.join(' → ')]), chosen.join('|')) +
        opts('bend', 'Bend direction', [['1', 'Positive'], ['-1', 'Negative']], '1'),
        'Add IK chain',
        ({ bend, chainId, chain }) => {
          const [upperId, lowerId, endId] = chain.split('|')
          return apply('skeleton.add_chain', { chainId, upperId, lowerId, endId, bend: Number(bend) })
        },
      )
    }
    case 'renameBone':
    case 'renameChain': {
      if (!a.skeleton || a.generator || a.approved) return
      const isBone = key === 'renameBone', kind = isBone ? 'boneId' : 'chainId', next = isBone ? 'newBoneId' : 'newChainId'
      const entries = isBone ? a.skeleton.bones : a.skeleton.chains
      if (!entries.length) return
      const linked = linkedDirectionSet(a), selected = isBone ? preferredBone(a, l) : entries[0].id
      dialog(isBone ? 'Rename bone' : 'Rename IK chain', 'pencil',
        opts(kind, isBone ? 'Bone' : 'IK chain', entries.map(({ id }) => [id, id]), selected) +
        field(next, isBone ? 'New bone ID' : 'New IK chain ID', selected, 'text', 'required maxlength="64" pattern="[a-zA-Z0-9_-]+"') +
        info('Renames the ID and all references without changing geometry or artwork.') +
        (linked ? info('This character is linked. Renaming requires all views to change together.') + tick('linkedSet', 'Rename all linked directions together', false) : ''),
        'Save', async values => {
          if (linked && !values.linkedSet) throw new Error(t('Rename the complete linked direction set explicitly'))
          await apply(isBone ? 'skeleton.rename_bone' : 'skeleton.rename_chain', values)
          if (isBone) rememberRigBone(a, values[next])
        })
      const form = $('dialog form')
      form.elements[kind].onchange = () => { form.elements[next].value = form.elements[kind].value }
      return
    }
    case 'reuseSkeleton': {
      const templates=p.assets.filter(candidate=>candidate.skeleton&&candidate.id!==a.id&&candidate.width===a.width&&candidate.height===a.height)
      if(templates.length)return reuseRigDialog(a,templates,apply)
      return
    }
    case 'bonePose': {
      const index = s.frame
      const bind = (name, label) => field(name, label, 0, 'number', 'min="-360" max="360" step="any" required')
      dialog(
        'Edit bone pose', 'bone',
        opts('boneId', 'Bone', a.skeleton.bones.map(({ id }) => [id, id]), preferredBone(a, l)) +
          split(bind('x', 'Offset X'), bind('y', 'Offset Y'), bind('degrees', 'Angle · degrees')),
        'Save', (pose) => apply('skeleton.pose', { index, ...pose }),
      )
      const form = $('dialog form')
      const fillPose = () => {
        const pose = a.frames[index].bonePose?.[form.elements.boneId.value]
        for (const key of ['x', 'y', 'degrees']) form.elements[key].value = pose?.[key] ?? 0
      }
      form.elements.boneId.onchange = fillPose
      fillPose()
      return
    }
    case 'ikTarget': {
      if (!a.skeleton?.chains.length) return
      const index = s.frame
      dialog(
        'Edit IK target', 'crosshair',
        opts('chainId', 'IK chain', a.skeleton.chains.map(({ id }) => [id, id]),s.rigChain?.assetId===a.id&&a.skeleton.chains.some(c=>c.id===s.rigChain.chainId)?s.rigChain.chainId:a.skeleton.chains[0].id) +
          opts('space', 'Target space', [['canvas', 'Canvas point'], ['bone', 'Follow bone']], 'canvas') +
          '<div id="targetBoneSettings">' +
          opts('boneId', 'Target bone', a.skeleton.bones.map(({ id }) => [id, id])) +
          tick('align', 'Match target bone angle', false) + '</div>' +
          split(
            field('x', 'Target X', 0, 'number', 'step="any" required'),
            field('y', 'Target Y', 0, 'number', 'step="any" required'),
          ) +
          tick('enabled', 'Pin to target', true),
        'Save', ({ chainId, x, y, enabled, space, boneId, align }) => {
          const target = space === 'bone' ? { boneId, offset: [x, y], align } : [x, y]
          return apply('skeleton.target', { index, chainId, ...(enabled ? { target } : {}) })
        },
      )
      const form = $('dialog form')
      const showBoneSettings = () => { $('#targetBoneSettings').hidden = form.elements.space.value !== 'bone' }
      const fillTarget = () => {
        const target = a.frames[index].ikTargets?.[form.elements.chainId.value]
        const reference = target && !Array.isArray(target) ? target : null
        const [x, y] = reference?.offset ?? target ?? [Math.round(a.width / 2), Math.round(a.height / 2)]
        form.elements.space.value = reference ? 'bone' : 'canvas'
        form.elements.boneId.value = reference?.boneId ?? a.skeleton.bones[0].id
        form.elements.align.checked = reference?.align ?? false
        form.elements.x.value = x
        form.elements.y.value = y
        form.elements.enabled.checked = !!target
        showBoneSettings()
      }
      form.elements.chainId.onchange = fillTarget
      form.elements.space.onchange = showBoneSettings
      fillTarget()
      return
    }
    case 'attachLayer': {
      if (!l || a.layers.length < 2) return
      const attachment = l.attachment
      const middle = [Math.floor(a.width / 2), Math.floor(a.height / 2)]
      const [sx, sy] = attachment?.socket ?? middle
      const [gx, gy] = attachment?.grip ?? middle
      const parents = a.layers.filter((part) => part.id !== l.id).map(({ id, name }) => [id, name])
      return dialog(
        'Attach layer',
        'link',
        info(l.name) +
          opts('parentId', 'Parent layer', parents, attachment?.parentId) +
          split(num('sx', 'Socket X', sx, 0, a.width - 1), num('sy', 'Socket Y', sy, 0, a.height - 1)) +
          split(num('gx', 'Grip X', gx, 0, a.width - 1), num('gy', 'Grip Y', gy, 0, a.height - 1)) +
          info('The grip is on the selected layer. The socket is on the parent layer. Frame offsets can fine-tune the grip placement.'),
        'Save',
        ({ parentId, sx, sy, gx, gy }) =>
          apply('layer.attach', { layerId: l.id, parentId, socket: [sx, sy], grip: [gx, gy] }),
      )
    }
    case 'detachLayer':
      return l?.attachment && apply('layer.detach', { layerId: l.id })
    case 'frameLayerOrder': {
      if (!l || a.layers.length < 2) return
      const index = s.frame
      const arm = a.layers.find((part) => part.id === l.attachment?.parentId)
      return dialog(
        'Frame layer order',
        'layers',
        info(l.name + ' · ' + t('Frame') + ' ' + (index + 1)) +
          opts('referenceId', 'Reference layer', a.layers.filter((part) => part !== l).map(({ id, name }) => [id, name]), arm?.id) +
          opts('position', 'Draw selected layer', [
            ['behind', 'Behind reference'],
            ['front', 'In front of reference'],
            ['reset', 'Restore default stack for this frame'],
          ]) +
          info('This change applies only to the current frame.'),
        'Save',
        (args) => apply('timeline.layer_order', { layerId: l.id, index, ...args }),
      )
    }
    case 'bindJoint': {
      const choices = a.layers
        .map(
          (part) =>
            '<label class="toggle"><input type="checkbox" name="jointPart" value="' +
            esc(part.id) +
            '" ' +
            (part.id === s.layer ? 'checked' : '') +
            '>' +
            esc(part.name) +
            '</label>',
        )
        .join('')
      return dialog(
        'Bind layers to joint',
        'link',
        info('Choose the arm, hand and weapon. They will rotate together around the same pivot.') +
          field('name', 'Joint name', 'Weapon arm') +
          '<div class="layerlist">' +
          choices +
          '</div>' +
          split(
            num('pivotX', 'Pivot X', Math.floor(a.width / 2), 0, a.width - 1),
            num('pivotY', 'Pivot Y', Math.floor(a.height / 2), 0, a.height - 1),
          ),
        'Bind layers',
        (f) =>
          apply('rig.bind', {
            name: f.name,
            layerIds: [...document.querySelectorAll('dialog input[name=jointPart]:checked')].map(
              (el) => el.value,
            ),
            pivot: [f.pivotX, f.pivotY],
          }),
      )
    }
    case 'poseJoint':
      return dialog(
        'Pose joint',
        'move',
        opts(
          'rigId',
          'Joint',
          a.rigs.map((r) => [r.id, r.name]),
        ) +
          split(
            num('start', 'First frame', s.frame + 1, 1, a.frames.length),
            num('end', 'Last frame', s.frame + 1, 1, a.frames.length),
          ) +
          split(
            num('startAngle', 'Start angle °', 0, -360, 360),
            num('endAngle', 'End angle °', 30, -360, 360),
            opts('ease', 'Interpolation', ['linear', 'smooth']),
          ),
        'Apply pose',
        (f) => apply('rig.pose', { ...f, start: f.start - 1, end: f.end - 1 }),
      )
    case 'unbindJoint':
      return dialog(
        'Remove joint',
        'unlink',
        opts(
          'rigId',
          'Joint',
          a.rigs.map((r) => [r.id, r.name]),
        ) + info('Removing a joint resets its rotation in every frame.'),
        'Remove joint',
        (f) => apply('rig.unbind', f),
      )
    case 'rotateGroup': {
      const options = a.layers
        .map(
          (part) =>
            '<label class="toggle"><input type="checkbox" name="part" value="' +
            esc(part.id) +
            '" ' +
            (part.id === s.layer ? 'checked' : '') +
            '>' +
            esc(part.name) +
            '</label>',
        )
        .join('')
      return dialog(
        'Rotate layers together',
        'rotate-cw',
        info(
          'Choose the arm and equipment to rotate together around one pivot. This writes pixels into the selected frames.',
        ) +
          '<div class="layerlist">' +
          options +
          '</div>' +
          split(
            num('pivotX', 'Pivot X', Math.floor(a.width / 2), 0, a.width - 1),
            num('pivotY', 'Pivot Y', Math.floor(a.height / 2), 0, a.height - 1),
          ) +
          split(
            num('sourceFrame', 'Source frame', s.frame + 1, 1, a.frames.length),
            num('start', 'First frame', s.frame + 1, 1, a.frames.length),
            num('end', 'Last frame', a.frames.length, 1, a.frames.length),
          ) +
          split(
            num('startAngle', 'Start angle °', 0, -360, 360),
            num('endAngle', 'End angle °', 45, -360, 360),
            opts('ease', 'Interpolation', ['linear', 'smooth']),
          ) +
          info(
            'Pixels beyond the canvas are clipped. Duplicate the asset first if you need to keep the original frames.',
          ),
        'Rotate frames',
        (f) =>
          apply('timeline.rotate_group', {
            layerIds: [...document.querySelectorAll('dialog input[name=part]:checked')].map((el) => el.value),
            sourceFrame: f.sourceFrame - 1,
            start: f.start - 1,
            end: f.end - 1,
            pivot: [f.pivotX, f.pivotY],
            startAngle: f.startAngle,
            endAngle: f.endAngle,
            ease: f.ease,
          }),
      )
    }
    case 'range':
      return dialog(
        'Frame range',
        'between-horizontal-start',
        split(
          num('start', 'First frame', 1, 1, a.frames.length),
          num('end', 'Last frame', a.frames.length, 1, a.frames.length),
        ) +
          field('tag', 'Animation tag', a.frames[s.frame].tag) +
          num(
            'fps',
            'Frames per second',
            Math.max(1, Math.min(100, Math.round(1000 / a.frames[s.frame].duration))),
            1,
            100,
          ) +
          tick('reverse', 'Reverse the selected frames', false),
        'Update frames',
        (f) => apply('timeline.range', { ...f, start: f.start - 1, end: f.end - 1 }),
      )
    case 'insertFrame':
      return apply('timeline.frame', { index: s.frame, action: 'insert' })
    case 'linkCel':
      return dialog('Link cel pixels to a frame', 'link',
        num('from', 'Source frame', s.frame, 1, a.frames.length) +
        info('Linked frames share pixels but keep their own motion keys.'), 'Link pixels',
        ({ from }) => apply('timeline.cel', { layerId: s.layer, index: s.frame, op: 'link', from: from - 1 }))
    case 'compareCel':
      return compareCelDialog(a, l, s.frame)
    case 'copyCel':
    case 'clearCel':
    case 'resetAllCel':
    case 'unlinkCel':
    case 'resetCel':
      return apply('timeline.cel', {
        layerId: s.layer,
        index: s.frame,
        op: { copyCel: 'copy', clearCel: 'clear', resetCel: 'reset', resetAllCel: 'reset-all', unlinkCel: 'unlink' }[key],
        from: Math.max(0, s.frame - 1),
      })
    case 'keyframe': {
      const cur = a.frames[s.frame].overrides[l.id] || {}
      return dialog(
        'Layer keyframe',
        'diamond',
        info(l.name + ' · frame ' + (s.frame + 1)) +
          split(
            num('x', 'Offset X', cur.x || 0, -4096, 4096),
            num('y', 'Offset Y', cur.y || 0, -4096, 4096),
            num('opacity', 'Opacity %', Math.round((cur.opacity ?? 1) * 100), 0, 100),
          ) +
          split(
            num('to', 'Target frame', s.frame + 1, s.frame + 1, a.frames.length),
            opts('ease', 'Interpolation', ['linear', 'smooth']),
          ) +
          info(
            'Choose a later target to interpolate from the current position. The other tracks remain fixed.',
          ),
        'Set keyframe',
        (f) =>
          apply('timeline.keyframe', {
            ...f,
            index: s.frame,
            layerId: s.layer,
            to: f.to - 1,
            opacity: f.opacity / 100,
          }),
      )
    }
    case 'clipSettings': {
      const tag = a.frames[s.frame].tag
      if (!tag) return
      const clip = clipSettings(a, tag)
      const timelineOrder = clipFrameIndices(a, tag).map((index) => index + 1).join(', ')
      return dialog(
        'Clip settings',
        'list-video',
        info(animationLabel(tag)) +
          split(
            opts('direction', 'Facing', [['none', 'Unspecified'], ...Object.entries(directionLabels)], clip?.direction ?? 'none'),
            opts('playback', 'Playback', [['loop', 'Loop'], ['once', 'One-shot']], clip?.loop === false ? 'once' : 'loop'),
          ) +
          field('order', 'Frame order', clip?.order?.map((index) => index + 1).join(', ') ?? '', 'text',
            `placeholder="${esc(timelineOrder)}" maxlength="1440"`) +
          info('Enter timeline frame numbers separated by commas. Include every frame of this clip. Repeat numbers to reuse frames, or leave blank to follow the timeline.'),
        'Save',
        ({ direction, playback, order }) => {
          const sequence = order.trim()
          if (sequence && !/^\d+(?:\s*,\s*\d+)*$/.test(sequence))
            throw Error(t('Use comma-separated frame numbers'))
          return apply('timeline.clip', {
            tag,
            direction,
            loop: playback === 'loop',
            ...(sequence ? { order: sequence.split(',').map((number) => Number(number) - 1) } : {}),
          })
        },
      )
    }
    case 'time': {
      let f = a.frames[s.frame]
      return dialog(
        'Frame settings',
        'timer',
        num('duration', 'Duration · milliseconds', f.duration, 10, 60000) +
          field('tag', 'Tag', f.tag) +
          field('event', 'Event', f.event),
        'Save',
        (args) => apply('timeline.frame', { action: 'update', index: s.frame, ...args }),
      )
    }
    case 'importMenu':
      return menu(el, [
        ['import', 'image', 'Import PNG'],
        ['importEditableAsset', 'package-open', 'Import editable asset ZIP'],
        ['importEditableKit', 'package-open', 'Import editable kit ZIP'],
        ['referenceImport', 'image', 'Prepare reference image'],
        ['referenceStudio', 'scan', 'Reference Studio'],
        ['importDirectionSet', 'package-open', 'Import directional animation ZIP'],
        ['importReusableAsset', 'package-open', 'Import reusable asset ZIP'],
        ['importReusablePack', 'package', 'Import reusable asset pack ZIP'],
      ])
    case 'kitEdit':
      return openKitEdit({ dialog, esc, api, change, action, download, project: p, s })
    case 'materialExamples': {
      if (!supportsMaterialFinish(a,l)||a.approved) return
      const projectId=s.projectId
      return openMaterialExamples({asset:a,layer:l,api,change,t,sameProject:()=>s.projectId===projectId})
    }
    case 'referenceKeepColors': {
      if(!a?.hasSelection||!supportsReferenceComponent(a,l))return
      const projectId=s.projectId
      return openSelectionColors({asset:a,layer:l,api,change,t,sameProject:()=>s.projectId===projectId})
    }
    case 'referenceMaterial': {
      if(!supportsReferenceComponent(a,l)||a.approved)return
      const projectId=s.projectId
      return openReferenceMaterial({asset:a,layer:l,api,change,t,
        sameTarget:()=>s.projectId===projectId&&s.id===a.id&&s.layer===l.id,
        teach:()=>run(action('materialExamples')),manual:()=>run(action('referenceMultiCapture'))})
    }
    case 'referenceVision': {
      if(!supportsReferenceComponent(a,l)||a.approved)return
      const projectId=s.projectId
      return openReferenceVision({asset:a,layer:l,api,change,t,
        sameTarget:()=>s.projectId===projectId&&s.id===a.id&&s.layer===l.id,
        manual:()=>run(action('referenceMultiCapture'))})
    }
    case 'referenceStyleFit': {
      if(!supportsReferenceStyleFit(a))return
      const projectId=s.projectId,assetId=a.id
      return openReferenceStyleFit({asset:a,assets:p.assets,api,t,getVersion:()=>s.version,sameTarget:()=>s.projectId===projectId&&s.id===assetId})
    }
    case 'referenceMultiface': {
      const projectId=s.projectId
      return openReferenceMultiface({asset:a,assets:p.assets,api,change,t,getVersion:()=>s.version,sameProject:()=>s.projectId===projectId})
    }
    case 'referenceRectify': {
      const projectId=s.projectId,assetId=a.id,layerId=l.id
      return openReferenceRectify({asset:a,layer:l,api,change,t,getVersion:()=>s.version,sameTarget:()=>s.projectId===projectId&&s.id===assetId&&s.layer===layerId})
    }
    case 'referencePlane': {
      if(!supportsReferencePlane(a,l))return
      const projectId=s.projectId,assetId=a.id,layerId=l.id
      return openReferencePlane({asset:a,layer:l,api,change,t,getVersion:()=>s.version,sameTarget:()=>s.projectId===projectId&&s.id===assetId&&s.layer===layerId})
    }
    case 'referenceRepair': {
      if(!supportsReferenceRepair(a,l))return
      const projectId=s.projectId,assetId=a.id,layerId=l.id
      return openReferenceRepair({asset:a,layer:l,assets:p.assets,api,change,t,getVersion:()=>s.version,sameTarget:()=>s.projectId===projectId&&s.id===assetId&&s.layer===layerId})
    }
    case 'referenceStyleAdapt': {
      if(!supportsReferenceStyleAdapt(a))return
      const projectId=s.projectId,assetId=a.id
      return openReferenceStyleAdapt({asset:a,style:p.style,api,change,t,getVersion:()=>s.version,sameTarget:()=>s.projectId===projectId&&s.id===assetId,openRamps:()=>run(action('projectMaterials'))})
    }
    case 'referenceStyleParts': {
      if(!supportsReferenceComponent(a,l))return
      const projectId=s.projectId
      return openReferenceStyle({asset:a,style:p.style,api,change,t,
        sameTarget:()=>s.projectId===projectId&&s.id===a.id,
        openRamps:()=>run(action('projectMaterials'))})
    }
    case 'referenceSegmentation': {
      if(!supportsReferenceSegmentation(a,l))return
      const projectId=s.projectId,assetId=a.id,layerId=l.id
      return openReferenceSegmentation({asset:a,layer:l,api,change,t,getVersion:()=>s.version,sameTarget:()=>s.projectId===projectId&&s.id===assetId&&s.layer===layerId})
    }
    case 'referenceMultiCapture': {
      if(!supportsReferenceComponent(a,l)||a.approved)return
      const projectId=s.projectId
      return openManualMultipart({projectId,asset:a,layer:l,api,change,t,
        sameTarget:()=>s.projectId===projectId&&s.id===a.id&&s.layer===l.id,
        selectNext:()=>run(action('referenceLasso'))})
    }
    case 'referenceComponent': {
      if(!supportsReferenceComponent(a,l))return
      if(!a.hasSelection)return toast('Select a small detail area first')
      const projectId=s.projectId
      return openReferenceComponent({asset:a,layer:l,api,change,t,sameProject:()=>s.projectId===projectId})
    }
    case 'referenceReshape':
    case 'componentReshape': {
      if(!supportsComponentReshape(a,l))return
      if(!a.hasSelection)return toast(t('Select the component on the canvas first.'))
      const projectId=s.projectId
      return openComponentReshape({asset:a,layer:l,api,change,t,separate:key==='referenceReshape',sameProject:()=>s.projectId===projectId,refine:()=>run(action('referenceSelectRemove'))})
    }
    case 'materialBrushToolbar':
    case 'materialBrushStudio': {
      if(!supportsMaterialBrushStudio(a,l))return toast('Material brush needs a visible static aligned raster layer.')
      const projectId=s.projectId,assetId=a.id,layerId=l.id
      return openMaterialBrushStudio({asset:a,layer:l,assets:p.assets,api,change,getVersion:()=>s.version,sameTarget:()=>s.projectId===projectId&&s.id===assetId&&s.layer===layerId,getAssets:()=>s.p.assets,restoreTarget:()=>{if(s.projectId===projectId&&s.id===assetId){s.layer=layerId;drawUI()}},style:p.style,initialStep:v==='mask'?'mask':undefined,t})
    }
    case 'materialRamp': {
      if(!supportsDetailContrast(a,l))return
      if(!a.hasSelection)return toast('Select a small detail area first')
      const projectId=s.projectId
      return openMaterialRamp({asset:a,layer:l,style:p.style,api,change,t,sameProject:()=>s.projectId===projectId})
    }
    case 'protectedRegions': {
      if(!supportsDetailContrast(a,l)||a.approved)return
      const projectId=s.projectId,assetId=a.id,layerId=l.id
      return openProtectedRegions({asset:a,api,change,t,sameProject:()=>s.projectId===projectId,
        sameTarget:()=>s.projectId===projectId&&s.id===assetId&&s.layer===layerId,
        selectOnCanvas:()=>run(action('referenceSelect'))})
    }
    case 'detailContrast': {
      if(!supportsDetailContrast(a,l))return
      if(!a.hasSelection)return toast('Select a small detail area first')
      const projectId=s.projectId
      return openDetailContrast({asset:a,layer:l,style:p.style,currentInk:s.fg,api,change,t,sameProject:()=>s.projectId===projectId})
    }
    case 'referencePartSuggestions': {
      if(!supportsPartSuggestions(a,l))return
      const projectId=s.projectId
      return openPartSuggestions({asset:a,layer:l,sourceUrl:preview(a.id,0,l.id),api,change,t,
        sameTarget:()=>s.projectId===projectId&&s.id===a.id&&s.layer===l.id,
        refine:()=>run(action('referenceSelectRemove')),lasso:()=>run(action('referenceLasso'))})
    }
    case 'materialRegions': {
      if (!supportsMaterialFinish(a,l) || a.approved) return
      const projectId = s.projectId
      return openMaterialRegions({asset:a,layer:l,assets:p.assets,api,change,t,sameProject:()=>s.projectId===projectId})
    }
    case 'materialFinish': {
      if (!supportsMaterialFinish(a,l)) return
      if (!a.hasSelection) return toast('Select the material area on the canvas first')
      const projectId = s.projectId
      return openMaterialFinish({asset:a,layer:l,style:p.style,api,change,t,sameProject:()=>s.projectId===projectId})
    }
    case 'modularComponent':
      if(supportsModularAssembly(a)&&!a.approved){const projectId=s.projectId;return openModularComponent({asset:a,api,change,t,getVersion:()=>s.version,sameProject:()=>s.projectId===projectId})}
      return
    case 'modularSpan':
      if(supportsModularSpan(p.assets)){const projectId=s.projectId;return openModularSpan({asset:a,assets:p.assets,api,change,t,projectId,getVersion:()=>s.version,sameProject:()=>s.projectId===projectId})}
      return
    case 'modularAssembly':
      if(supportsModularAssembly(a)){const projectId=s.projectId;return openModularAssembly({asset:a,assets:p.assets,api,change,t,projectId,getVersion:()=>s.version,sameProject:()=>s.projectId===projectId})}
      return
    case 'componentAssembly':
      if(supportsComponentAssembly(a)){const projectId=s.projectId;return openComponentAssembly({asset:a,assets:p.assets,api,change,t,getVersion:()=>s.version,sameProject:()=>s.projectId===projectId})}
      return
    case 'pixelEffects':
      if (!supportsPixelEffects(a, l)) return toast('Pixel effects require standalone static, unrigged artwork')
      { const projectId=s.projectId; return openPixelEffects({ asset:a,layer:l,api,change,t,palette:p.style.locked?p.style.palette:[],projectPalette:p.style.palette,sameProject:()=>s.projectId===projectId }) }
    case 'nineSlice':
      if (supportsNineSlice(a)) return openNineSlice({ asset:a, api, change, dialog, t, download, getVersion:()=>s.version })
      return
    case 'frameSfx':
      return openFrameSfx({ $, esc, t, dialog, field, num, split, info, api, change, asset, s })
    case 'exportReusablePack': {
      const limit = 12
      if (!p.assets.length) return toast('No assets to export')
      dialog(
        'Export reusable asset pack ZIP',
        'package',
        info(t('Select up to {limit} assets to include in the pack.', { limit })) +
          info('Each asset contributes only its first frame. Layers and animation stay in the editable project.') +
          field('assetSearch', 'Search assets', '', 'search', 'autocomplete="off"') +
          '<p class="muted" id="pack-search-count" role="status"></p>' +
          '<fieldset class="asset-picker-list"><legend>' + esc(t('Assets to export')) + '</legend>' +
          p.assets.map(({ id, name }) => '<label class="toggle asset-picker-row"><input type="checkbox" name="asset_' + esc(id) + '">' + esc(name) + '</label>').join('') +
          '</fieldset><p id="pack-selection-count" role="status"></p>',
        'Download pack ZIP',
        async (values) => {
          if (s.projectId !== p.id) throw Error(t('Project changed'))
          const assetIds = p.assets.filter(({ id }) => values['asset_' + id] === true).map(({ id }) => id)
          if (!assetIds.length || assetIds.length > limit)
            throw Error(t('Select between 1 and {limit} assets.', { limit }))
          const { result } = await api('export.reusable_pack', { assetIds })
          download(result)
        },
      )
      const form = $('dialog form')
      const boxes = [...form.querySelectorAll('input[type=checkbox]')]
      const refreshSearch = bindAssetPickerSearch({
        input:form.elements.assetSearch,status:form.querySelector('#pack-search-count'),
        list:form.querySelector('.asset-picker-list'),t,
        items:boxes.map((box,i)=>({asset:p.assets[i],row:box.closest('label'),box}))
      })
      const sync = () => {
        const count = boxes.filter(box => box.checked).length
        form.querySelector('#pack-selection-count').textContent = t('Selected assets: {count}', { count })
        form.querySelector('.primary').disabled = count === 0
        for (const box of boxes) box.disabled = !box.checked && count >= limit
        refreshSearch()
      }
      form.addEventListener('change', sync)
      sync()
      break
    }
    case 'exportEditableKit': {
      const projectId=s.projectId
      return openEditableKitExport({assets:p.assets,assetId:a?.id,api,download,t,sameProject:()=>s.projectId===projectId})
    }
    case 'importEditableKit':
    case 'importEditableAsset': {
      const projectId=s.projectId
      return openEditableAssetImport({api,change,t,kit:key==='importEditableKit',sameProject:()=>s.projectId===projectId,afterImport:async result=>{
        if(s.projectId===projectId&&result.assetIds?.[0]){
          select(result.assetIds[0])
          await load()
        }
      }})
    }
    case 'importReusablePack':
    case 'importReusableAsset': {
      const pack = key === 'importReusablePack'
      return dialog(
        pack ? 'Import reusable asset pack ZIP' : 'Import reusable asset ZIP',
        'package-open',
        info(pack
          ? 'Choose a reusable asset pack ZIP exported by Spriteforge. Its editable assets are added to this project without replacing existing assets.'
          : 'Choose a reusable asset ZIP exported by Spriteforge. It opens as a new editable asset in this project without replacing existing assets.') +
          '<label class="control">' + esc(t(pack ? 'Reusable asset pack ZIP' : 'Reusable asset ZIP')) +
          '<input name="archive" type="file" accept=".zip,application/zip" required></label>',
        pack ? 'Import pack' : 'Import asset',
        async ({ archive }) => {
          if (archive.size > 18000000) throw Error(t('Reusable asset ZIP exceeds 18 MB'))
          const projectId = s.projectId
          const data = await new Promise((resolve, reject) => {
            const reader = new FileReader()
            reader.onload = () => resolve(String(reader.result).split(',')[1])
            reader.onerror = reader.onabort = () => reject(Error(t('Could not read reusable asset ZIP')))
            reader.readAsDataURL(archive)
          })
          if (s.projectId !== projectId) throw Error(t('Project changed'))
          if (!pack) return change('import.reusable_asset', { data }, true, 'Reusable asset imported')
          const { assetIds, count } = await change('import.reusable_pack', { data })
          if (assetIds?.length && s.projectId === projectId) {
            select(assetIds[0])
            await load()
          }
          toast(t('Imported assets: {count}', { count }))
        },
      )
    }
    case 'importDirectionSet':
      return dialog(
        'Import directional animation ZIP',
        'package-open',
        info('Choose the ZIP from Export Center → Directional sprite sheet. Four or eight linked views are restored with their playback metadata.') +
          info('This import is flattened: original layers and skeleton rigs are not included. Use an editable project to keep them.') +
          field('name', 'Character name (optional)', '', 'text', 'maxlength="96"') +
          '<label class="control">' + esc(t('Directional animation ZIP')) +
          '<input name="directionArchive" type="file" accept=".zip,application/zip" required></label>',
        'Import directions',
        async ({ directionArchive: archive, name }) => {
          if (archive.size > 18000000) throw Error(t('Directional animation ZIP exceeds 18 MB'))
          const projectId = s.projectId
          const data = await new Promise((resolve, reject) => {
            const reader = new FileReader()
            reader.onload = () => resolve(String(reader.result).split(',')[1])
            reader.onerror = reader.onabort = () => reject(Error(t('Could not read directional animation ZIP')))
            reader.readAsDataURL(archive)
          })
          if (s.projectId !== projectId) throw Error(t('Project changed'))
          await change('character.import_direction_set', { data, ...(name?.trim() ? { name: name.trim() } : {}) },
            true, 'Imported flattened directional animation')
          await action('animation')
        },
      )
    case 'restoreSheet':
      return dialog(
        'Restore sprite sheet JSON',
        'file-json',
        info(
          'First import the sheet PNG and select it. Choose its Spriteforge JSON metadata to restore animation frames.',
        ) + info('For a directional sheet larger than 2048 px on either side, use Import directional animation ZIP instead.') +
          '<label class="control">' +
          esc(t('Sheet metadata JSON')) +
          '<input name="metadataFile" type="file" accept=".json,application/json" required></label>',
        'Restore animation',
        async (f) => {
          let metadata
          try {
            metadata = JSON.parse(await f.metadataFile.text())
          } catch {
            throw Error(t('Invalid sheet metadata JSON'))
          }
          await apply(Array.isArray(metadata?.directions) ? 'spritesheet.restore_directional' : 'spritesheet.restore', { metadata }, true)
          await action('animation')
        },
      )
    case 'slice': {
      const {
        result: { suggested },
      } = await api('spritesheet.detect_grid', ref)
      return dialog(
        'Slice sheet',
        'grid-2x2',
        view() +
          info(
            suggested
              ? t(
                  'Detected {columns} × {rows} cells from transparent gutters. Check cell size before extracting.',
                  suggested,
                )
              : 'No regular transparent gutters detected. Enter a cell size.',
          ) +
          dims(suggested?.width || 16, suggested?.height || 16) +
          split(num('margin', 'Sheet margin', 0, 0, 2048), num('spacing', 'Cell spacing', 0, 0, 2048)) +
          num('duration', 'Frame duration · ms', 100, 10, 60000),
        'Extract frames',
        async (f) => {
          await apply('spritesheet.slice', f, true)
          await action('animation')
        },
      )
    }
    case 'correct':
      return dialog(
        'Correction options',
        'wrench',
        view() +
          tick('removeOrphans', 'Remove isolated pixels', false) +
          tick('normalize', 'Map colors to the active palette', false) +
          info('Check the preview after correction. Intentional single-pixel details can be lost.'),
        'Run corrections',
        async (f) => {
          if (!f.removeOrphans && !f.normalize) throw Error('Choose a correction first')
          await apply('workflow.correct', f)
          await panelAction('quality')
        },
      )
    case 'quality': {
      if (!a) throw Error('Open an asset first')
      let {
        result: { validation: q },
      } = await api('quality.validate_asset', ref)
      return dialog(
        'Quality Lab',
        'scan-line',
        view() +
          `<div class="row"><strong>${esc(t('Technical checks'))}</strong>${grow}${esc(t(q.status))}</div>
        <div class="row"><strong>${esc(t('Visual review'))}</strong>${grow}${esc(t(q.visual))}</div>` +
          info(
            `${q.dimensions.join(' × ')} px · ${q.colors} colors · ${q.frames.length} frames · ${(q.rgbaBytes / 1024).toFixed(1)} KiB`,
          ) +
          [...q.errors, ...q.warnings].map((t) => info(t)).join('') +
          `<details><summary>${esc(t('Detailed report'))}</summary>` +
          json(q) +
          '</details>' +
          (a.approved ? '' : command('correct', 'wrench', 'Correction options')) +
          info(
            a.approved
              ? 'Revoking approval allows further changes.'
              : 'Visually inspect the asset before approving. Approval locks this version.',
          ),
        q.errors.length && !a.approved ? null : a.approved ? 'Revoke approval' : 'Approve and lock',
        () => apply('asset.approve', { approved: !a.approved, confirm: true }),
      )
    }
    case 'history': {
      let { result: r } = await api('history.list')
      return dialog(
        'Version history',
        'history',
        B('snapshot', 'bookmark-plus', 'Name snapshot', 'outline', 'Name snapshot') +
          '<div>' +
          [...r.snapshots, ...r.history]
            .map(
              (h) =>
                `<div class="row item"><div class="grow cut">${esc(h.name || h.operation)}<br><small>${h.created ? formatDate(h.created) : t('Snapshot')}</small></div>${(h.head || h.n) === r.head ? esc(t('Current')) : B('restore:' + (h.head || h.n), 'history', 'Compare and restore')}</div>`,
            )
            .join('') +
          '</div>',
      )
    }
    case 'restore':
      return dialog(
        'Restore revision',
        'history',
        (a ? split(view(), view(id, +v)) : '') +
          info(
            t(
              'Left is current. Right is revision {head} if this asset existed. This restores the entire project.',
              { head: v },
            ),
          ),
        'Restore project',
        () => change('history.rollback', { head: +v }),
      )
    case 'snapshot':
      return dialog('Name snapshot', 'bookmark', field('name', 'Snapshot name'), 'Save', (f) =>
        change('history.snapshot', f),
      )
  }
}
