// Production Godot / Phaser outputs from replay.mjs, actual engines, no mocks.
import assert from 'node:assert/strict'
import {readFile,writeFile,mkdir,mkdtemp,copyFile,rm} from 'node:fs/promises'
import {join,resolve,dirname} from 'node:path'
import {tmpdir} from 'node:os'
import {createHash} from 'node:crypto'
import {spawn,spawnSync} from 'node:child_process'
import {unzipSync} from 'fflate'
import {chromium} from 'playwright'
import {decode,png,bitmap,blit} from '../../core/raster.js'
import {scenePhaserProjectFiles} from '../../core/scene-phaser-project.js'
import {watchProofServer,cleanupSceneProof} from '../../scripts/scene-proof-cleanup.js'
const out=resolve(process.argv[2]??'output/native-grass-wind'),work=await mkdtemp(join(tmpdir(),'sf-native-grass-'))
const sha=b=>createHash('sha256').update(b).digest('hex')
let browser,server,stopServer
async function unpack(data,dir){const files=unzipSync(data);for(const [n,b] of Object.entries(files)){const target=join(dir,n);await mkdir(dirname(target),{recursive:true});await writeFile(target,b)}return files}
function expectedFrame(frames,t){let cumulative=0;for(let i=0;i<frames.length;i++){cumulative+=frames[i].duration;if(t<cumulative)return i}throw Error('Time outside animation loop')}
try{
 await rm(join(out,'runtime-proof.json'),{force:true})
 for(let n=0;n<14;n++)await rm(join(out,'native-frame-'+String(n).padStart(2,'0')+'.png'),{force:true})
 const gf=await unpack(await readFile(join(out,'godot.zip')),join(work,'godot'))
 const pf=await unpack(await readFile(join(out,'phaser.zip')),join(work,'phaser'))
 const manifest=JSON.parse(Buffer.from(gf['scene.json'])),animated=manifest.props.flatMap((p,i)=>p.animation?[i]:[])
 assert.deepEqual(manifest,JSON.parse(Buffer.from(pf['assets/scene.json'])))
 assert.equal(animated.length,18)
 for(const n of ['atlas.png','tileset.json','map.json','path-overlay.png'])assert.deepEqual(gf[n],pf['assets/'+n])
 const expected={animatedCount:animated.length},frames={}
 for(const i of animated){
   const prop=manifest.props[i],n=expectedFrame(prop.animation.frames,prop.animation.phaseMs)
   assert.equal(prop.sha256,prop.animation.frames[n].sha256)
   for(const f of prop.animation.frames){
     assert.equal(sha(gf[f.image]),f.sha256);assert.equal(sha(pf['assets/'+f.image]),f.sha256)
     const frame=decode(Buffer.from(gf[f.image]));expected[f.image]=sha(frame.data);frames[f.image]=frame
   }
 }
 const pfiles=Object.fromEntries(Object.entries(pf).filter(([name])=>name.startsWith('assets/')).map(([name,data])=>[name.slice(7),data]))
 const templates=scenePhaserProjectFiles({manifest,tileset:JSON.parse(Buffer.from(gf['tileset.json'])),map:JSON.parse(Buffer.from(gf['map.json'])),atlas:Buffer.from(gf['atlas.png']),props:pfiles,pathOverlay:Buffer.from(gf['path-overlay.png'])})
 assert.deepEqual(Object.keys(templates).sort(),Object.keys(pf).sort())
 for(const [name,b] of Object.entries(templates))assert.deepEqual(Buffer.from(b),Buffer.from(pf[name]))
 const gdir=join(work,'godot')
 await writeFile(join(gdir,'expected-native.json'),JSON.stringify(expected))
 await copyFile('scripts/blank-asset-benchmark/live-decoration-godot-probe.gd',join(gdir,'live-probe.gd'))
 const godot=process.env.GODOT??'godot',env={...process.env,XDG_DATA_HOME:gdir,XDG_CACHE_HOME:gdir,XDG_CONFIG_HOME:gdir}
 const runGodot=args=>{const p=spawnSync(godot,['--headless','--path',gdir,...args],{encoding:'utf8',timeout:60000,env});assert.equal(p.status,0,p.stdout+'\n'+p.stderr);return p.stdout+'\n'+p.stderr}
 runGodot(['--editor','--import'])
 const g=runGodot(['--fixed-fps','60','--script','res://live-probe.gd'])
 const gp=JSON.parse(g.split('\n').find(l=>l.startsWith('LIVE_DECORATION_PROOF ')).slice('LIVE_DECORATION_PROOF '.length));assert.equal(gp.instances,18)
 const gameplay=runGodot(['--','--verify'])
 await writeFile(join(out,'godot-runtime.log'),g+'\n'+gameplay)
 const pdir=join(work,'phaser')
 server=spawn(process.execPath,['serve.mjs'],{cwd:pdir,env:{...process.env,PORT:'0'},stdio:['ignore','pipe','inherit']});stopServer=watchProofServer(server)
 const url=await new Promise((resolve,reject)=>{let timer=setTimeout(()=>reject(Error('Phaser local server timeout')),5000);server.once('error',reject);server.stdout.once('data',b=>{clearTimeout(timer);resolve(String(b).trim())})})
 browser=await chromium.launch({executablePath:process.env.CHROMIUM??'/tmp/chromium',headless:true,args:['--no-sandbox']})
 const page=await browser.newPage({viewport:{width:800,height:645},deviceScaleFactor:1}),requests=new Set(),errors=[]
 page.on('request',r=>requests.add(r.url()));page.on('pageerror',e=>errors.push(String(e)));await page.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort())
 await page.goto(url+'?proof=1');await page.waitForFunction(()=>window.spriteforgeProof||document.querySelector('#status')?.dataset.state==='error')
 assert.equal(await page.locator('#status').getAttribute('data-state'),'ready',errors.join('\n'))
 const sample=()=>page.evaluate(()=>window.spriteforgeProof.sample())
 const seen=new Map(animated.map(i=>[i,new Set()])),wrap=new Set(),last=new Map()
 let checks=0,phaseDiversity=0
 function verify(state){
   assert.equal(state.animations.length,animated.length)
   for(const item of state.animations){const p=manifest.props[item.index],n=expectedFrame(p.animation.frames,item.timeMs);assert.equal(item.frame,n);assert.equal(item.image,p.animation.frames[n].image);assert.deepEqual(item.anchor,p.anchor);assert.equal(item.x,p.x);assert.equal(item.y,p.y);assert.equal(item.depth,p.y);checks++}
 }
 const deadline=performance.now()+12000
 while(performance.now()<deadline){
   const state=await sample();verify(state)
   phaseDiversity=Math.max(phaseDiversity,new Set(state.animations.map(x=>x.frame)).size)
   for(const item of state.animations){seen.get(item.index).add(item.frame);if(last.has(item.index)&&item.timeMs<last.get(item.index))wrap.add(item.index);last.set(item.index,item.timeMs)}
   if([...seen.values()].every(s=>s.size===8)&&wrap.size===animated.length)break
   await page.waitForTimeout(16)
 }
 for(const i of animated)assert.equal(seen.get(i).size,8)
 assert.equal(wrap.size,animated.length);assert.ok(phaseDiversity>=5)
 const timeSet=new Set([0,1,5000]);for(const i of animated){const p=manifest.props[i],a=p.animation,total=a.frames.reduce((n,f)=>n+f.duration,0);let at=0;for(const f of a.frames){at+=f.duration;const boundary=((at-a.phaseMs)%total+total)%total;for(const t of [boundary,Math.max(0,boundary-1),boundary+1])timeSet.add(t)}}
 for(const t of timeSet){const state=await page.evaluate(ms=>{window.spriteforgeProof.animationSeek(ms);return window.spriteforgeProof.sample()},t);verify(state);for(const a of state.animations){const p=manifest.props[a.index].animation,total=p.frames.reduce((n,f)=>n+f.duration,0);assert.equal(a.timeMs,(p.phaseMs+t)%total)}}
 // Compute unoccluded frame sample points from every source (all grass regions
 // are disjoint; static prop canvas overlaps are conservatively excluded).
 const samplePoints={}
 const propFrames=manifest.props.map(p=>p.animation?p.animation.frames.map(f=>frames[f.image]):[decode(Buffer.from(gf[p.image]))])
 for(const i of animated){const p=manifest.props[i],left=p.x-p.anchor[0],top=p.y-p.anchor[1]
   for(const f of p.animation.frames){const im=frames[f.image],candidates=[];for(let y=0;y<im.h&&candidates.length<10;y++)for(let x=0;x<im.w&&candidates.length<10;x++){const k=(y*im.w+x)*4,wx=left+x,wy=top+y;if(im.data[k+3]!==255)continue
     if(manifest.props.some((q,j)=>{
       if(j===i||q.y<=p.y)return false
       const u=wx-q.x+q.anchor[0],v=wy-q.y+q.anchor[1]
       return u>=0&&u<q.width&&v>=0&&v<q.height&&propFrames[j].some(r=>r.data[(v*r.w+u)*4+3]!==0)
     }))continue
     candidates.push({x:wx,y:wy,rgba:[...im.data.subarray(k,k+4)]})
   }assert.ok(candidates.length>=3,'unoccluded native proof points absent');samplePoints[i+':'+f.image]=candidates}
 }
 let actualPixels=0
 // Wait for a rendered (not just selected) frame; choose a matching state if
 // the actual engine advanced between metadata update and Canvas render.
 for(let n=0;n<12;n++){
   let ok=false
   for(let tries=0;tries<12&&!ok;tries++){
     await page.waitForTimeout(19)
     const snap=await page.evaluate(points=>{const proof=window.spriteforgeProof,state=proof.sample();return state.animations.flatMap(item=>points[item.index+':'+item.image].map(p=>({expected:p.rgba,actual:proof.pixel(p.x,p.y)})))},samplePoints)
     if(snap.every(p=>JSON.stringify(p.expected)===JSON.stringify(p.actual))){actualPixels+=snap.length;ok=true}
   }
   assert.ok(ok,'actual framebuffer does not match animated native source')
 }
 // Real keyboard movement with live props running. Spawn is centered on lane.
 const start=await sample();await page.locator('canvas').focus();await page.keyboard.down('ArrowRight');await page.waitForTimeout(250);await page.keyboard.up('ArrowRight');await page.waitForTimeout(40)
 const moved=await sample();assert.ok(moved.x>start.x+3);verify(moved)
 await page.evaluate(([x,y])=>window.spriteforgeProof.place(x,y,true),[start.x,start.y])
 // Native real canvas frames over an approximately full wind cycle. Decoder
 // later builds a silent preview GIF; not a claim of exact screenshot timing.
 const native=[]
 for(let n=0;n<14;n++){
   await page.waitForTimeout(93)
   const buf=Buffer.from(await page.locator('canvas').evaluate(c=>c.toDataURL('image/png').split(',')[1]),'base64'),im=decode(buf)
   assert.deepEqual([im.w,im.h],[320,256]);native.push(im);await writeFile(join(out,'native-frame-'+String(n).padStart(2,'0')+'.png'),buf)
 }
 const mask=bitmap(320,256)
 for(const i of animated){const p=manifest.props[i];for(const f of p.animation.frames){const im=frames[f.image];blit(mask,im,p.x-p.anchor[0],p.y-p.anchor[1])}}
 let changed=0,outside=0
 for(const im of native.slice(1))for(let k=0;k<im.data.length;k+=4)if(im.data.readUInt32BE(k)!==native[0].data.readUInt32BE(k)){changed++;if(!mask.data[k+3])outside++}
 assert.ok(changed>0);assert.equal(outside,0,'unrelated canvas pixels changed')
 assert.ok([...requests].every(u=>u.startsWith(url)));assert.deepEqual(errors,[])
 const report={godot:gp,gameplayGodot:gameplay.trim(),phaser:{instances:animated.length,allFramesSeen:[...seen.values()].map(s=>[...s].sort()),wraps:wrap.size,phaseDiversity,exactBoundarySamples:timeSet.size,timelineAnchorChecks:checks,actualOpaqueFramebufferSamples:actualPixels,keyboardMove:{from:[start.x,start.y],to:[moved.x,moved.y]},nativeCaptureCount:native.length,changedFramePixels:changed,changedOutsideAnimatedUnion:outside,allRequestsLocal:true,errors},engineManifestsExact:true,terrainAndPathExact:true}
 await writeFile(join(out,'runtime-proof.json'),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report))
}finally{await cleanupSceneProof({browser,stopServer,work})}
