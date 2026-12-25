import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,rmSync,readFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {spawnSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
import {Engine} from '../core/index.js'
import {studio} from '../sdk.js'
import {testServer} from '../scripts/test-server.js'
import {decode,set} from '../core/raster.js'
const PRE='reference_plane.preview',APPLY='reference_plane.apply'
const fixture=readFileSync(new URL('../sample/asset-production-pro/pilot13-buildings/windows-paired.png',import.meta.url))
const read=s=>decode(Buffer.from(s,'base64')),hash=b=>createHash('sha256').update(b).digest('hex')
const rect={x:24,y:62,width:18,height:23},target=[[24,65],[41,62],[24,88]],pins=[24,28,32,37,41]
const geometry={planar:true,sourceRect:rect,target}
const range=(x,w)=>Array.from({length:w},(_,i)=>x+i)
// Exhaustive enumeration independent of production DP: visit lexicographically smallest combinations first.
function oracleColumns(rect,width,pins){
 const source=range(rect.x,rect.width),ideal=Array.from({length:width},(_,i)=>rect.x+Math.floor((i+.5)*rect.width/width));let best=null,cost=Infinity
 function visit(path,start){
  if(path.length===width){if(!pins.every(x=>path.includes(x)))return;const c=path.reduce((n,x,i)=>n+(x-ideal[i])**2,0);if(c<cost){best=path.slice();cost=c}return}
  for(let i=start;i<=source.length-(width-path.length);i++)visit([...path,source[i]],i+1)
 }
 visit([],0);return {best,cost,ideal}
}
function oracle(im,rect,target,pins){
 const out={...im,data:Buffer.from(im.data)},sampled=new Set(),[A,B,C]=target,ux=B[0]-A[0],uy=B[1]-A[1],height=C[1]-A[1]
 const map=pins?oracleColumns(rect,ux,pins).best:null
 for(let y=rect.y;y<rect.y+rect.height;y++)for(let x=rect.x;x<rect.x+rect.width;x++)set(out,x,y,[0,0,0,0])
 let projected=0
 for(let y=0;y<im.h;y++)for(let x=0;x<im.w;x++){
  const u=(x+.5-A[0])/ux,v=(y+.5-A[1]-u*uy)/height
  if(u<0||u>=1||v<0||v>=1)continue
  const sx=map?map[x-A[0]]:rect.x+Math.floor(u*rect.width+1e-10),sy=rect.y+Math.floor(v*rect.height+1e-10),i=sy*im.w+sx
  sampled.add(i);projected++;im.data.copy(out.data,(y*im.w+x)*4,i*4,i*4+4)
 }
 return {out,projected,sampled,map}
}
function verify(p,expected){
 const before=read(p.before),after=read(p.after),mask=read(p.changedMask)
 assert.deepEqual(after,expected.out);assert.equal(p.metrics.projectedTexels,expected.projected);assert.equal(p.metrics.distinctSourceTexelsSampled,expected.sampled.size)
 let changed=0
 for(let i=0;i<before.data.length;i+=4){const diff=!before.data.subarray(i,i+4).equals(after.data.subarray(i,i+4));assert.equal(mask.data[i+3],diff?255:0);if(diff)changed++}
 assert.equal(p.metrics.changedPixels,changed);assert.equal(p.metadataNeedsReview,true)
}
function h(e){
 const call=(tool,args={})=>{const r=e.call(tool,args);assert.ok(r.ok,tool+': '+r.error?.message);return r},snap=()=>structuredClone(e.store.load('woodland').p),ver=()=>call('workspace.inspect').version
 const refuse=(tool,args)=>{const prior=snap(),v=ver(),r=e.call(tool,args);assert.equal(r.ok,false,tool+' accepted unsafe input: '+JSON.stringify(args));assert.deepEqual(snap(),prior);assert.equal(ver(),v)}
 const render=(assetId,projectId)=>call('render.preview',{assetId,...(projectId?{projectId}:{})}).result.data
 const load=()=>{const a=call('image.import',{name:'Reviewed original paired windows',png:fixture.toString('base64')}).result.asset;return{assetId:a.id,layerId:a.layers[0].id}}
 return {call,snap,ver,refuse,render,load}
}
test('actual paired windows: exact old raster hash, pinned structure oracle, same SDK/CLI/REST/MCP, reviewed duplicate Undo and reopen',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'sf-structure-independent-')),database=join(dir,'qa.sqlite'),e=new Engine(database),sdk=studio({database}),client=new Client({name:'structure-independent',version:'1'}),H=h(e);let server
 try{
  const a=H.load(),{assetId}=a
  H.call('asset.update',{assetId,patch:{pivot:[.31,.81],anchor:[.5,.93],collision:{...rect},license:'CC0'}})
  const v=H.ver(),old=H.snap(),legacy={...a,...geometry,expectedVersion:v},args={...legacy,preserveColumns:pins},p=H.call(PRE,args).result,base=H.call(PRE,legacy).result,im=decode(fixture)
  assert.deepEqual(read(p.before),im);assert.equal(hash(read(base.after).data),'74a5db61f951f26ab96d0981c261b8fb3b44159b26098ae333eb5f06e2f0a430');assert.equal(base.structure,undefined);assert.notEqual(p.fingerprint,base.fingerprint)
  const expected=oracle(im,rect,target,pins);verify(p,expected);verify(base,oracle(im,rect,target))
  assert.equal(hash(read(p.after).data),'8f13dd6924788e41018afab0dfa3cbde28763c2ad86775e2f9b07792a1ae58bf')
  const struct=p.structure??p.metrics.structure
  assert.deepEqual(struct,{preserveColumns:pins,retainedColumns:expected.map,droppedColumns:[33],preservedColumnCount:5,preservedTexelCount:115})
  assert.equal(p.metrics.projectedTexels,391);assert.equal(p.metrics.distinctSourceTexelsSampled,391);assert.equal(p.metrics.entireColorsLost,0)
  // Central x32 is wood on every glazed row; adjacent columns are glass. No claim based solely on color frequency.
  const wood=Buffer.from([128,91,64,255]),destX=target[0][0]+expected.map.indexOf(32),after=read(p.after)
  let central=0
  for(let y=65;y<=79;y++){const i=(y*im.w+32)*4;assert.deepEqual(im.data.subarray(i,i+4),wood)}
  for(let i=0;i<im.h;i++){const u=(destX+.5-target[0][0])/17,sy=rect.y+Math.floor((i+.5-target[0][1]-u*(-3))+1e-10);if(sy>=65&&sy<=79){assert.deepEqual(after.data.subarray((i*im.w+destX)*4,(i*im.w+destX)*4+4),wood);central++}}
  assert.equal(central,15)
  const env={...process.env,SPRITEFORGE_DB:database};server=await testServer(database);await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env}))
  assert.deepEqual((await sdk.call(PRE,args)).result,p)
  const cli=spawnSync(process.execPath,['cli.js',PRE,JSON.stringify(args)],{env,encoding:'utf8',maxBuffer:8_000_000});assert.equal(cli.status,0,cli.stderr||cli.stdout);assert.deepEqual(JSON.parse(cli.stdout).result,p)
  const http=await fetch(server.url+'/api/call',{method:'POST',headers:{'content-type':'application/json',connection:'close'},body:JSON.stringify({tool:PRE,args})});assert.equal(http.status,200);assert.deepEqual((await http.json()).result,p)
  const {expectedVersion,...rest}=args,invoke=(tool,args,expectedVersion)=>client.callTool({name:'system.invoke',arguments:{tool,args,expectedVersion}}),remote=await invoke(PRE,rest,v)
  assert.equal(remote.structuredContent.ok,true,JSON.stringify(remote.structuredContent.error));const images=remote.content.filter(c=>c.type==='image').map(c=>c.data)
  assert.equal(images.length,3);assert.deepEqual(new Set(images),new Set([p.before,p.after,p.changedMask]));for(const k of ['before','after','changedMask'])assert.equal(remote.structuredContent.result[k],undefined)
  assert.deepEqual({...remote.structuredContent.result,before:p.before,after:p.after,changedMask:p.changedMask},p)
  for(const img of images)assert.ok(!remote.content.filter(c=>c.type==='text').map(c=>c.text).join('').includes(img.slice(0,160)))
  // The old contact sheet showed only changed output pixels. This optional
  // native source-coordinate mask identifies exactly which sampled texels
  // compression removed (including the central one-pixel wooden mullion).
  assert.equal(base.lostMask,undefined);assert.equal(p.lostMask,undefined)
  const verifyLost=(result,expected,sourceResult)=>{
    const {lostMask,...original}=result;assert.ok(lostMask);assert.deepEqual(original,sourceResult)
    const mask=read(lostMask);assert.equal(mask.w,im.w);assert.equal(mask.h,im.h)
    let n=0;const cols=new Set()
    for(let y=0;y<im.h;y++)for(let x=0;x<im.w;x++){
      const i=y*im.w+x,lost=x>=rect.x&&x<rect.x+rect.width&&y>=rect.y&&y<rect.y+rect.height&&!expected.sampled.has(i)
      assert.equal(mask.data[i*4+3],lost?255:0);if(lost){n++;cols.add(x)}
    }
    assert.equal(n,result.metrics.droppedSourceTexels);return [...cols]
  }
  const legacyLost=H.call(PRE,{...legacy,includeLostMask:true}).result
  assert.deepEqual(verifyLost(legacyLost,oracle(im,rect,target),base),[32])
  const lostArgs={...args,includeLostMask:true},lost=H.call(PRE,lostArgs).result
  assert.deepEqual(verifyLost(lost,expected,p),[33]);assert.equal(lost.fingerprint,p.fingerprint)
  assert.deepEqual(H.call(PRE,{...args,includeLostMask:false}).result,p)
  assert.deepEqual((await sdk.call(PRE,lostArgs)).result,lost)
  const lossCli=spawnSync(process.execPath,['cli.js',PRE,JSON.stringify(lostArgs)],{env,encoding:'utf8',maxBuffer:8_000_000});assert.equal(lossCli.status,0,lossCli.stderr||lossCli.stdout);assert.deepEqual(JSON.parse(lossCli.stdout).result,lost)
  const lossHttp=await fetch(server.url+'/api/call',{method:'POST',headers:{'content-type':'application/json',connection:'close'},body:JSON.stringify({tool:PRE,args:lostArgs})});assert.equal(lossHttp.status,200);assert.deepEqual((await lossHttp.json()).result,lost)
  const lossRemote=await invoke(PRE,{...rest,includeLostMask:true},v),lossImages=lossRemote.content.filter(c=>c.type==='image').map(c=>c.data)
  assert.equal(lossRemote.structuredContent.ok,true,JSON.stringify(lossRemote.structuredContent.error));assert.equal(lossImages.length,4);assert.equal(lossImages[3],lost.lostMask)
  assert.equal(lossRemote.structuredContent.result.lostMask,undefined);assert.deepEqual({...lossRemote.structuredContent.result,before:lost.before,after:lost.after,changedMask:lost.changedMask,lostMask:lost.lostMask},lost)
  const noLoss=H.call(PRE,{...legacy,target:[[24,65],[42,62],[24,88]],includeLostMask:true}).result
  assert.equal(noLoss.metrics.droppedSourceTexels,0);assert.ok(read(noLoss.lostMask).data.every(v=>v===0))
  assert.deepEqual(H.snap(),old);assert.equal(H.ver(),v)
  H.refuse(APPLY,{...args,approved:false,fingerprint:p.fingerprint});H.refuse(APPLY,{...args,preserveColumns:[24,32,41],approved:true,fingerprint:p.fingerprint});H.refuse(APPLY,{...legacy,approved:true,fingerprint:p.fingerprint})
  H.call('asset.update',{assetId,patch:{description:'changed reviewed state'}});H.refuse(APPLY,{...args,expectedVersion:H.ver(),approved:true,fingerprint:p.fingerprint})
  const nv=H.ver(),prior=H.snap(),fresh=H.call(PRE,{...args,expectedVersion:nv}).result,saved=await invoke(APPLY,{...rest,approved:true,fingerprint:fresh.fingerprint},nv)
  assert.equal(saved.structuredContent.ok,true,JSON.stringify(saved.structuredContent.error));assert.equal(saved.structuredContent.version,nv+1)
  const id=saved.structuredContent.result.assetId;assert.notEqual(id,assetId);assert.equal(H.render(id),fresh.after);assert.equal(H.render(assetId),fresh.before);assert.deepEqual(H.snap().assets[assetId],prior.assets[assetId]);assert.equal(saved.structuredContent.result.metadataNeedsReview,true)
  for(const k of ['anchor','pivot','collision','license','perspective','width','height'])assert.deepEqual(H.snap().assets[id][k],prior.assets[assetId][k])
  H.call('history.undo');assert.deepEqual(H.snap(),prior);H.call('history.redo');assert.equal(H.render(id),fresh.after)
  const restored=H.call('project.import_file',{data:H.call('project.export_file').result.data}).result.id;assert.equal(H.render(id,restored),fresh.after);assert.equal(H.render(assetId,restored),fresh.before)
 }finally{await client.close();await server?.stop();await sdk.close();e.store.db.close();rmSync(dir,{recursive:true,force:true,maxRetries:5,retryDelay:50})}
})
test('brute force column subsets and invalid pins, protected regions and clipping never mutate source',t=>{
 const e=new Engine(':memory:');t.after(()=>e.store.db.close());const H=h(e),a=H.load(),args={...a,...geometry,expectedVersion:H.ver()},im=decode(fixture)
 for(const [w,required] of [[17,[32]],[17,[31,32,33]],[17,[24,32,41]],[16,[24,29,32,33,40,41]],[16,[30,31,32,33,34,35]],[18,[24,32,41]]]){
  const t=[[24,65],[24+w,62],[24,88]],oracle=oracleColumns(rect,w,required),p=H.call(PRE,{...args,target:t,preserveColumns:required}).result,struct=p.structure??p.metrics.structure
  assert.deepEqual(struct.retainedColumns,oracle.best);assert.deepEqual(struct.droppedColumns,range(24,18).filter(x=>!oracle.best.includes(x)));assert.equal(new Set(struct.retainedColumns).size,w);assert.ok(required.every(x=>struct.retainedColumns.includes(x)));assert.equal(struct.preservedColumnCount,required.length);assert.equal(struct.preservedTexelCount,required.length*23);assert.equal(p.metrics.distinctSourceTexelsSampled,w*23);assert.equal(p.metrics.projectedTexels,w*23)
 }
 for(const list of [[32,28],[32,32],[23],[42],[32.5],range(24,18),['32'],null])H.refuse(PRE,{...args,preserveColumns:list})
 H.refuse(PRE,{...args,preserveColumns:pins,target:[[120,65],[137,62],[120,88]]});H.refuse(PRE,{...args,preserveColumns:pins,planar:false})
 H.call('selection.create_mask',{assetId:a.assetId,mode:'rectangle',x:32,y:67,width:1,height:1});H.call('protected_regions.save',{assetId:a.assetId,name:'Central wood'})
 H.refuse(PRE,{...args,expectedVersion:H.ver(),preserveColumns:pins});H.refuse(PRE,{...args,expectedVersion:H.ver()})
})
