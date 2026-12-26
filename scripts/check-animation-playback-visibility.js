import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {testServer} from './test-server.js'

const server=await testServer()
let browser
const colors=['#ff0000','#00ff00','#0000ff','#ffff00']
const rgba=colors.map(c=>[parseInt(c.slice(1,3),16),parseInt(c.slice(3,5),16),parseInt(c.slice(5,7),16),255])
const sleep=ms=>new Promise(r=>setTimeout(r,ms))
const errors=[],report={}
try {
 browser=await chromium.launch({channel:process.env.SPRITEFORGE_BROWSER||undefined,executablePath:process.env.SPRITEFORGE_BROWSER_PATH||undefined})
 const api=await browser.newPage()
 const call=async(tool,args={})=>{const r=await(await api.request.post(server.url+'/api/call',{data:{tool,args}})).json();assert.ok(r.ok,JSON.stringify(r.error));return r.result}
 const version=async()=> (await (await api.request.get(server.url+'/api/version')).json()).version
 async function fixture(name,{order,loop=true}={}){
   const {asset}=await call('asset.create',{name,width:16,height:16,category:'Characters'})
   for(let i=0;i<4;i++){
     if(i)await call('timeline.frame',{assetId:asset.id,index:i-1,action:'insert'})
     await call('timeline.frame',{assetId:asset.id,index:i,action:'update',duration:100,tag:'play'})
     await call('draw.set_pixel',{assetId:asset.id,layerId:asset.layers[0].id,frame:i,x:4,y:4,color:colors[i]})
   }
   await call('timeline.clip',{assetId:asset.id,tag:'play',direction:'none',loop,...(order?{order}:{})})
   return asset
 }
 const asset=await fixture('Playback visibility')
 const held=await fixture('Playback held order',{order:[0,1,1,2,3]})
 const once=await fixture('Playback one shot',{order:[1,3,0,2],loop:false})
 const {asset:other}=await call('asset.create',{name:'Playback switch',width:16,height:16,category:'Characters'})
 await call('draw.set_pixel',{assetId:other.id,layerId:other.layers[0].id,x:4,y:4,color:'#aa22bb'})
 const initialVersion=await version()
 const button=(p,name)=>p.getByRole('button',{name,exact:true})
 const snap=p=>p.evaluate(async()=>{const {s}=await import('/app.js'),c=document.querySelector('#canvas');return {frame:s.frame,position:s.clipPosition,asset:s.id,pixel:[...c.getContext('2d').getImageData(4,4,1,1).data],label:document.querySelector('#frameNo')?.textContent,ready:c.dataset.ready,buffering:!!document.querySelector('#playbackStatus')?.textContent}})
 const observe=async p=>p.evaluate(async()=>{
   const {s}=await import('/app.js')
   window.playbackTrace=[];window.playbackSamples=[]
   const capture=()=>{const c=document.querySelector('#canvas'),pixel=[...c.getContext('2d').getImageData(4,4,1,1).data],label=document.querySelector('#frameNo')?.textContent
     const row={frame:s.frame,position:s.clipPosition,label,pixel,t:performance.now(),buffering:!!document.querySelector('#playbackStatus')?.textContent}
     window.playbackSamples.push(row)
     // Observe before pressing Play (click automation may outlast a short
     // phase). Only count committed order occurrences, not pre-play selection.
     if (!Number.isInteger(row.position) || row.position < 0) return
     const last=window.playbackTrace.at(-1)
     if(!last||last.frame!==row.frame||last.position!==row.position||last.pixel.join()!==row.pixel.join())window.playbackTrace.push(row)
   }
   capture();window.playbackProbe=setInterval(capture,8)
 })
 const trace=async p=>p.evaluate(()=>{clearInterval(window.playbackProbe);return {events:window.playbackTrace,samples:window.playbackSamples}})
 function checkSamples(samples){
   for(const row of samples){assert.deepEqual(row.pixel,rgba[row.frame],JSON.stringify(row));assert.equal(row.label,`${row.frame+1} / 4`)}
 }
 async function open(a,route){const p=await browser.newPage({viewport:{width:1440,height:900}})
   p.on('pageerror',e=>errors.push(e.message))
   if(route)await p.route('**/api/preview?*',route)
   await p.goto(server.url+'?asset='+a.id)
   await p.waitForFunction(async id=>(await import('/app.js')).s.id===id,a.id)
   await button(p,'Animation').click()
   await button(p,'Frame 1').click()
   await p.waitForFunction(()=>{const c=document.querySelector('#canvas');return !!c.dataset.ready&&new URL(c.dataset.ready,location.origin).searchParams.get('frame')==='0'})
   assert.deepEqual((await snap(p)).pixel,rgba[0])
   return p
 }
 async function waitTrace(p,count){await p.waitForFunction(n=>window.playbackTrace.length>=n,count)}
 async function frameRoute(p,frame){
   let release,requests=0
   const gate=new Promise(r=>release=r)
   await p.route('**/api/preview?*',async route=>{
     const q=new URL(route.request().url()).searchParams
     if(q.get('assetId')===asset.id&&q.get('frame')===String(frame)){requests++;await gate}
     await route.continue().catch(()=>{})
   })
   return {release,requests:()=>requests}
 }

 // Slow network: attach after first frame loaded, as the original repro did.
 let p=await open(asset)
 let delayed=0
 await p.route('**/api/preview?*',async route=>{if(new URL(route.request().url()).searchParams.get('assetId')===asset.id){delayed++;await sleep(300)}await route.continue().catch(()=>{})})
 await observe(p)
 await button(p,'Play / pause').click()
 await waitTrace(p,5)
 await button(p,'Play / pause').click()
 let got=await trace(p)
 // First trace entry can be position=0; no frame may change before its pixels.
 checkSamples(got.samples)
 assert.deepEqual(got.events.slice(0,5).map(x=>x.frame),[0,1,2,3,0])
 assert.ok(got.samples.some(x=>x.buffering),'slow preview must hold current pixels')
 assert.ok(delayed>0)
 const slow=got.events.slice(0,5)
 for(let i=1;i<slow.length;i++)assert.ok(slow[i].t-slow[i-1].t>=70,'authored 100ms held after visible commit '+JSON.stringify(slow))
 report.slow={delayed,events:slow.map(x=>({...x,t:Math.round(x.t-slow[0].t)})),samples:got.samples.length}
 await p.close()
 // Rapid scrub → Play while the chosen PNG is still in flight. The old
 // visible frame must be relabelled correctly until the chosen frame arrives.
 p=await browser.newPage({viewport:{width:1440,height:900}})
 p.on('pageerror',e=>errors.push(e.message))
 const initialGate=await frameRoute(p,2)
 await p.goto(server.url+'?asset='+asset.id)
 await p.waitForFunction(async id=>(await import('/app.js')).s.id===id,asset.id)
 await button(p,'Animation').click()
 await p.waitForFunction(()=>!!document.querySelector('#canvas').dataset.ready)
 await button(p,'Frame 3').click()
 await button(p,'Play / pause').click()
 await p.waitForFunction(()=>document.querySelector('#playbackStatus').textContent.includes('Buffering'))
 const heldInitial=await snap(p)
 assert.equal(heldInitial.frame,0);assert.equal(heldInitial.label,'1 / 4');assert.deepEqual(heldInitial.pixel,rgba[0])
 initialGate.release()
 await p.waitForFunction(async()=>{const {s}=await import('/app.js'),c=document.querySelector('#canvas');return s.frame===2&&c.getContext('2d').getImageData(4,4,1,1).data[2]===255&&document.querySelector('#frameNo').textContent==='3 / 4'})
 await button(p,'Play / pause').click()
 report.rapidStart=true
 await p.close()
 // Fresh contexts with the next image request deliberately blocked during a mid-frame pause,
 // scrub, switch asset, solo change, and external workspace version update.
 for(const intent of ['pause','scrub','asset','solo','version']){
   p=await browser.newPage({viewport:{width:1440,height:900}})
   p.on('pageerror',e=>errors.push(e.message))
   const blocking=await frameRoute(p,1)
   await p.goto(server.url+'?asset='+asset.id)
   await p.waitForFunction(async id=>(await import('/app.js')).s.id===id,asset.id)
   await button(p,'Animation').click()
   await p.waitForFunction(()=>!!document.querySelector('#canvas').dataset.ready)
   await button(p,'Play / pause').click()
   await p.waitForFunction(()=>document.querySelector('#playbackStatus').textContent.includes('Buffering'))
   assert.equal((await snap(p)).frame,0)
   if(intent==='pause')await button(p,'Play / pause').click()
   if(intent==='scrub')await button(p,'Frame 4').click()
   if(intent==='asset')await p.evaluate(async id=>{await (await import('/app.js')).action('open:'+id)},other.id)
   if(intent==='solo')await p.evaluate(async()=>{await (await import('/app.js')).action('solo')})
   if(intent==='version'){
     const beforeVersion=await p.evaluate(async()=> (await import('/app.js')).s.version)
     await call('draw.set_pixel',{assetId:asset.id,layerId:asset.layers[0].id,frame:0,x:4,y:4,color:'#aa22bb'})
     const externalVersion=await version()
     console.log('version probe',beforeVersion,externalVersion,await snap(p))
     assert.ok(externalVersion>beforeVersion,'external mutation should bump version')
     await p.waitForFunction(async v=>(await import('/app.js')).s.version===v,externalVersion)
     await p.waitForFunction(()=>!document.querySelector('#playbackStatus')?.textContent)
     await p.waitForFunction(()=>{const c=document.querySelector('#canvas');return c.dataset.ready&&[...c.getContext('2d').getImageData(4,4,1,1).data].join()==='170,34,187,255'})
     console.log('version observed',await snap(p))
   }
   const wantFrame=intent==='scrub'?3:0
   await p.waitForFunction(({id,frame})=>{const c=document.querySelector('#canvas'),q=c.dataset.ready&&new URL(c.dataset.ready,location.origin).searchParams
     return q?.get('assetId')===id&&Number(q.get('frame'))===frame},{id:intent==='asset'?other.id:asset.id,frame:wantFrame})
   const before=await snap(p)
   blocking.release()
   await sleep(420)
   const after=await snap(p)
   assert.deepEqual(after,before,'late response overwrote '+intent)
   assert.equal(after.frame,wantFrame)
   assert.deepEqual(after.pixel,['asset','version'].includes(intent)?[170,34,187,255]:rgba[wantFrame])
   assert.ok(blocking.requests()>0)
   report[intent]={frame:after.frame,pixel:after.pixel,ready:after.ready,lateUnchanged:true}
   await p.close()
   if(intent==='version')await call('draw.set_pixel',{assetId:asset.id,layerId:asset.layers[0].id,frame:0,x:4,y:4,color:colors[0]})
 }
 // Failed preview should stop visibly and keep the last completed native frame.
 p=await open(asset,async route=>{const q=new URL(route.request().url()).searchParams;if(q.get('assetId')===asset.id&&q.get('frame')==='1')return route.abort();return route.continue()})
 await button(p,'Play / pause').click()
 await p.waitForFunction(()=>document.querySelector('#toast').textContent.includes('Playback stopped'))
 assert.equal((await snap(p)).frame,0)
 assert.deepEqual((await snap(p)).pixel,rgba[0]);report.failure=true
 await p.close()
 // Hot cache: loaded native thumbnails are existing previews. Non-overlapping
 // one-frame lookahead must keep authored interval proportions; allow real CI jitter.
 p=await open(asset)
 await p.waitForFunction(()=>[...document.querySelectorAll('.frames img')].every(i=>i.complete&&i.naturalWidth))
 for(const rate of ['1','2']){
   await button(p,'Frame 1').click()
   await p.waitForFunction(()=>new URL(document.querySelector('#canvas').dataset.ready,location.origin).searchParams.get('frame')==='0')
   await p.getByLabel('Preview speed',{exact:true}).selectOption(rate)
   await observe(p);await button(p,'Play / pause').click();await waitTrace(p,9)
   await button(p,'Play / pause').click()
   got=await trace(p);checkSamples(got.samples)
   assert.deepEqual(got.events.slice(0,9).map(x=>x.frame),[0,1,2,3,0,1,2,3,0])
   const durations=got.events.slice(1,9).map((x,i)=>x.t-got.events[i].t).sort((a,b)=>a-b)
   report['rate'+rate]={intervals:durations.map(Math.round),median:(durations[3]+durations[4])/2}
 }
 assert.ok(report.rate1.median>=75&&report.rate1.median<=180,JSON.stringify(report.rate1))
 assert.ok(report.rate2.median>=35&&report.rate2.median<=105,JSON.stringify(report.rate2))
 const ratio=report.rate1.median/report.rate2.median
 assert.ok(ratio>=1.55&&ratio<=2.6,'speed ratio '+ratio)
 report.speedRatio=ratio
 await button(p,'Frame 1').click();await p.waitForFunction(()=>new URL(document.querySelector('#canvas').dataset.ready,location.origin).searchParams.get('frame')==='0')
 await button(p,'Ping-pong').click();await observe(p);await button(p,'Play / pause').click();await waitTrace(p,7);await button(p,'Play / pause').click()
 got=await trace(p);checkSamples(got.samples);assert.deepEqual(got.events.slice(0,7).map(x=>x.frame),[0,1,2,3,2,1,0]);report.pingpong=true
 await p.close()
 p=await open(held);await observe(p);await button(p,'Play / pause').click();await waitTrace(p,6);await button(p,'Play / pause').click()
 got=await trace(p);checkSamples(got.samples);assert.deepEqual(got.events.slice(0,6).map(x=>x.frame),[0,1,1,2,3,0]);report.held=true
 await p.close()
 p=await open(once);await observe(p);await button(p,'Play / pause').click()
 // The first committed occurrence is frame 2 (index 1).
 await waitTrace(p,4)
 await p.waitForTimeout(240);got=await trace(p);checkSamples(got.samples)
 assert.deepEqual(got.events.map(x=>x.frame),[1,3,0,2]);report.once=true
 await p.close()
 assert.equal(await version(),initialVersion+2,'only the deliberate external version-change writes may change metadata')
 assert.deepEqual(errors,[])
 console.log(JSON.stringify(report,null,2))
 await api.close()
}finally{await browser?.close();await server.stop()}
