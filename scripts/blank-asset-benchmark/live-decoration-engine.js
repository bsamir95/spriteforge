// Actual SDK + Godot 4 + Phaser 4 Chromium proof, using earlier original
// wind reed, butterfly, shoreline wash frames and wetland atlas. No art creation.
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
const src='sample/blank-asset-benchmark/environment/environment-motion.spriteforge'
const tileSrc='sample/blank-asset-benchmark/wetland/wetland-tileset.zip'
const out=resolve(process.argv[2]??'sample/blank-asset-benchmark/live-decoration')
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
 const reed=original.find(a=>a.name==='Wind bent river reed'),butterfly=original.find(a=>a.name==='Amber butterfly flutter'),wave=original.find(a=>a.name==='Shoreline wash transition')
 assert.ok(reed&&butterfly&&wave)
 const map=(await go('tileset.import',{data:tileSource.toString('base64')})).assetId
 const tiles=await go('tileset.preview',{assetId:map})
 const props=[
  {assetId:reed.id,x:119,y:160,anchor:[16,29],animation:{tag:'wind',phaseMs:0}},
  {assetId:reed.id,x:181,y:125,anchor:[16,29],animation:{tag:'wind',phaseMs:270}},
  {assetId:butterfly.id,x:103,y:95,anchor:[12,17],animation:{tag:'flutter',phaseMs:0}},
  {assetId:butterfly.id,x:284,y:254,anchor:[12,17],animation:{tag:'flutter',phaseMs:185}},
  {assetId:wave.id,x:201,y:80,anchor:[16,32],animation:{tag:'wash',phaseMs:155}},
  {assetId:wave.id,x:321,y:112,anchor:[16,32],animation:{tag:'wash',phaseMs:390}},
 ]
 const blocked=tiles.map.grid.flatMap((row,y)=>[...row].flatMap((c,x)=>c==='0'?[[x,y]]:[]))
 const scene={mapId:map,spawn:[1,1],blocked,props}
 const preview=await run('scene.stage.preview',{scene}),saved=await go('scene.stage.save',{scene,name:'Rustwater live native decoration',expectedVersion:preview.version})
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
 runtimeExecuted:true}
 await writeFile(join(out,'runtime-proof.json'),JSON.stringify(report,null,2)+'\n')
 console.log(JSON.stringify({godot:gp,phaser:report.phaser,sceneHash:report.sceneSha256}))
}finally{
 app.close();await cleanupSceneProof({browser,stopServer,work})
}
