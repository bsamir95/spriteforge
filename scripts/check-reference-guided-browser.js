import {showReferenceStudioAll} from './reference-studio-navigation.js'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {chromium} from 'playwright'
import {PNG} from 'pngjs'
import {testServer} from './test-server.js'

const output=process.argv[2]
if(output)await mkdir(output,{recursive:true})
const browser=await chromium.launch({executablePath:process.env.SPRITEFORGE_CHROMIUM||undefined})
try{
 for(const width of [1280,390]){
  const server=await testServer()
  const page=await browser.newPage({viewport:{width,height:900},hasTouch:width===390})
  const errors=[];page.on('pageerror',e=>errors.push(e.message))
  const b=(target,name)=>target.getByRole('button',{name,exact:true})
  const wait=tool=>page.waitForResponse(r=>r.request().method()==='POST'&&r.request().postDataJSON()?.tool===tool)
  try{
   await page.goto(server.url)
   await b(page,'Start here').click();await b(page,'Start a blank project').click()
   const project=page.getByRole('dialog',{name:'New project'})
   await project.locator('[name=name]').fill('Guided selection '+width)
   const creating=wait('project.create');await b(project,'Create').click()
   const created=await(await creating).json();assert.ok(created.ok,created.error?.message)
   const projectId=created.result.id
   await project.waitFor({state:'hidden'})
   const call=async(tool,args={})=>{
    const r=await(await page.request.post(server.url+'/api/call',{data:{tool,args:{projectId,...args}}})).json()
    assert.ok(r.ok,r.error?.message);return r
   }
   const png=new PNG({width:32,height:32})
   const fill=(x,y,w,h,rgba)=>{for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)png.data.set(rgba,(j*32+i)*4)}
   fill(3,4,11,12,[165,102,62,255]);fill(3,4,11,3,[188,131,87,255]);fill(14,4,10,12,[84,48,34,255])
   fill(6,20,15,8,[62,108,156,255]);fill(6,10,3,3,[36,39,45,255])
   const importing=wait('image.import')
   await page.locator('#import').setInputFiles({name:'Guided fixture.png',mimeType:'image/png',buffer:PNG.sync.write(png)})
   const loaded=await(await importing).json();assert.ok(loaded.ok,loaded.error?.message)
   const {assetId}=loaded.result
   const base=await call('render.preview',{assetId})
   await page.reload()
   const entry=page.locator('#reference-studio-entry')
   if(!await entry.isVisible())await page.locator('[data-do=toggleleft]').click()
   await entry.click();await showReferenceStudioAll(page)
   await b(page.getByRole('dialog',{name:'Reference Studio'}),'Suggest a sprite part').click()
   await b(page.getByRole('dialog',{name:'Suggest a sprite part'}),'Guided color selection').click()
   const panel=page.getByRole('dialog',{name:'Guided color selection'}),apply=b(panel,'Use as canvas selection'),scan=b(panel,'Preview guided selection')
   await panel.waitFor();assert.ok(await scan.isDisabled());assert.ok(await apply.isDisabled())
   const pick=panel.getByAltText('Source sprite for guided color selection')
   const coords=await pick.boundingBox()
   const position={x:coords.width*5.5/32,y:coords.height*9.5/32}
   if(width===390)await pick.tap({position});else await pick.click({position})
   await panel.getByText(/Wanted: 1\/8/).waitFor()
   const x=panel.getByLabel('Seed X · px'),y=panel.getByLabel('Seed Y · px')
   const keyMark=async(a,d)=>{await x.fill(String(a));await y.fill(String(d));await y.press('Enter')}
   await keyMark(5,5)
   await b(panel,'Mark unwanted color').click();await keyMark(17,8)
   await panel.getByText(/Wanted: 2\/8 · Unwanted: 1\/12/).waitFor()
   const reviewing=wait('reference_guided.preview');await scan.click()
   const reviewed=await(await reviewing).json();assert.ok(reviewed.ok,reviewed.error?.message)
   assert.equal(reviewed.result.status,'candidate')
   assert.equal(reviewed.result.candidate.pixels,123)
   assert.equal(reviewed.version,base.version)
   await panel.getByAltText('Guided selection overlay').waitFor()
   await panel.getByRole('status').filter({hasText:'Unknown material'}).waitFor()
   assert.ok(await apply.isEnabled());assert.ok(await panel.evaluate(n=>n.scrollWidth<=n.clientWidth+1))
   if(output)await panel.screenshot({path:output+'/guided-'+width+'.png'})
   await b(panel,'Remove last color mark').click();assert.ok(await apply.isDisabled());assert.ok(await scan.isDisabled())
   await keyMark(6,9) // same wanted color as positive
   const conflicting=wait('reference_guided.preview');await scan.click()
   const rejected=await(await conflicting).json()
   assert.equal(rejected.result.status,'abstain');assert.equal(rejected.result.reason,'conflicting-seed-colors')
   await panel.getByRole('status').filter({hasText:'too similar'}).waitFor()
   assert.ok(await apply.isDisabled());assert.equal(rejected.version,base.version)
   await b(panel,'Remove last color mark').click();await keyMark(17,8)
   const again=wait('reference_guided.preview');await scan.click();await again
   await panel.getByAltText('Guided selection overlay').waitFor()
   const selecting=wait('reference_guided.select');await apply.click()
   const selected=await(await selecting).json();assert.ok(selected.ok,selected.error?.message)
   assert.equal(selected.version,base.version+1)
   await panel.waitFor({state:'hidden'})
   assert.equal((await call('render.preview',{assetId})).result.data,base.result.data)
   const state=await call('asset.inspect',{assetId});assert.ok(state.result.asset.hasSelection)
   await call('history.undo');assert.equal((await call('asset.inspect',{assetId})).result.asset.hasSelection,false)
   assert.deepEqual(errors,[])
   console.log('Guided color selection desktop/touch keyboard acceptance PASS',width)
  }finally{await page.close();await server.stop()}
 }
}finally{await browser.close()}
