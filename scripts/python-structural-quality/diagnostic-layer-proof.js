// Real archived SpriteForge project; same native Engine import/render as SDK.
// The declared rigid tracks come from the V5 author's fixed[d] + pose.bob recipe.
// No assumption about other layers or other projects.
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { Engine } from '../../core/index.js'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'

const sha=bytes=>createHash('sha256').update(bytes).digest('hex')
const script=fileURLToPath(new URL('./diagnostic-layer-track.py',import.meta.url))
export const encode=(data,anchor)=>({anchor,rgbaBase64:Buffer.from(data).toString('base64'),sha256:sha(data)})
export function diagnoseLayer(python,payload){
 const result=spawnSync(python,['-I','-B',script],{input:JSON.stringify(payload),encoding:'utf8',maxBuffer:1024*1024,timeout:10000})
 assert.equal(result.status,0,result.stderr||String(result.error))
 return JSON.parse(result.stdout)
}
export async function layerProof(python='python3'){
 const file='sample/character-final-visual-pro/worker-motion.spriteforge', raw=readFileSync(file), archiveSha=sha(raw)
 const e=new Engine(':memory:')
 try{
  const imported=await e.execute('project.import_file',{data:raw.toString('base64')});assert.ok(imported.ok,imported.error?.message)
  const before=e.store.load(imported.result.id)
  const counts=()=>['projects','revisions','blobs','audit'].map(t=>e.store.db.prepare('SELECT count(*) n FROM '+t).get().n)
  const initial=counts(), proof=JSON.parse(readFileSync('sample/character-final-visual-pro/proof.json')), rows=[]
  let controlPayload
  for(const [direction,assetId] of Object.entries(proof.group)){
   const a=before.p.assets[assetId]
   assert.equal(a.frames.length,26)
   const pose=proof.poseRecords[direction]
   for(const name of ['Face','Hair','Hood','Tunic','Backpack']){
    const l=a.layers.find(l=>l.name===name)
    const anchor=(i)=>[16,11+pose[i].pose.bob] // existing author-defined rigid translation, not estimated
    const render=(i)=>e.store.render(a,i,l.id).data
    const payload={version:1,width:a.width,height:a.height,track:direction+'/'+name,
      master:encode(render(0),anchor(0)),samples:a.frames.map((f,i)=>{
       assert.equal(pose[i].frame,i)
       const visible=l.visible&&l.opacity*(f.overrides?.[l.id]?.opacity??1)===1
       return visible?{index:i,state:'observed',...encode(render(i),anchor(i))}:{index:i,state:'unknown',reason:'unavailable'}
      })}
    const result=diagnoseLayer(python,payload)
    rows.push({direction,name,...result.summary})
    if(direction==='down'&&name==='Tunic')controlPayload=payload
   }
  }
  const p=controlPayload, ref=Buffer.from(p.samples[2].rgbaBase64,'base64'), w=p.width
  const i=ref.findIndex((v,j)=>j%4===3&&v===255), changed=Buffer.from(ref); changed[i-3]^=1
  const shifted=Buffer.alloc(ref.length);for(let y=0;y<p.height;y++)for(let x=0;x<w-1;x++)ref.copy(shifted,(y*w+x+1)*4,(y*w+x)*4,(y*w+x+1)*4)
  const c=diagnoseLayer(python,{...p,samples:[
   {index:0,state:'observed',...encode(ref,p.samples[2].anchor)},
   {index:1,state:'observed',...encode(changed,p.samples[2].anchor)},
   {index:2,state:'observed',...encode(Buffer.alloc(ref.length),p.samples[2].anchor)},
   {index:3,state:'observed',...encode(shifted,p.samples[2].anchor)},
   {index:4,state:'unknown',reason:'intentional-change'},
   {index:5,state:'unexpected-hidden'}
  ]})
  assert.deepEqual(e.store.load(imported.result.id),before);assert.deepEqual(counts(),initial)
  assert.equal(sha(readFileSync(file)),archiveSha)
  return {archiveSha,rows,matched:rows.reduce((n,r)=>n+r.match,0),mismatches:rows.reduce((n,r)=>n+r.mismatch,0),abstained:rows.reduce((n,r)=>n+r.abstain,0),controls:c,sourceUnchanged:true}
 }finally{e.store.db.close()}
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 console.log(JSON.stringify(await layerProof(process.env.SPRITEFORGE_TEST_PYTHON||'python3'),null,2))
}
