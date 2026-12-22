import {worldExample,renderWorld} from '../core/terrain-world.js'
import {worldEngineFiles} from '../core/world-engine-project.js'
import {createServer} from 'node:http'
import {mkdirSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const dir=resolve(process.argv[2]??'output/world-phaser-proof')
mkdirSync(dir,{recursive:true})
const files=worldEngineFiles(renderWorld(worldExample),'phaser')
for(const [file,bytes] of Object.entries(files))writeFileSync(dir+'/'+file,bytes)
const data=JSON.parse(Buffer.from(files['runtime.json']))
const server=createServer((req,res)=>{
 const file=req.url==='/'?'index.html':req.url?.slice(1)
 if(!Object.hasOwn(files,file)){res.writeHead(404).end();return}
 res.setHeader('Content-Type',file.endsWith('.js')?'text/javascript':file.endsWith('.json')?'application/json':file.endsWith('.png')?'image/png':'text/html')
 res.end(Buffer.from(files[file]))
})
await new Promise(r=>server.listen(0,'127.0.0.1',r))
let browser
try {
 browser=await chromium.launch({executablePath:process.env.SPRITEFORGE_CHROMIUM||undefined,headless:true,args:['--no-sandbox']})
 const page=await browser.newPage({viewport:{width:Math.max(700,data.width),height:data.height+100}})
 const errors=[];page.on('pageerror',err=>errors.push(String(err)))
 await page.goto('http://127.0.0.1:'+server.address().port)
 await page.waitForFunction(()=>window.worldReady===true)
 const state=()=>page.evaluate(()=>window.worldState())
 const route=(a,b)=>{let prev=new Map([[a,null]]),q=[a];for(let i=0;i<q.length;i++){let n=q[i];if(n===b){let path=[];while(n!==null){path.push(n);n=prev.get(n)}return path.reverse()}for(let e of data.edges){if(!e.includes(n))continue;let v=e.find(x=>x!==n);if(!prev.has(v)){prev.set(v,n);q.push(v)}}}return null}
 const key=(a,b)=>{let x=data.nodes[b].x-data.nodes[a].x,y=data.nodes[b].y-data.nodes[a].y;return x>0?'ArrowRight':x<0?'ArrowLeft':y>0?'ArrowDown':'ArrowUp'}
 const walk=async(path)=>{assert.ok(path);for(let j=1;j<path.length;j++){await page.keyboard.press(key(path[j-1],path[j]));assert.equal((await state()).idx,path[j])}}
 const start=(await state()).idx
 const c=data.crossings.find(c=>c.connection),r=c.connection
 const entrance=r.nodes.find(n=>route(start,n))
 assert.ok(entrance!==undefined)
 // B must not teleport from arbitrary graph position.
 if(!r.nodes.includes(start)){await page.keyboard.press('b');assert.equal((await state()).bridge,-1)}
 await walk(route(start,entrance))
 const before=await state()
 await page.keyboard.press('b')
 let s=await state();assert.ok(s.bridge>=0);assert.deepEqual(s.position,before.position)
 const exit=r.nodes.find(x=>x!==entrance)
 for(let i=1;i<r.points.length;i++){
  await page.keyboard.press('ArrowRight')
  if(i===Math.floor(r.points.length/2))await page.screenshot({path:dir+'/bridge-runtime.png'})
 }
 assert.equal((await state()).bridge,-1);assert.equal((await state()).idx,exit)
 const neighbor=data.edges.find(e=>e.includes(exit)).find(n=>n!==exit)
 await walk([exit,neighbor])
 // Walk back across via real keyboard, then navigate legal ramp if reachable.
 await walk([neighbor,exit]);await page.keyboard.press('b')
 for(let i=1;i<r.points.length;i++)await page.keyboard.press('ArrowRight')
 assert.equal((await state()).idx,entrance);assert.equal((await state()).bridge,-1)
 const ramp=data.edges.find(([a,b])=>data.nodes[a].level!==data.nodes[b].level&&route(entrance,a))
 let rampKeyboard=0
 if(ramp){await walk(route(entrance,ramp[0]));await walk(ramp);rampKeyboard=1}
 // Verify blocked cardinal arrows against the actual scene keyboard handling.
 const blocked=data.nodes.flatMap((a,i)=>data.nodes.map((b,j)=>[i,j]).filter(([x,y])=>Math.abs(a.x-data.nodes[y].x)+Math.abs(a.y-data.nodes[y].y)===1&&!data.edges.some(e=>e.includes(x)&&e.includes(y)))).find(([a])=>route((rampKeyboard?ramp[1]:entrance),a))
 assert.ok(blocked)
 await walk(route((await state()).idx,blocked[0]));await page.keyboard.press(key(...blocked));assert.equal((await state()).idx,blocked[0])
 const summary=await page.evaluate(()=>window.verifyWorld())
 assert.ok(summary.connectedBridges>=1&&summary.bridgeSteps>0&&summary.rampLinks>0&&summary.blockedPixels>0)
 assert.deepEqual(errors,[])
 console.log('WORLD_PHASER_PASS',JSON.stringify({...summary,keyboardBridgeRoundTrip:2*(r.points.length-1),keyboardRamp:rampKeyboard,keyboardBlockedEdge:true}))
} finally {await browser?.close();await new Promise(r=>server.close(r))}
