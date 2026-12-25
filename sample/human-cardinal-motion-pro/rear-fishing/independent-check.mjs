import fs from 'node:fs';import assert from 'node:assert/strict';import {Engine} from '../../../core/index.js';import {png,bounds,bitmap,blit} from '../../../core/raster.js';import {join} from 'node:path'
const out=process.argv[2]??'output/human-cardinal-rear-fishing',proof=JSON.parse(fs.readFileSync(join(out,'proof.json'))),phases=JSON.parse(fs.readFileSync(new URL('./poses.json',import.meta.url))),e=new Engine(':memory:'),call=(t,a)=>{const r=e.call(t,a);assert.ok(r.ok,t+JSON.stringify(r.error));return r.result}
const projectId=call('project.import_file',{data:fs.readFileSync(join(out,'editable.spriteforge')).toString('base64')}).id,a=e.store.load(projectId).p.assets[proof.assetId],source=e.store.load(projectId).p.assets[proof.sourceId],ids=Object.fromEntries(a.layers.map(l=>[l.name,l.id])),equipment=['Fishing rod','Fishing bobber','Fishing line'].map(n=>ids[n])
const pix=im=>new Set([...Array(1024).keys()].filter(i=>im.data[i*4+3])),near=(i,j,d=1)=>Math.max(Math.abs(i%32-j%32),Math.abs(Math.floor(i/32)-Math.floor(j/32)))<=d
function reaches(a,b,s){const q=[a],seen=new Set(q);while(q.length){const i=q.pop();if(i===b)return true;for(const j of s)if(!seen.has(j)&&near(i,j)){q.push(j);seen.add(j)}}return false}
const bodyComponent=s=>{const q=[s.values().next().value];s.delete(q[0]);while(q.length){const i=q.pop();for(const j of [...s])if(near(i,j)){q.push(j);s.delete(j)}}return s.size===0}
const records=[]
try{
assert.equal(source.frames.length,43);assert.equal(a.frames.length,51)
for(let i=0;i<43;i++){assert.deepEqual(e.store.render(a,i),e.store.render(source,i));for(const l of source.layers)assert.deepEqual(e.store.render(a,i,l.id),e.store.render(source,i,l.id))}
for(const [j,p] of phases.entries()){
 const i=43+j,im=e.store.render(a,i),owner=new Map,body=bitmap(32,32)
 assert.deepEqual(a.frames[i].layerOrder.slice(0,3),[ids['Fishing line'],ids['Fishing bobber'],ids['Fishing rod']])
 for(const id of a.frames[i].layerOrder){const r=e.store.render(a,i,id);for(const k of pix(r))owner.set(k,id);if(!equipment.includes(id))blit(body,r,0,0)}
 const mine=n=>new Set([...owner].filter(([_,id])=>id===ids[n]).map(([k])=>k))
 const rod=mine('Fishing rod'),line=mine('Fishing line'),flo=mine('Fishing bobber'),hand=mine('Near hand'),tip=p.rod.at(-1)[1]*32+p.rod.at(-1)[0],float=p.float[1]*32+p.float[0]
 assert.ok(rod.has(tip)&&flo.has(float)&&reaches(tip,float,new Set([tip,float,...line])))
 const touches=[...hand].filter(k=>[...rod].some(r=>Math.abs(k%32-r%32)+Math.abs(Math.floor(k/32)-Math.floor(r/32))<=1)).length;assert.ok(touches)
 assert.ok(bodyComponent(pix(body)));const b=bounds(im);assert.ok(b.x>=1&&b.y>=1&&b.x+b.w<=31&&b.y+b.h<=31)
 for(let k=3;k<im.data.length;k+=4)assert.ok(im.data[k]===0||im.data[k]===255)
 for(const n of ['Near boot','Far boot'])assert.deepEqual(e.store.render(a,i,ids[n]),e.store.render(source,0,ids[n]))
 records.push({i,phase:p.phase,visiblePalmPixels:hand.size,visibleContactPixels:touches,visibleLinePath:true,bodyConnected:true,bootsExact:true,depthOrder:'prop before entire rear body'})
}
assert.deepEqual(e.store.render(a,47),e.store.render(a,48))
fs.writeFileSync(join(out,'independent-proof.json'),JSON.stringify({exactOldComposites:43,exactOldLayerRenders:43*source.layers.length,records,castWaitBoundaryExact:true},null,2))
console.log('PASS',records.length)
}finally{e.store.db.close()}
