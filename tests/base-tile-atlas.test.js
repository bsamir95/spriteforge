import test from 'node:test'
import assert from 'node:assert/strict'
import { unzipSync } from 'fflate'
import { studio } from '../sdk.js'
import { bitmap, decode, png, region, set } from '../core/raster.js'
import { brickPair } from '../scripts/fixtures/base-tiles/brick.js'

const b64 = image => png(image).toString('base64')
const grid = ['00000000','01111110','01110110','01111110','00110000','00000000']
const bytes = data => Buffer.from(data,'base64')

test('two base tiles deterministically produce all Blob47 roles, preserve pixels, and roundtrip as an authored project', async t => {
  const app = studio({ database: ':memory:' })
  t.after(() => app.close())
  const call = async (tool, args) => (await app.call(tool, args)).result
  const { foreground, background, baseTiles } = brickPair()
  const before = await call('workspace.inspect')
  const args = { baseTiles, grid }
  const preview = await call('tileset.preview', args)
  assert.deepEqual(await call('tileset.preview', args), preview)
  assert.deepEqual(await call('workspace.inspect'), before)
  assert.equal(preview.tileset.authored.assignments.length, 47)
  assert.equal(preview.validation.pairsChecked, 392)
  assert.equal(preview.validation.seams, 0)
  assert.equal(preview.validation.status, 'Passed')
  assert.deepEqual(preview.map.grid, grid)
  const src = decode(bytes(preview.sourceAtlasData))
  const extract = id => region(src,(id%8)*32,Math.floor(id/8)*32,32,32)
  assert.deepEqual(extract(preview.tileset.lookup[255]), foreground)
  assert.deepEqual(extract(48), background)
  for (const { tileId } of preview.tileset.authored.assignments) {
    const tile = extract(tileId)
    for (let i=0; i<tile.data.length; i+=4) {
      const pixel = tile.data.readUInt32BE(i)
      assert.ok([foreground, background].some(source => source.data.readUInt32BE(i) === pixel))
    }
  }
  const front = (await call('image.import',{name:'Brick',png:baseTiles.foregroundPng})).assetId
  const back = (await call('image.import',{name:'Earth',png:baseTiles.backgroundPng})).assetId
  const ids = { foregroundAssetId:front, backgroundAssetId:back }
  assert.deepEqual(await call('tileset.preview',{baseTiles:ids,grid}),preview)
  const saved = await call('tileset.save',{baseTiles:ids,grid})
  assert.deepEqual(await call('tileset.preview',{assetId:saved.assetId}),preview)
  const zip = await call('tileset.export',{assetId:saved.assetId})
  const files = unzipSync(bytes(zip.data))
  assert.deepEqual(Buffer.from(files['source-atlas.png']),bytes(preview.sourceAtlasData))
  const imported = await call('tileset.import',{data:zip.data})
  assert.deepEqual(await call('tileset.preview',{assetId:imported.assetId}),preview)
})

test('base tile input rejects mismatched joins, alpha, dimensions, and conflicts without writing', async t => {
  const app = studio({ database: ':memory:' })
  t.after(() => app.close())
  const { foreground, baseTiles } = brickPair()
  const before = await app.call('workspace.inspect')
  const fails = (args, pattern) => assert.rejects(app.call('tileset.save',args),pattern)
  await fails({baseTiles,seed:4},/choose/i)
  await fails({baseTiles:{...baseTiles,foregroundPng:b64(bitmap(16,16))}},/32×32/)
  await fails({baseTiles:{...baseTiles,foregroundPng:baseTiles.backgroundPng}},/must differ/)
  const alpha = Buffer.from(foreground.data)
  alpha[3] = 254
  await fails({baseTiles:{...baseTiles,foregroundPng:b64({...foreground,data:alpha})}},/alpha|opaque/i)
  set(foreground,12,0,[255,125,86,255])
  await fails({baseTiles:{...baseTiles,foregroundPng:b64(foreground)}},/north\/south edges differ at pixel 13/i)
  const after = await app.call('workspace.inspect')
  assert.equal(after.version,before.version)
  assert.deepEqual(after.result,before.result)
})

test('opt-in repair previews only bottom and right changes, leaves original assets intact, and does not permit bad alpha', async t => {
  const app = studio({ database: ':memory:' })
  t.after(() => app.close())
  const call = async (tool,args) => (await app.call(tool,args)).result
  const { foreground, background } = brickPair()
  set(foreground,7,31,[28,40,55,255])
  set(foreground,31,11,[84,89,99,255])
  set(foreground,31,31,[78,223,155,255])
  const original = b64(foreground)
  const fg = (await call('image.import',{name:'Uneven edge',png:original})).assetId
  const bg = (await call('image.import',{name:'Repeat ground',png:b64(background)})).assetId
  const input = { foregroundAssetId:fg, backgroundAssetId:bg }
  const before = await call('workspace.inspect')
  await assert.rejects(app.call('tileset.preview',{baseTiles:input}),/edges differ/)
  const { baseTileRepair, validation } = await call('tileset.preview',{baseTiles:{...input,repairEdges:true}})
  assert.deepEqual(await call('workspace.inspect'),before)
  assert.equal(validation.seams,0)
  assert.equal(baseTileRepair.foreground.changedPixels,3)
  assert.equal(baseTileRepair.background.changedPixels,0)
  assert.deepEqual(decode(bytes(baseTileRepair.foreground.beforePng)), foreground)
  const repaired = decode(bytes(baseTileRepair.foreground.afterPng))
  for (let y=0;y<32;y++) for (let x=0;x<32;x++) {
    assert.equal(repaired.data.readUInt32BE(4*(y*32+x)),foreground.data.readUInt32BE(4*((y%31)*32+(x%31))))
  }
  const raw = await call('canvas.read_region',{assetId:fg,x:0,y:0,width:32,height:32})
  assert.deepEqual(bytes(raw.rgba),foreground.data)
  set(foreground,31,11,[0,0,0,0])
  await assert.rejects(app.call('tileset.preview',{baseTiles:{foregroundPng:b64(foreground),backgroundPng:b64(background),repairEdges:true}}),/opaque/)
})

