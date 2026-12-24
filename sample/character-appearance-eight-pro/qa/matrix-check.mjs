// Real eight-view reviewed matrix on user-project-native accessory masters.
// Usage: node matrix-check.mjs <master-dir> <project-name> <source-group-down-id> <16|32> <output-dir>
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync,mkdtempSync,rmSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {tmpdir} from 'node:os'
import {spawnSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
import {studio} from '../../../sdk.js'
import {Engine} from '../../../core/index.js'
import {decode,png,resize} from '../../../core/raster.js'
import {testServer} from '../../../scripts/test-server.js'
const [dirArg,file,assetId,sizeText,outArg]=process.argv.slice(2),dir=resolve(dirArg),out=resolve(outArg),size=Number(sizeText)
assert.ok([16,32].includes(size));mkdirSync(out,{recursive:true})
const src=readFileSync(join(dir,file)),sha=b=>createHash('sha256').update(b).digest('hex'),tmp=mkdtempSync(join(tmpdir(),'sf-appearance-matrix-')),db=join(tmp,'appearance.sqlite'),app=studio({database:db}),client=new Client({name:'appearance-matrix-eight',version:'1'}),env={...process.env,SPRITEFORGE_DB:db};let server
const baseColors=['#345a58','#56846b','#6f9877','#87ac7d','#c0ce9a']
const palette=(name,colors)=>({name,layers:['Torso','Far upper arm','Near upper arm'],mapping:baseColors.map((from,i)=>({from,to:colors[i]}))})
const palettes=[palette('Clay',['#663f41','#a66b52','#bc835d','#d6a271','#eac9a2']),palette('Indigo',['#37495f','#5b7788','#7795a0','#98b1b3','#d1d9cb'])]
const equipment=[{name:'Everyday',layers:[{name:'Cap',visible:false},{name:'Basket',visible:false}]},{name:'Market',layers:[{name:'Cap',visible:true},{name:'Basket',visible:true}]}]
try{
 const imported=await app.call('project.import_file',{data:src.toString('base64')});assert.ok(imported.ok);const projectId=imported.result.id
 const go=async(t,args={})=>{const r=await app.call(t,{projectId,...args});assert.ok(r.ok,t+': '+r.error?.message);return r}
 const inspect=async id=>(await go('asset.inspect',{assetId:id})).result.asset
 const source=await inspect(assetId),members=source.directionSet.members,directions=Object.keys(members)
 assert.equal(directions.length,8);assert.deepEqual([source.width,source.height],[size,size])
 const sourceObjects=Object.fromEntries(await Promise.all(directions.map(async d=>[d,await inspect(members[d])])))
 const version=(await go('workspace.inspect')).version
 const args={projectId,assetId,name:'Market '+size,tag:'walk',position:1,palettes,equipment,...(size===32?{preserveExistingEdgeContact:true}:{})}
 const p=await app.call('character.preview_variants',args);assert.ok(p.ok,p.error?.message);assert.equal(p.version,version);assert.equal(p.result.count,4);assert.equal(p.result.directions.length,8)
 const board=Buffer.from(p.result.data,'base64'),im=decode(board);assert.deepEqual([im.w,im.h],[size*8,size*4])
 writeFileSync(join(out,'matrix-1x.png'),board);writeFileSync(join(out,'matrix-4x.png'),png(resize(im,im.w*4,im.h*4)))
 const compare=(r,bytes)=>{assert.ok(r.ok,r.error?.message);assert.equal(r.version,version);assert.equal(r.result.reviewToken,p.result.reviewToken);assert.deepEqual(r.result.items,p.result.items);assert.deepEqual(bytes,board)}
 const cli=spawnSync(process.execPath,['cli.js','character.preview_variants',JSON.stringify(args)],{env,encoding:'utf8',maxBuffer:10_000_000});assert.equal(cli.status,0,cli.stderr);const cr=JSON.parse(cli.stdout);compare(cr,Buffer.from(cr.result.data,'base64'))
 server=await testServer(db);const http=await fetch(server.url+'/api/call',{method:'POST',headers:{'content-type':'application/json',connection:'close'},body:JSON.stringify({tool:'character.preview_variants',args})});assert.equal(http.status,200);const rr=await http.json();compare(rr,Buffer.from(rr.result.data,'base64'))
 await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env}));const{projectId:pid,...rest}=args,m=await client.callTool({name:'system.invoke',arguments:{tool:'character.preview_variants',projectId:pid,args:rest}}),mr=m.structuredContent,mi=mr.result.data||m.content.find(c=>c.type==='image')?.data;compare(mr,Buffer.from(mi,'base64'))
 assert.equal((await go('workspace.inspect')).version,version)
 const committed=await go('character.create_variants',{...rest,reviewToken:p.result.reviewToken,expectedVersion:version})
 assert.equal(committed.version,version+1);assert.equal(committed.result.assetIds.length,32)
 const selected=committed.result.items.find(x=>x.palette==='Clay'&&x.equipment==='Market')
 assert.ok(selected)
 const exportResult=(await go('character.export_direction_set',{assetId:selected.assetId,tags:['idle','walk'],columns:size===16?4:8})).result
 writeFileSync(join(out,'market-directional.zip'),Buffer.from(exportResult.data,'base64'))
 for(const d of directions)assert.deepEqual(await inspect(members[d]),sourceObjects[d])
 const portable=Buffer.from((await go('project.export_file')).result.data,'base64');writeFileSync(join(out,'appearance-matrix.spriteforge'),portable)
 await go('history.undo')
 const undone=(await go('workspace.inspect')).result.assets.map(a=>a.id);assert.ok(committed.result.assetIds.every(id=>!undone.includes(id)))
 for(const d of directions)assert.deepEqual(await inspect(members[d]),sourceObjects[d])
 await go('history.redo')
 const redone=(await go('workspace.inspect')).result.assets.map(a=>a.id);assert.ok(committed.result.assetIds.every(id=>redone.includes(id)))
 // Separate actual engine import, pixel/pose proof on every selected frame.
 const e=new Engine(':memory:');let checked=0,unchangedRasterChecks=0
 try{
  const r=e.call('project.import_file',{data:portable.toString('base64')});assert.ok(r.ok);const model=e.store.load(r.result.id).p
  for(const item of committed.result.items)for(const d of directions){
   const a=model.assets[members[d]],b=model.assets[item.directionSet.members[d]]
   assert.deepEqual(b.skeleton,a.skeleton);assert.deepEqual(b.anchor,a.anchor);assert.deepEqual(b.pivot,a.pivot)
   assert.deepEqual(b.clips,a.clips)
   assert.equal(b.frames.length,a.frames.length)
   for(let i=0;i<a.frames.length;i++){
    assert.deepEqual(b.frames[i].bonePose,a.frames[i].bonePose);assert.equal(b.frames[i].duration,a.frames[i].duration)
    assert.deepEqual(b.frames[i].events,a.frames[i].events)
    for(const name of ['Head','Hair','Neck','Far boot','Near boot']){
     const l=a.layers.find(l=>l.name===name),v=b.layers.find(l=>l.name===name)
     assert.deepEqual(e.store.render(a,i,l.id).data,e.store.render(b,i,v.id).data);unchangedRasterChecks++
    }
    checked++
   }
   for(const name of ['Cap','Basket'])assert.equal(b.layers.find(l=>l.name===name).visible,item.equipment==='Market')
  }
 }finally{e.store.db.close()}
 assert.deepEqual(readFileSync(join(dir,file)),src)
 const result={nativeCanvas:[size,size],directions:8,variants:4,sourceUnchanged:true,previewNoWrites:true,oneAtomicCommit:true,oneUndoRedo:true,actualSdkCliRestMcpPreviewExact:true,portableReopen:true,motionFrameChecks:checked,unchangedRasterChecks,exportVariant:selected.name,sourceHash:sha(src),portableHash:sha(portable),previewSha:sha(board),items:committed.result.items.map(x=>({name:x.name,palette:x.palette,equipment:x.equipment,directionSet:x.directionSet})),validation:p.result.validation}
 writeFileSync(join(out,'matrix-proof.json'),JSON.stringify(result,null,2)+'\n');console.log({...result,items:undefined})
}finally{await client.close();await server?.stop();app.close();rmSync(tmp,{recursive:true,force:true,maxRetries:5,retryDelay:50})}
