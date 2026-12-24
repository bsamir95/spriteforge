import test from 'node:test'
import assert from 'node:assert/strict'
import {Engine} from '../core/index.js'
import {unzipSync} from 'fflate'

test('animation engine and directional ZIP bytes are reproducible across wall clock changes',async()=>{
 const e=new Engine(':memory:')
 const call=(tool,args)=>{const r=e.call(tool,args);assert.ok(r.ok,r.error?.message);return r.result}
 try{
  const views=Object.fromEntries(['down','left','right','up'].map(d=>[d,{kind:'blank'}]))
  const set=call('character.create_direction_set',{name:'Stable archive fixture',width:16,height:16,views})
  const ids=Object.values(set.directionSet.members)
  for(const [i,id]of ids.entries())call('draw.set_pixel',{assetId:id,x:i+2,y:3,color:'#ad7246'})
  const req=[...['godot','phaser','unity'].map(engine=>['export.engine',{engine,ids}]),['character.export_direction_set',{assetId:set.assetId,tags:['Idle'],columns:4}]]
  const baseline=req.map(([tool,args])=>call(tool,args))
  await new Promise(resolve=>setTimeout(resolve,2200)) // ZIP DOS time granularity is two seconds.
  for(const [i,[tool,args]]of req.entries()){
   const r=call(tool,args),zip=Buffer.from(r.data,'base64')
   assert.equal(r.data,baseline[i].data,tool+' archive changed with time');assert.deepEqual(r.metadata,baseline[i].metadata)
   assert.ok(unzipSync(zip)['atlas.png']||unzipSync(zip)['sheet.png'])
   assert.equal(zip.readUInt32LE(0),0x04034b50)
   assert.equal(zip.readUInt16LE(10),0);assert.equal(zip.readUInt16LE(12),0x2821)
  }
 }finally{e.store.db.close()}
})
