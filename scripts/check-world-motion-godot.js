import {studio} from '../sdk.js'
import {worldExample} from '../core/terrain-world.js'
import {unzipSync} from 'fflate'
import {mkdirSync,writeFileSync,mkdtempSync,rmSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {spawnSync} from 'node:child_process'
import assert from 'node:assert/strict'
const app=studio({database:':memory:'}),dir=mkdtempSync(join(tmpdir(),'sf-motion-godot-'))
try{
 const recipe=process.argv[2]?JSON.parse(readFileSync(process.argv[2],'utf8')).recipe:{...worldExample,water:{...worldExample.water,artRevision:2}}
 const o=(await app.call('terrain.world.motion_godot_export',{recipe})).result
 const staticFiles=unzipSync(Buffer.from((await app.call('terrain.world.engine_export',{recipe,target:'godot'})).result.data,'base64'))
 const files=unzipSync(Buffer.from(o.data,'base64'))
 for(const k of ['world.png','routing-mask.png','runtime.json'])assert.deepEqual(files[k],staticFiles[k],k)
 for(const [k,v] of Object.entries(files))writeFileSync(join(dir,k),v)
 const data=join(dir,'data'),cache=join(dir,'cache');mkdirSync(data);mkdirSync(cache)
 const p=spawnSync(process.env.GODOT_BIN||'godot',['--headless','--path',dir,'--','--verify-motion'],{encoding:'utf8',timeout:30000,env:{...process.env,XDG_DATA_HOME:data,XDG_CACHE_HOME:cache}})
 if(p.error)throw p.error
 console.log(p.stdout);if(p.stderr)console.error(p.stderr)
 assert.equal(p.status,0)
 assert.match(p.stdout,/WORLD_MOTION_PASS/)
 assert.match(p.stdout,/WORLD_ENGINE_PASS/)
}finally{await app.close();rmSync(dir,{recursive:true,force:true})}
