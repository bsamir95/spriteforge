import assert from 'node:assert/strict'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {spawnSync} from 'node:child_process'
import {resolve,join} from 'node:path'
import {worldExample,renderWorld} from '../core/terrain-world.js'
import {worldEngineFiles} from '../core/world-engine-project.js'
import {decode,region} from '../core/raster.js'

const dir=resolve(process.argv[2]??'output/world-tiled-native')
mkdirSync(dir,{recursive:true})
const world=renderWorld(worldExample),files=worldEngineFiles(world,'tiled')
for(const [name,data] of Object.entries(files))writeFileSync(join(dir,name),data)
const env={...process.env,QT_QPA_PLATFORM:process.env.QT_QPA_PLATFORM??'offscreen'}
function run(bin,args){const r=spawnSync(bin,args,{cwd:dir,env,encoding:'utf8',timeout:30000});assert.equal(r.status,0,r.stderr+r.stdout);return r.stdout.trim()}
const raster=process.env.TILED_RASTERIZER??'tmxrasterizer',tiled=process.env.TILED_BIN??'tiled'
run(raster,['--no-smoothing','world.tmj','native.png'])
const rendered=decode(readFileSync(join(dir,'native.png')))
assert.equal(rendered.w,world.image.w)
assert.ok(rendered.h>=world.image.h)
assert.deepEqual(region(rendered,0,0,world.image.w,world.image.h).data,world.image.data)
for(let y=world.image.h;y<rendered.h;y++)for(let x=0;x<rendered.w;x++)assert.equal(rendered.data[(y*rendered.w+x)*4+3],0)
run(tiled,['--export-map','world.tmj','native-roundtrip.tmj'])
const read=name=>JSON.parse(readFileSync(join(dir,name),'utf8'))
const a=read('world.tmj'),b=read('native-roundtrip.tmj')
const route=m=>m.layers[1].objects.map(o=>[o.id,o.x,o.y,o.polyline])
assert.equal(a.layers[1].visible,false)
assert.equal(b.layers[1].visible,false)
assert.deepEqual(route(b),route(a))
console.log('Tiled native raster crop and route roundtrip: PASS',JSON.stringify({native:[rendered.w,rendered.h],source:[world.image.w,world.image.h],routeObjects:route(a).length}))
