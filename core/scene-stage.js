import { z, id, int, label, register } from './registry.js'
import { bitmap, blit, bounds, check, png } from './raster.js'
import { digest, findAsset } from './store.js'
import { zip, jsonFile } from './pack.js'
import { sceneGodotProjectFiles } from './scene-godot-project.js'
import { scenePhaserProjectFiles } from './scene-phaser-project.js'
import { godotEditableFilenames, tilesetGodotProjectFiles } from './tileset-godot-project.js'
import { linkedTerrainExport } from './tileset-pilot.js'

const tileSize = 32
const stageSize = 32
const tileCoordinate = int(0, stageSize - 1)
const cell = z.tuple([tileCoordinate,tileCoordinate])
const point = int(0, stageSize * tileSize)
const collisionSpec = z.strictObject({ width: int(1,64), height: int(1,64) })
const sceneSchema = z.strictObject({
  mapId: id,
  spawn: cell,
  props: z.array(z.strictObject({ assetId: id, x: point, y: point, collision: collisionSpec.optional() })).max(32),
  blocked: z.array(cell).max(stageSize ** 2),
})
const fields = { scene: sceneSchema.optional(), assetId: id.optional() }

function prepare(ctx, o) {
  check(Boolean(o.scene) !== Boolean(o.assetId), 'Choose a scene draft or saved scene')
  const {p,store} = ctx
  const saved = o.assetId ? findAsset(p,o.assetId) : null
  check(!saved || saved.sceneStage, 'Choose a saved scene stage')
  const scene = sceneSchema.parse(saved ? saved.sceneStage : o.scene)
  const map = findAsset(p,scene.mapId)
  check(map.atlasId && map.tileSize === tileSize && Array.isArray(map.grid) && map.grid.length,
    'Choose a linked 32px tilemap from Tileset Creator')
  const atlas = findAsset(p,map.atlasId)
  check(atlas.tileset?.tileSize === tileSize, 'Scene tilemap has no compatible atlas')
  const columns=map.grid[0].length, rows=map.grid.length
  const width=columns*tileSize, height=rows*tileSize
  check(columns>0 && columns<=stageSize && rows<=stageSize &&
    map.grid.every(row => typeof row === 'string' && row.length === columns && /^[01]+$/.test(row)) &&
    width===map.width && height===map.height, 'Scene tilemap dimensions must match a 1–32 cell grid')
  const inGrid = ([x,y]) => x<columns && y<rows
  check(inGrid(scene.spawn), 'Player start is outside the map')
  check(scene.blocked.every(inGrid), 'Blocked cell is outside the map')
  const blocked = new Set(scene.blocked.map(p => p.join(',')))
  check(blocked.size===scene.blocked.length, 'Duplicate blocked cell')
  check(!blocked.has(scene.spawn.join(',')), 'Player start is blocked')
  const terrain=store.render(map)
  const playerX = scene.spawn[0]*tileSize+16, playerY = scene.spawn[1]*tileSize+16
  const propRasters=new Map()
  const props=scene.props.map((entry,i) => {
    const asset=findAsset(p,entry.assetId)
    check(!asset.atlasId && !asset.tileset && !asset.sceneStage &&
      asset.width<=256 && asset.height<=256 && asset.frames.length===1, 'Choose a static prop sprite up to 256×256')
    check(entry.x>=0 && entry.x<width && entry.y>0 && entry.y<height, 'Prop foot anchor is outside the map')
    if (entry.collision) {
      const rx=entry.collision.width/2, ry=entry.collision.height/2
      check(entry.x-rx>=0 && entry.x+rx<=width && entry.y-ry>=0 && entry.y+ry<=height,
        'Prop collision footprint extends outside the map')
      const dx=Math.max(0,Math.abs(playerX-entry.x)-rx),dy=Math.max(0,Math.abs(playerY-entry.y)-ry)
      check(dx*dx+dy*dy>25, 'Player start overlaps a prop collision footprint')
    }
    if (!propRasters.has(asset.id)) {
      const raster=store.render(asset)
      check(bounds(raster), 'Prop has no visible pixels')
      propRasters.set(asset.id,raster)
    }
    return {...entry, raster:propRasters.get(asset.id), image:'prop-'+i+'.png'}
  })
  const preview=blit(bitmap(width,height),terrain)
  for (const {x,y,raster} of props.slice().sort((a,b)=>a.y-b.y)) {
    blit(preview,raster,Math.floor(x-raster.w/2),y-raster.h)
  }
  return {scene,map,width,height,terrain,props,preview}
}
const publicResult = p => ({ scene:p.scene,width:p.width,height:p.height,tileSize })
const example = {scene:{mapId:'existing-tileset-map',spawn:[1,1],blocked:[],props:[]}}
register('scene.stage.preview','Preview a linked tilemap, static props, blocked cells and player start without writing.',
  fields,example,(ctx,o) => {
    const p=prepare(ctx,o)
    return {...publicResult(p),data:png(p.preview).toString('base64'),mimeType:'image/png',fileName:'scene-preview.png'}
  },'read')

