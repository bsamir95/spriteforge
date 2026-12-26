import { t, errorText } from './i18n.js'
import { scenePlayerClips, scenePlayerViews } from './scene-player-clips.js'
import { scenePropAnimationClips, scenePropAnimationPlan, scenePropRootFootprint } from './scene-prop-animation.js'
import { sceneEffectiveBlocked } from './scene-terrain-collision.js'
import {openWorldSceneEditor} from './scene-world-panel.js'

// A selector is only a metadata eligibility check. Actual tool/hand/cell
// contacts still require the authoritative server preview before save/export.
function fieldActionsReady(view, direction, layers, actions) {
  const asset = view?.asset
  if (!asset || asset.width !== 32 || asset.height !== 32) return false
  if (!layers.every(name => {
    const matches = asset.layers?.filter(l => l.name === name) ?? []
    return matches.length === 1 && matches[0].visible && matches[0].opacity === 1 && matches[0].blend === 'normal'
  })) return false
  return actions.every(([tag,event]) => {
    const clips = asset.clips?.filter(c => c.tag === tag) ?? []
    if (clips.length !== 1 || clips[0].direction !== direction || clips[0].loop !== false) return false
    const tagged = asset.frames.flatMap((f,i) => f.tag === tag ? [i] : [])
    const order = clips[0].order ?? tagged
    if (!Array.isArray(order) || order.length < 3 || order.length > 32 || order.length !== tagged.length ||
        new Set(order).size !== order.length || !order.every(i => tagged.includes(i) &&
          Number.isInteger(asset.frames[i].duration) && asset.frames[i].duration >= 10 &&
          asset.frames[i].duration <= 60000 && asset.frames[i].sfx === undefined)) return false
    const events = order.flatMap((f,i) => asset.frames[f].event ? [{pos:i,name:asset.frames[f].event}] : [])
    return events.length === 1 && events[0].name === event && events[0].pos > 0 && events[0].pos < order.length - 1
  })
}

const fieldClipReady=(view,direction)=>fieldActionsReady(view,direction,
  ['Gardening spade','Soil contact cue','Watering can','Water drops','Near hand','Far hand'],
  [['dig','dig_ground'],['water','pour']])
function cultivationReady(view) {
  if (!fieldActionsReady(view,'down',
    ['Seed pouch','Planting seed','Harvest planted turnip','Harvest held turnip','Near hand','Far hand'],
    [['plant','plant_seed'],['harvest','harvest_grasp']])) return false
  const a=view.asset,clip=a.clips.find(c=>c.tag==='plant'),order=clip.order??a.frames.flatMap((f,i)=>f.tag==='plant'?[i]:[])
  const release=order.findIndex(i=>a.frames[i].event==='plant_seed')
  return release>=2&&release+3<order.length
}

const cellText=cells=>cells?.map(([x,y])=>(x+1)+','+(y+1)).join('; ')??''
function parseCells(raw) {
  if (!/^\d+\s*,\s*\d+(?:\s*;\s*\d+\s*,\s*\d+)*$/.test(raw.trim())) return null
  return raw.trim().split(';').map(pair=>pair.split(',').map(v=>Number(v)-1))
}

