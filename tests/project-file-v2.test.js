import test from 'node:test'
import assert from 'node:assert/strict'
import { deflateRawSync,inflateRawSync } from 'node:zlib'
import { Engine } from '../core/index.js'
import { digest } from '../core/store.js'
const call=(e,tool,args={})=>{const r=e.call(tool,args);assert.ok(r.ok,tool+': '+r.error?.message);return r.result}
const bytes=out=>Buffer.from(out.data,'base64')
const parse=out=>JSON.parse(bytes(out))
const encode=a=>Buffer.from(JSON.stringify(a)).toString('base64')
const sha=(e,pid,aid)=>{const a=e.store.load(pid).p.assets[aid];return digest(e.store.pixels(a,a.layers[0].pixels).data)}
function createProject(e,name){return call(e,'project.create',{name}).id}
function count(e,table){return e.store.db.prepare('SELECT count(*) AS n FROM '+table).get().n}

test('v1 small archives stay byte exact; native 2048² canvas saves and restores as bounded v2',()=>{
 const src=new Engine(':memory:'),dst=new Engine(':memory:')
 try{
  const p=createProject(src,'Native maximum')
  const little=call(src,'asset.create',{projectId:p,name:'Little',width:16,height:16}).assetId
  const old=call(src,'project.export_file',{projectId:p}),oldProject=src.store.load(p).p
  const oldBlobs=Object.fromEntries(Object.values(oldProject.assets).flatMap(a=>a.layers.map(l=>[l.pixels,inflateRawSync(src.store.db.prepare('SELECT data FROM blobs WHERE id=?').get(l.pixels).data).toString('base64')])))
  assert.equal(old.data,encode({format:'spriteforge-project',version:1,project:oldProject,blobs:oldBlobs}))
  const native=call(src,'asset.create',{projectId:p,name:'2048 canvas',width:2048,height:2048}).assetId
   call(src,'draw.set_pixel',{projectId:p,assetId:native,x:2047,y:2047,color:'#caa51d'})
  const version=src.store.row(p).version
  const original=src.store.load(p).p
  const full=call(src,'project.export_file',{projectId:p}),v2=parse(full)
  assert.equal(v2.version,2);assert.equal(v2.encoding,'deflate-raw');assert.ok(bytes(full).length<200000)
  assert.equal(call(src,'project.export_file',{projectId:p}).data,full.data)
  const selected=call(src,'project.export_file',{projectId:p,assetIds:[native]})
  assert.equal(parse(selected).version,2);assert.equal(selected.selection.rawBytes,2048*2048*4)
  const imported=call(dst,'project.import_file',{data:full.data}).id
  assert.deepEqual(Object.keys(dst.store.load(imported).p.assets),[little,native])
  assert.equal(sha(src,p,native),sha(dst,imported,native))
  assert.deepEqual(dst.store.load(imported).p.assets[native].frames,original.assets[native].frames)
  assert.equal(src.store.row(p).version,version);assert.deepEqual(src.store.load(p).p,original)
  const small=call(dst,'project.import_file',{data:old.data}).id
  assert.equal(sha(src,p,little),sha(dst,small,little))
 }finally{src.store.db.close();dst.store.db.close()}
})

test('v2 rejects wrong encoding, digest, inflated length, trailing stream and aggregate bombs transactionally',()=>{
 const src=new Engine(':memory:'),dst=new Engine(':memory:')
 try{
  const p=createProject(src,'Small corrupt probe'),a=call(src,'asset.create',{projectId:p,name:'A',width:16,height:16}).assetId
  call(src,'draw.set_pixel',{projectId:p,assetId:a,x:1,y:1,color:'#127bcc'})
  const v1=parse(call(src,'project.export_file',{projectId:p}))
  const v2={...v1,version:2,encoding:'deflate-raw',blobs:Object.fromEntries(Object.entries(v1.blobs).map(([k,v])=>[k,deflateRawSync(Buffer.from(v,'base64')).toString('base64')]))}
  const good=call(dst,'project.import_file',{data:encode(v2)}).id;assert.equal(sha(src,p,a),sha(dst,good,a))
  const key=Object.keys(v2.blobs)[0],raw=Buffer.from(v1.blobs[key],'base64')
  const before=[count(dst,'projects'),count(dst,'blobs'),count(dst,'revisions')]
  const bad=[
   x=>x.version=3,x=>x.encoding='gzip',x=>x.blobs[key]='!bad',x=>x.blobs['0'.repeat(64)]='AAAA',
   x=>x.blobs[key]=Buffer.concat([Buffer.from(x.blobs[key],'base64'),Buffer.from([0])]).toString('base64'),
   x=>x.blobs[key]=deflateRawSync(Buffer.concat([raw,Buffer.alloc(1)])).toString('base64'),
   x=>{const b=Buffer.from(raw);b[0]^=1;x.blobs[key]=deflateRawSync(b).toString('base64')},
   x=>{x.project.assets[a].width=2048;x.project.assets[a].height=2048;const layer=x.project.assets[a].layers[0];for(let i=0;i<3;i++)x.project.assets[a].layers.push({...layer,id:'bomb-'+i,pixels:String(i+1).repeat(64)})},
  ]
  for(const mutate of bad){const copy=structuredClone(v2);mutate(copy);const r=dst.call('project.import_file',{data:encode(copy)});assert.equal(r.ok,false,r.error?.message);assert.deepEqual([count(dst,'projects'),count(dst,'blobs'),count(dst,'revisions')],before)}
  assert.equal(dst.call('project.import_file',{data:encode(v2)+'!'}).ok,false)
 }finally{src.store.db.close();dst.store.db.close()}
})

test('budget overflow never truncates: selected dependencies remain complete and source intact',()=>{
 const e=new Engine(':memory:')
 try{
  const p=createProject(e,'Too much decoded data')
  const assets=[]
  for(let i=0;i<4;i++){
    const a=call(e,'asset.create',{projectId:p,name:'Canvas '+i,width:2048,height:2048}).assetId
    call(e,'draw.set_pixel',{projectId:p,assetId:a,x:i,y:0,color:'#123456'})
    assets.push(a)
  }
  const before=e.store.row(p).version
  const full=e.call('project.export_file',{projectId:p});assert.equal(full.ok,false);assert.match(full.error.message,/48 MiB.*Export fewer assets/)
  const chosen=call(e,'project.export_file',{projectId:p,assetIds:[assets[0]]})
  assert.equal(chosen.selection.retainedCount,1);assert.equal(chosen.selection.rawBytes,16777216)
  assert.deepEqual(Object.keys(parse(chosen).project.assets),[assets[0]])
  assert.equal(e.store.row(p).version,before);assert.equal(Object.keys(e.store.load(p).p.assets).length,4)
 }finally{e.store.db.close()}
})
