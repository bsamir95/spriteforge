import {showReferenceStudioAll} from './reference-studio-navigation.js'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {join} from 'node:path'
import {chromium} from 'playwright'
import {PNG} from 'pngjs'
import {testServer} from './test-server.js'

const out=process.argv[2]
if(out)await mkdir(out,{recursive:true})
const browser=await chromium.launch({executablePath:process.env.SPRITEFORGE_CHROMIUM||undefined})
try{
 for(const width of [1280,390]){
  const host=await testServer(),page=await browser.newPage({viewport:{width,height:900},hasTouch:width===390})
  page.setDefaultTimeout(9000)
  const errors=[];page.on('pageerror',error=>errors.push(error.message))
  const button=(scope,name)=>scope.getByRole('button',{name,exact:true})
  const pending=tool=>page.waitForResponse(r=>r.request().method()==='POST'&&r.request().postDataJSON()?.tool===tool)
  const checked=async p=>{const v=await(await p).json();assert.ok(v.ok,v.error?.message);return v}
  try{
   await page.goto(host.url);await button(page,'Start here').click();await button(page,'Start a blank project').click()
   const setup=page.getByRole('dialog',{name:'New project'})
   await setup.getByLabel('Project name').fill('Manual contour '+width)
   const creation=pending('project.create');await button(setup,'Create').click()
   const projectId=(await checked(creation)).result.id
   await setup.waitFor({state:'hidden'})
   const api=(tool,args={})=>checked(page.request.post(host.url+'/api/call',{data:{tool,args:{projectId,...args}}}))
   const image=new PNG({width:24,height:24});image.data.fill(0)
   for(let y=3;y<21;y++)for(let x=2;x<22;x++)image.data.set([165,105,61,255],4*(24*y+x))
   const imp=pending('image.import')
   await page.locator('#import').setInputFiles({name:'Manual contour proof.png',mimeType:'image/png',buffer:PNG.sync.write(image)})
   const assetId=(await checked(imp)).result.assetId
   await api('selection.create_mask',{assetId,mode:'rectangle',x:9,y:6,width:2,height:2})
   await api('protected_regions.save',{assetId,name:'Keep rivet'})
   await api('selection.create_mask',{assetId,mode:'rectangle',x:4,y:5,width:4,height:5})
   const finalMask=async()=> (await api('render.preview',{assetId,selection:true})).result.data
   const source=(await api('render.preview',{assetId})).result.data
   const baseline=(await api('workspace.inspect')).version
   const protection=(await api('protected_regions.list',{assetId})).result
   await page.reload()
   const open=async()=>{
    if(!await page.locator('#reference-studio-entry').isVisible())await page.locator('[data-do=toggleleft]').click()
    await page.locator('#reference-studio-entry').click();await showReferenceStudioAll(page)
    return page.getByRole('dialog',{name:'Reference Studio'})
   }
   const draw=async(points)=>{
    await page.waitForFunction(()=>{const c=document.querySelector('#canvas');return c?.dataset.ready&&c.dataset.ready===c.dataset.url})
    const b=await page.locator('#canvas').boundingBox()
    const at=([x,y])=>[b.x+(x+.1)*b.width/24,b.y+(y+.1)*b.height/24]
    if(width===390){
     const cdp=await page.context().newCDPSession(page)
     for(const [i,p] of points.entries()){
      const [x,y]=at(p)
      await cdp.send('Input.dispatchTouchEvent',{type:i?'touchMove':'touchStart',touchPoints:[{x,y}]})
     }
     await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
     await cdp.detach()
    }else{
     await page.mouse.move(...at(points[0]));await page.mouse.down()
     for(const p of points.slice(1))await page.mouse.move(...at(p))
     await page.mouse.up()
    }
   }
   const maskEquals=async predicate=>{
    const bytes=PNG.sync.read(Buffer.from(await finalMask(),'base64')).data
    for(let y=0;y<24;y++)for(let x=0;x<24;x++)assert.equal(bytes[4*(24*y+x)+3],predicate(x,y)?255:0,x+','+y)
   }
   await button(await open(),'Add with lasso').click()
   let saved=pending('selection.polygon')
   await draw([[8,5],[13,5],[13,10],[8,10],[8,5]])
   let response=await saved
   assert.equal(response.request().postDataJSON().args.combine,'add')
   assert.equal((await checked(response)).version,baseline+1)
   await maskEquals((x,y)=>x>=4&&x<13&&y>=5&&y<10)
   const added=await finalMask()
   const flow=await open()
   if(out)await flow.screenshot({path:join(out,'lasso-commands-'+width+'.png')})
   await button(flow,'Subtract with lasso').click()
   saved=pending('selection.polygon')
   await draw([[9,6],[11,6],[11,8],[9,8],[9,6]])
   response=await saved
   assert.equal(response.request().postDataJSON().args.combine,'subtract')
   assert.equal((await checked(response)).version,baseline+2)
   await maskEquals((x,y)=>x>=4&&x<13&&y>=5&&y<10&&!(x>=9&&x<11&&y>=6&&y<8))
   const undo=pending('history.undo')
   await page.locator('[data-do=undo]').click();await checked(undo)
   assert.equal(await finalMask(),added)
   assert.equal((await api('render.preview',{assetId})).result.data,source)
   assert.deepEqual((await api('protected_regions.list',{assetId})).result,protection)
   assert.deepEqual(errors,[])
   console.log(width+' px: actual '+(width===390?'touch':'mouse')+' lasso union/subtraction, exact masks, original/protection and one-step Undo.')
  }finally{await page.close();await host.stop()}
 }
}finally{await browser.close()}