register('scene.stage.save','Save the editable scene layout as a separate asset, without modifying source terrain or props.',
  {...fields,name:label.optional()},example,(ctx,o) => {
    const p=prepare(ctx,o)
    const references=[...new Set([p.scene.mapId,...p.scene.props.map(prop=>prop.assetId)])]
    const saved=ctx.store.add(ctx.p,o.name??'Playable scene','Environments',[{name:'Scene preview',image:p.preview}],
      {sceneStage:p.scene,references,tileSize,source:'Scene Editor'})
    saved.layers[0].locked=true
    return {...publicResult(p),assetId:saved.id}
  })

register('scene.stage.export','Export a playable Godot 4 project (default) or a standalone offline Phaser 4 project. Phaser needs a linked 32px Tileset Creator map.',
  {...fields,target:z.enum(['godot','phaser']).default('godot')},example,(ctx,o) => {
    const p=prepare(ctx,o)
    const terrain=png(p.terrain)
    const editable=linkedTerrainExport(ctx,p.map,p.terrain)
    const terrainMode=editable ? 'tilemap' : 'image'
    if (o.target === 'phaser')
      check(editable, 'Phaser export needs a map saved in Tileset Creator. Save or import a 32px map there first.')
    const files={}
    const props=p.props.map(({raster,assetId,...info})=>{
      const bytes=png(raster)
      files[info.image]=bytes
      return {...info,width:raster.w,height:raster.h,sha256:digest(bytes)}
    })
    const manifest={schemaVersion:1,width:p.width,height:p.height,tileSize,terrainMode,
      spawn:p.scene.spawn,blocked:p.scene.blocked,props,terrainSha256:digest(terrain)}
    let entries
    if (o.target === 'phaser') {
      entries=scenePhaserProjectFiles({manifest,...editable,props:files})
    } else {
      entries={'terrain.png':terrain,'preview.png':png(p.preview)}
      if (editable) {
        entries['atlas.png']=editable.atlas
        entries['tileset.json']=jsonFile(editable.tileset)
        entries['map.json']=jsonFile(editable.map)
        const native=tilesetGodotProjectFiles(editable.tileset,editable.map)
        for (const name of godotEditableFilenames) entries[name]=Buffer.from(native[name],'utf8')
      }
      Object.assign(entries,files)
      entries['scene.json']=jsonFile(manifest)
      for (const [name,contents] of Object.entries(sceneGodotProjectFiles({ nativeTerrain: !!editable }))) entries[name]=Buffer.from(contents,'utf8')
    }
    const archive=zip(entries,{mtime:new Date(2000,0,1)})
    return {...publicResult(p),target:o.target,terrainMode,data:archive.toString('base64'),mimeType:'application/zip',
      fileName:'playable-scene-'+o.target+'.zip'}
  },'read')
