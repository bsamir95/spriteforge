import assert from 'node:assert/strict'
import test from 'node:test'
import {readFileSync,mkdtempSync,rmSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {spawnSync} from 'node:child_process'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
import {studio} from '../sdk.js'
import {auditMaterialLayers,validateStyleProfile} from '../scripts/style-world-material-audit-f.mjs'
const profile=JSON.parse(readFileSync(new URL('../sample/pro-style-world-f/style-profile.json',import.meta.url),'utf8'))
test('exact Misli Meşə profile: 42 unique palette members, all 18 material ramps strictly ordered',()=>{
 const p=validateStyleProfile(profile);assert.equal(p.paletteColors,42);assert.equal(p.roles.length,18)
 const bad=structuredClone(profile);bad.style.materials.snow.reverse()
 assert.throws(()=>validateStyleProfile(bad),/not ordered/)
 const off=structuredClone(profile);off.style.materials.snow[0]='#000001'
 assert.throws(()=>validateStyleProfile(off),/outside project palette/)
})
test('public SDK, CLI and compact lean MCP show whole-palette pass despite material-role and hidden guide mismatches; exact source and profile',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'sf-style-world-role-f-')),database=join(dir,'review.sqlite'),app=studio({database})
 const client=new Client({name:'material-role-f-diagnostic',version:'1'})
 let connected=false
 try{
  const call=(t,a={})=>app.call(t,a),projectId=(await call('project.create',{name:'F technical counterexample, not artwork'})).result.id
  const go=(t,a={})=>call(t,{projectId,...a})
  const {asset}= (await go('asset.create',{name:'Controlled material assignment',width:16,height:16})).result
  const assetId=asset.id,roof=asset.layers[0].id
  await go('layer.update',{assetId,layerId:roof,patch:{name:'Stone roof'}})
  const snow=(await go('layer.create',{assetId,name:'Snow role'})).result.layerId
  const guide=(await go('layer.create',{assetId,name:'Old hidden guide'})).result.layerId
  const pixel=(layerId,x,y,color)=>go('draw.set_pixel',{assetId,layerId,x,y,color})
  for(let x=1;x<=4;x++)await pixel(roof,x,7,profile.style.materials.stone[x-1])
  for(let x=1;x<=4;x++)await pixel(snow,x,3,profile.style.materials.snow[x-1])
  // The explicit role is snow, but this color is globally valid wood. One
  // accent is deliberately allowed. Separate hidden guide stays editable.
  await pixel(snow,5,3,profile.style.materials.wood[2])
  await pixel(snow,6,3,profile.style.outlineColor)
  await pixel(guide,13,13,'#ff00ff')
  await go('layer.update',{assetId,layerId:guide,patch:{visible:false}})
  const before=(await go('asset.inspect',{assetId})).result.asset
  const beforeImages=await Promise.all([undefined,roof,snow,guide].map(layerId=>go('render.preview',{assetId,...(layerId?{layerId}:{}),frame:0,scale:1}).then(r=>r.result.data)))
  const preview=await go('style_profile.preview',{profile})
  assert.equal(preview.version,(await go('workspace.inspect')).version)
  const applied=await go('style_profile.apply',{profile,fingerprint:preview.result.fingerprint,expectedVersion:preview.version})
  assert.equal(applied.version,preview.version+1)
  assert.deepEqual((await go('asset.inspect',{assetId})).result.asset,before)
  assert.deepEqual(await Promise.all([undefined,roof,snow,guide].map(layerId=>go('render.preview',{assetId,...(layerId?{layerId}:{}),frame:0,scale:1}).then(r=>r.result.data))),beforeImages)
  const v=applied.version,style=(await go('style_profile.export')).result.profile
  assert.deepEqual(style,preview.result.profile)
  const items=[{assetId,role:'controlled roof and snow',allFrames:true,requireBinaryAlpha:true,expectedGridStep:1}]
  const global=(await go('quality.review_style_pack',{items,requireLockedPalette:true,detail:'rows',expectedVersion:v})).result
  assert.equal(global.entries[0].checks.palette,'match')
  assert.equal(global.summary.paletteOutsidePixels,0);assert.equal(global.policy.hiddenLayers,'not-audited')
  const explicit=[{assetId,layerId:roof,materials:['stone'],allFrames:true},{assetId,layerId:snow,materials:['snow'],accents:[profile.style.outlineColor],allFrames:true},{assetId,layerId:guide,materials:['wood'],allFrames:true}]
  const role=await auditMaterialLayers(app,{projectId,profile,entries:explicit})
  assert.equal(role.summary.layerFrames,3);assert.equal(role.summary.outsideRole,2);assert.equal(role.summary.outsideGlobal,1)
  assert.equal(role.summary.hiddenLayerRows,1);assert.equal(role.summary.accentPixels,1)
  assert.equal(role.rows[0].outsideRole,0)
  assert.deepEqual(role.rows[1].outsideRoleColors,[{color:profile.style.materials.wood[2],pixels:1}])
  assert.deepEqual(role.rows[2].outsideRoleColors,[{color:'#ff00ff',pixels:1}]);assert.equal(role.rows[2].layerVisible,false)
  const effect=await auditMaterialLayers(app,{projectId,profile,entries:[{assetId,layerId:roof,materials:[],effect:'Controlled effect test',accents:profile.style.materials.stone,authoredColors:profile.style.materials.stone,expectedFrameSha256:{0:{rgba:role.rows[0].rgbaSha256}}}]})
  assert.equal(effect.summary.explicitEffectRows,1);assert.equal(effect.summary.materialBodyRows,0)
  assert.equal(effect.summary.authoredFrameHashExact,1);assert.equal(effect.rows[0].verdict,'explicit-effect-match')
  const env={...process.env,SPRITEFORGE_DB:database}
  const cli=(tool,args)=>{const r=spawnSync(process.execPath,['cli.js',tool,JSON.stringify({projectId,...args})],{env,encoding:'utf8',maxBuffer:8_000_000});assert.equal(r.status,0,r.stderr||r.stdout);return JSON.parse(r.stdout).result}
  assert.deepEqual(cli('style_profile.export',{}).profile,style)
  assert.deepEqual(cli('quality.review_style_pack',{items,detail:'rows',expectedVersion:v}),global)
  assert.equal(cli('render.preview',{assetId,layerId:guide,frame:0,scale:1,expectedVersion:v}).data,beforeImages[3])
  await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env}));connected=true
  const invoke=(tool,args)=>client.callTool({name:'system.invoke',arguments:{tool,args,projectId,expectedVersion:v}})
  const rp=await invoke('quality.review_style_pack',{items,detail:'rows'});assert.equal(rp.structuredContent.ok,true,JSON.stringify(rp.structuredContent.error));assert.deepEqual(rp.structuredContent.result,global)
  const png=await invoke('render.preview',{assetId,layerId:guide,frame:0,scale:1});assert.equal(png.structuredContent.ok,true,JSON.stringify(png.structuredContent.error));assert.equal(png.content.filter(c=>c.type==='image')[0].data,beforeImages[3])
  assert.equal((await go('workspace.inspect')).version,v)
  for(const entries of [[{assetId,layerId:snow,materials:['unknown']}],[{assetId,layerId:'wrong',materials:['snow']}],[{assetId,layerId:snow,materials:['snow'],accents:['#ff00ff']}],[explicit[1],explicit[1]],[{...explicit[0],expectedFrameSha256:{0:{rgba:'0'.repeat(64)}}}]]){
   await assert.rejects(auditMaterialLayers(app,{projectId,profile,entries}))
   assert.equal((await go('workspace.inspect')).version,v)
  }
  const portable=(await go('project.export_file',{assetIds:[assetId]})).result.data
  const reopened=(await call('project.import_file',{data:portable})).result.id
  const reopenedAudit=await auditMaterialLayers(app,{projectId:reopened,profile,entries:explicit})
  assert.deepEqual(role.rows,reopenedAudit.rows)
  if(process.env.SPRITEFORGE_F_ROLE_PROOF)writeFileSync(process.env.SPRITEFORGE_F_ROLE_PROOF,JSON.stringify({scope:'Synthetic technical counterexample only, not native art score',profile:role.profile,globalPaletteStatus:global.entries[0].checks.palette,globalPaletteOutsidePixels:global.summary.paletteOutsidePixels,materialAudit:role,originalLayerAndCompositeHashesExact:true,portableLayerRowsExact:true,transport:'SDK, actual CLI, compact lean MCP'},null,2)+'\n')
 }finally{if(connected)await client.close();app.close();rmSync(dir,{recursive:true,force:true,maxRetries:5,retryDelay:50})}
})