test('optional custom variants preserve canonical pixels, all joins, paint stability and saved ZIP metadata', async t => {
  const app = studio({ database: ':memory:' })
  t.after(() => app.close())
  const call = async (tool,args) => (await app.call(tool,args)).result
  const { baseTiles } = brickPair()
  const wide = Array.from({length:12},(_,y)=> y>=3 && y<=8 ? '001111111111111111111100' : '0'.repeat(24))
  const plain = await call('tileset.preview',{baseTiles,grid:wide})
  const styled = await call('tileset.preview',{baseTiles:{...baseTiles,variants:true},grid:wide})
  assert.equal(styled.validation.seams,0)
  assert.equal(styled.tileset.authored.variants.length,6)
  assert.equal(styled.validation.pairsChecked,plain.validation.pairsChecked+24)
  assert.deepEqual(styled.tileset.lookup,plain.tileset.lookup)
  assert.deepEqual(styled.map.grid,plain.map.grid)
  const atlas = decode(bytes(styled.sourceAtlasData))
  const sourceAtlas = decode(bytes(plain.sourceAtlasData))
  const extract = (r,id) => region(r,id%8*32,Math.floor(id/8)*32,32,32)
  for (let id=0;id<47;id++) assert.deepEqual(extract(atlas,id),extract(sourceAtlas,id))
  const options = styled.tileset.transitionVariants
  assert.equal(Object.keys(options).length,5)
  assert.equal(options[styled.tileset.lookup[255]].length,3)
  const active = styled.map.cells.filter((_,i)=>styled.map.cells[i]!==plain.map.cells[i])
  assert.ok(new Set(active).size>=3)
  assert.notEqual(styled.map.sha256.rgba,plain.map.sha256.rgba)
  const authored = { png: styled.sourceAtlasData, variants: styled.tileset.authored.variants }
  assert.deepEqual(await call('tileset.preview',{authored,grid:wide}),styled)
  const saved = await call('tileset.save',{authored,grid:wide})
  const pack = await call('tileset.export',{assetId:saved.assetId})
  const result = await call('tileset.import',{data:pack.data})
  assert.deepEqual(await call('tileset.preview',{assetId:result.assetId}),styled)
  await call('tilemap.paint',{assetId:saved.assetId,terrain:1,points:[[0,0]]})
  const painted = await call('tileset.preview',{assetId:saved.assetId})
  assert.equal(painted.map.grid[0][0],'1')
  for(let y=0;y<12;y++) for(let x=0;x<24;x++)
    if(x>1 || y>1) assert.equal(painted.map.cells[y*24+x],styled.map.cells[y*24+x])
  const { tileId } = authored.variants[0]
  const corrupt = decode(bytes(authored.png))
  set(corrupt,(tileId%8)*32+7,Math.floor(tileId/8)*32,[18,32,63,255])
  await assert.rejects(app.call('tileset.export',{authored:{...authored,png:b64(corrupt)},grid:wide}),/incompatible edges/)
})

test('authored map edges can continue out of frame without changing the atlas or old defaults',async t=>{
  const app=studio({database:':memory:'})
  t.after(()=>app.close())
  const call=async(tool,args)=>(await app.call(tool,args)).result
  const grid=['11100','11100','11100']
  const {sourceAtlasData}=await call('tileset.preview',{baseTiles:brickPair().baseTiles,grid})
  const input={grid,authored:{png:sourceAtlasData}}
  const old=await call('tileset.preview',input)
  const scene=await call('tileset.preview',{...input,authored:{...input.authored,extendEdges:true}})
  assert.equal(old.tileset.recipe.extend,false)
  assert.equal(scene.tileset.recipe.extend,true)
  assert.equal(scene.tileset.sha256.png,old.tileset.sha256.png)
  assert.equal(scene.validation.seams,0)
  assert.notDeepEqual(scene.map.cells,old.map.cells)
  const {assetId}=await call('tileset.save',{...input,authored:{...input.authored,extendEdges:true}})
  assert.deepEqual((await call('tileset.preview',{assetId})).map,scene.map)
  const {data}=await call('tileset.export',{assetId})
  assert.deepEqual((await call('tileset.import',{data})).map,scene.map)
})
