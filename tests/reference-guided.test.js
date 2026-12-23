import test from 'node:test'
import assert from 'node:assert/strict'
import {Engine} from '../core/index.js'
import {bitmap,blit,color,decode,get,png,set} from '../core/raster.js'
import {writeFileSync,mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
const read=s=>decode(Buffer.from(s,'base64'))
const paint=(b,x,y,w,h,c)=>{for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)set(b,i,j,color(c))}
const poly=(b,pts,c)=>{for(let y=0;y<b.h;y++)for(let x=0;x<b.w;x++){let hit=false;for(let j=0,i=pts.length-1;j<pts.length;i=j++){const [a,k]=pts[i],[d,l]=pts[j];if((k>y+.5)!==(l>y+.5)&&x+.5<(d-a)*(y+.5-k)/(l-k)+a)hit=!hit}if(hit)set(b,x,y,color(c))}}
const stack=(...layers)=>{const b=bitmap(layers[0].w,layers[0].h);for(const l of layers)blit(b,l,0,0);return b}
function fixture(kind){
 const base=bitmap(40,40),part=bitmap(40,40),trim=bitmap(40,40),ref=bitmap(40,40)
 const fg=kind===1?['#467e83','#65949c','#86b1ab','#52868d']:['#a0683f','#bb8654','#d69a64','#ae7348']
 const neg=kind===1?'#235463':'#77492e',ink='#302f35',other=kind===1?'#8a6945':'#567b68'
 if(kind===1){
  // Original mechanical rain gauge: wood support, blue glass lens and
  // contacting dark blue housing, with ink rim and brass bolts.
  paint(base,15,5,10,32,ink);paint(base,16,6,8,30,other)
  paint(base,7,30,26,5,ink);paint(base,8,31,24,3,other)
  poly(base,[[8,7],[32,7],[35,11],[35,24],[31,29],[8,29],[5,24],[5,11]],ink)
  paint(base,31,12,3,12,neg)
  poly(part,[[9,9],[29,9],[31,11],[31,24],[28,27],[9,27],[7,23],[7,13]],fg[0])
  paint(part,8,13,22,3,fg[1]);paint(part,10,11,15,2,fg[2]);paint(part,12,16,17,5,fg[3])
  paint(part,12,21,13,3,fg[1]);paint(part,13,21,11,1,fg[2])
  paint(trim,10,13,2,2,ink);paint(trim,28,23,2,2,ink);paint(trim,18,28,4,1,other)
 }else{
  // Original pottery kiln: green metal stand, ochre ceramic chamber
  // with dark terracotta adjoining firebox and shared dark outline.
  paint(base,7,27,26,4,ink);paint(base,9,28,22,2,other);paint(base,8,30,4,7,other);paint(base,28,30,4,7,other)
  paint(base,24,3,7,9,ink);paint(base,25,4,5,8,other)
  poly(base,[[12,7],[27,7],[33,13],[33,26],[7,26],[7,13]],ink)
  paint(base,29,15,3,10,neg)
  poly(part,[[12,9],[26,9],[29,13],[29,25],[8,25],[8,14]],fg[0])
  paint(part,12,11,13,3,fg[2]);paint(part,9,14,19,5,fg[1]);paint(part,9,19,19,5,fg[3])
  paint(trim,14,17,10,8,ink);paint(trim,16,19,6,5,neg);paint(trim,12,12,2,2,ink)
 }
 // Ground truth from editable foreground layer, subtract visible trim; no color classifier involved.
 for(let i=0;i<part.w*part.h;i++)if(part.data[i*4+3]&&!trim.data[i*4+3])ref.data.writeUInt32BE(0xffffffff,i*4)
 return {art:stack(base,part,trim),ref,foreground:kind===1?[[9,17],[14,11]]:[[10,20],[16,11]],
  background:kind===1?[[32,17],[10,13],[16,32]]:[[30,17],[14,17],[10,30]]}
}
function metrics(mask,ref){let tp=0,fp=0,fn=0;for(let i=3;i<ref.data.length;i+=4){const truth=!!ref.data[i],guess=!!mask?.data[i];if(truth&&guess)tp++;else if(guess)fp++;else if(truth)fn++}return {tp,fp,fn,precision:tp/(tp+fp||1),recall:tp/(tp+fn||1),corrections:fp+fn}}
function setup(t,database=':memory:'){
 const e=new Engine(database);t.after(()=>e.store.db.close())
 const call=(tool,args={})=>{const r=e.call(tool,args);assert.ok(r.ok,r.error?.message);return r}
 return {e,call}
}
for(const kind of [1,2])test('guided region on unseen flattened layered prop '+kind,t=>{
 const {e,call}=setup(t),{art,ref,foreground,background}=fixture(kind)
 const a=call('image.import',{name:'Anonymous prop '+kind,png:png(art).toString('base64')}).result.asset
 const args={assetId:a.id,layerId:a.layers[0].id}
 const before=call('render.preview',{assetId:a.id}).result.data
 const head=e.store.row('woodland').head
 const single=call('reference_part.preview',{...args,x:foreground[0][0],y:foreground[0][1]}).result
 const multi=call('reference_part.preview',{...args,x:foreground[0][0],y:foreground[0][1],additionalAnchors:foreground.slice(1)}).result
 const guidedArgs={...args,foreground,background}
 const p=call('reference_guided.preview',guidedArgs)
 const b=metrics(single.mask&&read(single.mask),ref),m=metrics(multi.mask&&read(multi.mask),ref),n=metrics(p.result.mask&&read(p.result.mask),ref)
 console.log(JSON.stringify({kind,single:b,multi:m,guided:n,status:p.result.status,reason:p.result.reason}))
 assert.equal(p.result.status,'candidate');assert.equal(n.precision,1);assert.ok(n.recall>=.9)
 assert.ok(n.corrections<Math.min(b.corrections,m.corrections))
 assert.equal(e.store.row('woodland').head,head)
 assert.equal(call('reference_guided.preview',guidedArgs).result.fingerprint,p.result.fingerprint)
 const select={...guidedArgs,fingerprint:p.result.fingerprint,expectedVersion:p.version}
 assert.equal(e.call('reference_guided.select',{...select,fingerprint:'0'.repeat(64)}).error.code,'CONFLICT')
 call('reference_guided.select',select)
 assert.equal(call('render.preview',{assetId:a.id}).result.data,before)
 assert.equal(metrics(read(call('render.preview',{assetId:a.id,selection:true}).result.data),ref).corrections,n.corrections)
 call('history.undo');assert.equal(call('asset.inspect',{assetId:a.id}).result.asset.hasSelection,false)
 if(process.env.GUIDED_PROOF_DIR)for(const [label,image] of Object.entries({source:art,truth:ref,guided:read(p.result.mask),overlay:read(p.result.data),single:single.mask?read(single.mask):bitmap(40,40),multi:multi.mask?read(multi.mask):bitmap(40,40)}))
  writeFileSync(process.env.GUIDED_PROOF_DIR+'/'+kind+'-'+label+'.png',png(image))
})
test('conflicting foreground-background shared ink abstains, disjoint unused pixels cannot bridge',t=>{
 const {call,e}=setup(t),art=bitmap(24,20)
 paint(art,2,2,8,9,'#a0683f');paint(art,10,2,8,9,'#a0683f');paint(art,4,13,8,5,'#335568')
 const a=call('image.import',{name:'Shared ink',png:png(art).toString('base64')}).result.asset,args={assetId:a.id,layerId:a.layers[0].id}
 const head=e.store.row('woodland').head
 const p=call('reference_guided.preview',{...args,foreground:[[4,4]],background:[[15,4]]})
 assert.equal(p.result.reason,'conflicting-seed-colors');assert.equal(p.result.mask,undefined)
 assert.equal(e.call('reference_guided.select',{...args,foreground:[[4,4]],background:[[15,4]],fingerprint:p.result.fingerprint,expectedVersion:p.version}).ok,false)
 assert.equal(e.store.row('woodland').head,head)
})
test('protected, occluded, partially transparent, excluded and disconnected colors cannot enter proposal; selection and cap enforced',t=>{
 const {call,e}=setup(t),b=bitmap(30,24)
 paint(b,2,2,10,10,'#a0683f')
 paint(b,12,2,2,10,'#bb8654')
 paint(b,14,2,3,10,'#74492e')
 paint(b,20,2,5,10,'#a0683f')
 paint(b,2,18,10,2,'#335568')
 set(b,4,11,[160,104,63,128])
 const a=call('image.import',{name:'Guarded',png:png(b).toString('base64')}).result.asset,args={assetId:a.id,layerId:a.layers[0].id}
 const top=call('layer.create',{assetId:a.id,name:'Cover'}).result.layerId
 call('draw.stroke',{assetId:a.id,layerId:top,kind:'rectangle',filled:true,color:'#302f35',points:[[7,6],[8,7]]})
 call('selection.create_mask',{assetId:a.id,x:4,y:3,width:2,height:2,mode:'rectangle'})
 call('protected_regions.save',{assetId:a.id,name:'Protected'})
 call('selection.create_mask',{assetId:a.id,x:2,y:2,width:16,height:11,mode:'rectangle'})
 const options={...args,foreground:[[3,3]],background:[[16,5],[3,18]],excludeColors:['#bb8654'],withinSelection:true}
 const p=call('reference_guided.preview',options),mask=read(p.result.mask)
 assert.equal(p.result.status,'candidate')
 for(let y=0;y<b.h;y++)for(let x=0;x<b.w;x++){
  const inside=x>=2&&x<12&&y>=2&&y<12
  const guard=x>=4&&x<6&&y>=3&&y<5,occluded=x>=7&&x<=8&&y>=6&&y<=7,partial=x===4&&y===11
  assert.equal(get(mask,x,y)[3],inside&&!guard&&!occluded&&!partial?255:0)
 }
 for(const [change,reason] of [[{maxPixels:20},'broad-region'],[{foreground:[[4,3]]},'invalid-seeds'],[{foreground:[[7,6]]},'invalid-seeds'],[{foreground:[[4,11]]},'invalid-seeds'],[{foreground:[[20,3]]},'invalid-seeds']]){
  const v=call('reference_guided.preview',{...options,...change}).result;assert.equal(v.reason,reason);assert.ok(!v.mask)
 }
 call('selection.create_mask',{assetId:a.id,x:2,y:2,width:6,height:4,mode:'rectangle'})
 const q=call('reference_guided.preview',options)
 assert.equal(e.call('reference_guided.select',{...options,fingerprint:p.result.fingerprint,expectedVersion:q.version}).error.code,'CONFLICT')
})
test('large uncertain color boundary abstains and returns no partial mask',t=>{
 const {call}=setup(t),b=bitmap(28,24)
 paint(b,2,2,4,18,'#a0683f')
 paint(b,6,2,3,18,'#926040')
 paint(b,9,2,9,18,'#845841')
 paint(b,20,2,5,18,'#335568')
 const a=call('image.import',{name:'Indeterminate ramp',png:png(b).toString('base64')}).result.asset
 const p=call('reference_guided.preview',{assetId:a.id,layerId:a.layers[0].id,foreground:[[3,3]],background:[[10,3]],margin:16}).result
 assert.equal(p.reason,'uncertain-boundary');assert.equal(p.mask,undefined)
})
test('compact lean MCP delivers two exact images, no base64 JSON duplication and fingerprint select parity',async t=>{
 const temp=mkdtempSync(join(tmpdir(),'spriteforge-guided-')),database=join(temp,'fixture.sqlite')
 const {call}=setup(t,database);t.after(()=>rmSync(temp,{recursive:true,force:true}))
 const {art,foreground,background}=fixture(1)
 const a=call('image.import',{name:'MCP guided prop',png:png(art).toString('base64')}).result.asset
 const args={assetId:a.id,layerId:a.layers[0].id,foreground,background}
 const expected=call('reference_guided.preview',args),client=new Client({name:'guided-test',version:'1'})
 try{
  await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env:{...process.env,SPRITEFORGE_DB:database}}))
  const invoke=async(tool,input,expectedVersion)=>client.callTool({name:'system.invoke',arguments:{tool,args:input,...(expectedVersion===undefined?{}:{expectedVersion})}})
  const p=await invoke('reference_guided.preview',args)
  assert.equal(p.isError??false,false)
  assert.deepEqual(p.content.filter(x=>x.type==='image').map(x=>x.data),[expected.result.data,expected.result.mask])
  assert.ok(!('mask' in p.structuredContent.result)&&!('data' in p.structuredContent.result))
  const saved=await invoke('reference_guided.select',{...args,fingerprint:expected.result.fingerprint},expected.version)
  assert.equal(saved.isError??false,false)
  assert.equal(call('render.preview',{assetId:a.id,selection:true}).result.data,expected.result.mask)
 } finally{await client.close()}
})
