import fs from 'node:fs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {Engine} from '../../../core/index.js'
import {bitmap,blit,png,resize} from '../../../core/raster.js'
const here=new URL('./',import.meta.url),read=n=>fs.readFileSync(new URL(n,here)),put=(n,b)=>fs.writeFileSync(new URL(n,here),b),sha=b=>createHash('sha256').update(b).digest('hex'),data=r=>Buffer.from(r.data,'base64'),e=new Engine(':memory:'),call=(t,a)=>{let r=e.call(t,a);assert.ok(r.ok,t+JSON.stringify(r.error));return r.result}
const cases=[['farmer','right','fish-reel',131],['orc','down','fish-cast',125]],records=[]
try{
 const board=bitmap(2*32,2*32);for(let i=0;i<board.data.length;i+=4)board.data.set([218,214,196,255],i)
 for(let [i,[name,d,tag,index]]of cases.entries()){
  const prefix='../legacy/'+name+'/',m=JSON.parse(read(prefix+'manifest.json')),oldId=call('project.import_file',{data:read(prefix+'master.spriteforge').toString('base64')}).id,old=e.store.load(oldId).p.assets[m.members[d]],newGroup=call('generator.create_character',{...m.recipe,projectId:'woodland'}).directionSet.members,a=e.store.load('woodland').p.assets[newGroup[d]],projectId='woodland',assetId=a.id
  const before=e.store.render(old,index),after=e.store.render(a,index);assert.notDeepEqual(before.data,after.data)
  blit(board,before,i*32,0);blit(board,after,i*32,32)
  put(name+'-before.png',png(before));put(name+'-after.png',png(after))
  for(let engine of ['godot','phaser']){let zip=data(call('export.engine',{projectId,ids:[assetId],engine}));put(name+'-'+engine+'.zip',zip)}
  const project=data(call('project.export_file',{projectId}));put(name+'-runtime.spriteforge',project)
  records.push({name,d,tag,index,assetId,projectHash:sha(project),beforeHash:sha(before.data),afterHash:sha(after.data),scope:'One actual generated view, original 37 clips, full engine export; prior master remains unchanged.'})
 }
 put('comparison-4x.png',png(resize(board,256,256)));put('comparison-1x.png',png(board));put('runtime-proof.json',JSON.stringify(records,null,2));console.log(records)
}finally{e.store.db.close()}
