import {showReferenceStudioAll} from './reference-studio-navigation.js'
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {PNG} from 'pngjs'
import {testServer} from './test-server.js'

const browser=await chromium.launch({executablePath:process.env.SPRITEFORGE_CHROMIUM||undefined})
try {
 for(const width of [1280,390]){
  const server=await testServer(),page=await browser.newPage({viewport:{width,height:900},hasTouch:width===390})
  const errors=[];page.on('pageerror',e=>errors.push(e.message))
  const button=(p,name)=>p.getByRole('button',{name,exact:true})
  const response=tool=>page.waitForResponse(r=>r.request().method()==='POST'&&r.request().postDataJSON()?.tool===tool)
  const openStudio=async()=>{
   const entry=page.locator('#reference-studio-entry')
   if(!await entry.isVisible())await page.locator('[data-do=toggleleft]').click()
   await entry.click();await showReferenceStudioAll(page);return page.getByRole('dialog',{name:'Reference Studio'})
  }
  const openCapture=async()=>{
   await button(await openStudio(),'Separate captured selections').click()
   return page.getByRole('dialog',{name:'Separate captured selections'})
  }
  const lasso=async(vertices)=>{
   await page.waitForFunction(()=>document.querySelector('#canvas').dataset.ready===document.querySelector('#canvas').dataset.url)
   const box=await page.locator('#canvas').boundingBox()
   const p=([x,y])=>[box.x+x*box.width/32,box.y+y*box.height/32]
   const old=await page.locator('#canvas').getAttribute('data-url'),pending=response('selection.polygon')
   if(width===390){
    const cdp=await page.context().newCDPSession(page)
    for(const [i,v] of vertices.entries()){const [x,y]=p(v);await cdp.send('Input.dispatchTouchEvent',{type:i?'touchMove':'touchStart',touchPoints:[{x,y}]})}
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await cdp.detach()
   }else{
    await page.mouse.move(...p(vertices[0]));await page.mouse.down()
    for(const v of vertices.slice(1))await page.mouse.move(...p(v))
    await page.mouse.up()
   }
   assert.ok((await(await pending).json()).ok)
   await page.waitForFunction(old=>{const ds=document.querySelector('#canvas').dataset;return ds.url!==old&&ds.ready===ds.url},old)
  }
  try{
   await page.goto(server.url)
   await button(page,'Start here').click();await button(page,'Start a blank project').click()
   const project=page.getByRole('dialog',{name:'New project'})
   await project.locator('[name=name]').fill('Manual parts '+width)
   const creating=response('project.create');await button(project,'Create').click()
   const projectId=(await(await creating).json()).result.id;await project.waitFor({state:'hidden'})
   const call=async(tool,args={})=>{const r=await(await page.request.post(server.url+'/api/call',{data:{tool,args:{projectId,...args}}})).json();assert.ok(r.ok,r.error?.message);return r}
   const source=new PNG({width:32,height:32})
   for(const [x,y,w,h,c] of [[4,4,8,8,[150,89,52,255]],[19,4,8,8,[44,130,170,255]],[10,21,12,6,[40,46,50,255]]])for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)source.data.set(c,(j*32+i)*4)
   const importing=response('image.import')
   await page.locator('#import').setInputFiles({name:'Multipart original.png',mimeType:'image/png',buffer:PNG.sync.write(source)})
   const assetId=(await(await importing).json()).result.assetId
   const original=(await call('render.preview',{assetId})).result.data
   await page.reload()
   await button(await openStudio(),'Freehand lasso').click()
   await lasso([[3,3],[13,3],[13,13],[3,13],[3,3]])
   let panel=await openCapture()
   await panel.getByLabel('New layer name',{exact:true}).fill('Wood')
   let capturing=response('reference_component.capture_selection');await button(panel,'Capture current canvas selection').click()
   assert.equal((await(await capturing).json()).result.pixels,64)
   await button(panel,'Select next part on canvas').click()
   await lasso([[18,3],[28,3],[28,13],[18,13],[18,3]])
   panel=await openCapture()
   await panel.getByLabel('New layer name',{exact:true}).fill('Glass')
   capturing=response('reference_component.capture_selection');await button(panel,'Capture current canvas selection').click()
   assert.equal((await(await capturing).json()).result.pixels,64)
   const reviewing=response('reference_component.multi_preview');await button(panel,'Preview separated parts').click()
   const reviewed=await(await reviewing).json()
   assert.ok(reviewed.ok,reviewed.error?.message);assert.equal(reviewed.result.selectedPixels,128);assert.equal(reviewed.result.residualPixels,72)
   const saving=response('reference_component.multi_apply');await button(panel,'Save multipart editable copy').click()
   const saved=await(await saving).json();assert.ok(saved.ok,saved.error?.message);assert.equal(saved.version,reviewed.version+1)
   assert.equal((await call('render.preview',{assetId:saved.result.assetId})).result.data,original)
   assert.equal((await call('render.preview',{assetId})).result.data,original)
   assert.equal(saved.result.asset.layers.length,3);assert.deepEqual(errors,[])
   await call('history.undo');assert.equal((await call('render.preview',{assetId})).result.data,original)
   console.log('Manual capture desktop/touch acceptance PASS',width)
  }finally{await page.close();await server.stop()}
 }
}finally{await browser.close()}
