import assert from 'node:assert/strict';import fs from 'node:fs';import {Engine} from '../../../core/index.js';import {join} from 'node:path';import {createHash} from 'node:crypto';import {bounds} from '../../../core/raster.js'
const out=process.argv[2]??'output/human-cardinal-left-chop',p=JSON.parse(fs.readFileSync(join(out,'proof.json'))),e=new Engine(':memory:'),call=(t,a)=>{const r=e.call(t,a);assert.ok(r.ok,t+JSON.stringify(r.error));return r.result},projectId=call('project.import_file',{data:fs.readFileSync(join(out,'editable.spriteforge')).toString('base64')}).id,a=e.store.load(projectId).p.assets[p.assetId],source=e.store.load(projectId).p.assets[p.sourceId],ids=Object.fromEntries(a.layers.map(l=>[l.name,l.id])),shaftColors=new Set(['b58e56','e7c589','493238']),bladeColors=new Set(['444352','929ba0','d1d7d2','606c75']),sha=b=>createHash('sha256').update(b).digest('hex')
const pix=im=>new Set(Array.from({length:1024},(_,i)=>i).filter(i=>im.data[i*4+3])),touch=(a,b)=>[...a].some(i=>[...b].some(j=>Math.abs(i%32-j%32)+Math.abs(Math.floor(i/32)-Math.floor(j/32))<=1))
const records=[]
try{
for(let i=0;i<87;i++){assert.deepEqual(e.store.render(a,i),e.store.render(source,i));for(const l of source.layers)assert.deepEqual(e.store.render(a,i,l.id),e.store.render(source,i,l.id))}
for(const r of p.records){
 const i=r.frame,im=e.store.render(a,i),owner=new Map,axe=e.store.render(a,i,ids['Woodcutting axe'])
 for(const id of a.frames[i].layerOrder)for(const k of pix(e.store.render(a,i,id)))owner.set(k,id)
 const mine=n=>new Set([...owner].filter(([_,id])=>id===ids[n]).map(([k])=>k)),tool=mine('Woodcutting axe'),shaft=new Set([...tool].filter(k=>shaftColors.has(axe.data.subarray(k*4,k*4+3).toString('hex')))),blade=new Set([...tool].filter(k=>bladeColors.has(axe.data.subarray(k*4,k*4+3).toString('hex')))),near=mine('Near hand'),far=mine('Far hand'),wood=mine('Wood contact cue')
 const record={frame:i,nearShaft:touch(near,shaft),farShaft:touch(far,shaft),bladeCue:touch(blade,wood),event:a.frames[i].event??null,shaftVisible:shaft.size,bladeVisible:blade.size,nearVisible:near.size,farVisible:far.size}
 assert.ok(record.nearShaft&&record.farShaft,JSON.stringify(record));assert.equal(record.bladeCue,record.event==='chop_wood')
 assert.equal(sha(im.data),r.hash);const b=bounds(im);assert.ok(b.x>=1&&b.y>=1&&b.x+b.w<=31&&b.y+b.h<=31)
 for(let k=3;k<im.data.length;k+=4)assert.ok(im.data[k]===0||im.data[k]===255)
 records.push(record)
}
assert.equal(records.filter(r=>r.bladeCue).length,1);assert.deepEqual(e.store.render(a,87),e.store.render(a,94))
const proof={assetId:p.assetId,priorExactComposites:87,priorExactLayers:87*source.layers.length,allVisibleShaftContacts:16,bladeCueContacts:1,records,readyEndExact:true};fs.writeFileSync(join(out,'independent-proof.json'),JSON.stringify(proof,null,2));console.log('PASS',proof.allVisibleShaftContacts,proof.bladeCueContacts)
}finally{e.store.db.close()}
