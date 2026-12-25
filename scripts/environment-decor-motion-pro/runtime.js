// Actual SDK + Godot 4 + Phaser 4 Chromium runtime proof.
// Uses new native feather grass, butterfly and bell frames on the prior wetland atlas.
import assert from 'node:assert/strict'
import {readFile,writeFile,mkdir,mkdtemp,copyFile} from 'node:fs/promises'
import {join,resolve,dirname} from 'node:path'
import {tmpdir} from 'node:os'
import {createHash} from 'node:crypto'
import {spawn,spawnSync} from 'node:child_process'
import {unzipSync} from 'fflate'
import {chromium} from 'playwright'
import {studio} from '../../sdk.js'
import {decode} from '../../core/raster.js'
import {scenePhaserProjectFiles} from '../../core/scene-phaser-project.js'
import {watchProofServer,cleanupSceneProof} from '../scene-proof-cleanup.js'
const src='sample/environment-decor-motion-pro/assets/environment-motion.spriteforge'
const tileSrc='sample/blank-asset-benchmark/wetland/wetland-tileset.zip'
const out=resolve(process.argv[2]??'sample/environment-decor-motion-pro/scene')
const bytes=b=>Buffer.from(b,'base64'),sha=b=>createHash('sha256').update(b).digest('hex')
const work=await mkdtemp(join(tmpdir(),'sf-live-deco-'))
const app=studio({database:':memory:'})
let browser,server,stopServer
async function unpack(data,dir){const files=unzipSync(data);for(const [n,b] of Object.entries(files)){const target=join(dir,n);await mkdir(dirname(target),{recursive:true});await writeFile(target,b)}return files}
function expectedFrame(frames,t){let cumulative=0;for(let i=0;i<frames.length;i++){cumulative+=frames[i].duration;if(t<cumulative)return i}throw Error('Time outside animation loop')}
try{
 await mkdir(out,{recursive:true})
 const source=await readFile(src),tileSource=await readFile(tileSrc)
 const projectId=(await app.call('project.import_file',{data:source.toString('base64')})).result.id
 const run=(tool,args={})=>app.call(tool,{projectId,...args}),go=async(tool,args={})=>(await run(tool,args)).result
 const original=(await go('workspace.inspect')).assets
 const reed=original.find(a=>a.name==='Tufted feather grass'),butterfly=original.find(a=>a.name==='Little blue meadow butterfly'),wave=original.find(a=>a.name==='Brass garden wind bell')
 assert.ok(reed&&butterfly&&wave)
 const map=(await go('tileset.import',{data:tileSource.toString('base64')})).assetId
 const tiles=await go('tileset.preview',{assetId:map})
 const blocked=tiles.map.grid.flatMap((row,y)=>[...row].flatMap((c,x)=>c==='0'?[[x,y]]:[]))
 // Confirm fail-closed behavior of the existing static brush, including
 // both animated members and scenes. Use scene.stage for live props.
 const draft={mapId:map,spawn:[1,1],blocked,props:[]}
 const brushArgs={members:[{assetId:reed.id,anchor:[16,31]}],radius:3,requestedCount:1,minSpacing:32,seed:42}
 let animatedMemberRejection=null
 try{await go('scene.prop_brush.preview',{scene:draft,points:[[105,49]],...brushArgs})}
 catch(e){animatedMemberRejection=e.message}
 assert.match(animatedMemberRejection,/Choose a static prop sprite/)
 // Animated assets are deliberately not accepted by static brush; use
 // normal scene placement and animation options rather than pretend brush.
 const props=[
  {assetId:reed.id,x:105,y:49,anchor:[16,31],animation:{tag:'breeze',phaseMs:0}},
  {assetId:reed.id,x:414,y:320,anchor:[16,31],animation:{tag:'breeze',phaseMs:420}},
  {assetId:butterfly.id,x:137,y:52,anchor:[8,14],animation:{tag:'flight',phaseMs:0}},
  {assetId:butterfly.id,x:383,y:308,anchor:[8,14],animation:{tag:'flight',phaseMs:245}},
  {assetId:wave.id,x:69,y:58,anchor:[12,39],animation:{tag:'swing',phaseMs:155}},
  {assetId:wave.id,x:451,y:328,anchor:[12,39],animation:{tag:'swing',phaseMs:390}},
 ]
 const scene={...draft,props}
 assert.ok(props.every(p=>!p.collision&&!p.collisionFootprints))
 assert.ok(props.every(p=>!blocked.some(([x,y])=>x===Math.floor(p.x/32)&&y===Math.floor(p.y/32))))
 // Explicit guard: brush must not silently strip or alter live animation.
 let animatedMemberOnLiveSceneRejection=null
 try{await go('scene.prop_brush.preview',{scene,points:[[105,49]],...brushArgs})}
 catch(e){animatedMemberOnLiveSceneRejection=e.message}
 // Historical base rejected the scene, newer compatible static brush rejects
 // animated membership itself. Both are fail-closed for this request.
 assert.match(animatedMemberOnLiveSceneRejection,/does not support scenes containing animated|Choose a static prop sprite/)
 // Existing original static wetland stone, only used to exercise the
 // static brush; no new decoration art here. The historical scene export
 // still contains exactly six authored animated prop instances.
 const stone=(await go('image.import',{name:'Original shore stone - brush probe',png:(await readFile('sample/blank-asset-benchmark/wetland/shore-stones.png')).toString('base64'),category:'Props',provenance:'Original Rustwater benchmark',license:'Project original'})).assetId
 const brushPositiveArgs={scene,members:[{assetId:stone,anchor:[13,13]}],points:[[80,88]],radius:6,requestedCount:1,minSpacing:16,seed:42}
 let staticBrushWithLiveScene
 try{
  const before=(await run('workspace.inspect')).version
  const p=await run('scene.prop_brush.preview',brushPositiveArgs)
  assert.equal(p.version,before)
  assert.equal(p.result.placed,1)
  assert.deepEqual(p.result.scene.props.slice(0,props.length),props)
  assert.ok(!p.result.scene.props.at(-1).animation)
  const preview=await go('scene.stage.preview',{scene:p.result.scene})
  assert.equal(preview.data,p.result.data)
  staticBrushWithLiveScene={supported:true,unchangedExistingProps:props.length,added:p.result.placed,previewParity:true,readOnly:true}
 }catch(e){
  // Replaying the historical base is still possible; all unexpected
  // failures remain fatal, including post-fix parity or assertion failures.
  if(!/does not support scenes containing animated/.test(e.message))throw e
  staticBrushWithLiveScene={supported:false,error:e.message}
 }
 const preview=await run('scene.stage.preview',{scene}),saved=await go('scene.stage.save',{scene,name:'Featherbank garden motion',expectedVersion:preview.version})
 const final=await go('scene.stage.preview',{assetId:saved.assetId});assert.equal(final.data,preview.result.data)
 const sceneId=saved.assetId
 const g=bytes((await go('scene.stage.export',{assetId:sceneId,target:'godot'})).data)
 const p=bytes((await go('scene.stage.export',{assetId:sceneId,target:'phaser'})).data)
 const gf=await unpack(g,join(work,'godot')),pf=await unpack(p,join(work,'phaser'))
 const manifest=JSON.parse(Buffer.from(gf['scene.json']))
 assert.deepEqual(manifest,JSON.parse(Buffer.from(pf['assets/scene.json'])))
 const expected={animatedCount:props.length},frames={}
 for(const [i,prop] of manifest.props.entries()){
  const selection=expectedFrame(prop.animation.frames,prop.animation.phaseMs)
  assert.equal(prop.sha256,prop.animation.frames[selection].sha256)
  for(const f of prop.animation.frames){
   assert.equal(sha(gf[f.image]),f.sha256);assert.equal(sha(pf['assets/'+f.image]),f.sha256)
   const frame=decode(Buffer.from(gf[f.image]));expected[f.image]=sha(frame.data);frames[f.image]=frame
  }
  assert.equal(sha(gf[prop.image]),prop.sha256)
 }
 const pfiles=Object.fromEntries(Object.entries(pf).filter(([name])=>name.startsWith('assets/')).map(([name,data])=>[name.slice(7),data]))
 const templates=scenePhaserProjectFiles({manifest,tileset:JSON.parse(Buffer.from(gf['tileset.json'])),map:JSON.parse(Buffer.from(gf['map.json'])),atlas:Buffer.from(gf['atlas.png']),props:pfiles})
 assert.deepEqual(Object.keys(templates).sort(),Object.keys(pf).sort())
 for(const [name,b] of Object.entries(templates))assert.deepEqual(Buffer.from(b),Buffer.from(pf[name]))
 const portable=await go('project.export_file')
 const rp=(await app.call('project.import_file',{data:portable.data})).result.id
 assert.equal((await app.call('scene.stage.preview',{projectId:rp,assetId:sceneId})).result.data,final.data)
 // Save actual exported runtime + editable source proof before execution.
 await writeFile(join(out,'godot.zip'),g);await writeFile(join(out,'phaser.zip'),p);await writeFile(join(out,'live-decoration.spriteforge'),bytes(portable.data));await writeFile(join(out,'scene-native.png'),bytes(final.data))
 const gdir=join(work,'godot')
 await writeFile(join(gdir,'expected-native.json'),JSON.stringify(expected));await copyFile('scripts/blank-asset-benchmark/live-decoration-godot-probe.gd',join(gdir,'live-probe.gd'))
 const godot=process.env.GODOT??'godot',godotEnv={...process.env,XDG_DATA_HOME:gdir,XDG_CACHE_HOME:gdir,XDG_CONFIG_HOME:gdir}
 const imp=spawnSync(godot,['--headless','--editor','--path',gdir,'--import'],{encoding:'utf8',timeout:60000,env:godotEnv})
 if(imp.status!==0)throw Error('Godot import: '+imp.stdout+'\n'+imp.stderr)
 const gg=spawnSync(godot,['--headless','--path',gdir,'--fixed-fps','60','--script','res://live-probe.gd'],{encoding:'utf8',timeout:60000,env:godotEnv})
 await writeFile(join(out,'godot-runtime.log'),gg.stdout+'\n'+gg.stderr)
 if(gg.status!==0)throw Error('Godot runtime: '+gg.stdout+'\n'+gg.stderr)
 const gp=JSON.parse(gg.stdout.split('\n').find(l=>l.startsWith('LIVE_DECORATION_PROOF ')).slice('LIVE_DECORATION_PROOF '.length))
 assert.equal(gp.instances,props.length)
 const pdir=join(work,'phaser')
 server=spawn(process.execPath,['serve.mjs'],{cwd:pdir,env:{...process.env,PORT:'0'},stdio:['ignore','pipe','inherit']})
 stopServer=watchProofServer(server)
 const url=await new Promise((resolve,reject)=>{let timer=setTimeout(()=>reject(Error('Phaser local server timeout')),5000);server.once('error',reject);server.stdout.once('data',b=>{clearTimeout(timer);resolve(String(b).trim())})})
 browser=await chromium.launch({executablePath:process.env.CHROMIUM??'/tmp/chromium',headless:true,args:['--no-sandbox']})
 const page=await browser.newPage({viewport:{width:800,height:645},deviceScaleFactor:1}),requests=new Set(),errors=[]
 page.on('request',r=>requests.add(r.url()));page.on('pageerror',e=>errors.push(String(e)))
 await page.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort())
 await page.goto(url+'?proof=1')
 await page.waitForFunction(()=>window.spriteforgeProof||document.querySelector('#status')?.dataset.state==='error')
 assert.equal(await page.locator('#status').getAttribute('data-state'),'ready',errors.join('\n'))
 const sample=()=>page.evaluate(()=>window.spriteforgeProof.sample())
 const seen=props.map(()=>new Set()),wrap=props.map(()=>false),last=props.map(()=>null)
 let browserNativeChecks=0
 function verify(state){
  assert.equal(state.animations.length,props.length)
  assert.equal(state.blocks.length,blocked.length)
  for(const item of state.animations){
   const s=manifest.props[item.index],frames=s.animation.frames
   const n=expectedFrame(frames,item.timeMs)
   assert.equal(item.frame,n);assert.equal(item.image,frames[n].image)
   assert.deepEqual(item.anchor,s.anchor);assert.equal(item.depth,s.y);assert.equal(item.x,s.x);assert.equal(item.y,s.y)
   browserNativeChecks++
  }
 }
 // Actual automatic update clock, at least two wraps in the longest 1100ms clip.
 const deadline=performance.now()+3000
 while(performance.now()<deadline){
  const state=await sample();verify(state)
  for(const item of state.animations){seen[item.index].add(item.frame);if(last[item.index]!==null&&item.timeMs<last[item.index])wrap[item.index]=true;last[item.index]=item.timeMs}
  await page.waitForTimeout(20)
 }
 for(const [i,p] of manifest.props.entries()){assert.equal(seen[i].size,p.animation.frames.length);assert.equal(wrap[i],true)}
 const times=new Set([0,1,5000])
 for(const p of manifest.props){const a=p.animation,total=a.frames.reduce((n,f)=>n+f.duration,0);let at=0;for(const f of a.frames){at+=f.duration;const boundary=((at-a.phaseMs)%total+total)%total;times.add(boundary);times.add(boundary+1);if(boundary)times.add(boundary-1)}}
 for(const t of times){
  const state=await page.evaluate(ms=>{window.spriteforgeProof.animationSeek(ms);return window.spriteforgeProof.sample()},t);verify(state)
  for(const item of state.animations){const a=manifest.props[item.index].animation,total=a.frames.reduce((n,f)=>n+f.duration,0);assert.equal(item.timeMs,(a.phaseMs+t)%total)}
 }
 // Exact native framebuffer sample after actual postupdate, on unoccluded
 // opaque texels from each animated instance. Snapshot state & pixel together.
 const locations=manifest.props.map(p=>({x:p.x,y:p.y,anchor:p.anchor}))
 const samplePoints=Object.fromEntries(Object.entries(frames).map(([name,im])=>{
  const candidates=[]
  for(let y=0;y<im.h&&candidates.length<12;y++)for(let x=0;x<im.w&&candidates.length<12;x++){const i=(y*im.w+x)*4;if(im.data[i+3]===255)candidates.push({x,y,rgba:[...im.data.subarray(i,i+4)]})}
  return [name,candidates]
 }))
 let actualPixels=0
 const snapshot=await page.evaluate(({samplePoints,locations})=>{
  const proof=window.spriteforgeProof, state=proof.sample()
  return state.animations.map(item=>({index:item.index,pixels:samplePoints[item.image].map(({x,y,rgba})=>({expected:rgba,actual:proof.pixel(locations[item.index].x-locations[item.index].anchor[0]+x,locations[item.index].y-locations[item.index].anchor[1]+y)}))}))
 },{samplePoints,locations})
 for(const row of snapshot){assert.ok(row.pixels.length>0);for(const pixel of row.pixels){assert.deepEqual(pixel.actual,pixel.expected);actualPixels++}}
 assert.ok(requests.size>0);assert.ok([...requests].every(u=>u.startsWith(url)));assert.deepEqual(errors,[])
 await page.locator('canvas').screenshot({path:join(out,'phaser-native.png')})
 const report={source:src,sourceSha256:sha(source),tileSourceSha256:sha(tileSource),sceneId,sceneSha256:sha(bytes(final.data)),portableExact:true,
 nativeFramesAuthenticated:Object.keys(frames).length,instances:manifest.props.length,manifest:manifest.props,
 godot:gp,phaser:{instances:props.length,allFramesSeen:seen.map(v=>[...v].sort((a,b)=>a-b)),wrap,exactBoundarySamples:times.size,browserNativeChecks,actualOpaqueFramebufferSamples:actualPixels,allRequestsLocal:true,errors},
 runtimeExecuted:true,brush:{animatedMemberRejection,animatedMemberOnLiveSceneRejection,staticBrushWithLiveScene},noPropCollisions:true,allAnchorCellsPassable:true,sourceArchiveUnchanged:(await readFile(src)).equals(source),tileSourceUnchanged:(await readFile(tileSrc)).equals(tileSource)}
 await writeFile(join(out,'runtime-proof.json'),JSON.stringify(report,null,2)+'\n')
 console.log(JSON.stringify({godot:gp,phaser:report.phaser,sceneHash:report.sceneSha256}))
}finally{
 app.close();await cleanupSceneProof({browser,stopServer,work})
}
