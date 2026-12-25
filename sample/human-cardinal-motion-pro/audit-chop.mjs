import fs from 'node:fs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {resolve} from 'node:path'
const {Engine}=await import(resolve('core/index.js'))
const {clipOrder}=await import(resolve('core/clips.js'))
const [archive,assetId,configuration,out]=process.argv.slice(2)
assert.ok(archive&&assetId&&configuration&&out,'usage: audit-chop.mjs archive assetId config.json output.json')
const cfg=JSON.parse(fs.readFileSync(configuration,'utf8')),bytes=fs.readFileSync(archive)
const sha=b=>createHash('sha256').update(b).digest('hex'),e=new Engine(':memory:')
const result=e.call('project.import_file',{data:bytes.toString('base64')});assert.ok(result.ok,result.error?.message)
try {
 const a=e.store.load(result.result.id).p.assets[assetId]; assert.ok(a&&a.skeleton)
 const clip=a.clips.find(c=>c.tag==='chop');assert.ok(clip)
 const nameIds=new Map(a.layers.map(l=>[l.name,l.id]));assert.equal(nameIds.size,a.layers.length,'ambiguous layer names')
 const roleId=n=>{assert.ok(nameIds.has(n),'missing explicit role '+n);return nameIds.get(n)}
 const tool=roleId(cfg.tool),cue=roleId(cfg.cue),dominant=roleId(cfg.dominant),support=roleId(cfg.support),nearBoot=roleId('Near boot'),farBoot=roleId('Far boot')
 const handle=new Set(cfg.handleColors.map(x=>x.toLowerCase())),blade=new Set(cfg.bladeColors.map(x=>x.toLowerCase()));assert.ok(handle.size&&blade.size&&[...handle].every(x=>!blade.has(x)),'ambiguous color roles')
 const order=clipOrder(a,clip.tag),W=a.width,H=a.height,rows=[]
 const dist=(x,y)=>{if(!x.size||!y.size)return null;let d=Infinity;for(const p of x)for(const q of y)d=Math.min(d,Math.abs(p%W-q%W)+Math.abs(Math.floor(p/W)-Math.floor(q/W)));return d}
 const set=im=>new Set(Array.from({length:W*H},(_,k)=>k).filter(k=>im.data[k*4+3]===255))
 const col=(im,k)=>'#'+Buffer.from(im.data.slice(k*4,k*4+3)).toString('hex')
 const components=points=>{const left=new Set(points);let n=0;while(left.size){n++;let k=left.values().next().value,stack=[k];left.delete(k);while(stack.length){k=stack.pop();const x=k%W,y=Math.floor(k/W);for(const [dx,dy]of [[1,0],[-1,0],[0,1],[0,-1]]){let xx=x+dx,yy=y+dy;if(xx>=0&&xx<W&&yy>=0&&yy<H&&left.delete(yy*W+xx))stack.push(yy*W+xx)}}}return n}
 const footRef=new Map([[nearBoot,e.store.render(a,order[0],nearBoot)],[farBoot,e.store.render(a,order[0],farBoot)]])
 for(const [position,i]of order.entries()){
   const f=a.frames[i],explicit=f.layerOrder??[];assert.equal(new Set(explicit).size,explicit.length);assert.ok(explicit.every(id=>a.layers.some(l=>l.id===id)));let cursor=0;const layers=a.layers.map(l=>explicit.includes(l.id)?explicit[cursor++]:l.id)
   const r=new Map(layers.map(id=>[id,e.store.render(a,i,id)])),owner=new Array(W*H).fill(null),composite=e.store.render(a,i)
   let unsupported=0
   for(const id of layers){const im=r.get(id);const l=a.layers.find(x=>x.id===id);if(l.blend!=='normal'&&set(im).size)unsupported++
     for(let k=0;k<W*H;k++){const alpha=im.data[k*4+3];if(alpha===255)owner[k]=id;else if(alpha!==0)unsupported++}
   }
   let mismatch=0,edge=0
   for(let k=0;k<W*H;k++){const id=owner[k],alpha=composite.data[k*4+3];if(id===null){if(alpha)mismatch++}else if(alpha!==255||col(r.get(id),k)!==col(composite,k))mismatch++
    if(alpha&&(k%W===0||k%W===W-1||k<W||k>=W*(H-1)))edge++
   }
   const mine=id=>new Set(owner.map((v,k)=>v===id?k:-1).filter(k=>k>=0))
   const allTool=set(r.get(tool)),visibleTool=mine(tool),unknownColors=[...new Set([...allTool].map(k=>col(r.get(tool),k)).filter(c=>!handle.has(c)&&!blade.has(c)))]
   const shaft=new Set([...visibleTool].filter(k=>handle.has(col(r.get(tool),k)))),head=new Set([...visibleTool].filter(k=>blade.has(col(r.get(tool),k)))),wholeShaft=new Set([...allTool].filter(k=>handle.has(col(r.get(tool),k)))),wholeHead=new Set([...allTool].filter(k=>blade.has(col(r.get(tool),k))))
   const visibleHand=mine(dominant),visibleSupport=mine(support),visibleCue=mine(cue),known=!unsupported&&!mismatch&&!unknownColors.length
   const primary=dist(visibleHand,shaft),secondary=dist(visibleSupport,shaft),cueContact=dist(head,visibleCue),event=f.event??null
   const eventOK=event==='chop_wood'?visibleCue.size>0&&cueContact!==null&&cueContact<=1:visibleCue.size===0&&set(r.get(cue)).size===0
   const gripStatus=(v,d)=>!known?'unknown':!v.size||!shaft.size?'occluded':d!==null&&d<=1?'visible-contact':'separated'
   rows.push({position,frame:i,duration:f.duration,event,known,unsupported,mismatch,unknownColors,edge,toolPixels:allTool.size,toolComponents:components(allTool),visibleTool:visibleTool.size,visibleHandle:shaft.size,visibleBlade:head.size,fullHandle:wholeShaft.size,fullBlade:wholeHead.size,dominantPixels:visibleHand.size,supportPixels:visibleSupport.size,dominantDistance:primary,supportDistance:secondary,dominantGrip:gripStatus(visibleHand,primary),supportGrip:gripStatus(visibleSupport,secondary),visibleCue:visibleCue.size,bladeCueDistance:cueContact,eventOK,nearBootExact:Buffer.from(r.get(nearBoot).data).equals(Buffer.from(footRef.get(nearBoot).data)),farBootExact:Buffer.from(r.get(farBoot).data).equals(Buffer.from(footRef.get(farBoot).data)),compositeHash:sha(composite.data)})
 }
 const events=rows.filter(r=>r.event!==null),required=new Set(cfg.supportRequiredPositions??[]),counts={frames:rows.length,known:rows.filter(r=>r.known).length,dominantVisible:rows.filter(r=>r.dominantGrip==='visible-contact').length,supportVisible:rows.filter(r=>r.supportGrip==='visible-contact').length,supportRequired:required.size,supportRequiredVisible:rows.filter(r=>required.has(r.position)&&r.supportGrip==='visible-contact').length,stableBothBoots:rows.filter(r=>r.nearBootExact&&r.farBootExact).length,correctCueRows:rows.filter(r=>r.eventOK).length}
 const proof={scope:'Read-only actual native render ownership; explicit color/hand roles; no tree collision or artistic score; occluded hands not credited',archiveHash:sha(bytes),assetId,direction:clip.direction,clipLoop:clip.loop,counts,events:events.map(({position,event,frame})=>({position,frame,event})),rows,eligible:!clip.loop&&events.length===1&&events[0].event==='chop_wood'&&rows.every(r=>r.known&&r.edge===0&&r.toolComponents===1&&r.visibleBlade>0&&r.eventOK&&r.dominantGrip==='visible-contact'&&r.nearBootExact&&r.farBootExact)&&counts.supportRequiredVisible===required.size}
 fs.writeFileSync(out,JSON.stringify(proof,null,2)+'\n');console.log(JSON.stringify({direction:clip.direction,counts,events:proof.events,eligible:proof.eligible}))
}finally{e.store.db.close()}
