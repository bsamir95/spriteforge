import fs from 'node:fs'
import assert from 'node:assert/strict'
import {Engine} from '../../../core/index.js'
import {createHash} from 'node:crypto'
import {join,resolve} from 'node:path'
const out=resolve(process.argv[2]??'output/human-cardinal-left-fishing'),e=new Engine(':memory:'),call=(t,a)=>{const r=e.call(t,a);assert.ok(r.ok,t+JSON.stringify(r.error));return r.result}
const projectId=call('project.import_file',{data:fs.readFileSync(join(out,'editable.spriteforge')).toString('base64')}).id,proof=JSON.parse(fs.readFileSync(join(out,'proof.json'))),a=e.store.load(projectId).p.assets[proof.assetId],source=e.store.load(projectId).p.assets[proof.sourceId],ids=Object.fromEntries(a.layers.map(l=>[l.name,l.id]))
const opaque=im=>new Set(Array.from({length:1024},(_,i)=>i).filter(i=>im.data[i*4+3]))
const sha=b=>createHash('sha256').update(b).digest('hex'),neighbors=(i,j)=>Math.max(Math.abs(i%32-j%32),Math.abs(Math.floor(i/32)-Math.floor(j/32)))<=1
const connected=(start,finish,allowed)=>{const q=[start],s=new Set([start]);while(q.length){const i=q.pop();if(i===finish)return true;for(const j of allowed)if(!s.has(j)&&neighbors(i,j)){q.push(j);s.add(j)}}return false}
try{
assert.equal(a.frames.length,87);assert.equal(source.frames.length,70)
for(let i=0;i<70;i++)assert.deepEqual(e.store.render(a,i),e.store.render(source,i))
const records=[]
for(const rec of proof.records){
 const im=e.store.render(a,rec.frame),owner=new Map()
 for(const id of a.frames[rec.frame].layerOrder)for(const i of opaque(e.store.render(a,rec.frame,id)))owner.set(i,id)
 const visible=name=>new Set([...owner].filter(([_,id])=>id===ids[name]).map(([i])=>i))
 const tip=rec.tip[1]*32+rec.tip[0],float=rec.float[1]*32+rec.float[0],line=visible('Fishing line'),rod=visible('Fishing rod'),bobber=visible('Fishing bobber')
 assert.ok(rod.has(tip)&&bobber.has(float))
 // Native line ownership: 8-connected path from the visible rod tip to the float.
 assert.ok(connected(tip,float,new Set([tip,float,...line])),'Visible line interrupted '+rec.name)
 assert.equal(sha(im.data),rec.hash)
 for(let i=0;i<1024;i++){const a=im.data[i*4+3];assert.ok(a===0||a===255)}
 records.push({frame:rec.frame,linePath:true,visibleLine:line.size,renderSha:rec.hash})
}
const clips=a.clips.filter(c=>c.tag.startsWith('fish-'));assert.deepEqual(clips.map(c=>[c.tag,c.order.length,c.loop]),[['fish-cast',7,false],['fish-wait',4,true],['fish-reel',6,false]])
assert.equal(clips.flatMap(c=>c.order).filter(i=>a.frames[i].event==='fishing_cast').length,1)
assert.equal(clips.flatMap(c=>c.order).filter(i=>a.frames[i].event==='fishing_reel').length,1)
fs.writeFileSync(join(out,'independent-proof.json'),JSON.stringify({assetId:proof.assetId,exactPriorComposites:70,continuousVisibleLinePaths:records.length,records,events:['fishing_cast','fishing_reel']},null,2))
console.log('PASS independent line paths',records.length)
}finally{e.store.db.close()}
