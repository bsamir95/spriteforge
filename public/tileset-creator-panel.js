import { t, errorText } from './i18n.js'
import { rasterLine, terrainStamp, terrainFill, captureTerrainMotif, terrainMotifPoints } from './draw-geometry.js'

export function openTilesetCreator({ dialog, esc, api, change, download, s, selectedAsset, openScene }) {
  const label = key => esc(t(key))
  const projectId = s.projectId
  const baseInputNames = ['baseForeground', 'baseBackground']
  const variantInputNames = ['foregroundVariantPngs', 'backgroundVariantPngs']
  const baseInputs = new Map()
  const variantField = (name, title) => '<div class="base-tile-input"><label class="control">' + label(title) +
    '<input name="' + name + '" type="file" accept=".png,image/png" multiple aria-describedby="' + name + '-feedback"></label>' +
    '<p id="' + name + '-feedback" class="base-tile-feedback" role="status">' + label('No PNG selected.') + '</p></div>'
  const baseField = (name, title, hint) => '<div class="base-tile-input"><label class="control">' + label(title) +
    '<input name="' + name + '" type="file" accept=".png,image/png" aria-describedby="' + name + '-hint ' + name + '-feedback"></label>' +
    '<p id="' + name + '-hint" class="muted">' + label(hint) + '</p><p id="' + name + '-feedback" class="base-tile-feedback" role="status">' +
    label('No PNG selected.') + '</p></div>'
  let draft, source, accepted, waterOptions, stroke, authored, authoredData, selectedSlot, savedMap, tileDiagnostic, variantOverrides, variantCell, busy = false
  const undo = []
  const linkedAtlases = () => s.p.assets.filter(a => a.tileset?.rendererRevision === 4 &&
    s.p.assets.some(map => map.grid && map.atlasId === a.id))
  const projectCurrent = () => projectId === s.projectId
  const button = (name, key, style = '') => '<button type="button" data-terrain="' + name +
    '" class="' + style + '">' + label(key) + '</button>'
  dialog('Tileset Creator', 'grid-2x2',
    '<section class="terrain-first-run" aria-label="' + label('Terrain workflow') + '"><div><strong>' +
    label('Create a playable map') + '</strong><p class="muted">' + label('Make tiles, paint your map, then save it to add scenery and a player start.') +
    '</p></div>' + button('ownTiles', 'Start with your own PNGs', 'outline') + '</section>' +
    '<label class="control">' + label('Terrain materials') + '<select name="terrainPair" aria-label="' + label('Terrain materials') + '">' +
    '<option value="grass-water">' + label('Grass and water') + '</option><option value="grass-stone">' + label('Mossy stone path') + '</option>' +
    '<option value="grass-flagstone">' + label('Weathered flagstone path') + '</option>' +
    '<option value="grass-soil">' + label('Worn soil path') + '</option><option value="grass-soil-organic">' + label('Organic soil path') + '</option></select></label>' +
    '<p class="muted">' + label('Changing terrain materials resets the practice map.') + '</p>' +
    '<div class="split"><label class="control">' + label('Terrain system') + '<select name="terrainSystem"><option value="blob47">Blob 47</option><option value="edge16">Edge 16</option></select></label>' +
    '<label class="control">' + label('Terrain edges') + '<select name="terrainEdge"><option value="rounded">' + label('Rounded') +
    '</option><option value="classic">' + label('Classic') + '</option></select></label>' +
    '<label class="control">' + label('Surface detail') + '<select name="terrainSurface" aria-label="' + label('Surface detail') + '"><option value="natural">' +
    label('Natural shoreline') + '</option><option value="sandy">' + label('Sandy shoreline') + '</option><option value="original">' + label('Original') + '</option></select></label>' +
    '<label class="control">' + label('Terrain palette') + '<select name="terrainPreset"><option value="shore">' + label('Grass and water') + '</option><option value="project">' + label('Project palette') + '</option></select></label>' +
    '<label class="control">' + label('Seed') + '<input name="terrainSeed" type="number" min="0" max="2147483647" required value="37"></label></div>' +
    '<p class="muted" id="terrain-surface-hint">' + label('Natural shoreline detail is available with rounded edges. Switch surfaces to compare without changing your map.') + '</p>' +
    '<div class="row terrain-actions">' + button('preview', 'Preview terrain') + button('reset', 'Reset practice map') +
    (selectedAsset?.grid ? button('existing', 'Use selected tilemap layout') : '') + button('detach', 'Generate a new atlas') +
    button('save', 'Save editable tileset') + button('export', 'Download tileset ZIP') + '</div>' +
    '<details id="linked-recolor"><summary>' + label('Recolor a linked atlas') + '</summary>' +
    '<p class="muted">' + label('Recolor a saved authored Blob 47 atlas without rebuilding its maps. Enter a source slot to change only its interior; leave it blank to recolor the whole atlas.') + '</p>' +
    '<label class="control">' + label('Saved authored atlas') + '<select name="syncAtlas"></select></label>' +
    '<div class="split"><label class="control">' + label('Original hex color') + '<input name="syncFrom" placeholder="#445566" maxlength="7" pattern="#[0-9A-Fa-f]{6}"></label>' +
    '<label class="control">' + label('Replacement hex color') + '<input name="syncTo" placeholder="#556677" maxlength="7" pattern="#[0-9A-Fa-f]{6}"></label>' +
    '<label class="control">' + label('Source tile slot (optional)') + '<input name="syncSlot" type="number" min="0" max="55" step="1"></label></div>' +
    '<div class="row terrain-actions">' + button('previewSync','Preview linked recolor') +
    button('applySync','Apply to linked scenes','primary') + '</div>' +
    '<p id="sync-status" role="status"></p><div id="sync-preview"></div></details>' +
    '<section class="terrain-next-step" id="terrain-next-step" hidden><div><strong>' + label('Your map is saved') + '</strong>' +
    '<p class="muted">' + label('Use this exact map to place scenery, set a spawn and export a playable Godot scene.') +
    '</p></div>' + button('scene', 'Continue in Scene Editor', 'primary') + '</section>' +
    '<details><summary>' + label('Import tileset ZIP') + '</summary><label class="control">' + label('Open tileset ZIP') +
    '<input name="terrainImport" type="file" accept=".zip,application/zip"></label></details>' +
    '<details id="base-tiles-panel"><summary>' + label('Build atlas from two PNG tiles') + '</summary>' +
    '<p class="muted">' + label('Choose two opaque 32 × 32 PNGs. In each tile, left and right edges must match exactly, and top and bottom edges must match exactly. Spriteforge creates 47 Blob transitions; you can then edit their roles.') + '</p>' +
    baseField('baseForeground', 'Foreground tile PNG', 'This tile fills the areas you paint (for example, a path).') +
    baseField('baseBackground', 'Background tile PNG', 'This tile fills everything around the painted areas (for example, grass).') +
    '<details id="base-variants-panel"><summary>' + label('Reduce repeated textures') + '</summary>' +
    '<p class="muted">' + label('Add up to three distinct 32 × 32 PNGs per material. Every alternate must match its primary tile on all four outer edges. Only the interior artwork should differ.') + '</p>' +
    variantField('foregroundVariantPngs', 'Foreground alternate PNGs') +
    variantField('backgroundVariantPngs', 'Background alternate PNGs') +
    '<p class="muted">' + label('The atlas has seven alternate slots. Your own textures take priority over automatic alternatives. The preview distributes matching tiles to reduce adjacent repeats.') + '</p>' +
    '<label class="control">' + label('Texture distribution') + '<select name="baseDistribution"><option value="neighbor">' + label('Reduce adjacent repeats') +
    '</option><option value="quiet">' + label('Quiet texture distribution') + '</option></select></label>' +
    '<section id="base-quiet-controls" hidden><p class="muted">' + label('Quiet distribution uses manual alternate textures. Lower weights make rare details less frequent; higher weights allow calm tiles to repeat naturally.') + '</p>' +
    '<div class="split"><label class="control">' + label('Foreground relative weights') + '<input name="baseForegroundWeights" maxlength="15" autocomplete="off"></label>' +
    '<label class="control">' + label('Background relative weights') + '<input name="baseBackgroundWeights" maxlength="15" autocomplete="off"></label></div>' +
    '<p class="muted">' + label('Enter comma-separated whole numbers 1–8: primary texture first, then alternatives in upload order. Leave blank for the shown defaults. Weights are preferences, not exact percentages. Use at most half the highest weight for a sparse accent. The tool does not detect quiet artwork automatically.') + '</p></section></details>' +
    '<details id="base-boundary-panel"><summary>' + label('Natural material boundary') + '</summary>' +
    '<p class="muted">' + label('Shape the material edge inside each tile without moving shared borders. Compare the preview before saving. This is still a 32 px tile grid, not a freeform path.') + '</p>' +
    '<div class="split"><label class="control">' + label('Boundary strength') +
    '<select name="baseBoundaryStrength" aria-label="' + label('Boundary strength') + '"><option value="0">' + label('Original boundary') + '</option><option value="1">' + label('Subtle') + '</option><option value="2">' + label('Natural') + '</option><option value="3">' + label('Strong') + '</option></select></label>' +
    '<label class="control">' + label('Boundary seed') + '<input name="baseBoundarySeed" type="number" min="0" max="2147483647" step="1" value="0"></label></div>' +
    '<details><summary>' + label('Guide the material details (optional)') + '</summary><p class="muted">' +
    label('Enter up to eight existing hex colors per material, separated by commas. The boundary follows clusters of those colors; no new colors are created.') + '</p>' +
    '<label class="control">' + label('Foreground guide colors') + '<input name="baseForegroundGuides" placeholder="#A68A6B, #B69A78" maxlength="95" autocomplete="off"></label>' +
    '<label class="control">' + label('Background guide colors') + '<input name="baseBackgroundGuides" placeholder="#68845A, #7C9765" maxlength="95" autocomplete="off"></label>' +
    '<div class="split"><label class="control">' + label('Contact accent (optional)') + '<select name="baseContactSide" aria-label="' + label('Contact accent (optional)') + '"><option value="">' + label('None') + '</option><option value="foreground">' + label('Foreground') + '</option><option value="background">' + label('Background') + '</option><option value="profile">' + label('Directional material contact') + '</option></select></label>' +
    '<label class="control" id="base-legacy-color">' + label('Existing accent color') + '<input name="baseContactColor" placeholder="#845748" maxlength="7" autocomplete="off"></label></div>' +
    '<p class="muted" id="base-legacy-hint">' + label('A restrained one-pixel edge accent uses a color already present in the selected material.') + '</p>' +
    '<section id="base-contact-profile" hidden><p class="muted">' + label('Choose a light direction and sparse or balanced accents. Enter an existing color for each material you want to accent. A blank color disables that side.') + '</p>' +
    '<div class="split"><label class="control">' + label('Contact light direction') + '<select name="baseProfileLight"><option value="nw">' + label('Northwest') + '</option><option value="ne">' + label('Northeast') + '</option><option value="sw">' + label('Southwest') + '</option><option value="se">' + label('Southeast') + '</option></select></label>' +
    '<label class="control">' + label('Contact density') + '<select name="baseProfileDensity"><option value="sparse">' + label('Sparse accents') + '</option><option value="balanced">' + label('Balanced accents') + '</option></select></label></div>' +
    ['Foreground','Background'].map(role=>'<div class="split"><label class="control">' + label(role==='Foreground'?'Foreground contact color':'Background contact color') +
      '<input name="baseProfile'+role+'Color" maxlength="7" autocomplete="off" placeholder="#94775c"></label><label class="control">' + label(role==='Foreground'?'Foreground contact facing':'Background contact facing') +
      '<select name="baseProfile'+role+'Facing"><option value="light">' + label('Light-facing edge') + '</option><option value="shadow">' + label('Shadow-facing edge') + '</option><option value="both">' + label('Both edges') + '</option></select></label></div>').join('') +
    '</section></details></details>' +
    '<label class="toggle"><input type="checkbox" name="repairBaseEdges">' + label('Repair mismatched outer edges') + '</label>' +
    '<p class="muted">' + label('Optional and off by default. Only the outermost pixels change. Review both versions before saving or downloading.') + '</p>' +
    '<label class="toggle"><input type="checkbox" name="generateVariants">' + label('Add alternate tile artwork') + '</label>' +
    button('baseTiles', 'Generate 47-tile atlas') + '<p id="base-option-notice" class="muted"></p><p id="base-tile-remedy" class="base-tile-feedback" role="status"></p></details>' +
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
    '<details id="terrain-motif-panel"><summary>'+label('Terrain motif stamp')+'</summary>'+
    '<p class="muted">'+label('Open a saved 32 px tilemap up to 512 px per side. Capture a rectangle, choose destinations and review one atomic edit. 1 paints, 0 erases, . skips.')+'</p>'+
    '<label class="toggle"><input type="checkbox" name="motifTransparent" checked>'+label('Capture background as transparent')+'</label>'+
    '<div class="row terrain-actions">'+button('motifCapture','Capture motif corners')+button('motifDestinations','Choose motif destinations')+button('motifCancel','Clear motif picks')+'</div>'+
    '<label class="control">'+label('Reusable motif rows')+'<textarea name="motifRows" rows="4" maxlength="272" spellcheck="false" placeholder="..1..&#10;.111."></textarea></label>'+
    '<div class="row terrain-actions">'+button('motifPreview','Preview motif stamp')+button('motifApply','Apply reviewed motif','primary')+'</div>'+
    '<p id="motif-status" role="status"></p><div id="motif-preview"></div></details>'+
    '<p class="muted">' + label('Draw or erase with a diamond brush. Fill affects one connected region. Inspect reports the automatically selected atlas tile.') + '</p>' +
    '<div class="row terrain-actions"><label class="control">' + label('Map brush') +
    '<select name="terrainBrush" aria-label="' + label('Map brush') + '"><option value="toggle">' + label('Toggle cells') +
    '</option><option value="draw">' + label('Draw foreground') + '</option><option value="erase">' + label('Erase to background') +
    '</option><option value="fill">' + label('Fill connected background') + '</option><option value="fillErase">' + label('Clear connected foreground') +
    '</option><option value="inspect">' + label('Inspect automatic tile') + '</option></select></label>' +
    '<label class="control">' + label('Brush width (cells)') + '<select name="terrainRadius"><option value="0">1</option><option value="1">3</option><option value="2">5</option></select></label>' +
    button('undo', 'Undo map stroke') + button('blank', 'Blank map') + '</div>' +
    '<p id="terrain-legend" class="muted"></p><p id="terrain-inspection" class="muted" role="status"></p>' +
    '<label id="terrain-variant-control" hidden class="control">' + label('Visual tile choice') + '<select name="terrainVariant" aria-label="' + label('Visual tile choice') + '"></select><span class="muted">' + label('Only tiles with the same edge role are offered. Nearby terrain edits restore automatic selection.') + '</span></label><div id="terrain-variant-swatches" class="row" hidden></div>' +
    '<div id="terrain-map" aria-label="' + label('Map layout') + '"></div>' +
    '<details><summary>' + label('Edit map rows (0 or 1)') + '</summary><label class="control">' + label('Map rows') +
    '<textarea name="terrainRows" rows="7" spellcheck="false"></textarea></label></details></section>' +
    '<section><h3>' + label('Terrain preview') + '</h3><div id="terrain-preview"></div>' +
    '<details hidden id="terrain-native-preview"><summary>' + label('Native-size preview (1×)') + '</summary><div></div></details>' +
    '<details hidden id="terrain-atlas"><summary>' + label('Tileset atlas') + '</summary><div></div></details>' +
    '<h3>' + label('Technical checks') + '</h3><div id="terrain-qa"></div></section></div>' +
    '<p id="terrain-status" role="status" aria-live="polite"></p>',
    undefined, undefined, true)
  const form = document.querySelector('#dialog-title').closest('form')
  const $ = q => form.querySelector(q)
  const rows = form.elements.terrainRows
  const map = $('#terrain-map')
  const { terrainPair, terrainSystem, terrainEdge, terrainSurface, terrainPreset } = form.elements
  const { syncAtlas, syncFrom, syncTo, syncSlot } = form.elements
  let reviewedSync, motifMode, motifReview
  let motifCorners=[],motifOrigins=[]
  function populateSync() {
    const atlases = linkedAtlases()
    const selected = syncAtlas.value || selectedAsset?.atlasId || selectedAsset?.id
    syncAtlas.replaceChildren(...atlases.map(a => new Option(a.name, a.id, false, a.id === selected)))
    $('#linked-recolor').hidden = !atlases.length
  }
  const path = () => !authoredData && terrainPair.value !== 'grass-water'
  const presetLabels = { 'grass-water': 'Grass and water', 'grass-stone': 'Mossy stone path',
    'grass-flagstone': 'Weathered flagstone path', 'grass-soil': 'Worn soil path', 'grass-soil-organic': 'Organic soil path' }
  const material = bit => authoredData ? t(bit === '1' ? 'Foreground' : 'Background')
    : path() ? (bit === '1' ? ['grass-soil','grass-soil-organic'].includes(terrainPair.value) ? 'Soil' : 'Stone' : 'Grass') : (bit === '1' ? 'Grass' : 'Water')
  const status = (key, params) => { if (form.isConnected) $('#terrain-status').textContent = t(key, params) }
  const error = e => { if (form.isConnected) $('#err').textContent = errorText(e) }
  function canContinue() {
    return Boolean(savedMap && accepted?.version === s.version && accepted?.mapKey === savedMap.key &&
      projectCurrent() && s.p.assets.some(asset => asset.id === savedMap.id) && typeof openScene === 'function')
  }
  const motifRows = form.elements.motifRows
  const motifStatus = (message,params) => { $('#motif-status').textContent=t(message,params) }
  function motifSource() {
    const a=s.p.assets.find(a=>a.id===source)
    if(!a?.atlasId||!s.p.assets.find(asset=>asset.id===a.atlasId)?.tileset?.renderProfile||a.tileSize!==32||a.width>512||a.height>512||a.approved||!accepted||accepted.version!==s.version||
       accepted.args.assetId!==source||JSON.stringify(draft)!==JSON.stringify(a.grid)||
       JSON.stringify(variantOverrides??[])!==JSON.stringify(a.variantOverrides??[]))return null
    return a
  }
  function clearMotifReview(){
    motifReview=undefined
    $('#motif-preview').replaceChildren()
  }
  function markMotif(){
    for(const cell of map.querySelectorAll('[data-terrain-cell]')){
      const [x,y]=cell.dataset.terrainCell.split(',').map(Number)
      const captured=motifCorners.length===2&&x>=Math.min(motifCorners[0][0],motifCorners[1][0])&&
        x<=Math.max(motifCorners[0][0],motifCorners[1][0])&&y>=Math.min(motifCorners[0][1],motifCorners[1][1])&&
        y<=Math.max(motifCorners[0][1],motifCorners[1][1])
      const picked=captured||[...motifCorners,...motifOrigins].some(([u,v])=>u===x&&v===y)
      if(picked)cell.dataset.motifPick='true';else delete cell.dataset.motifPick
    }
  }
  function resetMotifPicks(){
    motifMode=undefined;motifCorners=[];motifOrigins=[]
    clearMotifReview();markMotif()
  }
  function motifControls(){
    const a=motifSource()
    const noMap=!a
    for(const name of ['motifCapture','motifDestinations','motifPreview','motifApply'])$('[data-terrain='+name+']').disabled=
      busy||noMap||name==='motifDestinations'&&!motifRows.value.trim()||name==='motifPreview'&&(!motifOrigins.length||!motifRows.value.trim())||
      name==='motifApply'&&(!motifReview||motifReview.version!==s.version)
    if(noMap&&!busy)motifStatus('Use the selected saved tilemap layout (32 px tiles, at most 512 px per side) before stamping.')
  }
  function motifPick(position){
    if(!motifSource())return resetMotifPicks()
    const p=position.split(',').map(Number)
    clearMotifReview()
    try{
      if(motifMode==='capture'){
        motifCorners.push(p)
        if(motifCorners.length===2){
          motifRows.value=captureTerrainMotif(draft,...motifCorners,form.elements.motifTransparent.checked).join('\n')
          motifMode=undefined
          motifStatus('Motif captured. Choose destinations.')
        }else motifStatus('Choose the second motif corner.')
      }else if(motifMode==='destination'){
        const next=[...motifOrigins,p],motif=motifRows.value.trim().split(/\s+/)
        terrainMotifPoints(draft,motif,next,()=>{})
        motifOrigins=next
        motifStatus('{count} motif destinations selected.',{count:motifOrigins.length})
      }
    }catch(e){
      if(motifMode==='capture'){motifMode=undefined;motifCorners=[]}
      $('#motif-status').textContent=errorText(e)
    }
    markMotif();controls()
  }
  async function motifAction(apply){
    const a=motifSource()
    if(!a)return
    const version=s.version
    let refresh=false
    busy=true;controls()
    try{
      if(apply){
        if(!motifReview||motifReview.version!==version||motifReview.assetId!==a.id)return
        await change('workflow.batch',{steps:motifReview.steps,reviewToken:motifReview.token,expectedVersion:version})
        if(!form.isConnected||!projectCurrent())return
        resetMotifPicks();rows.value='';variantOverrides=undefined;draft=undefined;undo.length=0
        refresh=true
      }else{
        clearMotifReview()
        const motif=motifRows.value.trim().split(/\s+/)
        let changed=0
        terrainMotifPoints(draft,motif,motifOrigins,(x,y,bit)=>{if(Number(draft[y][x])!==bit)changed++})
        if(!changed)throw Error(t('The motif does not change any terrain cells.'))
        const steps=[{tool:'tilemap.paint',args:{assetId:a.id,points:motifOrigins,terrain:{motif}},as:'motif'}]
        motifMode=undefined
        motifStatus('Reviewing terrain motif…')
        const {result}=await api('workflow.preview',{steps,expectedVersion:version})
        if(!form.isConnected||!projectCurrent()||version!==s.version)return
        $('#motif-preview').replaceChildren(image(result.data,'Reviewed terrain motif'))
        if(!result.reviewToken)throw Error((result.validation?.errors??[]).join('; ')||t('Terrain motif validation failed.'))
        motifReview={steps,version,assetId:a.id,token:result.reviewToken}
        motifStatus('Reviewed motif: {count} terrain cells will change.',{count:changed})
      }
    }catch(e){if(form.isConnected)$('#motif-status').textContent=errorText(e)}
    finally{busy=false;if(form.isConnected)controls()}
    if(refresh){
      await preview()
      if(form.isConnected&&accepted){savedMap={id:a.id,key:accepted.mapKey};motifStatus('Motif applied to the saved map. One Undo restores it.');controls()}
    }
  }
  function controls() {
    const fresh = accepted && accepted.version === s.version && projectCurrent()
    const canOpenScene = canContinue()
    $('#terrain-next-step').hidden = !canOpenScene
    const natural = terrainSurface.querySelector('[value=natural]')
    $('#terrain-surface-hint').textContent = t(authoredData ? 'The authored PNG supplies the tile artwork. Select a cell and assign its role.' : path()
      ? (terrainPair.value === 'grass-stone' ? 'Mossy stone path uses Blob 47, rounded edges and natural detail.'
        : 'Includes five ground and five path variations with matching borders.')
      : 'Natural shoreline detail is available with rounded edges. Switch surfaces to compare without changing your map.')
    $('#terrain-legend').textContent = t('0 = {background} · 1 = {foreground}', { background: t(material('0')), foreground: t(material('1')) })
    map.dataset.pair = terrainPair.value
    terrainPreset.querySelector('[value=shore]').textContent = t(presetLabels[terrainPair.value])
    natural.disabled = form.elements.terrainEdge.value !== 'rounded' && !source
    const sandy = terrainSurface.querySelector('[value=sandy]')
    sandy.disabled = !source && (natural.disabled || terrainSystem.value !== 'blob47' || path())
    if (sandy.disabled && sandy.selected) terrainSurface.value = natural.disabled ? 'original' : 'natural'
    if (natural.disabled && natural.selected) form.elements.terrainSurface.value = 'original'
    for (const el of form.querySelectorAll('[data-terrain], input, select, textarea, [data-terrain-cell], [data-authored-cell], [data-variant-choice]')) {
      const linkedSetting = !!(source || authoredData) && /^(terrainPair|terrainSystem|terrainSeed|terrainEdge|terrainPreset|terrainSurface)$/.test(el.name)
      const pathSetting = path() && /^(terrainSystem|terrainEdge|terrainSurface)$/.test(el.name)
      const locked = linkedSetting || pathSetting
      const noBaseTiles = el.dataset.terrain === 'baseTiles' && (!baseInputNames.every(name => baseInputs.get(name)?.png && baseInputs.get(name).file === form.elements[name].files[0]) ||
        variantInputNames.some(name => {
          const files = [...form.elements[name].files]
          const checked = baseInputs.get(name)
          return files.length > 0 && (!checked?.pngs || checked.files.length !== files.length ||
            !files.every((file, i) => file === checked.files[i]))
        }))
      const noAuthoredSelection = el.dataset.terrain === 'authoredRole' &&
        (selectedSlot === undefined || !authoredData?.assignments?.length || isAlternate(selectedSlot))
      el.disabled = busy || el.dataset.terrain === 'scene' && !canOpenScene || locked || noAuthoredSelection || noBaseTiles || (['save', 'export'].includes(el.dataset.terrain) && !fresh) || (el.dataset.terrain === 'undo' && !undo.length) || (el.dataset.terrain === 'blank' && !draft?.length)
    }
    $('[data-terrain=applySync]').disabled = busy || !reviewedSync || reviewedSync.version !== s.version
    form.elements.terrainRadius.disabled = busy || !['draw', 'erase'].includes(form.elements.terrainBrush.value)
    const quiet=form.elements.baseDistribution.value==='quiet'
    $('#base-quiet-controls').hidden=!quiet
    for(const role of ['Foreground','Background']){
      const count=form.elements[role.toLowerCase()+'VariantPngs'].files.length+1
      const defaults=quietWeights(count)
      const field=form.elements['base'+role+'Weights']
      field.placeholder=defaults.join(', ')
      field.disabled=busy||!quiet
    }
    const profile=form.elements.baseContactSide.value==='profile'
    $('#base-contact-profile').hidden=!profile
    $('#base-legacy-color').hidden=profile
    $('#base-legacy-hint').hidden=profile
    form.elements.baseContactColor.disabled=busy||profile
    for(const input of $('#base-contact-profile').querySelectorAll('input,select'))input.disabled=busy||!profile
    const detach = $('[data-terrain=detach]')
    if (detach) detach.hidden = !source || !!authoredData
    motifControls()
  }
  function quietWeights(count){return count===1?[1]:[3,3,1,1].slice(0,count)}
  function invalidate() {
    resetMotifPicks()
    accepted = undefined
    tileDiagnostic = undefined
    $('#terrain-inspection').textContent = ''
    $('#terrain-variant-control').hidden = true
    $('#terrain-variant-swatches').hidden = true
    variantCell = undefined
    $('#terrain-preview').replaceChildren()
    $('#terrain-native-preview').hidden=true
    $('#terrain-native-preview div').replaceChildren()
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
  function snapshot() { return { grid:[...draft], variants:structuredClone(variantOverrides??[]) } }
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
    if(variantOverrides?.length)variantOverrides=variantOverrides.filter(v=>Math.abs(v.x-x)>1||Math.abs(v.y-y)>1)
    $('#terrain-variant-control').hidden=true
    $('#terrain-variant-swatches').hidden=true
    variantCell=undefined
    rows.value = draft.join('\n')
    cell.dataset.bit = bit
    cell.setAttribute('aria-label', cellLabel(x, y, bit))
    cell.title = cell.getAttribute('aria-label')
    // Do not collapse the preview during a drag: that moves the grid under the pointer.
    if (stroke) { accepted = tileDiagnostic = undefined; $('#terrain-inspection').textContent = '' }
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
    markMotif()
  }
  function image(data, key) {
    const img = document.createElement('img')
    img.alt = t(key)
    img.src = 'data:image/png;base64,' + data
    return img
  }
  function clearSync() {
    reviewedSync = undefined
    $('#sync-preview').replaceChildren()
    $('#sync-status').textContent = ''
    controls()
  }
  for (const field of [syncAtlas,syncFrom,syncTo,syncSlot]) field.addEventListener('input', clearSync)
  async function recolorLinked(apply) {
    if (apply && (!reviewedSync || reviewedSync.version !== s.version)) return clearSync()
    const version = s.version
    const args = { assetId:syncAtlas.value, from:syncFrom.value.trim(), to:syncTo.value.trim(),
      ...(syncSlot.value === '' ? {} : { sourceTile:syncSlot.valueAsNumber }) }
    if (!apply && (![args.from,args.to].every(hex => /^#[0-9A-Fa-f]{6}$/.test(hex)) || !syncSlot.reportValidity())) {
      $('#sync-status').textContent = t('Enter two hex colors such as #445566.')
      return
    }
    const panel = $('#sync-preview'), note = $('#sync-status')
    const summarize = result => t('{pixels} pixels · {maps} maps · {scenes} scenes', {
      pixels:result.changedPixels,maps:result.updatedMaps.length,scenes:result.updatedScenes.length,
    })
    busy = true
    controls()
    try {
      if (apply) {
        const result = await change('tileset.recolor_linked',
          { ...reviewedSync.args, expectedVersion:version, review:reviewedSync.review })
        if (!form.isConnected || !projectCurrent()) return
        clearSync()
        note.textContent = t('Linked recolor saved. One Undo restores it.') + ' ' + summarize(result)
        if (source && result.updatedMaps.some(map => map.id === source)) await preview()
        else invalidate()
      } else {
        panel.replaceChildren()
        reviewedSync = undefined
        note.textContent = t('Reviewing linked recolor…')
        const {result} = await api('tileset.preview_recolor_linked', { ...args, expectedVersion:version })
        if (!form.isConnected || !projectCurrent() || version !== s.version) return
        reviewedSync = { args, version, review:result.reviewedVersion }
        note.textContent = summarize(result)
        const legend = document.createElement('p')
        legend.className = 'muted'
        legend.textContent = t('Before on the left, after on the right.')
        panel.append(legend,image(result.data,'Terrain before and after recolor'))
        const affected = [...result.updatedMaps, ...result.updatedScenes].map(a=>a.name)
        if (affected.length) {
          const names = document.createElement('p')
          names.className = 'muted'
          names.textContent = affected.join(' · ')
          panel.append(names)
        }
      }
    } catch (e) {
      if (form.isConnected) note.textContent = errorText(e)
    } finally {
      busy = false
      if (form.isConnected) controls()
    }
  }
  function render(result) {
    $('#terrain-preview').replaceChildren(image(result.data, 'Terrain preview'))
    $('#terrain-native-preview').hidden=false
    const native=image(result.data,'Native-size preview (1×)')
    native.width=result.map.width*result.map.tileSize;native.height=result.map.height*result.map.tileSize
    $('#terrain-native-preview div').replaceChildren(native)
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
        surface: t(result.tileset.authored ? 'Authored atlas' : recipe.rendererRevision === 6 ? 'Weathered flagstone path' : recipe.rendererRevision === 9 ? 'Organic soil path' : recipe.rendererRevision === 7 ? 'Worn soil path' : recipe.foreground === 'stone' ? 'Mossy stone path' : recipe.rendererRevision === 8 ? 'Sandy shoreline' : recipe.rendererRevision === 2 ? 'Natural shoreline' : 'Original'),
        revision: recipe.rendererRevision,
      })
      panel.append(renderer)
      if (source) {
        terrainPair.value = recipe.rendererRevision === 6 ? 'grass-flagstone' : recipe.rendererRevision === 9 ? 'grass-soil-organic' : recipe.rendererRevision === 7 ? 'grass-soil'
          : recipe.foreground === 'stone' && recipe.background === 'grass' ? 'grass-stone' : 'grass-water'
        terrainSurface.value = recipe.rendererRevision === 8 ? 'sandy' : recipe.rendererRevision >= 2 ? 'natural' : 'original'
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
    if (result.tileset?.authored?.boundary) {
      const summary = document.createElement('p')
      const { strength, seed } = result.tileset.authored.boundary
      summary.textContent = t('Natural material boundary · Strength {strength} · Seed {seed}', { strength, seed: seed ?? 0 })
      panel.append(summary)
      const profile=result.tileset.authored.boundary.contactProfile
      if(profile){
        const detail=document.createElement('p')
        detail.textContent=t('Directional contact · {light} · {density}',{light:t(({nw:'Northwest',ne:'Northeast',sw:'Southwest',se:'Southeast'})[profile.light]),density:t(profile.density==='sparse'?'Sparse accents':'Balanced accents')})+
          ' · '+['foreground','background'].filter(role=>profile[role]).map(role=>t(role==='foreground'?'Foreground':'Background')+': '+profile[role].color+' / '+t(({light:'Light-facing edge',shadow:'Shadow-facing edge',both:'Both edges'})[profile[role].facing])).join(' · ')
        panel.append(detail)
      }
    }
    if (result.tileset?.authored?.distribution === 'quiet') {
      const weights=result.tileset.authored.variantWeights
      const summary=document.createElement('p')
      summary.textContent=t('Quiet texture distribution · Foreground weights: {foreground} · Background weights: {background}',{foreground:weights.foreground.join(', '),background:weights.background.join(', ')})
      panel.append(summary)
    }
    if (result.tileset?.authored?.distribution === 'neighbor') {
      const alternatives = result.tileset.authored.variants ?? []
      const summary = document.createElement('p')
      summary.textContent = t('Alternate tiles: {foreground} foreground, {background} background, {transitions} transition · Reduced neighbor repeats', {
        foreground: alternatives.filter(v => v.mask === 255).length,
        background: alternatives.filter(v => v.mask === null).length,
        transitions: alternatives.filter(v => v.mask !== 255 && v.mask !== null).length,
      })
      panel.append(summary)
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
  const alternateSource = contract => ({
    ...(contract.variants?.length ? { variants: contract.variants } : {}),
    ...(contract.distribution ? { distribution: contract.distribution } : {}),
    ...(contract.variantWeights ? { variantWeights:contract.variantWeights } : {}),
    ...(contract.boundary ? { boundary: contract.boundary } : {})
  })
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
      bySlot.set(tileId, t('Alternate for {role}', { role: mask === null ? t('Background') : maskLabel(mask) }))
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
    variantOverrides=variantCell=undefined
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
    variantOverrides=[]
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
      ...(!baseTiles&&variantOverrides!==undefined?{variantOverrides}:{}),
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
        variantOverrides=[]
        selectedSlot = undefined
        authored = { png: result.sourceAtlasData, assignments: contract.assignments, backgroundTileId: contract.backgroundTileId, ...alternateSource(contract) }
        showBaseTileRepair(result.baseTileRepair)
        args = { authored, grid: result.map.grid, ...(result.map.variantOverrides?{variantOverrides:result.map.variantOverrides}:{}) }
        $('#base-option-notice').textContent=''
        $('#base-tiles-panel').open = false
      }
      draft = result.map.grid
      variantOverrides = result.map.variantOverrides??[]
      rows.value = draft.join('\n')
      authoritativeAuthored(result)
      render(result)
      tileDiagnostic = { map: result.map, authored:!!result.tileset.authored, atlas:result.atlasData, columns:result.tileset.columns, rows:result.tileset.rows, tiles: new Map(result.tileset.tiles.map(tile => [tile.id,tile])) }
      paintGrid()
      if (!result.validation.errors?.length && result.validation.seams === 0 && version === s.version) {
        const { atlasSha256, sha256, grid } = result.map
        accepted = { args, version, mapKey: JSON.stringify([atlasSha256, sha256.rgba, grid, result.map.variantOverrides??[]]) }
      }
      status(accepted ? 'Preview ready.' : 'Check the terrain before downloading.')
      if (baseTiles && result.baseTileRepair) $('#base-tile-repair').scrollIntoView({ block: 'nearest' })
    } catch (e) {
      status('')
      if (baseTiles && form.isConnected) {
        const message = e.message || ''
        const remedy = /edges differ/i.test(message) ? 'Make the opposite edges match in your image editor, or turn on optional edge repair and review the result.'
          : /must be fully opaque/i.test(message) ? 'Fill all transparent pixels and export both tiles as opaque PNGs.'
          : /64 colors/i.test(message) ? 'Reduce the combined palette to 64 colors or fewer and upload again.'
          : /tiles must differ/i.test(message) ? 'Choose two different tiles: one for painted areas and one for the background.'
          : ''
        $('#base-tile-remedy').textContent = [errorText(e), remedy && t(remedy)].filter(Boolean).join(' ')
      } else error(e)
    } finally { busy = false; if (form.isConnected) controls() }
  }
  async function readBaseTile(file) {
    const header = new DataView(await file.slice(0, 24).arrayBuffer())
    if (header.byteLength !== 24 || header.getUint32(0) !== 0x89504e47 ||
        header.getUint32(4) !== 0x0d0a1a0a || header.getUint32(12) !== 0x49484452)
      throw Error(t('{file} is not a PNG. Choose a PNG file.', { file: file.name }))
    const width = header.getUint32(16), height = header.getUint32(20)
    if (width !== 32 || height !== 32)
      throw Error(t('{file} is {width} × {height} px. This tile must be 32 × 32 px.', { file: file.name, width, height }))
    if (file.size > 32000)
      throw Error(t('{file} exceeds 32 KB. Export it again without extra PNG metadata.', { file: file.name }))
    try {
      const bitmap = await createImageBitmap(file)
      bitmap.close()
    } catch {
      throw Error(t('{file} could not be decoded as a PNG. Export it again.', { file: file.name }))
    }
    const bytes = new Uint8Array(await file.arrayBuffer())
    return btoa(String.fromCharCode(...bytes))
  }
  for (const name of baseInputNames) form.elements[name].addEventListener('change', async event => {
    const input = event.target
    const file = input.files[0]
    const check = { file }
    baseInputs.set(name, check)
    const feedback = $('#' + name + '-feedback')
    $('#base-tile-remedy').textContent = ''
    input.removeAttribute('aria-invalid')
    feedback.dataset.state = ''
    feedback.textContent = file ? t('Checking {file}…', { file: file.name }) : t('No PNG selected.')
    controls()
    if (!file) return
    try {
      const png = await readBaseTile(file)
      if (!form.isConnected || baseInputs.get(name) !== check) return
      check.png = png
      feedback.dataset.state = 'ready'
      feedback.textContent = t('{file} · 32 × 32 px · PNG ready', { file: file.name })
    } catch (e) {
      if (!form.isConnected || baseInputs.get(name) !== check) return
      input.setAttribute('aria-invalid', 'true')
      feedback.dataset.state = 'error'
      feedback.textContent = e.message
    } finally { if (form.isConnected && baseInputs.get(name) === check) controls() }
  })
  for (const name of variantInputNames) form.elements[name].addEventListener('change', async event => {
    const input = event.target
    const files = [...input.files]
    const check = { files }
    baseInputs.set(name, check)
    const feedback = $('#' + name + '-feedback')
    $('#base-tile-remedy').textContent = ''
    input.removeAttribute('aria-invalid')
    feedback.dataset.state = ''
    feedback.textContent = files.length ? t('Checking alternate PNGs…') : t('No PNG selected.')
    controls()
    if (!files.length) return
    try {
      if (files.length > 3) throw Error(t('Choose at most three alternate PNGs per material.'))
      const pngs = await Promise.all(files.map(readBaseTile))
      if (!form.isConnected || baseInputs.get(name) !== check) return
      check.pngs = pngs
      feedback.dataset.state = 'ready'
      feedback.textContent = t('{count} alternate PNGs ready', { count: pngs.length }) + ': ' + files.map(f => f.name).join(', ')
    } catch (e) {
      if (!form.isConnected || baseInputs.get(name) !== check) return
      input.setAttribute('aria-invalid', 'true')
      feedback.dataset.state = 'error'
      feedback.textContent = e.message
    } finally { if (form.isConnected && baseInputs.get(name) === check) controls() }
  })
  async function generateBaseTiles() {
    const [foregroundPng, backgroundPng] = baseInputNames.map(name => baseInputs.get(name)?.png)
    if (!foregroundPng || !backgroundPng || !projectCurrent()) return
    $('#base-tile-remedy').textContent = ''
    const repairEdges = form.elements.repairBaseEdges.checked
    const variants = form.elements.generateVariants.checked
    const additional = {}
    for (const name of variantInputNames) {
      const files = [...form.elements[name].files]
      const checked = baseInputs.get(name)
      if (files.length) {
        if (!checked?.pngs || checked.files.length !== files.length || !files.every((file, i) => file === checked.files[i])) return
        additional[name] = checked.pngs
      }
    }
    if(form.elements.baseDistribution.value==='quiet'){
      if(!variantInputNames.some(name=>additional[name]?.length)){
        $('#base-tile-remedy').textContent=t('Quiet distribution requires at least one manual alternate PNG.');return
      }
      additional.distribution='quiet'
      const weights={}
      let custom=false
      for(const role of ['foreground','background']){
        const count=1+(additional[role+'VariantPngs']?.length??0)
        const raw=form.elements['base'+role[0].toUpperCase()+role.slice(1)+'Weights'].value.trim()
        const entries=raw?raw.split(',').map(v=>v.trim()):[]
        if(raw&&(entries.length!==count||entries.some(v=>!(/^[1-8]$/.test(v))))){
          $('#base-tile-remedy').textContent=t('Enter exactly {count} whole weights between 1 and 8 for {material}.',{count,material:t(role==='foreground'?'Foreground':'Background')});return
        }
        custom||=!!raw
        weights[role]=raw?entries.map(Number):quietWeights(count)
      }
      if(custom)additional.variantWeights=weights
    }
    const strength = Number(form.elements.baseBoundaryStrength.value)
    if(!strength&&form.elements.baseContactSide.value==='profile'){
      $('#base-tile-remedy').textContent=t('Select a natural boundary strength to use directional contact.');return
    }
    if (strength) {
      const seed = Number(form.elements.baseBoundarySeed.value)
      if (!form.elements.baseBoundarySeed.value.trim() || !Number.isInteger(seed) || seed < 0 || seed > 2147483647) {
        $('#base-tile-remedy').textContent = t('Enter a whole boundary seed between 0 and 2147483647.')
        return
      }
      const guides = name => {
        const raw = form.elements[name].value.trim()
        if (!raw) return []
        const colors = raw.split(',').map(s => s.trim().toLowerCase())
        if (colors.length > 8 || colors.some(c => !/^#[0-9a-f]{6}$/.test(c)) || new Set(colors).size !== colors.length)
          throw Error(t('Enter at most eight distinct six-digit hex guide colors separated by commas.'))
        return colors
      }
      try {
        const foregroundGuideColors = guides('baseForegroundGuides'), backgroundGuideColors = guides('baseBackgroundGuides')
        const side = form.elements.baseContactSide.value, color = form.elements.baseContactColor.value.trim().toLowerCase()
        let contactProfile
        if(side==='profile'){
          contactProfile={light:form.elements.baseProfileLight.value,density:form.elements.baseProfileDensity.value}
          for(const role of ['Foreground','Background']){
            const c=form.elements['baseProfile'+role+'Color'].value.trim().toLowerCase()
            if(!c)continue
            if(!/^#[0-9a-f]{6}$/.test(c))throw Error(t('Enter a valid six-digit hex accent color.'))
            contactProfile[role.toLowerCase()]={color:c,facing:form.elements['baseProfile'+role+'Facing'].value}
          }
          if(!contactProfile.foreground&&!contactProfile.background)throw Error(t('Enter at least one contact profile color.'))
        }else if (side && !/^#[0-9a-f]{6}$/.test(color)) throw Error(t('Enter a valid six-digit hex accent color.'))
        additional.boundary = { mode: 'organic', strength, seed,
          ...(foregroundGuideColors.length ? { foregroundGuideColors } : {}),
          ...(backgroundGuideColors.length ? { backgroundGuideColors } : {}),
          ...(contactProfile?{contactProfile}:side?{contact:{side,color}}:{}) }
      } catch (e) { $('#base-tile-remedy').textContent = e.message; return }
    }
    await preview({ foregroundPng, backgroundPng, ...additional, ...(repairEdges ? { repairEdges: true } : {}), ...(variants ? { variants: true } : {}) })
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
      populateSync()
      clearAuthored()
      source = result.assetId
      undo.length = 0
      rows.value = ''
      await preview()
      if (!form.isConnected || !projectCurrent()) return
      if (accepted) savedMap = { id: result.assetId, key: accepted.mapKey }
      controls()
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
  const radius = form.elements.terrainRadius
  const brushBit = () => ['draw', 'fill'].includes(brush.value) ? '1' : '0'
  const dragBrush = () => ['draw', 'erase'].includes(brush.value)
  function paintAt(x,y) {
    const visit = (u,v) => {
      if (paintCell(map.querySelector('[data-terrain-cell="' + u + ',' + v + '"]'), brushBit())) stroke.changed = true
    }
    if (['fill','fillErase'].includes(brush.value)) terrainFill(draft,x,y,brushBit(),visit)
    else terrainStamp(draft,x,y,Number(radius.value),visit)
  }
  function inspectCell(position) {
    const note = $('#terrain-inspection'), [x,y] = position.split(',').map(Number)
    if (!accepted || !tileDiagnostic) { note.textContent = t('Preview required before inspecting tiles.'); return }
    const {map: result, tiles} = tileDiagnostic
    const id = result.cells[y * result.width + x], tile = tiles.get(id)
    if (!tile) return
    const manual=(variantOverrides??[]).find(v=>v.x===x&&v.y===y)
    note.textContent = t(manual?'Manual tile {id} · column {column}, row {row} · {role}':'Automatic tile {id} · column {column}, row {row} · {role}', {
      id, column: x + 1, row: y + 1, role: tile.mask === null ? t('Background') : maskLabel(tile.mask)
    })
    const choices=[...tiles.values()].filter(v=>v.mask===tile.mask&&v.material===tile.material)
    const control=$('#terrain-variant-control'), select=form.elements.terrainVariant
    control.hidden=!tileDiagnostic.authored||choices.length<2
    variantCell=control.hidden?undefined:{x,y}
    select.replaceChildren(new Option(t('Automatic selection'),'auto',false,!manual),...choices.map(v=>new Option(t('Tile {id}',{id:v.id}),String(v.id),false,manual?.tileId===v.id)))
    const swatches=$('#terrain-variant-swatches')
    swatches.hidden=control.hidden
    swatches.replaceChildren()
    if(!control.hidden)for(const choice of choices){
      const b=document.createElement('button')
      b.type='button';b.dataset.variantChoice=choice.id;b.title=t('Tile {id}',{id:choice.id})
      b.setAttribute('aria-label',b.title);b.setAttribute('aria-pressed',String(manual?.tileId===choice.id))
      const img=document.createElement('span');img.setAttribute('aria-hidden','true')
      Object.assign(img.style,{display:'block',width:'32px',height:'32px',imageRendering:'pixelated',backgroundImage:'url("data:image/png;base64,'+tileDiagnostic.atlas+'")',backgroundSize:tileDiagnostic.columns*32+'px '+tileDiagnostic.rows*32+'px',backgroundPosition:-choice.col*32+'px '+-choice.row*32+'px'})
      b.append(img,document.createTextNode(String(choice.id)));swatches.append(b)
    }

  }
  map.addEventListener('pointerdown', event => {
    const cell = event.target.closest('[data-terrain-cell]')
    if (!cell || !draft || busy || stroke || motifMode || event.button !== 0 || !dragBrush()) return
    stroke = { before: snapshot(), id: event.pointerId, changed: false, last: cell.dataset.terrainCell }
    map.setPointerCapture(event.pointerId)
    paintAt(...stroke.last.split(',').map(Number))
  })
  map.addEventListener('pointermove', event => {
    if (stroke?.id !== event.pointerId) return
    const cell = document.elementFromPoint(event.clientX, event.clientY)?.closest('[data-terrain-cell]')
    if (!cell || !map.contains(cell) || cell.dataset.terrainCell === stroke.last) return
    rasterLine(...stroke.last.split(',').map(Number), ...cell.dataset.terrainCell.split(',').map(Number), paintAt)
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
    if(event.target.name==='motifRows'||event.target.name==='motifTransparent'){
      resetMotifPicks();motifStatus('Choose motif corners or destinations.');controls();return
    }
    if (/^(baseDistribution|baseForegroundWeights|baseBackgroundWeights|baseProfile|baseContactSide)/.test(event.target.name)) {
      $('#base-option-notice').textContent=t('These settings apply only when you generate a new atlas.');controls();return
    }
    if (['baseForeground', 'baseBackground', 'repairBaseEdges', 'generateVariants'].includes(event.target.name)) { controls(); return }
    if (['terrainImport', 'authoredPng', 'authoredRole'].includes(event.target.name) || event.target === brush || event.target === radius) { controls(); return }
    if(event.target.name==='terrainVariant')return
    if (event.target === rows) {
      variantOverrides=[]
      undo.length = 0
      draft = undefined
      paintGrid()
    }
    if (event.target === terrainPair) {
      variantOverrides=[]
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
  form.elements.terrainVariant.addEventListener('change',async event=>{
    if(busy||!variantCell||!accepted)return
    const {x,y}=variantCell, choice=event.target.value
    const entries=(variantOverrides??[]).filter(v=>v.x!==x||v.y!==y)
    if(choice!=='auto')entries.push({x,y,tileId:Number(choice)})
    if(JSON.stringify(entries)===JSON.stringify(variantOverrides??[]))return
    remember(snapshot());variantOverrides=entries
    await preview()
    if(accepted)inspectCell(x+','+y)
  })
  form.addEventListener('click', async event => {
    if (busy || !projectCurrent()) return
    const clicked = event.target.closest('button')
    const key = clicked?.dataset.terrain
    const position = clicked?.dataset.terrainCell
    if(clicked?.dataset.variantChoice!==undefined){
      const select=form.elements.terrainVariant
      select.value=clicked.dataset.variantChoice
      select.dispatchEvent(new Event('change'))
      return
    }
    if (clicked?.dataset.authoredCell !== undefined || key === 'authoredSeam') {
      selectedSlot = Number(clicked.dataset.authoredCell ?? clicked.dataset.slot)
      $('#authored-atlas-panel').open = true
      drawAuthored()
      $('[data-authored-cell="' + selectedSlot + '"]')?.focus()
      controls()
      return
    }
    if (key === 'ownTiles') {
      const panel = $('#base-tiles-panel')
      panel.open = true
      panel.scrollIntoView({ block: 'nearest' })
      panel.querySelector('input[type=file]').focus({ preventScroll: true })
      return
    }
    if (key === 'scene') {
      if (canContinue()) openScene(savedMap.id)
      return
    }
    if (key === 'previewSync' || key === 'applySync') return recolorLinked(key === 'applySync')
    if (key === 'baseTiles') return generateBaseTiles()
    if (key === 'authoredRole') return assignRole()
    if (key === 'authoredExit') {
      source = undefined
      clearAuthored()
      return preview()
    }
    if (key==='motifCapture'){
      resetMotifPicks();motifMode='capture';motifStatus('Choose the first motif corner.');controls();return
    }
    if(key==='motifDestinations'){
      resetMotifPicks();motifMode='destination';motifStatus('Choose motif destinations on the map.');controls();return
    }
    if(key==='motifCancel'){resetMotifPicks();motifStatus('Motif picks cleared.');controls();return}
    if(key==='motifPreview'||key==='motifApply')return motifAction(key==='motifApply')
    if (position) {
      if(motifMode)return motifPick(position)
      if (brush.value === 'inspect') return inspectCell(position)
      if (dragBrush() && event.detail !== 0) return
      if (!draft) return
      if (brush.value === 'toggle') {
        const before = snapshot()
        if (paintCell(clicked)) { remember(before); controls() }
      } else {
        stroke = { before: snapshot(), changed: false }
        paintAt(...position.split(',').map(Number))
        const {before,changed} = stroke
        stroke = undefined
        if (changed) { remember(before); void preview() }
      }
      return
    }
    if (key === 'blank' && draft?.some(row => row.includes('1'))) {
      remember(snapshot())
      variantOverrides=[]
      draft = draft.map(row => '0'.repeat(row.length))
      rows.value = draft.join('\n')
      paintGrid()
      await preview()
      return
    }
    if (key === 'undo' && undo.length) {
      { const previous=undo.pop(); draft=previous.grid; variantOverrides=previous.variants }
      rows.value = draft.join('\n')
      paintGrid()
      await preview()
      return
    }
    if (key === 'reset' || key === 'existing') {
      variantOverrides=undefined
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
          const saved = await change('tileset.save', { ...accepted.args, expectedVersion: accepted.version }, true)
          if (!form.isConnected || !projectCurrent()) return
          accepted.version = s.version
          populateSync()
          savedMap = { id: saved.assetId, key: accepted.mapKey }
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
  populateSync()
  preview()
}
