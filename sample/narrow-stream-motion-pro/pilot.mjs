import {studio} from '../../sdk.js'
import {worldExample} from '../../core/terrain-world.js'
import {unzipSync} from 'fflate'
import {mkdirSync,writeFileSync} from 'node:fs'
import {resolve,join} from 'node:path'
const dir=resolve(process.argv[2]||'output/narrow-stream');mkdirSync(dir,{recursive:true})
const recipe={width:256,height:224,seed:81,artRevision:2,rivers:[[[116,0,16],[122,60,16],[108,112,16],[139,174,16],[144,224,16]]],lakes:[],bridges:[{from:[72,112],to:[152,112],width:16}]}
const world={version:1,elevation:{...worldExample.elevation,heights:Array.from({length:7},()=> '00000000'),ramps:[],lateralRamps:[]},water:{artRevision:2,rivers:recipe.rivers,lakes:[],bridges:recipe.bridges},paths:[]}
const app=studio({database:':memory:'}),save=(name,data)=>writeFileSync(join(dir,name),data)
try{
 save('world-recipe.json',JSON.stringify({recipe:world},null,2))
 for(const [prefix,tool,args] of [['water','terrain.waterway.motion_export',{recipe}],['world','terrain.world.motion_export',{recipe:world}],['godot','terrain.world.motion_godot_export',{recipe:world}]]){
  const result=(await app.call(tool,args)).result,zip=Buffer.from(result.data,'base64');save(`${prefix}-package.zip`,zip)
  const files=unzipSync(zip); for(const [k,v] of Object.entries(files))if(k.endsWith('.png')||k.endsWith('.json'))save(`${prefix}-${k}`,v)
  console.log(prefix,Object.keys(files),result.metadata)
 }
}finally{await app.close()}
