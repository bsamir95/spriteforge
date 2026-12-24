import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {unzipSync} from 'fflate'
import {Engine} from '../../core/index.js'
import {decode} from '../../core/raster.js'
import {solveSkeleton} from '../../core/skeleton.js'
const here=new URL('./',import.meta.url),read=n=>readFileSync(new URL(n,here)),sha=b=>createHash('sha256').update(b).digest('hex')
const spec=JSON.parse(read('phase-study.json')),frozen=read('mannequin-study.spriteforge'),zip=unzipSync(read('mannequin-directional.zip')),meta=JSON.parse(Buffer.from(zip['animations.json']).toString('utf8')),sheet=decode(Buffer.from(zip['sheet.png']))
const e=new Engine(':memory:'),raw=(tool,args)=>{const r=e.call(tool,args);assert.ok(r.ok,tool+': '+JSON.stringify(r.error));return r.result}
const projectId=raw('project.import_file',{data:frozen.toString('base64')}).id,go=(tool,args={})=>raw(tool,{projectId,...args}),render=(assetId,frame,layerId)=>Buffer.from(go('render.preview',{assetId,frame,...(layerId?{layerId}:{})}).data,'base64')
const hashes={},summary={}
try{
 for(const d of ['down','up','right','left']){
  const id=spec.dummy[d],a=go('asset.inspect',{assetId:id}).asset,rawAsset=e.store.load(projectId).p.assets[id]
  assert.equal(a.frames.length,8);assert.ok(a.frames.every(f=>f.tag==='walk'));assert.equal(a.layers.length,18);assert.equal(a.skeleton.bindings.length,18)
  assert.deepEqual(a.anchor,[.5,29/32])
  hashes[d]=[]
  for(let i=0;i<8;i++){
   const pose=spec.poseRecords[d][i],j=solveSkeleton(rawAsset.skeleton,rawAsset.frames[i])
   for(const [name,p]of [['head',pose.head],['torso',pose.torso],['hips',pose.hips],...['far','near'].flatMap(s=>[[s+'-thigh',pose[s].hip],[s+'-shin',pose[s].knee],[s+'-foot',pose[s].ankle],[s+'-upper-arm',pose[s].shoulder],[s+'-forearm',pose[s].elbow],[s+'-hand',pose[s].hand]])])assert.ok(Math.hypot(j.get(name).x-p[0],j.get(name).y-p[1])<1e-8)
   const bytes=render(id,i),im=decode(bytes),m=meta.frames.find(r=>r.direction===d&&r.frameIndex===i)||meta.frames.filter(r=>r.direction===d)[i];assert.ok(m)
   const x=m.x??m.rect?.x??m.rect?.[0],y=m.y??m.rect?.y??m.rect?.[1];assert.ok(Number.isInteger(x)&&Number.isInteger(y))
   for(let yy=0;yy<32;yy++)for(let xx=0;xx<32;xx++){let at=((y+yy)*sheet.w+x+xx)*4,b=(yy*32+xx)*4;assert.deepEqual(sheet.data.subarray(at,at+4),im.data.subarray(b,b+4))}
   hashes[d].push(sha(bytes))
   for(const [layerName,code]of Object.entries(spec.dummyColors)){
    const layer=a.layers.find(l=>l.name===layerName),r=decode(render(id,i,layer.id)),colors=new Set
    for(let p=0;p<r.data.length;p+=4)if(r.data[p+3])colors.add(r.data.subarray(p,p+3).toString('hex'))
    assert.deepEqual([...colors],[spec.palette[code].slice(1)],layerName)
   }
  }
  summary[d]={frames:8,editableLayers:18,rigBindings:18,nativeSheetExact:true,solidPartColorsExact:true}
 }
 const copy=go('character.duplicate_direction_set',{assetId:spec.dummy.down,name:'Native mannequin editing test'}).directionSet.members,id=copy.down,frame=0
 const a=go('asset.inspect',{assetId:id}).asset,layerId=a.layers.find(l=>l.name==='Face').id,base=render(id,frame),isolated=decode(render(id,frame,layerId))
 let pixel=-1;for(let i=0;i<1024;i++)if(isolated.data[i*4+3]){pixel=i;break}assert.ok(pixel>=0)
 go('draw.stroke',{assetId:id,layerId,frame,kind:'pencil',points:[[pixel%32,Math.floor(pixel/32)]],color:spec.palette.v})
 assert.notDeepEqual(render(id,frame),base);go('history.undo');assert.deepEqual(render(id,frame),base)
 for(const d of Object.keys(hashes))assert.deepEqual(Array.from({length:8},(_,i)=>sha(render(spec.dummy[d],i))),hashes[d])
 assert.equal(sha(read('mannequin-study.spriteforge')),sha(frozen))
 writeFileSync(new URL('mannequin-verification.json',here),JSON.stringify({summary,allFrames:32,sourceUnchanged:true,manualOnePixelAndUndo:true,sameAuthoredRigJoints:true,sha256:sha(frozen)},null,2))
 console.log('MANNEQUIN 32 exact color-coded frames, exact authored joints, actual editable one-pixel change and Undo')
}finally{e.store.db.close()}
