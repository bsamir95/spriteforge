// Replay the selected Mini Town river using SpriteForge's public native tool.
// No external imagery, no custom rasterization. Usage:
// node scripts/fixtures/asset-production/pilot21-river.mjs /tmp/river [grid.json]
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {studio} from '../../../sdk.js'
import {decode} from '../../../core/raster.js'
import {digest} from '../../../core/store.js'

const dir=process.argv[2]
assert.ok(dir,'Choose an output directory')
mkdirSync(dir,{recursive:true})
const defaults={cols:24,riverStarts:[15,15,15,15,15,14,14,14,14,14,14,15,15,15,16,16,16,16],crossingRow:8}
const plan=process.argv[3]?JSON.parse(readFileSync(process.argv[3],'utf8')):defaults
const {cols,riverStarts,crossingRow}=plan
assert.ok(Number.isInteger(cols)&&cols>=4&&cols<=32&&riverStarts.length>=4&&riverStarts.length<=32)
assert.ok(riverStarts.every((x,i)=>Number.isInteger(x)&&x>=1&&x<=cols-3&&(!i||Math.abs(x-riverStarts[i-1])<=1)))
assert.ok(Number.isInteger(crossingRow)&&crossingRow>=1&&crossingRow<riverStarts.length-1)
assert.equal(riverStarts[crossingRow],riverStarts[crossingRow-1])
assert.equal(riverStarts[crossingRow],riverStarts[crossingRow+1])
const grid=riverStarts.map(x=>'1'.repeat(x)+'00'+'1'.repeat(cols-x-2))
const blocked=grid.flatMap((row,y)=>[...row].flatMap((v,x)=>v==='0'&&y!==crossingRow?[[x,y]]:[]))
const materials={grass:['#647f57','#68845a','#6d895d','#6e895d'],water:['#294f61','#346873','#4b8590','#78aaa3']}
const recipe={version:1,rendererRevision:2,tileSize:32,foreground:'grass',background:'water',system:'blob47',
 edgeStyle:'rounded',seed:137,extend:true,preset:'project',profile:{locked:false,palette:Object.values(materials).flat(),materials}}
const args={recipe,grid}
const app=studio({database:':memory:'})
try{
 const call=async(tool,o)=> (await app.call(tool,o)).result
 const p=await call('tileset.preview',args),again=await call('tileset.preview',args)
 assert.equal(p.data,again.data)
 assert.equal(p.validation.status,'Passed');assert.equal(p.validation.unique,47)
 assert.equal(p.validation.combinations,256);assert.equal(p.validation.seams,0);assert.equal(p.validation.variants.seams,0)
 const save=await call('tileset.save',{...args,name:'Mini Town river meadow'})
 const stored=await call('tileset.preview',{assetId:save.assetId})
 assert.equal(stored.data,p.data)
 const exp=await call('tileset.export',{assetId:save.assetId}),portable=await call('project.export_file')
 const preview=decode(Buffer.from(p.data,'base64'))
 assert.equal(preview.w,cols*32);assert.equal(preview.h,riverStarts.length*32)
 writeFileSync(join(dir,'river.png'),Buffer.from(p.data,'base64'))
 writeFileSync(join(dir,'river.zip'),Buffer.from(exp.data,'base64'))
 writeFileSync(join(dir,'river.spriteforge'),Buffer.from(portable.data,'base64'))
 writeFileSync(join(dir,'river.json'),JSON.stringify({args,blocked,validation:p.validation,map:p.map,recipe,
  proof:{deterministicPreview:true,savedMapIdentical:true,rgbaSha256:digest(preview.data)}},null,2))
 console.log(JSON.stringify({dimensions:[preview.w,preview.h],blocked:blocked.length,validation:p.validation,deterministic:true,saved:true}))
}finally{app.close()}
