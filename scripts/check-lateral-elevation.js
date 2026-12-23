import {renderWorld} from '../core/terrain-world.js'
import {png} from '../core/raster.js'
import {worldEngineFiles} from '../core/world-engine-project.js'
import {mkdirSync,writeFileSync} from 'node:fs'
import {spawnSync} from 'node:child_process'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
const dir=resolve(process.argv[2]??'output/lateral-ramps')
const elevation={version:1,heights:['0000000000','0011111100','0011111100','0000000000','0000000000','0000000000'],seed:81,rise:24,relief:'organic',artRevision:2,ramps:[],lateralRamps:[{x:2,y:2,direction:'west'},{x:7,y:2,direction:'east'}]}
const world=renderWorld({version:1,elevation})
mkdirSync(dir,{recursive:true})
for(const [name,bytes] of Object.entries(worldEngineFiles(world,'godot')))writeFileSync(dir+'/'+name,bytes)
writeFileSync(dir+'/preview.png',png(world.image))
for(const p of ['data','cache'])mkdirSync(dir+'/'+p,{recursive:true})
const run=spawnSync(process.env.GODOT_BIN??'godot',['--headless','--path',dir,'--','--verify'],{timeout:30000,encoding:'utf8',env:{...process.env,XDG_DATA_HOME:dir+'/data',XDG_CACHE_HOME:dir+'/cache'}})
assert.equal(run.status,0,run.stderr+run.stdout)
assert.match(run.stdout,/WORLD_ENGINE_PASS/)
assert.match(run.stdout,/"rampLinks":2/)
console.log(run.stdout.trim())
