import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {Engine} from '../../core/index.js'
import {decode,bounds} from '../../core/raster.js'
const here=new URL('./',import.meta.url),read=n=>readFileSync(new URL(n,here)),sha=b=>createHash('sha256').update(b).digest('hex'),e=new Engine(':memory:')
const proof=JSON.parse(read('proof.json')),project=read('balanced-body-pro.spriteforge')
const call=(tool,args={})=>{const r=e.call(tool,args);assert.ok(r.ok,JSON.stringify(r.error));return r.result}
assert.equal(sha(project),proof.projectSha256)
const projectId=call('project.import_file',{data:project.toString('base64')}).id
let renders=0,boots=0,thighs=0,mirrors=0,layers=0
const records=[]
try {
for(const p of proof.profiles){
 const [w,h]=p.canvas,record={id:p.id,views:{}}
 assert.deepEqual(p.canvas,p.tileUnits.map(n=>n*16))
 for(const d of ['down','up','right','left']){
  const q=p.views[d];record.views[d]={}
  for(const mode of ['mannequin','dressed']){
   const a=call('asset.inspect',{projectId,assetId:q[mode].assetId}).asset
   assert.equal(a.width,w);assert.equal(a.height,h);assert.equal(a.layers.length,16)
   assert.deepEqual(a.anchor,p.anchor.map((v,i)=>v/p.canvas[i]))
   const bytes=read(p.id+'-'+mode+'-'+d+'.png'),im=decode(bytes),render=id=>Buffer.from(call('render.preview',{projectId,assetId:id,frame:0}).data,'base64')
   assert.equal(sha(bytes),q[mode].sha256);assert.deepEqual(render(a.id),bytes)
   assert.deepEqual(render(p.groups[mode][d]),bytes)
   renders+=2;layers+=a.layers.length
   const visible=q[mode].visible
   if(d==='down'||d==='up'){assert.ok(visible['Far boot']>0&&visible['Near boot']>0);boots+=2;assert.ok(visible['Far thigh']>0&&visible['Near thigh']>0);thighs+=2}
   if(d==='left'){const right=decode(read(p.id+'-'+mode+'-right.png'));for(let y=0;y<h;y++)for(let x=0;x<w;x++)assert.deepEqual(im.data.slice((y*w+x)*4,(y*w+x+1)*4),right.data.slice((y*w+w-1-x)*4,(y*w+w-x)*4));mirrors++}
   record.views[d][mode]={bounds:bounds(im),partVisibility:visible}
  }
 }
 records.push(record)
}
const report={sourceAndLinkedRenders:renders,sourceLayers:layers,frontBackVisibleBoots:boots,frontBackVisibleThighs:thighs,exactSideMirrors:mirrors,records}
writeFileSync(new URL('qa.json',here),JSON.stringify(report,null,2));console.log(JSON.stringify({sourceAndLinkedRenders:renders,sourceLayers:layers,frontBackVisibleBoots:boots,frontBackVisibleThighs:thighs,exactSideMirrors:mirrors}))
}finally{e.store.db.close()}
