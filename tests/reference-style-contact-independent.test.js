import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,readFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {spawnSync} from 'node:child_process'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
import {Engine} from '../core/index.js'
import {studio} from '../sdk.js'
import {testServer} from '../scripts/test-server.js'
import {bitmap,decode,png,set} from '../core/raster.js'

const PRE='reference_style.adapt_preview',APPLY='reference_style.adapt_apply'
const file=n=>readFileSync(new URL('../sample/reference-visible-surface/'+n,import.meta.url))
const read=s=>decode(Buffer.from(s,'base64'))
const L=(r,g,b)=>{
 const [R,G,B]=[r,g,b].map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4})
 return .2104542553*Math.cbrt(.4122214708*R+.5363325363*G+.0514459929*B)+.793617785*Math.cbrt(.2119034982*R+.6806995451*G+.1073969566*B)-.0040720468*Math.cbrt(.0883024619*R+.2817188376*G+.6299787005*B)
}
function contacts(before,after,mask){
 const out={edges:0,strongEdges:0,reversedEdges:0,reversedStrongEdges:0,collapsedStrongEdges:0,skippedPartialContacts:0,internalNearCollapsedStrongEdges:0},strong=[]
 for(let y=0;y<before.h;y++)for(let x=0;x<before.w;x++){
  const i=y*before.w+x
  for(const [u,v] of [[x+1,y],[x,y+1]]){
   if(u>=before.w||v>=before.h)continue
   const j=v*before.w+u
   if(mask[i]&&mask[j]){
    const sourceGap=L(...before.data.subarray(i*4,i*4+4))-L(...before.data.subarray(j*4,j*4+4))
    const outputGap=L(...after.data.subarray(i*4,i*4+4))-L(...after.data.subarray(j*4,j*4+4))
    if(Math.abs(sourceGap)>=.025&&Math.abs(outputGap)<.005)out.internalNearCollapsedStrongEdges++
    continue
   }
   if(!mask[i]&&!mask[j])continue
   const a=before.data.subarray(i*4,i*4+4),b=before.data.subarray(j*4,j*4+4)
   if(!a[3]||!b[3])continue
   if(a[3]!==255||b[3]!==255){out.skippedPartialContacts++;continue}
   const old=L(...a)-L(...b);if(Math.abs(old)<.005)continue
   const next=L(...after.data.subarray(i*4,i*4+4))-L(...after.data.subarray(j*4,j*4+4)),rev=Math.abs(next)>=.005&&old*next<0
   out.edges++;if(rev)out.reversedEdges++
   if(Math.abs(old)>=.025){out.strongEdges++;strong.push({old,next});if(Math.abs(next)<.005)out.collapsedStrongEdges++;if(rev)out.reversedStrongEdges++}
  }
 }
 return {out,strong}
}
const legacyPalette=['#694936','#896047','#b18b52','#d9a36a','#e0b969','#eac58a','#f1d79a']
const expanded=['#342a32',...legacyPalette]
const ramp=[legacyPalette[0],legacyPalette[2],legacyPalette[4],legacyPalette[6]]
test('actual sarcophagus reviewed fixed contact constraints and default legacy output, all transport parity',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'sf-contact-independent-')),database=join(dir,'qa.sqlite'),e=new Engine(database)
 const sdk=studio({database}),client=new Client({name:'contact-independent',version:'1'}),env={...process.env,SPRITEFORGE_DB:database}
 let server
 const raw=(t,args={})=>{const r=e.call(t,args);assert.ok(r.ok,t+': '+r.error?.message);return r}
 try{
  const projectId=raw('project.import_file',{data:readFileSync(new URL('../sample/asset-production-pro/pilot2/willow-market.spriteforge',import.meta.url)).toString('base64')}).result.id
  const call=(t,a={})=>raw(t,{projectId,...a}),ver=()=>call('workspace.inspect').version,snap=()=>structuredClone(e.store.load(projectId).p)
  const a=call('image.import',{name:'QA CC0 sarcophagus',png:file('sarcophagus-sealed.png').toString('base64')}).result.asset
  const assetId=a.id,layerId=a.layers[0].id,before=read(call('render.preview',{assetId}).result.data),colors=JSON.parse(file('sarcophagus-proof.json')).colors
  const req={assetId,layerIds:[layerId],colors},m=call('material_masks.preview',req).result
  assert.equal(m.selectedPixels,292);assert.deepEqual(read(m.mask),decode(file('sarcophagus-mask.png')))
  const saved=call('material_masks.save',{...req,name:'Reviewed material',fingerprint:m.fingerprint,expectedVersion:ver()}).result
  call('material_masks.activate',{assetId,maskId:saved.maskId})
  const sr={assetId,layerId,name:'Ochre detail',expectedVersion:ver()},sp=call('reference_component.preview',sr).result
  const split=call('reference_component.apply',{...sr,fingerprint:sp.fingerprint}).result
  const style=call('style_profile.export').result.profile.style
  assert.ok(expanded.every(c=>style.palette.includes(c)))
  call('style.update',{patch:{materials:{...style.materials,metal:ramp}}})
  const part={layerId:split.layerId,projectMaterial:'metal',mode:'relative-lightness',detailPalette:legacyPalette},expectedVersion=ver(),old=snap()
  const args={projectId,assetId:split.assetId,parts:[part],expectedVersion},base=raw(PRE,args).result
  assert.deepEqual(read(base.after),decode(file('style/sarcophagus-style-after.png')))
  assert.equal(base.parts[0].contactContrast,undefined)
  const mm=read(m.mask),eligibility=Uint8Array.from({length:before.w*before.h},(_,i)=>mm.data[i*4+3]===255?1:0)
  const baseAudit=contacts(before,read(base.after),eligibility)
  assert.equal(baseAudit.out.strongEdges,122);assert.equal(baseAudit.out.reversedStrongEdges,3)
  const refuse=(params,re)=>{const r=e.call(PRE,params);assert.equal(r.ok,false);assert.match(r.error.message,re);assert.deepEqual(snap(),old);assert.equal(ver(),expectedVersion)}
  refuse({...args,parts:[{...part,preserveContacts:true}]},/contact|assignment/i)
  const relaxed={...args,parts:[{...part,detailPalette:expanded}]},wide=raw(PRE,relaxed).result
  const strict={...args,parts:[{...part,detailPalette:expanded,preserveContacts:true}]},p=raw(PRE,strict).result
  const after=read(p.after),audit=contacts(before,after,eligibility)
  assert.deepEqual(p.parts[0].contactContrast,{baseline:contacts(before,read(wide.after),eligibility).out,proposed:audit.out})
  t.diagnostic(JSON.stringify(p.parts[0].contactContrast))
  assert.equal(audit.out.reversedStrongEdges,0);assert.equal(audit.out.collapsedStrongEdges,0);assert.equal(audit.out.strongEdges,122)
  assert.ok(p.parts[0].detailContrast.proposed.collapsedStrongEdges<=wide.parts[0].detailContrast.proposed.collapsedStrongEdges)
  for(let i=0;i<eligibility.length;i++){const a=before.data.subarray(i*4,i*4+4),b=after.data.subarray(i*4,i*4+4);assert.equal(a[3],b[3]);if(!eligibility[i])assert.deepEqual(a,b);else assert.ok(expanded.includes('#'+b.subarray(0,3).toString('hex')))}
  assert.deepEqual(snap(),old)
  server=await testServer(database);await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env}))
  assert.deepEqual((await sdk.call(PRE,strict)).result,p)
  const cli=spawnSync(process.execPath,['cli.js',PRE,JSON.stringify(strict)],{env,encoding:'utf8',maxBuffer:8_000_000});assert.equal(cli.status,0,cli.stderr||cli.stdout);assert.deepEqual(JSON.parse(cli.stdout).result,p)
  const resp=await fetch(server.url+'/api/call',{method:'POST',headers:{'content-type':'application/json',connection:'close'},body:JSON.stringify({tool:PRE,args:strict})});assert.equal(resp.status,200);assert.deepEqual((await resp.json()).result,p)
  const {expectedVersion:v,projectId:pid,...rest}=strict,remote=await client.callTool({name:'system.invoke',arguments:{tool:PRE,args:rest,projectId:pid,expectedVersion:v}})
  assert.equal(remote.structuredContent.ok,true,JSON.stringify(remote.structuredContent.error))
  const imgs=remote.content.filter(c=>c.type==='image').map(c=>c.data),body={...remote.structuredContent.result}
  for(const k of ['before','after','changedMask']){assert.ok(imgs.includes(p[k]));assert.equal(body[k],undefined);body[k]=p[k]}
  assert.deepEqual(body,p);assert.deepEqual(snap(),old)
  const out=raw(APPLY,{...strict,approved:true,fingerprint:p.fingerprint}),id=out.result.assetId
  assert.equal(out.version,v+1);assert.equal(call('render.preview',{assetId:id}).result.data,p.after)
  assert.equal(call('render.preview',{assetId:a.id}).result.data,base.before)
  assert.equal(call('render.preview',{assetId:split.assetId}).result.data,base.before)
  call('history.undo');assert.deepEqual(snap(),old)
 }finally{await client.close();await server?.stop();await sdk.close();e.store.db.close();rmSync(dir,{recursive:true,force:true,maxRetries:5,retryDelay:50})}
})

