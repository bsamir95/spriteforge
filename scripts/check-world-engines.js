import {worldExample,renderWorld} from '../core/terrain-world.js'
import {worldEngineFiles} from '../core/world-engine-project.js'
import {mkdirSync,writeFileSync} from 'node:fs'
import {spawnSync} from 'node:child_process'
import {resolve} from 'node:path'
const root=resolve(process.argv[2]??'output/world-engine-proof')
for(const target of ['godot','phaser','tiled']){
 const dir=root+'/'+target;mkdirSync(dir,{recursive:true})
 for(const [file,bytes] of Object.entries(worldEngineFiles(renderWorld(worldExample),target)))writeFileSync(dir+'/'+file,bytes)
}
const out=spawnSync('godot',['--headless','--path',root+'/godot','--','--verify'],{encoding:'utf8',timeout:30000,env:{...process.env,XDG_DATA_HOME:root+'/data',XDG_CACHE_HOME:root+'/cache'}})
if(out.status!==0||!out.stdout.includes('WORLD_ENGINE_PASS'))throw Error(out.stdout+out.stderr)
console.log(out.stdout.trim())
console.log('Phaser: serve the generated phaser directory over HTTP; arrows for graph steps, B at connected dry graph anchors for bridge route, console verifyWorld() to inspect route checks. Tiled: open world.tmj (raster and object polylines).')