export function openSceneEditor(args) {
  const {dialog,esc,api,change,load,download,s,project,selected,openTileset,openSavedOnStart=false}=args
  const worldMaps=project.assets.filter(a=>a.worldSource?.recipe)
  const nativeMaps=project.assets.filter(a=>a.grid&&a.atlasId&&a.tileSize===32)
  const openGraph=()=>openWorldSceneEditor({...args,selected:selected?.worldSource||selected?.sceneStage?.worldGraph!==undefined?selected:worldMaps[0],openTileScene:()=>openSceneEditor({...args,project:s.p,selected:nativeMaps[0],openSavedOnStart:false})})
  if(selected?.worldSource||selected?.sceneStage?.worldGraph!==undefined||(!nativeMaps.length&&worldMaps.length))return openGraph()
  const projectId = s.projectId
  const label = key => esc(t(key))
  const maps = project.assets.filter(a => a.grid && a.atlasId && a.tileSize === 32)
  const props = project.assets.filter(a => !a.atlasId && !a.tileset && !a.sceneStage && a.frames?.length === 1 && a.width <= 256 && a.height <= 256)
  const animatedProps = project.assets.filter(a => scenePropAnimationClips(a).length)
  const actors = project.assets.filter(a => scenePlayerClips(a))
  let saved = project.assets.filter(a => a.sceneStage&&a.sceneStage.worldGraph===undefined)
  const choices = values => values.map(({ id, name }) => '<option value="' + esc(id) + '">' + esc(name) + '</option>').join('')
  const looks=[['flat','Flat'],['cartoon','Cartoon'],['wash','Color Wash'],['ink','Ink'],['neon','Neon']]
  const styleOptions=inherit=>'<option value="">'+label(inherit)+'</option>'+
    looks.map(([id,name])=>'<option value="'+id+'">'+label(name)+'</option>').join('')
  const linked=prop=>props.some(a=>a.id===prop?.assetId&&a.styleFamily)
  const btn = (key, text, help) => '<button type="button" data-stage="' + key + '"' +
    (help ? ' aria-describedby="' + help + '"' : '') + '>' + label(text) + '</button>'
  dialog('Scene Editor', 'map',
    '<p>' + label('Compose a scene on a saved 32 px tilemap. Set a player spawn, place props, and mark blocked cells.') + '</p>' +
    (worldMaps.length?'<div class="row"><button type="button" id="stage-world-mode">'+label('Open projected Terrain World scenes')+'</button></div>':'')+
    (!maps.length ? '<section class="terrain-first-run"><div><strong>' + label('Make a map first') + '</strong><p class="muted">' +
      label('Save a 32 px map in Tileset Creator, then come back here to place scenery and set a player start.') +
      '</p></div>' + btn('makeMap', 'Open Tileset Creator') + '</section>' : '') +
    '<div' + (!maps.length ? ' hidden' : '') + '>' +
    '<div class="split"><label class="control">' + label('Scene map') + '<select name="stageMap" aria-label="' + label('Scene map') +
    '">' + choices(maps) + '</select></label><label class="control">' + label('Scene name') +
    '<input name="stageName" required maxlength="96" value="New scene"></label></div>' +
    '<details id="stage-terrain-collision"><summary>'+label('Terrain collision')+'</summary>'+
    '<p class="muted">'+label('Choose the blocked map grid class only after reviewing its material. This is whole-cell collision, not a pixel or water detector. Manual blocked cells and explicit passable bridges stay separate.')+'</p>'+
    '<label class="control">'+label('Blocked terrain class')+'<select name="stageTerrainClass" aria-label="'+label('Blocked terrain class')+'">'+
    '<option value="">'+label('Manual cells only')+'</option><option value="0">0</option><option value="1">1</option></select></label>'+
    '<p class="muted" id="stage-terrain-info" role="status"></p></details>'+
    '<details id="stage-path-overlay"><summary>' + label('Continuous path overlay') + '</summary>' +
    '<p class="muted">' + label('Use a saved path raster at the exact map size. It is placed above terrain and below props and players. It does not change the tilemap or collision.') + '</p>' +
    '<div class="split"><label class="control">' + label('Saved path raster') +
    '<select name="stagePathAsset" aria-label="' + label('Saved path raster') + '"></select></label>' +
    '<label class="control">' + label('Path raster layer') +
    '<select name="stagePathLayer" aria-label="' + label('Path raster layer') + '"></select></label></div>' +
    '<p id="stage-path-info" class="muted" role="status"></p>' +
    '<img id="stage-path-mini" hidden alt="' + label('Scene preview') + '"></details>' +
    '<div class="split"><label class="control">' + label('Scene tool') + '<select name="stageMode" aria-label="' + label('Scene tool') + '">' +
    [['spawn','Set player spawn'],['place','Place prop'],['animate','Place animated decor'],['move','Move selected prop'],['remove','Remove prop'],['blocked','Toggle blocked cell'],['passable','Toggle passable terrain cell'],['brush','Prop brush stroke']]
      .map(([k, v]) => '<option value="' + k + '">' + label(v) + '</option>').join('') + '</select></label>' +
    '<label class="control">' + label('Library prop') + '<select name="stageProp" aria-label="' + label('Library prop') +
    '">' + choices(props) + '</select></label></div>' +
    (!props.length ? '<p class="muted">' + label(animatedProps.length?'No static props yet. Animated decor is available from the Scene tool.':'No prop sprites yet. Import a static PNG into the Asset Library to place scenery. You can still set the player start and blocked cells.') + '</p>' : '') +
    '<section id="stage-animated-controls" hidden><div class="split"><label class="control">'+label('Animated decor asset')+
    '<select name="stageAnimatedProp" aria-label="'+label('Animated decor asset')+'">'+choices(animatedProps)+'</select></label>'+
    '<label class="control">'+label('Loop clip')+'<select name="stageAnimatedClip" aria-label="'+label('Loop clip')+'"></select></label></div>'+
    '<label class="control">'+label('Start phase (ms)')+'<input type="number" name="stageAnimatedPhase" min="0" step="1" value="0"></label>'+
    '<label class="toggle" id="stage-rooted-choice" hidden><input type="checkbox" name="stageFixedRoot">'+label('Use authored fixed root collision')+'</label>'+
    '<p class="muted" id="stage-animated-hint" role="status"></p></section>'+

    '<label class="control">' + label('Scene player') + '<select name="stageActor" aria-label="' + label('Scene player') +
    '" aria-describedby="stage-actor-hint"><option value="">' + label('Test avatar') + '</option>' + choices(actors) + '</select></label>' +
    '<p id="stage-actor-hint" class="muted">' + label('Choose a library sprite with Idle and Walk clips.') + '</p>' +
    '<div id="stage-speed-control" hidden><div id="stage-directions-control" hidden><label class="control">' + label('Player directions') +
    '<select name="stageDirectionMode" aria-label="' + label('Player directions') + '" aria-describedby="stage-directions-hint">' +
    '<option value="">' + label('Default four or single view') + '</option><option value="eight">' + label('Eight directions') + '</option></select></label>' +
    '<p id="stage-directions-hint" class="muted"></p></div><label class="control">' + label('Walk speed (px/s, optional)') +
    '<input name="stageWalkSpeed" type="number" min="1" max="512" step="any" aria-label="' + label('Walk speed (px/s, optional)') + '" aria-describedby="stage-speed-hint"></label>' +
    '<p id="stage-speed-hint" class="muted">' + label('Leave blank for the engine default. Set a reviewed native speed to match the same walking animation in Godot and Phaser.') + '</p>' +
    '<div id="stage-run-control" hidden><label class="control">' + label('Run speed (px/s, optional)') +
    '<input name="stageRunSpeed" type="number" min="1" max="512" step="any" aria-label="' + label('Run speed (px/s, optional)') + '" aria-describedby="stage-run-hint"></label>' +
    '<p id="stage-run-hint" class="muted">' + label('Set a reviewed run speed greater than walking speed. Hold Shift while moving to run. Leave blank to disable running.') + '</p></div>' +
    '<label class="control">' + label('Vertical walk scale (optional)') +
    '<input name="stageWalkProjectionY" type="number" min="0.25" max="1" step="any" aria-label="' + label('Vertical walk scale (optional)') + '" aria-describedby="stage-projection-hint"></label>' +
    '<p id="stage-projection-hint" class="muted">' + label('With an explicit walk speed, 0.5 halves ground movement on screen Y for a 30° camera. Leave blank for equal movement.') + '</p>' +
    '<label class="toggle"><input type="checkbox" name="stageAuthoredAnchor">' + label('Use sprite anchor') + '</label>' +
    '<p class="muted">' + label('Use the reviewed sprite anchor for placement. Leave unchecked for the legacy visible-feet anchor.') + '</p>' +
    '<details id="stage-carry-control" hidden><summary>' + label('Native object carry pilot') + '</summary>' +
    '<p id="stage-carry-mode-help" class="muted">' + label('Choose a placed, non-colliding prop matching the authored held object. Press F to pick it up or put it down. This pilot carries only while facing down.') + '</p>' +
    '<label class="control">' + label('Carry directions') + '<select name="stageCarryMode" aria-label="' + label('Carry directions') + '"><option value="">' + label('Front only') + '</option><option value="three">' + label('Front, left and right') + '</option></select></label>' +
    '<label class="control">' + label('Carry object') + '<select name="stageCarryProp" aria-label="' + label('Carry object') + '"></select></label>' +
    '<label class="control">' + label('Carry speed (px/s)') + '<input name="stageCarrySpeed" type="number" min="1" max="512" step="any" aria-label="' + label('Carry speed (px/s)') + '"></label>' +
    '<p id="stage-carry-hint" class="muted" role="status"></p></details>' +
    '<details id="stage-field-control" hidden><summary>' + label('Native field action pilot') + '</summary>' +
    '<p id="stage-field-mode-help" class="muted">' + label('Face down or right on nominated soil cells. E digs; R waters. Carry must be disabled. Changes happen at the authored contact frame only.') + '</p>' +
    '<label class="control">' + label('Field directions') + '<select name="stageFieldMode" aria-label="' + label('Field directions') + '" aria-describedby="stage-field-mode-help stage-field-availability"><option value="down-right">' + label('Front and right') + '</option><option value="down-left-right">' + label('Front, left and right') + '</option></select></label>' +
    '<p id="stage-field-availability" class="muted" role="status"></p>' +
    '<div class="split" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr))"><label class="control">' + label('Dug soil tile') + '<select name="stageFieldDug" aria-label="' + label('Dug soil tile') + '"></select></label>' +
    '<label class="control">' + label('Wet soil tile') + '<select name="stageFieldWet" aria-label="' + label('Wet soil tile') + '"></select></label></div>' +
    '<label class="control">' + label('Field cells (column,row; one-based)') + '<input name="stageFieldCells" placeholder="4,6; 5,6" maxlength="400" autocomplete="off"></label>' +
    '<p class="muted">' + label('Use semicolons between cells. Only unobstructed, complete soil tiles are valid. Preview checks compatibility.') + '</p>' +
    '<section id="stage-cultivation-control" hidden><label class="toggle" style="min-height:44px;display:flex;align-items:center;gap:8px"><input type="checkbox" name="stageCultivation">' + label('Enable native planting and harvest') + '</label>' +
    '<p id="stage-cultivation-availability" class="muted" role="status"></p>' +
    '<div id="stage-cultivation-options" hidden><p class="muted">' + label('Face down and move to the exact seed or crop contact position. T plants dug soil; H harvests chosen ripe crops. No auto-movement, automatic crop growth or inventory.') + '</p>' +
    '<div class="split" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr))"><label class="control">' + label('Planted seed overlay') + '<select name="stageSeedAsset" aria-label="' + label('Planted seed overlay') + '"></select></label>' +
    '<label class="control">' + label('Ripe crop overlay') + '<select name="stageCropAsset" aria-label="' + label('Ripe crop overlay') + '"></select></label></div>' +
    '<label class="control">' + label('Initially ripe cells (optional; one-based)') + '<input name="stageRipeCells" maxlength="400" autocomplete="off"></label>' +
    '<p class="muted">' + label('Ripe cells must belong to the selected field cells; blank means planting only. Use independent sparse 32 px overlays. Preview checks exact pixels and contact.') + '</p></div></section>' +
    '<div class="row" style="display:flex;flex-wrap:wrap;gap:8px">' + btn('applyField','Apply field configuration') + btn('clearField','Disable field actions') + '</div><p id="stage-field-hint" class="muted" role="status"></p></details></div>' +
    '<label class="toggle"><input type="checkbox" name="stageCollision">' + label('Add collision to new props') + '</label>' +
    '<p id="stage-building-collision-hint" class="muted" hidden></p>' +
    '<label class="control">' + label('Placed prop') + '<select name="placedProp" aria-label="' + label('Placed prop') + '"></select></label>' +
    '<section id="stage-selected-animation" hidden><p class="muted" id="stage-selected-animation-info"></p>'+
    '<label class="control">'+label('Selected decor phase (ms)')+'<input type="number" name="stageSelectedAnimationPhase" min="0" step="1"></label>'+
    btn('animationPhase','Apply decor phase')+'</section>'+
    '<div class="split"><label class="control">' + label('Scene style') +
    '<select name="sceneStyle" aria-label="' + label('Scene style') + '">' + styleOptions('Use library styles') + '</select></label>' +
    '<label class="control" id="stage-prop-style">' + label('Selected prop style') +
    '<select name="propStyle" aria-label="' + label('Selected prop style') + '">' + styleOptions('Follow scene style') + '</select></label></div>' +
    '<details id="stage-footprint"><summary>' + label('Selected prop collision') + '</summary>' +
    '<div class="split"><label class="control">' + label('Collision width (px)') +
    '<input type="number" name="stageBoxW" min="1" max="64" step="1"></label>' +
    '<label class="control">' + label('Collision height (px)') +
    '<input type="number" name="stageBoxH" min="1" max="64" step="1"></label></div>' +
    '<div class="row">' + btn('box','Apply collision size') + btn('clearBox','Remove prop collision') + '</div>' +
    '<div class="split"><label class="control">' + label('Local footprint X offset (px)') +
    '<input type="number" name="stageOffsetX" min="-256" max="256" step="1" value="0"></label>' +
    '<label class="control">' + label('Local footprint Y offset (px)') +
    '<input type="number" name="stageOffsetY" min="-256" max="256" step="1" value="0"></label></div>' +
    '<div class="row">' + btn('addFootprint','Add local collision footprint') + '</div><div id="stage-local-footprints" class="muted"></div></details>' +
    '<label class="control" id="stage-saved-row">' + label('Saved scene') + '<select name="stageSaved" aria-label="' + label('Saved scene') +
      '">' + choices(saved) + '</select></label>' +
    '<p id="stage-save-mode" class="muted"></p>' +
    '<div class="row stage-actions">' + btn('open','Open saved scene') + btn('save','Save scene','stage-save-mode') +
    btn('copy','Save scene as copy','stage-save-mode') +
    btn('export','Download Godot scene ZIP') + btn('phaser','Download Phaser scene ZIP','stage-phaser-help') +
    btn('compare','Compare linked styles on map') + '</div>' +
    '<details id="stage-variants"><summary>'+label('Prop variety')+'</summary><p class="muted">'+
    label('Place one example of each compatible prop first. Choose 2–8 assets using their placed anchors and collisions; no source assets are edited.')+'</p>'+
    '<div id="stage-variant-members"></div><div class="split"><label class="control">'+label('Seed')+
    '<input name="variantSeed" type="number" min="0" max="2147483647" step="1" value="42"></label><label class="control">'+label('Neighbor distance (px)')+
    '<input name="variantDistance" type="number" min="1" max="1024" step="1" value="96"></label></div><div class="row">'+
    btn('variantPreview','Preview prop variety')+btn('variantSave','Save reviewed variety')+'</div>'+
    '<p id="stage-variant-status" role="status"></p><div id="stage-variant-images" style="display:flex;flex-wrap:wrap;gap:8px"></div></details>' +
    '<details id="stage-brush"><summary>'+label('Prop brush')+'</summary><p class="muted">'+
    label('Choose 1–8 placed exemplar assets. Start a brush stroke, then drag or tap the map. The preview adds props without moving existing ones.')+'</p>'+
    '<label class="control">'+label('Prop brush source')+'<select name="brushSource"><option value="exemplars">'+label('Placed exemplars')+'</option><option value="library">'+label('Library family or preset')+'</option></select></label>'+
    '<div id="stage-brush-members"></div><div id="stage-brush-library" hidden><p class="muted">'+label('Choose library assets without placing them. Review native anchor, collision, scale and style before saving. Assets are never resized. Terrain classes 0/1 depend on each map.')+'</p>'+
    '<label class="control">'+label('Library prop')+'<select name="brushLibraryAsset">'+choices(props.filter(a=>!a.styleFamily))+'</select></label>'+
    btn('brushAddMember','Add family member')+'<div id="stage-brush-library-members"></div>'+
    '<label class="control">'+label('Saved brush preset')+'<select name="brushPreset"><option value="">'+label('Choose preset')+'</option></select></label>'+
    '<div class="row">'+btn('brushLoadPreset','Load brush preset')+btn('brushDeletePreset','Delete selected brush preset')+btn('brushResetFamily','Start new family')+'</div>'+
    '<label class="control">'+label('Preset name')+'<input name="brushPresetName" maxlength="96"></label><div class="row">'+btn('brushNewPreset','Save new brush preset')+btn('brushUpdatePreset','Update selected preset')+'</div>'+
    '<p id="stage-brush-preset-status" role="status"></p></div><div class="split"><label class="control">'+label('Seed')+
    '<input name="brushSeed" type="number" min="0" max="2147483647" step="1" value="42"></label><label class="control">'+label('Brush radius (px)')+
    '<input name="brushRadius" type="number" min="1" max="256" step="1" value="48"></label></div>'+
    '<div class="split"><label class="control">'+label('Minimum prop spacing (px)')+
    '<input name="brushSpacing" type="number" min="1" max="256" step="1" value="32"></label><label class="control">'+label('Requested props')+
    '<input name="brushCount" type="number" min="1" max="32" step="1" value="4"></label></div><div class="split"><label class="control">'+label('Neighbor distance (px)')+
    '<input name="brushDistance" type="number" min="1" max="1024" step="1" value="96"></label><label class="control">'+label('Allowed terrain class')+
    '<select name="brushTerrain"><option value="">'+label('Any grid class')+'</option><option value="0">0</option><option value="1">1</option></select></label></div>'+
    '<label class="control"><span><input name="brushAvoidPath" type="checkbox"> '+label('Keep visible continuous path clear')+'</span></label>'+
    '<div class="row">'+btn('brushStart','Start brush stroke')+btn('brushStop','Stop drawing stroke')+btn('brushClear','Clear brush stroke')+'</div>'+
    '<p id="stage-brush-hint" class="muted"></p><div class="row">'+btn('brushPreview','Preview prop brush')+btn('brushSave','Save reviewed brush')+'</div>'+
    '<p id="stage-brush-status" role="status"></p><div id="stage-brush-images" style="display:flex;flex-wrap:wrap;gap:8px"></div></details>'+
    '<p class="muted" id="stage-phaser-help">' + label('Phaser runs in a browser. Extract the ZIP, run node serve.mjs in the extracted folder, then open the local address it prints.') + '</p>' +
    '<p id="stage-status" role="status"></p><p class="stage-legend muted"><span>● ' + label('Player spawn') +
    '</span><span>× ' + label('Blocked cell') + '</span><span class="stage-legend-foot">' + label('Prop collision footprint') +
    '</span></p><div id="stage-board-viewport"><div id="stage-board"></div></div>' +
    '<section id="stage-style-comparison" hidden><h3>'+label('Same map at 1×')+'</h3><p class="muted">'+label('Only linked props without overrides change. Scroll to compare at actual size.')+
    '</p><div id="stage-style-views" class="stage-style-views" tabindex="0" aria-label="'+label('Same map at 1×')+'"></div></section></div>',
    undefined, undefined, true)
  const form = document.querySelector('#dialog-title').closest('form')
  const $ = q => form.querySelector(q)
  const f = form.elements
  form.querySelector('#stage-world-mode')?.addEventListener('click',openGraph)
  const board = $('#stage-board')
  const assetName = id => project.assets.find(a => a.id === id)?.name ?? id
  let scene, accepted, timer, editingId, revision = 0, busy = false, mustReopen = false
  const current = () => form.isConnected && projectId === s.projectId
  const status = (key, params) => { if (current()) $('#stage-status').textContent = t(key, params) }
  const error = e => { if (current()) $('#err').textContent = errorText(e) }
  const state = () => !mustReopen && accepted?.version === s.version && accepted?.revision === revision
  const refreshSaved = (selectedId=editingId) => {
    saved=s.p.assets.filter(a=>a.sceneStage&&a.sceneStage.worldGraph===undefined)
    f.stageSaved.replaceChildren(...saved.map(a=>new Option(a.name,a.id)))
    if(saved.some(a=>a.id===selectedId))f.stageSaved.value=selectedId
  }
  let reviewedVariants=null, variantMembers=[], reviewedBrush=null, brushPoints=[], brushPointer=null
  let libraryMembers=[],brushPresets=[],loadedPresetId=null,activePresetId=null,loadedPresetStatus=null
  function clearVariants(){
    reviewedVariants=null
    $('#stage-variant-images').replaceChildren()
    $('#stage-variant-status').textContent=''
    $('[data-stage=variantSave]').disabled=true
  }
  function clearBrush(){
    reviewedBrush=null
    $('#stage-brush-images').replaceChildren()
    $('#stage-brush-status').textContent=''
    $('[data-stage=brushSave]').disabled=true
  }
  function syncVariants(){
    clearVariants();clearBrush()
    const previous=new Set([...$('#stage-variant-members').querySelectorAll('input:checked')].map(v=>v.value))
    const byAsset=new Map()
    const library=s.p?.assets??project.assets
    for(const p of scene?.props??[]){
      const asset=library.find(a=>a.id===p.assetId)
      if(!asset||asset.styleFamily||p.animation)continue
      if(p.style){byAsset.set(p.assetId,{conflict:true});continue}
      const anchor=p.anchor??[asset.width/2,asset.height]
      if(!anchor.every(Number.isInteger))continue
      const member={assetId:p.assetId,anchor,...(p.collision?{collision:p.collision}:{}),...(p.collisionFootprints?{collisionFootprints:p.collisionFootprints}:{})}
      const key=JSON.stringify(member)
      if(!byAsset.has(p.assetId))byAsset.set(p.assetId,{member,key,conflict:false})
      else if(byAsset.get(p.assetId).key!==key)byAsset.get(p.assetId).conflict=true
    }
    variantMembers=[...byAsset.values()].filter(v=>!v.conflict).map(v=>v.member)
    const wrap=$('#stage-variant-members'),brushWrap=$('#stage-brush-members')
    const oldBrush=new Set([...brushWrap.querySelectorAll('input:checked')].map(v=>v.value))
    const makeMember=(m,isBrush)=>{
      const row=document.createElement('label');row.className='control'
      const input=document.createElement('input');input.type='checkbox';input.name=isBrush?'brushMember':'variantMember';input.value=m.assetId
      input.setAttribute('aria-label',assetName(m.assetId));input.checked=(isBrush?oldBrush:previous).has(m.assetId)
      const details=document.createElement('small');details.className='muted';details.style.overflowWrap='anywhere'
      details.textContent=t('Native anchor: {x}, {y}',{x:m.anchor[0],y:m.anchor[1]})+' · '+(m.collision? t('Collision size: {width} × {height}',m.collision):m.collisionFootprints?t('Local footprints: {count}',{count:m.collisionFootprints.length})+' — '+m.collisionFootprints.map(p=>'('+p.dx+', '+p.dy+'): '+p.width+' × '+p.height).join('; '):t('No collision'))
      row.append(input,document.createTextNode(assetName(m.assetId)),details);return row
    }
    wrap.replaceChildren(...variantMembers.map(m=>makeMember(m,false)))
    brushWrap.replaceChildren(...variantMembers.map(m=>makeMember(m,true)))
    if(!variantMembers.length)brushWrap.append(document.createTextNode(t('Place an eligible prop exemplar first.')))
    if(variantMembers.length<2)wrap.append(document.createTextNode(t('Place at least two eligible variant assets with consistent anchors and collision.')))
  }
  const chosenVariants=()=>variantMembers.filter(m=>[...$('#stage-variant-members').querySelectorAll('input:checked')].some(v=>v.value===m.assetId))
  const chosenBrush=()=>f.brushSource.value==='library'?libraryMembers:variantMembers.filter(m=>[...$('#stage-brush-members').querySelectorAll('input:checked')].some(v=>v.value===m.assetId))
  const presetStatus=(key,params)=>{if(current())$('#stage-brush-preset-status').textContent=t(key,params)}
  function invalidatePreset(){
    if(activePresetId&&loadedPresetStatus==='ready'){activePresetId=null;presetStatus('Preset settings changed. Save again to reuse these edits.')}
    else if(loadedPresetStatus==='stale'||loadedPresetStatus==='missing')presetStatus('Preset needs review: {status}.',{status:t(loadedPresetStatus)})
    clearBrush()
  }
  async function refreshPresets(){
    const {result}=await api('scene.prop_brush_preset.list')
    if(!current())return
    brushPresets=result.presets
    const list=f.brushPreset,selected=loadedPresetId??list.value
    list.replaceChildren(new Option(t('Choose preset'),''),...brushPresets.map(p=>new Option(p.name+' · '+t(p.status),p.id)))
    if(brushPresets.some(p=>p.id===selected))list.value=selected
    controls()
  }
  const availableLibrary=()=> (s.p?.assets??project.assets).filter(a=>!a.atlasId&&!a.tileset&&!a.sceneStage&&!a.styleFamily&&a.frames?.length===1&&a.width<=256&&a.height<=256)
  function libraryField(label,value,min,max,onInput){
    const wrap=document.createElement('label');wrap.className='control';wrap.textContent=t(label)
    const n=document.createElement('input');Object.assign(n,{type:'number',value,min,max,step:1,required:true});n.setAttribute('aria-label',t(label))
    n.addEventListener('input',()=>{onInput(n.valueAsNumber);invalidatePreset();controls()});wrap.append(n);return wrap
  }
  function libraryButton(label,fn){
    const b=document.createElement('button');b.type='button';b.textContent=t(label);b.dataset.stage='brushMemberControl'
    b.addEventListener('click',()=>{if(busy)return;fn();invalidatePreset();renderLibraryMembers();controls()})
    return b
  }
  function renderLibraryMembers(){
    const wrap=$('#stage-brush-library-members')
    wrap.replaceChildren(...libraryMembers.map((member,index)=>{
      const a=availableLibrary().find(a=>a.id===member.assetId),row=document.createElement('fieldset')
      const legend=document.createElement('legend');legend.textContent=(a?.name??member.assetId)+' · '+(a?a.width+' × '+a.height:t('Missing asset'));row.append(legend)
      const metadata=document.createElement('p');metadata.className='muted'
      metadata.textContent=a?t('Asset anchor: {x}, {y} (normalized).',{x:a.anchor?.[0]??0.5,y:a.anchor?.[1]??1})+' · '+t('Asset pivot: {x}, {y} (normalized).',{x:a.pivot?.[0]??0.5,y:a.pivot?.[1]??0.5})+(a.collision?' · '+t('Asset collision (canvas): {x}, {y}, {width} × {height}',a.collision):' · '+t('No collision')):t('Missing asset')
      row.append(metadata)
      if(a?.collision){
        const {x,y,width,height}=a.collision,dx=x+width/2-member.anchor[0],dy=y+height/2-member.anchor[1]
        const note=document.createElement('p');note.className='muted'
        if(![width,height].every(v=>Number.isInteger(v)&&v>=1&&v<=64)||Math.abs(dx)>256||Math.abs(dy)>256)
          note.textContent=t('Asset collision exceeds native brush limits. Choose the local collision manually.')
        else if(!Number.isInteger(dx)||!Number.isInteger(dy))note.textContent=t('Asset collision center is fractional. Review the nearest integer offsets before saving.')
        if(note.textContent)row.append(note)
      }
      if(a){const scale=document.createElement('p');scale.className='muted';scale.textContent=t('Pixel scale: {pixel}. World scale: {world}. Perspective: {perspective}.',{pixel:a.pixelScale??'?',world:a.worldScale??'?',perspective:a.perspective??'?'})+' · '+t('Review palette and style consistency.');row.append(scale)}
      row.append(libraryField('Native anchor X (px)',member.anchor[0],0,a?.width??256,v=>member.anchor[0]=v),libraryField('Native anchor Y (px)',member.anchor[1],0,a?.height??256,v=>member.anchor[1]=v))
      if(a?.pivot){row.append(libraryButton('Use asset pivot as native anchor',()=>{
        member.anchor=[Math.round(a.pivot[0]*a.width),Math.round(a.pivot[1]*a.height)]
      }));const note=document.createElement('p');note.className='muted';note.textContent=t('Changing the native anchor does not move local collision offsets automatically.');row.append(note)}
      const mode=document.createElement('select');mode.setAttribute('aria-label',t('Member collision'))
      for(const [value,key] of [['none','No collision'],['center','Centered collision'],['local','Local collision footprints']])mode.append(new Option(t(key),value))
      mode.value=member.collision?'center':member.collisionFootprints?'local':'none'
      mode.addEventListener('change',()=>{delete member.collision;delete member.collisionFootprints;if(mode.value==='center')member.collision={width:16,height:12};if(mode.value==='local')member.collisionFootprints=[{dx:0,dy:0,width:16,height:12}];invalidatePreset();renderLibraryMembers();controls()})
      const modeLabel=document.createElement('label');modeLabel.className='control';modeLabel.textContent=t('Member collision');modeLabel.append(mode);row.append(modeLabel)
      const boxFields=(box,local)=>{const fields=document.createElement('div');fields.className='split';if(local)fields.append(libraryField('Local footprint X offset (px)',box.dx,-256,256,v=>box.dx=v),libraryField('Local footprint Y offset (px)',box.dy,-256,256,v=>box.dy=v))
        fields.append(libraryField('Collision width (px)',box.width,1,64,v=>box.width=v),libraryField('Collision height (px)',box.height,1,64,v=>box.height=v));return fields}
      if(member.collision)row.append(boxFields(member.collision,false))
      if(member.collisionFootprints){
        for(const [i,box] of member.collisionFootprints.entries())row.append(boxFields(box,true),libraryButton('Remove local collision footprint',()=>{member.collisionFootprints.splice(i,1);if(!member.collisionFootprints.length)delete member.collisionFootprints}))
        if(member.collisionFootprints.length<4)row.append(libraryButton('Add local collision footprint',()=>member.collisionFootprints.push({dx:0,dy:0,width:16,height:12})))
      }
      row.append(libraryButton('Remove family member',()=>libraryMembers.splice(index,1)))
      return row
    }))
  }
  const brushSettings=()=>({seed:f.brushSeed.valueAsNumber,radius:f.brushRadius.valueAsNumber,minSpacing:f.brushSpacing.valueAsNumber,requestedCount:f.brushCount.valueAsNumber,maxNeighborDistance:f.brushDistance.valueAsNumber,...(f.brushTerrain.value?{allowedTerrain:[f.brushTerrain.value]}:{}),...(f.brushAvoidPath.checked?{avoidPathOverlay:true}:{})})
  function loadBrushSettings(settings){
    for(const [key,value] of Object.entries({brushSeed:settings.seed,brushRadius:settings.radius,brushSpacing:settings.minSpacing,brushCount:settings.requestedCount,brushDistance:settings.maxNeighborDistance,brushTerrain:settings.allowedTerrain?.length===1?settings.allowedTerrain[0]:''}))f[key].value=value
    f.brushAvoidPath.checked=settings.avoidPathOverlay===true
  }
  function validLibrary(){
    return libraryMembers.length>0&&libraryMembers.length<=8&&[...$('#stage-brush-library-members').querySelectorAll('input')].every(n=>n.reportValidity())
  }

  const tile = 32
  const coord = (x, y) => x + ',' + y
  const cellOf = p => [Math.floor(p.x / tile), Math.max(0, Math.ceil(p.y / tile) - 1)]
  // Continuous overlays use the actual saved layer, not the recipe preview.
  // Only a native one-to-one map-sized source is eligible. Stale/missing
  // selected IDs are retained for explicit correction, never silently replaced.
  function pathSources(){
    const map=maps.find(a=>a.id===scene?.mapId)
    return map?(s.p?.assets??project.assets).filter(a=>a.terrainPath&&a.width===map.grid[0].length*tile&&a.height===map.grid.length*tile&&a.frames?.length===1&&pathLayers(a).length):[]
  }
  const pathLayers=asset=>asset?.layers?.filter(l=>!l.vector&&!l.attachment&&l.blend==='normal'&&l.name!=='Ground field')??[]
  function setChoices(select,items,value){
    const key=JSON.stringify([items,value])
    if(select.dataset.choices===key)return
    select.replaceChildren(...items.map(({id,name})=>new Option(name,id,false,id===value)))
    select.value=value
    select.dataset.choices=key
  }
  function syncPathOverlay(){
    const sources=pathSources(),overlay=scene?.pathOverlay,asset=sources.find(a=>a.id===overlay?.assetId)
    const layers=pathLayers(asset),layer=layers.find(l=>l.id===overlay?.layerId)
    const all=[{id:'',name:t('No path overlay')},...sources]
    if(overlay&&!asset)all.push({id:overlay.assetId,name:t('Unavailable path source')})
    setChoices(f.stagePathAsset,all,overlay?.assetId??'')
    const layerOptions=layers.map(l=>({id:l.id,name:l.name+(l.visible===false||l.opacity===0?' · '+t('Hidden raster layer'):'')}))
    if(overlay&&!layer)layerOptions.push({id:overlay.layerId,name:t('Unavailable path layer')})
    setChoices(f.stagePathLayer,layerOptions,overlay?.layerId??'')
    f.stagePathAsset.disabled=busy||!scene||(!sources.length&&!overlay)
    f.stagePathLayer.disabled=busy||!asset||!layers.length
    const map=maps.find(a=>a.id===scene?.mapId)
    const size=map?map.grid[0].length*tile+' × '+map.grid.length*tile+' px':''
    $('#stage-path-info').textContent=overlay
      ? (!asset||!layer?t('Path source or layer is no longer available. Remove or replace it before saving.')
        : layer.visible===false||layer.opacity===0?t('Selected path layer is hidden in its source asset. No path pixels will appear.')
        : t('Native size: {size}. The selected layer follows source edits.',{size}))
      : sources.length?t('Choose one path layer or leave the overlay empty.'):t('Save a continuous path at the exact scene size: {size}.',{size})
  }
  function changePathAsset(id){
    if(!id)delete scene.pathOverlay
    else {
      const asset=pathSources().find(a=>a.id===id)
      const layers=pathLayers(asset)
      const layer=layers.find(l=>l.name==='Continuous path')??layers.findLast(l=>l.name!=='Ground field')
      if(!layer){syncPathOverlay();return error(Error(t('Choose a saved path asset with a path raster layer.')))}
      scene.pathOverlay={assetId:id,layerId:layer.id}
    }
    schedule()
  }
  function controls() {
    for (const el of form.querySelectorAll('input,select,[data-stage],[data-stage-cell]')) el.disabled = busy
    f.stageMap.disabled = busy || !maps.length
    f.stageActor.disabled = busy || !scene
    f.stageWalkSpeed.disabled=f.stageWalkProjectionY.disabled=f.stageAuthoredAnchor.disabled=busy||!scene?.player
    $('#stage-speed-control').hidden=!scene?.player
    syncPathOverlay()
    f.stageTerrainClass.value=scene?.terrainCollision?.blockedClass??''
    const collisionMap=maps.find(a=>a.id===scene?.mapId)
    const collisionAtlas=(s.p?.assets??project.assets).find(a=>a.id===collisionMap?.atlasId)?.tileset
    f.stageTerrainClass.disabled=busy||!scene||!collisionAtlas?.renderProfile
    const className=value=>value?t(value[0].toUpperCase()+value.slice(1)):'?'
    f.stageMode.querySelector('[value=blocked]').textContent=t(scene?.terrainCollision?'Toggle manual blocked cell':'Toggle blocked cell')
    $('#stage-terrain-info').textContent=scene?.terrainCollision
      ? t('Class 0: {background}; class 1: {foreground}. Passable overrides: {count}. Confirm the actual map artwork.',{background:className(collisionAtlas?.background),foreground:className(collisionAtlas?.foreground),count:scene.terrainCollision.passable.length})
      : t(collisionAtlas?.renderProfile?'Manual cells only':'Terrain collision requires a verified Tileset Creator map')
    f.stageMode.querySelector('[value=passable]').disabled=busy||!scene?.terrainCollision
    const library = s.p?.assets ?? project.assets
    const hasAnimated=scene?.props.some(p=>p.animation)??false
    const specialActions=!!(scene?.player?.carry||scene?.player?.field)
    const byId = id => library.find(a => a.id === id)
    const actor = byId(f.stageActor.value)
    const actorEight=actor?scenePlayerViews(actor,byId,'eight'):null
    const wantsEight=scene?.player?.directionMode==='eight'
    const actorRun=actor?scenePlayerViews(actor,byId,scene?.player?.directionMode,true):null
    $('#stage-run-control').hidden=!scene?.player||(!actorRun&&scene.player.runSpeed===undefined)
    f.stageRunSpeed.disabled=busy||!scene?.player||(!actorRun&&scene.player.runSpeed===undefined)
    const carryReadyFor=d=>actorEight?.[d]?.asset?.layers?.some(l=>l.name==='Wooden floor crate')&&['floor-pickup','floor-putdown','carry-idle','carry-walk'].every(tag=>actorEight[d].asset.clips?.some(c=>c.tag===tag))
    const carryReady=carryReadyFor('down'),threeReady=['down','left','right'].every(carryReadyFor)
    const carryConfigured=scene?.player?.carry!==undefined
    $('#stage-carry-control').hidden=!scene?.player||(!carryReady&&!carryConfigured)
    const eligibleProps=(scene?.props??[]).flatMap((p,i)=>{const a=byId(p.assetId);return a?.frames?.length===1&&!a.styleFamily&&!p.style&&!p.collision&&!p.collisionFootprints?.length?[new Option(assetName(p.assetId)+' #'+(i+1),String(i))]:[]})
    const assigned=scene?.player?.carry?.propIndex
    if(assigned!==undefined&&!eligibleProps.some(o=>o.value===String(assigned))){const p=scene.props[assigned];eligibleProps.push(new Option(p?assetName(p.assetId)+' #'+(assigned+1):t('Carry object unavailable'),String(assigned)))}
    f.stageCarryProp.replaceChildren(new Option(t('No carry object'),''),...eligibleProps)
    f.stageCarryProp.value=assigned===undefined?'':String(assigned)
    const carryRequirements=!hasAnimated&&carryReady&&wantsEight&&scene?.player?.anchorMode==='authored'&&Number.isFinite(scene.player.walkSpeed)&&Number.isFinite(scene.player.walkProjectionY)
    f.stageCarryProp.disabled=busy||!scene?.player||(!carryRequirements&&!carryConfigured)
    f.stageCarrySpeed.disabled=busy||!carryConfigured
    f.stageCarryMode.disabled=busy||!carryConfigured
    f.stageCarryMode.querySelector('[value=three]').disabled=!threeReady
    f.stageCarryMode.value=scene?.player?.carry?.mode??''
    $('#stage-carry-mode-help').textContent=t(scene?.player?.carry?.mode==='three'?'Press F at the exact approach point. Carry down, left or right. Put down to change the world object orientation; only that orientation can pick it up again.':'Choose a placed, non-colliding prop matching the authored held object. Press F to pick it up or put it down. This pilot carries only while facing down.')
    $('#stage-carry-hint').textContent=t(hasAnimated?'Animated decor is not yet compatible with carry or field actions.':carryRequirements?'The selected prop must exactly match the authored crate. The preview validates this.':'Carry needs eight directions, the sprite anchor, walk speed and vertical walk scale.')

    const field = scene?.player?.field
    const fieldReady = ['down','right'].every(d => fieldClipReady(actorEight?.[d],d))
    const leftReady = fieldReady && fieldClipReady(actorEight?.left,'left')
    const fieldRequirements=!hasAnimated&&fieldReady&&wantsEight&&scene?.player?.anchorMode==='authored'&&Number.isFinite(scene.player.walkSpeed)&&Number.isFinite(scene.player.walkProjectionY)&&!carryConfigured
    $('#stage-field-control').hidden=!scene?.player||(!fieldReady&&!field)
    const fieldMode = f.stageFieldMode.value
    const modeReady = fieldMode==='down-right' ? fieldReady : fieldMode==='down-left-right' && leftReady
    f.stageFieldMode.disabled=busy||!fieldRequirements
    f.stageFieldMode.style.minHeight='44px'
    f.stageFieldMode.querySelector('[value="down-left-right"]').disabled=!leftReady
    $('#stage-field-mode-help').textContent=t(fieldMode==='down-left-right'?'Face down, left or right on nominated soil cells. E digs; R waters. Carry must be disabled. Changes happen at the authored contact frame only.':'Face down or right on nominated soil cells. E digs; R waters. Carry must be disabled. Changes happen at the authored contact frame only.')
    $('#stage-field-availability').textContent=t(leftReady?'Three field directions available. Preview verifies actual native contact.':'Left field actions unavailable: matching authored left Dig and Water clips with contact events are required.')
    const fieldTiles=library.filter(a=>a.width===32&&a.height===32&&a.frames?.length===1&&!a.atlasId&&!a.tileset&&!a.sceneStage&&!a.styleFamily)
    const canCultivate=leftReady&&cultivationReady(actorEight?.down)
    const cultivation=field?.cultivation
    const cultivationMode=fieldMode==='down-left-right'
    $('#stage-cultivation-control').hidden=!cultivationMode&&!cultivation
    f.stageCultivation.disabled=busy||!fieldRequirements||!cultivationMode||!canCultivate
    $('#stage-cultivation-availability').textContent=t(!cultivationMode?'Applying two field directions removes the optional cultivation configuration; assets stay unchanged.':canCultivate?'Native front Plant and Harvest available. Preview verifies actual contact.':'Planting and harvest unavailable: authored front clips, contact events and editable layers are required.')
    $('#stage-cultivation-options').hidden=!f.stageCultivation.checked||!cultivationMode
    const cropTiles=fieldTiles.filter(a=>!a.grid&&!a.directionSet&&!a.skeleton&&!a.rigs?.length)
    for(const [el,value] of [[f.stageSeedAsset,cultivation?.seedAssetId],[f.stageCropAsset,cultivation?.cropAssetId]]){
      const previous=el.value||''
      const options=[new Option(t('Choose a cultivation overlay'),''),...cropTiles.map(a=>new Option(a.name,a.id))]
      if(value&&!cropTiles.some(a=>a.id===value))options.push(new Option(assetName(value),value))
      el.replaceChildren(...options)
      el.value=previous
      el.style.minHeight='44px'
      el.disabled=busy||!fieldRequirements||!cultivationMode||!canCultivate||!f.stageCultivation.checked
    }
    f.stageRipeCells.disabled=f.stageSeedAsset.disabled
    f.stageRipeCells.style.minHeight='44px'
    for(const [el,value] of [[f.stageFieldDug,field?.dugAssetId],[f.stageFieldWet,field?.wetAssetId]]){
      const previous=el.value||value||''
      const options=[new Option(t('Choose a soil tile'),''),...fieldTiles.map(a=>new Option(a.name,a.id))]
      if(value&&!fieldTiles.some(a=>a.id===value))options.push(new Option(assetName(value),value))
      el.replaceChildren(...options)
      el.value=previous
      el.disabled=busy||!fieldRequirements
    }
    f.stageFieldCells.disabled=busy||!fieldRequirements
    for(const key of ['applyField','clearField'])Object.assign($('[data-stage='+key+']').style,{flex:'1 1 160px',minWidth:'0',whiteSpace:'normal',minHeight:'44px'})
    $('[data-stage=applyField]').disabled=busy||!fieldRequirements||!modeReady||(cultivationMode&&f.stageCultivation.checked&&!canCultivate)
    $('[data-stage=clearField]').disabled=busy||!field
    f.stageCarryProp.disabled ||= !!field
    const cultivationDraftChanged=Boolean(cultivation)!==Boolean(cultivationMode&&f.stageCultivation.checked)||
      (cultivationMode&&f.stageCultivation.checked&&!!cultivation&&(f.stageSeedAsset.value!==cultivation.seedAssetId||
        f.stageCropAsset.value!==cultivation.cropAssetId||f.stageRipeCells.value!==cellText(cultivation.ripeCells)))
    $('#stage-field-hint').textContent=t(hasAnimated?'Animated decor is not yet compatible with carry or field actions.':field&&cultivationDraftChanged?'Cultivation choice is not applied yet. Apply field configuration to update the scene.':field&&field.mode!==fieldMode?'Direction choice is not applied yet. Apply field configuration to update the scene.':field?'Field configuration active; preview validates named cells and soil tiles.':fieldRequirements?'Select two native 32 px soil tiles and nominate field cells.':'Field needs a supported actor, authored anchor, explicit movement and no carry.')
    const actorViews = actor ? (wantsEight?actorEight:scenePlayerViews(actor,byId)) : null
    $('#stage-directions-control').hidden=!scene?.player||(!wantsEight&&!actorEight&&Object.keys(actor?.directionSet?.members??{}).length!==8)
    f.stageDirectionMode.disabled=busy||!scene?.player
    f.stageDirectionMode.querySelector('[value="eight"]').disabled=!actorEight
    $('#stage-directions-hint').textContent=t(actorEight
      ? 'Eight directions use all linked views, including four diagonal Idle and Walk clips.'
      : 'Eight directions require eight linked Idle and Walk views with matching native size and anchor.')
    $('#stage-actor-hint').textContent = t(!actor ? 'Choose a library sprite with Idle and Walk clips.'
      : wantsEight ? (actorViews?.down.orders.dig ? 'Eight directions linked. Press E to Dig in the exported scene.'
      : actorViews ? 'Eight directions linked for Idle and Walk.' : 'Eight directions require eight linked Idle and Walk views with matching native size and anchor.')
      : actorViews?.down.orders.dig ? 'Four directions linked. Press E to Dig in the exported scene.'
      : actorViews ? 'Four directions linked for Idle and Walk.' : 'This sprite uses a single Idle and Walk view.')
    f.stageProp.disabled = busy || !props.length || f.stageMode.value==='animate'
    f.stageMode.querySelector('[value=brush]').disabled=busy
    for (const mode of ['place','animate','move','remove']) {
      const item = f.stageMode.querySelector('[value=' + mode + ']')
      item.disabled = mode === 'place' ? !props.length : mode==='animate' ? !animatedProps.length||specialActions : !scene?.props.length
    }
    if (f.stageMode.selectedOptions[0]?.disabled) f.stageMode.value = 'spawn'
    const animating=f.stageMode.value==='animate'
    $('#stage-animated-controls').hidden=!animating
    f.stageAnimatedProp.disabled=busy||!animating||!animatedProps.length
    const previousClip=f.stageAnimatedClip.value
    const clipOptions=scenePropAnimationClips(byId(f.stageAnimatedProp.value))
    if(JSON.stringify([...f.stageAnimatedClip.options].map(o=>o.value))!==JSON.stringify(clipOptions.map(c=>c.tag))){
      f.stageAnimatedClip.replaceChildren(...clipOptions.map(c=>new Option(c.tag,c.tag)))
      if(clipOptions.some(c=>c.tag===previousClip))f.stageAnimatedClip.value=previousClip
      f.stageAnimatedPhase.value='0'
    }
    const activeClip=clipOptions.find(c=>c.tag===f.stageAnimatedClip.value)
    f.stageAnimatedPhase.max=String(Math.max(0,(activeClip?.totalMs??1)-1))
    f.stageAnimatedClip.disabled=f.stageAnimatedPhase.disabled=busy||!animating||!activeClip
    const rooted=scenePropRootFootprint(byId(f.stageAnimatedProp.value))
    $('#stage-rooted-choice').hidden=!rooted
    f.stageFixedRoot.disabled=busy||!animating||!activeClip||!rooted
    if(!rooted)f.stageFixedRoot.checked=false
    $('#stage-animated-hint').textContent=t(f.stageFixedRoot.checked?'Loop duration: {ms} ms. The authored footprint stays fixed as the artwork moves.':'Loop duration: {ms} ms. Preview shows the chosen phase; exported engines play independently. Decorative clips do not collide.',{ms:activeClip?.totalMs??0})
    f.stageCollision.disabled = busy || !props.length || animating
    const construction=props.find(a=>a.id===f.stageProp.value)?.buildingConstruction
    $('#stage-building-collision-hint').hidden=!construction||animating
    if(construction)$('#stage-building-collision-hint').textContent=t(f.stageCollision.checked?'The saved building uses its reviewed native footprint; edited artwork requires manual collision.':'The building uses its native anchor. Enable collision to place the reviewed room footprint.')
    f.placedProp.disabled = busy || !scene?.props.length
    f.sceneStyle.disabled = busy || !scene?.props.some(linked)
    f.propStyle.disabled = busy || !linked(scene?.props[f.placedProp.value])
    $('#stage-prop-style').hidden = !linked(scene?.props[f.placedProp.value])
    $('#stage-footprint').hidden = !scene?.props.length
    f.stageBoxW.disabled = f.stageBoxH.disabled = busy || !scene?.props.length
    const selected=scene?.props[f.placedProp.value]
    const selectedAnimation=selected?.animation
    const selectedClip=selectedAnimation&&scenePropAnimationClips(byId(selected.assetId)).find(c=>c.tag===selectedAnimation.tag)
    $('#stage-selected-animation').hidden=!selectedAnimation
    $('#stage-selected-animation-info').textContent=selectedAnimation?t(selectedAnimation.collisionMode==='fixed-root'?'Loop: {tag}. The authored root collision stays fixed.':'Loop: {tag}. This decoration has no collision.',{tag:selectedAnimation.tag}):''
    f.stageSelectedAnimationPhase.max=String(Math.max(0,(selectedClip?.totalMs??1)-1))
    f.stageSelectedAnimationPhase.disabled=$('[data-stage=animationPhase]').disabled=busy||!selectedClip
    if(selectedAnimation)$('#stage-footprint').hidden=true
    f.stageOffsetX.disabled=f.stageOffsetY.disabled=busy||!selected||!!selected.collision
    $('[data-stage=box]').disabled=busy||!selected||!!selected.collisionFootprints
    $('[data-stage=clearBox]').disabled=busy||!selected
    $('[data-stage=addFootprint]').disabled=busy||!selected||!!selected.collision||(selected.collisionFootprints?.length??0)>=4
    $('[data-stage=open]').hidden = !saved.length
    $('#stage-saved-row').hidden=!saved.length
    const editing=saved.find(a=>a.id===editingId)
    $('[data-stage=copy]').hidden=!editing
    $('#stage-save-mode').textContent=editing?.approved
      ? t('This scene is approved. Save a copy to keep the original.')
      : editing ? t('Editing {name}. Save updates this scene; Save as copy makes a separate scene.',{name:editing.name})
      : t('New scene. Saving creates a scene in the Asset Library.')
    for (const key of ['save','copy','export','phaser','compare']) $('[data-stage=' + key + ']').disabled = busy || !state()
    $('[data-stage=save]').disabled ||= !!editing?.approved
    $('[data-stage=compare]').disabled ||= !scene?.props.some(p=>linked(p)&&!p.style)
    $('[data-stage=variantPreview]').disabled=busy||hasAnimated||!state()||chosenVariants().length<2||chosenVariants().length>8
    $('[data-stage=variantSave]').disabled=busy||hasAnimated||!state()||!reviewedVariants||reviewedVariants.version!==s.version||reviewedVariants.revision!==revision||!!editing?.approved
    const libraryMode=f.brushSource.value==='library'
    $('#stage-brush-library').hidden=!libraryMode
    $('#stage-brush-members').hidden=libraryMode
    $('[data-stage=brushAddMember]').disabled=busy||libraryMembers.length>=8||!f.brushLibraryAsset.value||libraryMembers.some(m=>m.assetId===f.brushLibraryAsset.value)
    $('[data-stage=brushLoadPreset]').disabled=busy||!f.brushPreset.value
    $('[data-stage=brushDeletePreset]').disabled=busy||!f.brushPreset.value
    $('[data-stage=brushNewPreset]').disabled=busy||!libraryMembers.length||!f.brushPresetName.value.trim()
    $('[data-stage=brushUpdatePreset]').disabled=busy||!loadedPresetId||!libraryMembers.length||!f.brushPresetName.value.trim()
    $('[data-stage=brushPreview]').disabled=busy||!state()||(libraryMode&&['stale','missing'].includes(loadedPresetStatus))||chosenBrush().length<1||chosenBrush().length>8||!brushPoints.length||scene?.props.length>=32
    $('[data-stage=brushSave]').disabled=busy||!state()||!reviewedBrush||reviewedBrush.version!==s.version||reviewedBrush.revision!==revision||!!editing?.approved
    $('[data-stage=brushStart]').disabled=busy||!state()
    $('[data-stage=brushStop]').disabled=busy||f.stageMode.value!=='brush'
    $('[data-stage=brushClear]').disabled=busy||!brushPoints.length
    board.style.touchAction=f.stageMode.value==='brush'?'none':'auto'
    $('#stage-brush-hint').textContent=hasAnimated?t('Static brush preserves existing animated decor. Variety remains unavailable. Stroke points: {count}.',{count:brushPoints.length}):t('Stroke points: {count}.', {count:brushPoints.length})
  }
  function paint() {
    if (!scene) return
    const map = maps.find(a => a.id === scene.mapId)
    if (!map) return
    const cols = map.grid[0].length
    const height = map.grid.length
    board.style.setProperty('--stage-cols', cols)
    board.style.setProperty('--stage-rows', height)
    const blocked = new Set(sceneEffectiveBlocked(scene,map.grid).map(([x,y]) => coord(x,y)))
    const passable=new Set((scene.terrainCollision?.passable??[]).map(([x,y])=>coord(x,y)))
    const manual=new Set(scene.blocked.map(([x,y])=>coord(x,y)))
    const selectedIndex = f.placedProp.value
    const propsAt = new Map()
    scene.props.forEach((p, i) => {
      const key = coord(...cellOf(p))
      if (!propsAt.has(key)) propsAt.set(key, [])
      propsAt.get(key).push({ p, i })
    })
    for (const child of [...board.children]) if (child.tagName !== 'IMG') child.remove()
    const cells = document.createDocumentFragment()
    for (let y=0;y<height;y++) for (let x=0;x<cols;x++) {
      const c = document.createElement('button')
      const key = coord(x,y), list = propsAt.get(key) ?? []
      c.type = 'button'
      c.dataset.stageCell = key
      const spawn = scene.spawn[0] === x && scene.spawn[1] === y
      const hit = blocked.has(key)
      if (spawn) c.dataset.spawn = ''
      if (hit) c.dataset.blocked = ''
      if (passable.has(key)) c.dataset.passable = ''
      if (list.some(({ i }) => String(i) === selectedIndex)) c.dataset.selected = ''
      const fieldCell=scene.player?.field?.cells.some(([a,b])=>a===x&&b===y)
      if(fieldCell)c.style.boxShadow='inset 0 0 0 2px #e6c873'
      const suffix = [...(fieldCell?[t('Field plot')]:[]), ...(spawn ? [t('Player spawn')] : []), ...(hit ? [t(scene.terrainCollision?(manual.has(key)?'Manual blocked cell':'Terrain blocked cell'):'Blocked cell')] : []), ...(passable.has(key)?[t('Passable terrain override')]:[]),
        ...list.map(({ p }) => assetName(p.assetId))].join(', ')
      const name = t('Column {column}, row {row}', { column: x + 1, row: y + 1 })
      c.setAttribute('aria-label', suffix ? name + ' · ' + suffix : name)
      c.title = c.getAttribute('aria-label')
      c.textContent = spawn ? '●' : hit ? '×' : passable.has(key)?'○':fieldCell ? '◇' : list.length ? '·' : ''
      cells.append(c)
    }
    for (const p of scene.props) for(const box of p.collisionFootprints??(p.collision?[{...p.collision,dx:0,dy:0}]:[])) {
      const outline = document.createElement('span')
      outline.className = 'stage-footprint-outline'
      outline.setAttribute('aria-hidden','true')
      const {width:w,height:h,dx,dy}=box
      outline.style.cssText = 'left:' + ((p.x+dx-w/2)/(cols*tile)*100) + '%;top:' + ((p.y+dy-h/2)/(height*tile)*100) +
        '%;width:' + (w/(cols*tile)*100) + '%;height:' + (h/(height*tile)*100) + '%'
      cells.append(outline)
    }
    board.append(cells)
    paintBrush()
  }
  function paintBrush(){
    board.querySelector('[data-brush-overlay]')?.remove()
    if(!brushPoints.length||!scene)return
    const map=maps.find(a=>a.id===scene.mapId)
    if(!map)return
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg'),ns=svg.namespaceURI
    svg.dataset.brushOverlay='';svg.setAttribute('viewBox','0 0 '+map.grid[0].length*tile+' '+map.grid.length*tile)
    svg.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:3'
    svg.setAttribute('aria-hidden','true')
    const radius=Math.max(1,Math.min(256,Number(f.brushRadius.value)||1))
    const line=document.createElementNS(ns,'polyline')
    line.setAttribute('points',brushPoints.map(p=>p.join(',')).join(' '))
    line.setAttribute('stroke','#e6c873');line.setAttribute('stroke-opacity','0.35');line.setAttribute('stroke-width',String(radius*2))
    line.setAttribute('stroke-linecap','round');line.setAttribute('stroke-linejoin','round');line.setAttribute('fill','none')
    svg.append(line)
    for(const [x,y] of brushPoints){const dot=document.createElementNS(ns,'circle');dot.setAttribute('cx',x);dot.setAttribute('cy',y);dot.setAttribute('r','2');dot.setAttribute('fill','#ffffbf');svg.append(dot)}
    if(brushPoints.length===1){const dot=document.createElementNS(ns,'circle');dot.setAttribute('cx',brushPoints[0][0]);dot.setAttribute('cy',brushPoints[0][1]);dot.setAttribute('r',radius);dot.setAttribute('fill','#e6c873');dot.setAttribute('fill-opacity','0.35');svg.prepend(dot)}
    board.append(svg)
  }
  function clearStroke(){brushPoints=[];clearBrush();paintBrush();controls()}
  function appendStroke(x,y){
    const map=maps.find(a=>a.id===scene?.mapId)
    if(!map)return
    const point=[Math.max(0,Math.min(map.grid[0].length*tile-1,Math.round(x))),Math.max(0,Math.min(map.grid.length*tile-1,Math.round(y)))]
    const last=brushPoints.at(-1)
    if(last&&Math.hypot(last[0]-point[0],last[1]-point[1])<4)return
    if(brushPoints.length>=128)return
    brushPoints.push(point);clearBrush();paintBrush();controls()
  }
  function pointerPoint(e){
    const map=maps.find(a=>a.id===scene?.mapId),box=board.getBoundingClientRect()
    return [(e.clientX-box.left)/box.width*map.grid[0].length*tile,(e.clientY-box.top)/box.height*map.grid.length*tile]
  }
  board.addEventListener('pointerdown',e=>{
    if(busy||!current()||f.stageMode.value!=='brush'||e.button!==0||!scene)return
    e.preventDefault();brushPointer=e.pointerId;board.setPointerCapture(e.pointerId)
    clearStroke();appendStroke(...pointerPoint(e))
  })
  board.addEventListener('pointermove',e=>{if(e.pointerId===brushPointer&&f.stageMode.value==='brush'){e.preventDefault();appendStroke(...pointerPoint(e))}})
  const endStroke=e=>{if(e.pointerId===brushPointer){brushPointer=null;if(board.hasPointerCapture(e.pointerId))board.releasePointerCapture(e.pointerId)}}
  board.addEventListener('pointerup',endStroke);board.addEventListener('pointercancel',endStroke)
  function syncFootprint() {
    const prop=scene?.props[f.placedProp.value]
    f.propStyle.value=prop?.style??''
    f.sceneStyle.value=scene?.style??''
    const collision = prop?.collision
    f.stageBoxW.value = collision?.width ?? 16
    f.stageBoxH.value = collision?.height ?? 12
    f.stageOffsetX.value=0
    f.stageOffsetY.value=0
    const list=$('#stage-local-footprints')
    list.replaceChildren(...(prop?.collisionFootprints??[]).map((box,i)=>{
      const row=document.createElement('div')
      const text=document.createElement('span')
      text.textContent=(i+1)+': ('+box.dx+', '+box.dy+') · '+box.width+'×'+box.height+' '
      const remove=document.createElement('button')
      remove.type='button';remove.dataset.stageRemoveFootprint=String(i);remove.textContent='×';remove.setAttribute('aria-label',t('Remove local collision footprint')+' '+(i+1))
      if((prop?.collisionFootprints?.length??0)>4)remove.hidden=true
      row.append(text,remove)
      return row
    }))
    if((prop?.collisionFootprints?.length??0)>4){const note=document.createElement('p');note.className='muted';note.textContent=t('Generated room footprints are kept together. Remove all prop collision before authoring manual shapes.');list.append(note)}
  }
  function syncProps(index = f.placedProp.value) {
    f.placedProp.replaceChildren(...(scene?.props ?? []).map((p, i) =>
      new Option(assetName(p.assetId) + ' #' + (i + 1) + (p.animation?' · '+p.animation.tag:''), String(i))))
    if ([...f.placedProp.options].some(o => o.value === String(index))) f.placedProp.value = index
    syncFootprint()
    syncSelectedAnimation()
  }
  function syncSelectedAnimation(){
    const selected=scene?.props[f.placedProp.value]
    f.stageSelectedAnimationPhase.value=String(selected?.animation?.phaseMs??0)
  }
  function receive(result) {
    const img = document.createElement('img')
    img.src = 'data:image/png;base64,' + result.data
    img.alt = t('Scene preview')
    board.querySelector('img')?.remove()
    board.prepend(img)
    const mini=$('#stage-path-mini');mini.hidden=!scene?.pathOverlay
    if(scene?.pathOverlay)mini.src=img.src
  }
  function schedule(focusStyle = false) {
    clearTimeout(timer)
    accepted = undefined
    $('#stage-path-mini').hidden=true
    const ticket = ++revision
    $('#stage-style-comparison').hidden = true
    syncVariants()
    paint()
    controls()
    if (!scene) return
    $('#err').textContent = ''
    if(scene.player&&!f.stageWalkSpeed.checkValidity()){
      status('')
      error(Error(t('Enter a walk speed from 1 to 512 px/s, or leave it blank.')))
      return
    }
    if(scene.player&&!f.stageRunSpeed.checkValidity()){
      status('')
      error(Error(t('Enter a run speed from 1 to 512 px/s, or leave it blank.')))
      return
    }
    if(scene.player?.runSpeed!==undefined&&(!Number.isFinite(scene.player.walkSpeed)||scene.player.runSpeed<=scene.player.walkSpeed)){
      status('')
      error(Error(t('Running requires a run speed greater than an explicit walk speed.')))
      return
    }
    if(scene.player&&!f.stageWalkProjectionY.checkValidity()){
      status('')
      error(Error(t('Enter a vertical walk scale from 0.25 to 1, or leave it blank.')))
      return
    }
    if(scene.player&&scene.player.walkProjectionY!==undefined&&scene.player.walkSpeed===undefined){
      status('')
      error(Error(t('Walk projection Y requires an explicit walk speed')))
      return
    }
    if(scene.player?.carry&&(!f.stageCarrySpeed.checkValidity()||f.stageCarrySpeed.value===''||!Number.isFinite(scene.player.walkSpeed)||scene.player.carry.carrySpeed>scene.player.walkSpeed)){
      status('');error(Error(t('Enter a carry speed from 1 to the walk speed.')));return
    }
    status('Rendering…')
    timer = setTimeout(async () => {
      if (!current() || ticket !== revision) return
      const version = s.version
      const draft = structuredClone(scene)
      try {
        const { result } = await api('scene.stage.preview', { scene: draft, expectedVersion: version })
        if (!current() || ticket !== revision || version !== s.version) return
        receive(result)
        accepted = { scene: draft, version, revision: ticket }
        status('Scene preview ready.')
        controls()
        if (focusStyle) f.sceneStyle.focus()
      } catch (e) {
        if (!current() || ticket !== revision) return
        status('')
        error(e)
      }
    }, 100)
  }
  function syncActor() {
    const id = scene?.player?.assetId || ''
    for (const option of [...f.stageActor.options]) if (option.dataset.savedActor) option.remove()
    if (id && !actors.some(a => a.id === id)) {
      const option = new Option(assetName(id), id)
      option.dataset.savedActor = ''
      f.stageActor.add(option)
    }
    f.stageActor.value = id
    f.stageDirectionMode.value=scene?.player?.directionMode??''
    f.stageWalkSpeed.value=scene?.player?.walkSpeed??''
    f.stageRunSpeed.value=scene?.player?.runSpeed??''
    f.stageWalkProjectionY.value=scene?.player?.walkProjectionY??''
    f.stageAuthoredAnchor.checked=scene?.player?.anchorMode==='authored'
    f.stageCarrySpeed.value=scene?.player?.carry?.carrySpeed??''
    if(scene?.player?.carry)$('#stage-carry-control').open=true
    const field=scene?.player?.field
    f.stageFieldMode.value=field?.mode??'down-right'
    f.stageFieldDug.value=field?.dugAssetId??''
    f.stageFieldWet.value=field?.wetAssetId??''
    f.stageFieldCells.value=cellText(field?.cells)
    f.stageCultivation.checked=Boolean(field?.cultivation)
    // Options are populated in controls() even when opening a different saved scene.
    f.stageSeedAsset.replaceChildren(new Option(assetName(field?.cultivation?.seedAssetId)??'',field?.cultivation?.seedAssetId??''))
    f.stageCropAsset.replaceChildren(new Option(assetName(field?.cultivation?.cropAssetId)??'',field?.cultivation?.cropAssetId??''))
    f.stageRipeCells.value=cellText(field?.cultivation?.ripeCells)
    if(field)$('#stage-field-control').open=true
  }
  function chooseMap(id) {
    const map = maps.find(a => a.id === id)
    if (!map) return
    f.stageMap.value = id
    brushPoints=[]
    editingId = undefined
    f.stageName.value = t('New scene')
    const player = scene?.player ? structuredClone(scene.player) : undefined
    if(player){delete player.carry;delete player.field} // New map has no selected world prop or field.
    scene = { ...(player ? { player } : {}), mapId: id, spawn: [Math.floor(map.grid[0].length / 2), Math.floor(map.grid.length / 2)], props: [], blocked: [] }
    board.replaceChildren()
    syncActor()
    syncProps()
    schedule()
  }
  async function edit(x, y, mode) {
    const here = scene.props.map((p, i) => ({ p, i })).filter(({ p }) => coord(...cellOf(p)) === coord(x,y)).at(-1)
    const point = { x: x * tile + tile / 2, y: (y + 1) * tile - 6 }
    let nextSelected
    if (mode === 'spawn') scene.spawn = [x, y]
    else if (mode === 'blocked') {
      const index = scene.blocked.findIndex(([a,b]) => a === x && b === y)
      if (index < 0) {
        scene.blocked.push([x,y])
        if(scene.terrainCollision)scene.terrainCollision.passable=scene.terrainCollision.passable.filter(([a,b])=>a!==x||b!==y)
      } else scene.blocked.splice(index,1)
    } else if(mode==='passable'&&scene.terrainCollision) {
      const cells=scene.terrainCollision.passable,index=cells.findIndex(([a,b])=>a===x&&b===y)
      if(index<0){
        cells.push([x,y])
        scene.blocked=scene.blocked.filter(([a,b])=>a!==x||b!==y)
      }else cells.splice(index,1)
    } else if (mode === 'place' && f.stageProp.value) {
      if (scene.props.length >= 32) return error(Error(t('A scene can contain up to 32 props.')))
      const a=props.find(a=>a.id===f.stageProp.value)
      let prop = { assetId: f.stageProp.value, ...point }
      if(a?.buildingConstruction){
        if(f.stageCollision.checked){
          const version=s.version,ticket=revision,sceneRef=scene
          busy=true;controls();$('#err').textContent=''
          try{
            const {result}=await api('building_constructor.placement',{assetId:a.id,...point,expectedVersion:version})
            if(!current()||version!==s.version||ticket!==revision||scene!==sceneRef)return
            prop=result.prop
          }catch(e){error(e);return}finally{busy=false;if(current())controls()}
        }else{
          const anchor=a.anchor??a.pivot??[.5,1]
          prop.anchor=[Math.round(anchor[0]*a.width),Math.round(anchor[1]*a.height)]
        }
      }else if (f.stageCollision.checked) prop.collision = { width: 16, height: 12 }
      nextSelected = scene.props.push(prop) - 1
    } else if(mode==='animate'&&f.stageAnimatedProp.value){
      if(scene.player?.carry||scene.player?.field)return error(Error(t('Animated decor is not yet compatible with carry or field actions.')))
      if(scene.props.length>=32)return error(Error(t('A scene can contain up to 32 props.')))
      const asset=(s.p?.assets??project.assets).find(a=>a.id===f.stageAnimatedProp.value)
      if(f.stageAnimatedPhase.value===''||!f.stageAnimatedPhase.reportValidity())return
      const root=f.stageFixedRoot.checked?scenePropRootFootprint(asset):null
      if(f.stageFixedRoot.checked&&!root)return error(Error(t('Choose a prop with an authored integer root footprint.')))
      const animation={tag:f.stageAnimatedClip.value,phaseMs:Number(f.stageAnimatedPhase.value),...(root?{collisionMode:'fixed-root'}:{})}
      if(!scenePropAnimationPlan(asset,animation))return error(Error(t('Choose a supported animated decor loop and phase.')))
      const sourceAnchor=asset.anchor??asset.pivot??[.5,1]
      const anchor=[Math.round(sourceAnchor[0]*asset.width),Math.round(sourceAnchor[1]*asset.height)]
      nextSelected=scene.props.push({assetId:asset.id,...point,anchor:root?.anchor??anchor,animation,...(root?{collisionFootprints:[root.box]}:{})})-1
    } else if (mode === 'move' && f.placedProp.value !== '') {
      nextSelected = Number(f.placedProp.value)
      Object.assign(scene.props[nextSelected], point)
    } else if (mode === 'remove' && here) {
      const carry=scene.player?.carry
      if(carry?.propIndex===here.i){delete scene.player.carry;f.stageCarrySpeed.value=''}
      else if(carry&&carry.propIndex>here.i)carry.propIndex--
      scene.props.splice(here.i, 1)
    }
    else return
    syncProps(nextSelected)
    schedule()
    board.querySelector('[data-stage-cell="' + coord(x,y) + '"]')?.focus({ preventScroll: true })
  }
  form.addEventListener('submit', event => event.preventDefault())
  form.addEventListener('input',event=>{
    if(['variantMember','variantSeed','variantDistance','stageName'].includes(event.target.name)){clearVariants();controls()}
    if(['brushSeed','brushRadius','brushSpacing','brushCount','brushDistance','brushTerrain','brushSource','brushAvoidPath'].includes(event.target.name))invalidatePreset()
    if(event.target.name?.startsWith('brush')||event.target.name==='stageName'){clearBrush();paintBrush();controls()}
  })
  form.addEventListener('change', event => {
    if(event.target===f.stageAnimatedProp||event.target===f.stageAnimatedClip)f.stageAnimatedPhase.value='0'
    if(event.target===f.stageAnimatedProp||event.target===f.stageAnimatedClip||event.target===f.stageMode)f.stageFixedRoot.checked=false
    if(event.target===f.stageMode||event.target===f.stageProp||event.target===f.stageCollision||event.target===f.stageAnimatedProp||event.target===f.stageAnimatedClip||event.target===f.stageFixedRoot){controls()}
    if(event.target===f.brushLibraryAsset||event.target===f.brushPreset)controls()
    if (event.target === f.stageMap) chooseMap(f.stageMap.value)
    if(event.target===f.stageTerrainClass&&scene){
      if(f.stageTerrainClass.value)scene.terrainCollision={blockedClass:f.stageTerrainClass.value,passable:scene.terrainCollision?.passable??[]}
      else delete scene.terrainCollision
      schedule()
    }
    if(event.target===f.stagePathAsset&&scene)changePathAsset(f.stagePathAsset.value)
    if(event.target===f.stagePathLayer&&scene?.pathOverlay){
      const asset=pathSources().find(a=>a.id===scene.pathOverlay.assetId)
      if(pathLayers(asset).some(l=>l.id===f.stagePathLayer.value)){scene.pathOverlay.layerId=f.stagePathLayer.value;schedule()}
    }
    if (event.target === f.placedProp) { syncFootprint(); syncSelectedAnimation(); paint(); controls() }
    if (event.target === f.sceneStyle && scene) applySceneStyle(f.sceneStyle.value, false)
    if (event.target === f.propStyle && scene && linked(scene.props[f.placedProp.value])) {
      const p=scene.props[f.placedProp.value]
      if (f.propStyle.value) p.style=f.propStyle.value
      else delete p.style
      schedule()
    }
    if([f.stageFieldMode,f.stageCultivation,f.stageSeedAsset,f.stageCropAsset,f.stageRipeCells].includes(event.target))controls()
    if(event.target===f.stageCarryMode&&scene?.player?.carry){
      if(f.stageCarryMode.value==='three')scene.player.carry.mode='three'
      else delete scene.player.carry.mode
      schedule()
    }
    if(event.target===f.stageCarryProp&&scene?.player){
      if(scene.props.some(p=>p.animation))return
      if(f.stageCarryProp.value===''){delete scene.player.carry;f.stageCarrySpeed.value=''}
      else {
        const index=Number(f.stageCarryProp.value),prop=scene.props[index],asset=(s.p?.assets??project.assets).find(a=>a.id===prop?.assetId)
        if(!prop||!asset)return
        // The pilot uses a whole-pixel foot anchor, explicitly visible in preview.
        prop.anchor=[Math.floor(asset.width/2),asset.height]
        const carrySpeed=scene.player.carry?.carrySpeed??Math.min(8,scene.player.walkSpeed)
        const mode=scene.player.carry?.mode
        scene.player.carry={propIndex:index,carrySpeed,...(mode?{mode}:{})};f.stageCarrySpeed.value=String(carrySpeed)
      }
      schedule()
    }
    if(event.target===f.stageDirectionMode&&scene?.player){
      if(f.stageDirectionMode.value==='eight')scene.player.directionMode='eight'
      else {delete scene.player.directionMode;delete scene.player.runSpeed;delete scene.player.carry;delete scene.player.field;f.stageFieldMode.value='down-right';f.stageCultivation.checked=false;f.stageSeedAsset.value=f.stageCropAsset.value=f.stageRipeCells.value='';f.stageRunSpeed.value='';f.stageCarrySpeed.value=''}
      schedule()
    }
    if(event.target===f.stageAuthoredAnchor&&scene?.player){
      if(f.stageAuthoredAnchor.checked)scene.player.anchorMode='authored'
      else {delete scene.player.anchorMode;delete scene.player.carry;delete scene.player.field;f.stageFieldMode.value='down-right';f.stageCultivation.checked=false;f.stageSeedAsset.value=f.stageCropAsset.value=f.stageRipeCells.value='';f.stageCarrySpeed.value=''}
      schedule()
    }
    if (event.target === f.stageActor && scene) {
      if (f.stageActor.value) scene.player = { assetId: f.stageActor.value }
      else delete scene.player
      syncActor()
      schedule()
    }
  })
  f.stageCarrySpeed.addEventListener('input',()=>{
    if(!scene?.player?.carry||!current())return
    if(f.stageCarrySpeed.checkValidity()&&f.stageCarrySpeed.value!=='')scene.player.carry.carrySpeed=f.stageCarrySpeed.valueAsNumber
    schedule()
  })
  f.stageWalkSpeed.addEventListener('input',()=>{
    if(!scene?.player||!current())return
    if(f.stageWalkSpeed.checkValidity()){
      if(f.stageWalkSpeed.value==='')delete scene.player.walkSpeed
      else scene.player.walkSpeed=f.stageWalkSpeed.valueAsNumber
    }
    schedule()
  })
  f.stageRunSpeed.addEventListener('input',()=>{
    if(!scene?.player||!current())return
    if(f.stageRunSpeed.checkValidity()){
      if(f.stageRunSpeed.value==='')delete scene.player.runSpeed
      else scene.player.runSpeed=f.stageRunSpeed.valueAsNumber
    }
    schedule()
  })
  f.stageWalkProjectionY.addEventListener('input',()=>{
    if(!scene?.player||!current())return
    if(f.stageWalkProjectionY.checkValidity()){
      if(f.stageWalkProjectionY.value==='')delete scene.player.walkProjectionY
      else scene.player.walkProjectionY=f.stageWalkProjectionY.valueAsNumber
    }
    schedule()
  })
  function applySceneStyle(value, moveFocus = true) {
    if (value) scene.style=value
    else delete scene.style
    f.sceneStyle.value=value
    schedule(moveFocus)
  }
  form.addEventListener('click', async event => {
    if (busy || !current()) return
    const button = event.target.closest('button')
    if (button?.dataset.stageCell && scene) {
      const [x,y]=button.dataset.stageCell.split(',').map(Number)
      if(f.stageMode.value==='brush'){if(event.detail===0){clearStroke();appendStroke(x*tile+tile/2,y*tile+tile/2)}return}
      return edit(x,y,f.stageMode.value)
    }
    if (button?.dataset.applySceneStyle && state()) return applySceneStyle(button.dataset.applySceneStyle)
    const key = button?.dataset.stage
    if(key==='clearField'&&scene?.player){delete scene.player.field;f.stageFieldMode.value='down-right';f.stageFieldCells.value='';f.stageCultivation.checked=false;f.stageSeedAsset.value=f.stageCropAsset.value=f.stageRipeCells.value='';schedule();return}
    if(key==='applyField'&&scene?.player&&!scene.player.carry){
      if(scene.props.some(p=>p.animation))return
      const cells=parseCells(f.stageFieldCells.value)
      if(!cells||!f.stageFieldDug.value||!f.stageFieldWet.value)
        return error(Error(t('Choose both soil tiles and enter valid one-based cell coordinates.')))
      const mode=f.stageFieldMode.value
      const views=scenePlayerViews((s.p?.assets??project.assets).find(a=>a.id===scene.player.assetId),id=>(s.p?.assets??project.assets).find(a=>a.id===id),'eight')
      const required=mode==='down-left-right'?['down','left','right']:mode==='down-right'?['down','right']:[]
      if(!required.length||!required.every(d=>fieldClipReady(views?.[d],d)))return error(Error(t('Selected field directions require matching authored Dig and Water clips.')))
      let cultivation
      if(mode==='down-left-right'&&f.stageCultivation.checked){
        if(!cultivationReady(views?.down))return error(Error(t('Planting and harvest require matching authored front clips.')))
        const seedAssetId=f.stageSeedAsset.value,cropAssetId=f.stageCropAsset.value
        const ripeCells=f.stageRipeCells.value.trim()?parseCells(f.stageRipeCells.value):[]
        const validIds=new Set([seedAssetId,cropAssetId,f.stageFieldDug.value,f.stageFieldWet.value])
        if(!seedAssetId||!cropAssetId||validIds.size!==4)return error(Error(t('Choose distinct soil, seed and crop assets.')))
        const nominated=new Set(cells.map(p=>p.join(',')))
        if(!ripeCells||new Set(ripeCells.map(p=>p.join(','))).size!==ripeCells.length||!ripeCells.every(p=>nominated.has(p.join(','))))
          return error(Error(t('Initially ripe cells must be unique nominated field cells.')))
        cultivation={seedAssetId,cropAssetId,ripeCells}
      }
      scene.player.field={mode,cells,dugAssetId:f.stageFieldDug.value,wetAssetId:f.stageFieldWet.value,...(cultivation?{cultivation}:{})}
      if(mode==='down-right'){f.stageCultivation.checked=false;f.stageSeedAsset.value=f.stageCropAsset.value=f.stageRipeCells.value=''}
      schedule();return
    }
    if(key==='brushAddMember'){
      const a=availableLibrary().find(a=>a.id===f.brushLibraryAsset.value)
      if(!a||libraryMembers.some(m=>m.assetId===a.id)||libraryMembers.length>=8)return
      const normalized=a.anchor??[0.5,1],anchor=[Math.round(normalized[0]*a.width),Math.round(normalized[1]*a.height)]
      const m={assetId:a.id,anchor}
      if(a.collision){
        const {x,y,width,height}=a.collision,dx=Math.round(x+width/2-anchor[0]),dy=Math.round(y+height/2-anchor[1])
        if([width,height].every(v=>Number.isInteger(v)&&v>=1&&v<=64)&&Math.abs(dx)<=256&&Math.abs(dy)<=256)m.collisionFootprints=[{dx,dy,width,height}]
      }
      libraryMembers.push(m);invalidatePreset();renderLibraryMembers();controls();return
    }
    if(key==='brushDeletePreset'){
      const id=f.brushPreset.value
      if(!id)return
      busy=true;controls()
      try{
        await change('scene.prop_brush_preset.delete',{presetId:id})
        if(!current())return
        if(loadedPresetId===id){loadedPresetId=null;activePresetId=null;loadedPresetStatus=null;f.brushPresetName.value=''}
        f.brushPreset.value='';clearBrush();presetStatus('Brush preset removed. Source assets and scenes are unchanged.');schedule();await refreshPresets()
      }catch(e){error(e)}finally{busy=false;if(current())controls()}
      return
    }
    if(key==='brushResetFamily'){
      libraryMembers=[];loadedPresetId=null;activePresetId=null;loadedPresetStatus=null
      f.brushPreset.value='';f.brushPresetName.value='';clearBrush();renderLibraryMembers();presetStatus('New unsaved brush family.');controls();return
    }
    if(['brushLoadPreset','brushNewPreset','brushUpdatePreset'].includes(key)){
      if(key!=='brushLoadPreset'&&(!validLibrary()||![f.brushSeed,f.brushRadius,f.brushSpacing,f.brushCount,f.brushDistance].every(i=>i.reportValidity())))return
      busy=true;controls();$('#err').textContent=''
      try{
        let preset
        if(key==='brushLoadPreset'){
          const {result}=await api('scene.prop_brush_preset.get',{presetId:f.brushPreset.value})
          preset=result.preset
        }else{
          const result=await change('scene.prop_brush_preset.save',{name:f.brushPresetName.value.trim(),members:libraryMembers,settings:brushSettings(),...(key==='brushUpdatePreset'?{presetId:loadedPresetId}:{})})
          preset=result.preset
          if(!preset){const data=await api('scene.prop_brush_preset.get',{presetId:result.presetId});preset=data.result.preset}
          schedule()
        }
        if(!current())return
        libraryMembers=structuredClone(preset.members);loadedPresetId=preset.id;activePresetId=preset.id
        f.brushPresetName.value=preset.name;f.brushSource.value='library';loadBrushSettings(preset.settings);clearBrush();renderLibraryMembers();paintBrush()
        await refreshPresets()
        const stateOf=brushPresets.find(p=>p.id===preset.id)?.status??preset.status
        activePresetId=preset.id;loadedPresetStatus=stateOf
        presetStatus(stateOf==='ready'?'Brush preset ready.':'Preset needs review: {status}.',{status:t(stateOf??'stale')})
        if(stateOf!=='ready'&&preset.issues?.length)$('#stage-brush-preset-status').textContent+=' '+preset.issues.map(issue=>assetName(issue.assetId)+': '+t(issue.reason)).join(' · ')
      }catch(e){error(e)}finally{busy=false;if(current())controls()}
      return
    }
    if(key==='brushStart'){f.stageMode.value='brush';controls();board.scrollIntoView({block:'nearest'});return}
    if(key==='brushStop'){f.stageMode.value='spawn';controls();return}
    if(key==='brushClear'){clearStroke();return}
    if (key === 'makeMap') return openTileset?.()
    if(key==='animationPhase'){
      const prop=scene?.props[f.placedProp.value]
      if(!prop?.animation||f.stageSelectedAnimationPhase.value===''||!f.stageSelectedAnimationPhase.reportValidity())return
      const candidate={...prop.animation,phaseMs:Number(f.stageSelectedAnimationPhase.value)}
      const asset=(s.p?.assets??project.assets).find(a=>a.id===prop.assetId)
      if(!scenePropAnimationPlan(asset,candidate))return error(Error(t('Choose a supported animated decor loop and phase.')))
      prop.animation=candidate;schedule();return
    }
    if (button?.dataset.stageRemoveFootprint!==undefined) {
      const prop=scene?.props[f.placedProp.value]
      if (!prop?.collisionFootprints||(prop.collisionFootprints.length??0)>4) return
      prop.collisionFootprints.splice(Number(button.dataset.stageRemoveFootprint),1)
      if (!prop.collisionFootprints.length)delete prop.collisionFootprints
      syncFootprint();schedule();return
    }
    if(key==='addFootprint'){
      const prop=scene?.props[f.placedProp.value]
      if(!prop||prop.animation||prop.collision||(prop.collisionFootprints?.length??0)>=4)return
      if(![f.stageBoxW,f.stageBoxH,f.stageOffsetX,f.stageOffsetY].every(input=>input.value!==''&&input.reportValidity()))return
      const box={dx:Number(f.stageOffsetX.value),dy:Number(f.stageOffsetY.value),width:Number(f.stageBoxW.value),height:Number(f.stageBoxH.value)}
      ;(prop.collisionFootprints??=[]).push(box)
      syncFootprint();schedule();return
    }
    if (key === 'box' || key === 'clearBox') {
      const prop = scene?.props[f.placedProp.value]
      if (!prop || prop.animation) return
      if (key === 'clearBox') {delete prop.collision;delete prop.collisionFootprints}
      else {
        if (prop.collisionFootprints) return
        if (!f.stageBoxW.value || !f.stageBoxH.value || !f.stageBoxW.reportValidity() || !f.stageBoxH.reportValidity()) return
        prop.collision={width:Number(f.stageBoxW.value),height:Number(f.stageBoxH.value)}
      }
      syncFootprint()
      schedule()
      return
    }
    if(key==='brushPreview'||key==='brushSave'){
      if(!state())return
      if(key==='brushPreview'&&f.brushSource.value==='library'&&(['stale','missing'].includes(loadedPresetStatus)||!validLibrary()))return
      if(key==='brushPreview'&&![f.brushSeed,f.brushRadius,f.brushSpacing,f.brushCount,f.brushDistance].every(i=>i.reportValidity()))return
      if(key==='brushSave'&&(!reviewedBrush||reviewedBrush.version!==s.version||reviewedBrush.revision!==revision||!f.stageName.reportValidity()))return
      const version=s.version,ticket=revision
      busy=true;controls();$('#err').textContent=''
      try{
        if(key==='brushPreview'){
          clearBrush()
          const request={scene:accepted.scene,members:chosenBrush(),points:structuredClone(brushPoints),...brushSettings(),expectedVersion:version}
          const pinned=f.brushSource.value==='library'&&activePresetId
          const {result}=await api(pinned?'scene.prop_brush_preset.preview':'scene.prop_brush.preview',pinned?{presetId:activePresetId,scene:accepted.scene,points:request.points,expectedVersion:version}:request)
          if(!current()||version!==s.version||ticket!==revision)return
          const images=$('#stage-brush-images')
          for(const [data,title] of [[board.querySelector('img')?.src,'Original appearance'],['data:image/png;base64,'+result.data,'Effect preview']]){
            const figure=document.createElement('figure');figure.style.cssText='margin:0;max-width:100%;flex:1 1 260px'
            const image=document.createElement('img');image.src=data;image.alt=t(title);image.style.cssText='width:100%;image-rendering:pixelated'
            const caption=document.createElement('figcaption');caption.textContent=t(title);figure.append(caption,image);images.append(figure)
          }
          const added=result.scene.props.length-accepted.scene.props.length
          $('#stage-brush-status').textContent=t('Requested props: {requested}. Added: {added}. Unplaced: {unplaced}.',{requested:request.requestedCount,added,unplaced:request.requestedCount-added})
          const constraints=document.createElement('p');constraints.className='muted';constraints.style.cssText='flex-basis:100%;overflow-wrap:anywhere'
          const reasonLabels={pathOverlay:'Visible path excluded',outsideStroke:'Outside stroke',blockedCell:'Blocked cell',spawnCell:'Player spawn',terrainCell:'Terrain restriction',spacing:'Minimum spacing',worldBounds:'Map boundaries',colliderOverlap:'Collision overlap',spawnClearance:'Spawn clearance'}
          const reasons=Object.entries(result.rejected??{}).filter(([,count])=>count).map(([reason,count])=>t(reasonLabels[reason]??reason)+': '+count)
          constraints.textContent=t('Candidate checks: {attempts}.',{attempts:result.attempts})+(reasons.length?' · '+reasons.join(' · '):'')+(result.capacityLimited?' · '+t('Scene prop limit reached.'):'')
          images.append(constraints)
          if(added)reviewedBrush={scene:result.scene,version,revision:ticket}
        }else{
          const reviewed=reviewedBrush
          const result=await change('scene.stage.save',{scene:reviewed.scene,expectedVersion:reviewed.version,name:f.stageName.value,...(editingId?{replaceAssetId:editingId}:{})},true)
          if(!current())return
          scene=structuredClone(reviewed.scene);editingId=result.assetId
          brushPoints=[];f.stageMode.value='spawn'
          refreshSaved();syncProps();schedule()
        }
      }catch(e){
        if(activePresetId&&key==='brushPreview'&&e.code==='CONFLICT'){
          try{const {result}=await api('scene.prop_brush_preset.get',{presetId:activePresetId});loadedPresetStatus=result.preset.status
            if(loadedPresetStatus!=='ready')presetStatus('Preset needs review: {status}.',{status:t(loadedPresetStatus)})}
          catch{}
        }
        clearBrush();error(e)
      }
      finally{busy=false;if(current())controls()}
      return
    }
    if(key==='variantPreview'||key==='variantSave'){
      if(!state())return
      if(key==='variantPreview'&&(!f.variantSeed.reportValidity()||!f.variantDistance.reportValidity()))return
      if(key==='variantSave'&&(!reviewedVariants||reviewedVariants.version!==s.version||reviewedVariants.revision!==revision||!f.stageName.reportValidity()))return
      const version=s.version,ticket=revision
      busy=true;controls();$('#err').textContent=''
      try{
        if(key==='variantPreview'){
          clearVariants()
          const request={scene:accepted.scene,families:[{id:'selected-variants',members:chosenVariants()}],seed:f.variantSeed.valueAsNumber,maxNeighborDistance:f.variantDistance.valueAsNumber,expectedVersion:version}
          const {result}=await api('scene.prop_variants.preview',request)
          if(!current()||version!==s.version||ticket!==revision)return
          const images=$('#stage-variant-images')
          for(const [data,title] of [[board.querySelector('img')?.src,'Original appearance'],['data:image/png;base64,'+result.data,'Effect preview']]){
            const figure=document.createElement('figure');figure.style.cssText='margin:0;max-width:100%;flex:1 1 260px'
            const image=document.createElement('img');image.src=data;image.alt=t(title);image.style.cssText='width:100%;image-rendering:pixelated'
            const caption=document.createElement('figcaption');caption.textContent=t(title);figure.append(caption,image);images.append(figure)
          }
          $('#stage-variant-status').textContent=t('Repeated nearby pairs: {before} → {after}. Replaced props: {count}. Rejected candidate placements: {rejected}.',{before:result.beforeSameNeighborPairs,after:result.afterSameNeighborPairs,count:result.changes.length,rejected:result.ineligiblePlacements})
          if(result.changes.length){
            reviewedVariants={scene:result.scene,version,revision:ticket}
            const list=document.createElement('p');list.className='muted'
            list.style.cssText='overflow-wrap:anywhere;flex-basis:100%'
            list.textContent=result.changes.map(c=>t('Placement #{index}: {from} → {to}',{index:c.index+1,from:assetName(c.from),to:assetName(c.to)})).join(' · ')
            images.append(list)
          }
        }else{
          const reviewed=reviewedVariants
          const result=await change('scene.stage.save',{scene:reviewed.scene,expectedVersion:reviewed.version,name:f.stageName.value,...(editingId?{replaceAssetId:editingId}:{})},true)
          if(!current())return
          scene=structuredClone(reviewed.scene);editingId=result.assetId
          refreshSaved();syncProps();schedule()
        }
      }catch(e){clearVariants();error(e)}
      finally{busy=false;if(current())controls()}
      return
    }
    if (!['open','save','copy','export','phaser','compare'].includes(key) || (key !== 'open' && !state())) return
    if ((key === 'save' || key === 'copy') && !f.stageName.reportValidity()) return
    clearTimeout(timer)
    busy = true
    controls()
    $('#err').textContent = ''
    try {
      if (key === 'open') {
        $('#stage-style-comparison').hidden = true
        status('Rendering…')
        const savedScene = saved.find(a => a.id === f.stageSaved.value)
        if (!savedScene) return
        const { result } = await api('scene.stage.preview', { assetId: savedScene.id, expectedVersion: s.version })
        if (!current()) return
        scene = result.scene
        if(scene.pathOverlay)$('#stage-path-overlay').open=true
        if(scene.terrainCollision)$('#stage-terrain-collision').open=true
        brushPoints=[]
        editingId = savedScene.id
        f.stageName.value = savedScene.name
        f.stageMap.value = scene.mapId
        syncActor()
        syncProps()
        syncVariants()
        paint()
        receive(result)
        accepted = { scene: structuredClone(scene), version: s.version, revision: ++revision }
        status('Scene preview ready.')
      } else {
        const args = { scene: accepted.scene, expectedVersion: accepted.version }
        if (key === 'compare') {
          const focused = scene.props[f.placedProp.value]
          const center = linked(focused)&&!focused.style ? Number(f.placedProp.value)
            : scene.props.findIndex(p=>linked(p)&&!p.style)
          const {result} = await api('scene.stage.compare_styles',{...args,...(center>=0?{focusPropIndex:center}:{})})
          if (!current()) return
          const cards=result.items.map(item=>{
            const fig=document.createElement('figure'), img=document.createElement('img'), caption=document.createElement('figcaption')
            caption.textContent=t(item.label)
            img.alt=t(item.label)
            img.width=result.viewport.width
            img.height=result.viewport.height
            img.src='data:image/png;base64,'+item.data
            const use=document.createElement('button')
            use.type='button'
            use.dataset.applySceneStyle=item.id
            use.textContent=t('Use {style} in this scene',{style:t(item.label)})
            fig.append(caption,img,use)
            return fig
          })
          $('#stage-style-views').replaceChildren(...cards)
          $('#stage-style-comparison').hidden=false
          $('#stage-style-views').focus()
        } else if (key === 'save' || key === 'copy') {
          const replacing=key==='save'&&!!editingId
          let name=f.stageName.value
          if(key==='copy'&&saved.some(a=>a.name===name)){
            const base=name
            let number=1
            do {
              const suffix=' · '+t('Copy')+(number>1?' '+number:'')
              name=base.slice(0,96-suffix.length)+suffix
              number++
            } while(saved.some(a=>a.name===name))
          }
          const result=await change('scene.stage.save',{...args,name,...(replacing?{replaceAssetId:editingId}:{})},true)
          if (!current()) return
          editingId=result.assetId
          f.stageName.value=name
          refreshSaved()
          accepted.version = s.version
          status(replacing?'Saved changes to this scene.':key==='copy'?'Scene copy saved.':'Scene saved to Asset Library.')
        } else {
          const { result } = await api('scene.stage.export', key === 'phaser' ? { ...args, target: 'phaser' } : args)
          if (!current()) return
          download(result)
          if (key === 'phaser') return status('Phaser ZIP downloaded.')
          status(result.terrainMode === 'tilemap'
            ? 'Godot ZIP downloaded. Edit terrain-editable.tscn and press F5 to play.'
            : 'Godot scene ZIP downloaded.')
        }
      }
    } catch (e) { error(e) }
    finally { busy = false; if (current()) controls() }
  })
  if (f.stageSaved && selected?.sceneStage) f.stageSaved.value = selected.id
  if (openSavedOnStart && saved.some(a => a.id === selected?.id)) {
    // Use the same guarded read as the Open saved scene button. Do not stage a default map.
    $('[data-stage=open]').click()
  } else chooseMap(maps.find(a => a.id === selected?.id)?.id ?? maps[0]?.id)
  controls()
  refreshPresets().catch(()=>{})
  const heading = $('#dialog-title')
  heading.tabIndex = -1
  heading.focus({ preventScroll: true })
  // Workspace polling normally pauses behind dialogs. Track versions while this
  // editor is open without replacing the user's working scene draft.
  let polling = false
  const freshness = setInterval(async () => {
    if (!current()) return clearInterval(freshness)
    if (polling || busy || !scene || document.hidden || !load || mustReopen) return
    const source = s.p.assets.find(a=>a.id===scene.mapId)
    if (!scene.terrainCollision&&!scene.pathOverlay && !s.p.assets.some(a=>a.id===source?.atlasId && a.tileset?.rendererRevision===4)) return
    polling = true
    try {
      const versionBefore = s.version
      const {version} = await (await fetch('/api/version?projectId=' + encodeURIComponent(projectId))).json()
      if (!current() || busy || s.version !== versionBefore || version === versionBefore) return
      const checkedMap = scene.mapId
      const beforeMap = s.p.assets.find(a=>a.id===checkedMap)
      const checkedScene = editingId
      const beforeScene = s.p.assets.find(a=>a.id===checkedScene)
      await load()
      if (!current() || busy || scene?.mapId !== checkedMap || editingId !== checkedScene) return
      const afterMap = s.p.assets.find(a=>a.id===checkedMap)
      const afterScene = s.p.assets.find(a=>a.id===checkedScene)
      const sameLayout = afterMap && beforeMap && afterMap.atlasId === beforeMap.atlasId &&
        JSON.stringify(afterMap.grid) === JSON.stringify(beforeMap.grid)
      const sameSavedScene = !checkedScene || (beforeScene && afterScene && beforeScene.name === afterScene.name &&
        JSON.stringify(beforeScene.sceneStage) === JSON.stringify(afterScene.sceneStage))
      if (!sameLayout || !sameSavedScene) {
        mustReopen = true
        clearTimeout(timer)
        revision++
        accepted = undefined
        refreshSaved(checkedScene)
        controls()
        status('The saved scene or map layout changed in another tab. Close and reopen Scene Editor before saving.')
        return
      }
      refreshSaved()
      schedule()
    } catch { /* The current preview remains usable when the local server reconnects. */ }
    finally { polling = false }
  }, 1500)
}