test('contact boundary oracle includes fixed pins, protected and other-layer opaque pixels, skips partial alpha',t=>{
 const e=new Engine(':memory:');t.after(()=>e.store.db.close())
 const call=(tool,a={})=>{const r=e.call(tool,a);assert.ok(r.ok,tool+': '+r.error?.message);return r}
 const ver=()=>call('workspace.inspect').version,snap=()=>structuredClone(e.store.load('woodland').p)
 const im=bitmap(10,8),detail=['#282828','#505050','#606060','#a0a0a0','#b0b0b0','#e0e0e0']
 call('style.update',{patch:{palette:detail,materials:{stone:[detail[0],detail[2],detail[3],detail[5]]},locked:true}})
 const eligible=new Uint8Array(im.w*im.h)
 for(let y=2;y<6;y++)for(let x=2;x<8;x++){const c=x<5?80:180;set(im,x,y,[c,c,c,255]);eligible[y*im.w+x]=1}
 const fixed=[[3,3,255],[4,3,255],[5,3,127]]
 for(const [x,y,alpha] of fixed){set(im,x,y,[110,110,110,alpha]);eligible[y*im.w+x]=0}
 const a=call('image.import',{name:'Material boundary guard',png:png(im).toString('base64')}).result.asset
 const assetId=a.id,layerId=a.layers[0].id
 call('selection.create_mask',{assetId,mode:'rectangle',x:4,y:3,width:1,height:1})
 call('protected_regions.save',{assetId,name:'QA fixed contact'})
 const other=call('layer.create',{assetId,name:'Other material'}).result.layerId
 call('canvas.write_region',{assetId,layerId:other,x:1,y:3,width:1,height:1,rgba:Buffer.from([110,110,110,255]).toString('base64')})
 call('canvas.write_region',{assetId,layerId:other,x:6,y:3,width:1,height:1,rgba:Buffer.from([110,110,110,255]).toString('base64')})
 eligible[3*im.w+6]=0
 const part={layerId,projectMaterial:'stone',pinnedColors:['#6e6e6e'],detailPalette:detail}
 const expectedVersion=ver(),old=snap(),args={assetId,parts:[part],expectedVersion}
 const base=call(PRE,args).result,p=call(PRE,{...args,parts:[{...part,preserveContacts:true}]}).result
 const before=read(p.before),after=read(p.after),O=contacts(before,after,eligible),B=contacts(before,read(base.after),eligible)
 assert.deepEqual(p.parts[0].contactContrast,{baseline:B.out,proposed:O.out})
 assert.equal(p.parts[0].metrics.pinnedPixels,1);assert.equal(p.parts[0].metrics.protectedPixels,1)
 assert.equal(p.parts[0].metrics.partialAlphaPixels,1);assert.equal(p.parts[0].metrics.nonIsolatedPixels,1)
 assert.ok(O.out.skippedPartialContacts>0);assert.ok(O.out.strongEdges>0)
 for(let i=0;i<eligible.length;i++)if(!eligible[i])assert.deepEqual(after.data.subarray(i*4,i*4+4),before.data.subarray(i*4,i*4+4))
 for(const parts of [[{...part,preserveContacts:true,detailPalette:undefined}],[{...part,preserveContacts:true},{layerId:other,projectMaterial:'stone'}]]){
   const r=e.call(PRE,{...args,parts});assert.equal(r.ok,false);assert.match(r.error.message,/one explicit isolated material part/i)
 }
 assert.deepEqual(snap(),old);assert.equal(ver(),expectedVersion)
})
