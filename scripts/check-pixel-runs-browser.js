import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {testServer} from './test-server.js'
const server=await testServer()
let browser
try{
 browser=await chromium.launch({executablePath:process.env.SPRITEFORGE_BROWSER_PATH||undefined})
 const page=await browser.newPage({viewport:{width:1440,height:960}})
 const errors=[];page.on('pageerror',e=>errors.push(e.message))
 await page.goto(server.url);await page.waitForSelector('#canvas[data-ready]')
 const change=(tool,args,open=false)=>page.evaluate(async ([tool,args,open])=>(await import('/app.js')).change(tool,args,open),[tool,args,open])
 const read=async(assetId)=>{const r=await page.request.post(server.url+'/api/call',{data:{tool:'render.preview',args:{assetId}}});assert.equal(r.status(),200);return (await r.json()).result.data}
 const original=await change('asset.create',{name:'Manual sparse strokes',width:16,height:16},true)
 await page.waitForFunction(id=>document.querySelector('#canvas').dataset.ready?.includes(id),original.assetId)
 await page.locator('[data-do="tool:pencil"]').click()
 const color=await page.evaluate(async()=>(await import('/app.js')).s.fg)
 const runs=[{x:2,y:3,length:3,color},{x:8,y:5,length:1,color},{x:4,y:10,length:2,color}]
 for(const run of runs){
  const box=await page.locator('#canvas').boundingBox()
  const xy=(x,y)=>[box.x+(x+.5)*box.width/16,box.y+(y+.5)*box.height/16]
  const pending=page.waitForResponse(r=>r.url().endsWith('/api/call')&&r.request().postDataJSON()?.tool==='draw.stroke')
  await page.mouse.move(...xy(run.x,run.y));await page.mouse.down()
  if(run.length>1)await page.mouse.move(...xy(run.x+run.length-1,run.y))
  await page.mouse.up()
  const r=await (await pending).json();assert.ok(r.ok,r.error?.message)
  await page.waitForFunction(async version=>(await import('/app.js')).s.version>=version,r.version)
 }
 const expected=await read(original.assetId)
 const copy=await change('asset.create',{name:'Native sparse runs',width:16,height:16},true)
 await page.waitForFunction(id=>document.querySelector('#canvas').dataset.ready?.includes(id),copy.assetId)
 const result=await change('draw.pixel_runs',{assetId:copy.assetId,layerId:copy.asset.layers[0].id,runs})
 assert.equal(result.changedPixels,6)
 assert.equal(await read(copy.assetId),expected)
 if(process.argv[2])await page.screenshot({path:process.argv[2]})
 await change('history.undo')
 assert.notEqual(await read(copy.assetId),expected)
 assert.equal(await read(original.assetId),expected)
 assert.deepEqual(errors,[])
 console.log('PASS: actual manual browser pencil strokes and native sparse run edit via same editor API render identical PNG; one Undo restores only sparse asset.')
}finally{await browser?.close();await server.stop()}
