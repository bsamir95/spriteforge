import {showReferenceStudioAll} from './reference-studio-navigation.js'
import assert from 'node:assert/strict'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { chromium } from 'playwright'
import { PNG } from 'pngjs'
import { testServer } from './test-server.js'

const configPath=process.argv[2]
const config=configPath?JSON.parse(await readFile(configPath,'utf8')):null
const source=config?PNG.sync.read(await readFile(config.png)):new PNG({width:30,height:24})
if(!config){
  source.data.fill(0)
  for(let y=4;y<=8;y++)for(let x=7;x<=20;x++)source.data.set([70+(y-4)*25,88,51,255],(y*30+x)*4)
  for(let y=9;y<=17;y++)for(let x=8;x<=19;x++)source.data.set([87,52,40,255],(y*30+x)*4)
}
const {width:w,height:h}=source
const [x1,y1,x2,y2]=config?.selection??[7,4,20,8]
const seam=config?.seam??10, amount=config?.amount??2
const output=config?.output
if(output)await mkdir(output,{recursive:true})
const pixels=b64=>PNG.sync.read(Buffer.from(b64,'base64')).data
const browser=await chromium.launch({executablePath:process.env.SPRITEFORGE_CHROMIUM||undefined})
try{
  for(const width of [1280,390]){
    const test=await testServer()
    const page=await browser.newPage({viewport:{width,height:900}})
    page.setDefaultTimeout(8000)
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    const btn=(where,name)=>where.getByRole('button',{name,exact:true})
    const pending=tool=>page.waitForResponse(r=>r.request().method()==='POST'&&r.request().postDataJSON()?.tool===tool)
    const call=async(projectId,tool,args={})=>{
      const r=await (await page.request.post(test.url+'/api/call',{data:{tool,args:{projectId,...args}}})).json()
      assert.ok(r.ok,r.error?.message);return r
    }
    const studio=async()=>{
      const entry=page.locator('#reference-studio-entry')
      if(width===390&&!await entry.isVisible())await page.locator('[data-do=toggleleft]').click()
      await entry.click();await showReferenceStudioAll(page)
      return page.getByRole('dialog',{name:'Reference Studio'})
    }
    try{
      await page.goto(test.url)
      await btn(page,'Start here').click()
      await btn(page,'Start a blank project').click()
      const project=page.getByRole('dialog',{name:'New project'})
      await project.locator('[name=name]').fill('Reference reshape '+width)
      await btn(project,'Create').click()
      await project.waitFor({state:'hidden'})
      const imported=pending('image.import')
      await page.locator('#import').setInputFiles({name:'Handcart.png',mimeType:'image/png',buffer:PNG.sync.write(source)})
      const importedResponse=await imported, upload=await importedResponse.json()
      assert.ok(upload.ok,upload.error?.message)
      const {projectId}=importedResponse.request().postDataJSON().args
      const before=(await call(projectId,'workspace.inspect')).result
      const src=before.assets.find(a=>a.name==='Handcart')
      let flow=await studio()
      assert.equal(await btn(flow,'Separate and reshape').isDisabled(),true)
      const boardReady=()=>page.waitForFunction(()=>{const c=document.querySelector('#canvas');return c?.dataset.url&&c.dataset.ready===c.dataset.url})
      const recordBoard=async name=>{
        if(!output||width!==1280)return
        // Render the persistent selection overlay after the API response, not the previous drag ghost.
        await page.waitForFunction(()=>{const c=document.querySelector('#overlay');return c?.dataset.url&&c.dataset.ready===c.dataset.url})
        await page.locator('#board').screenshot({path:output+'/'+name+'.png'})
      }
      const drawSelection=async(x0,y0,xEnd,yEnd,combine)=>{
        const canvas=page.locator('#canvas')
        await canvas.waitFor()
        await boardReady()
        const box=await canvas.boundingBox()
        const xy=(x,y)=>[box.x+(x+.5)*box.width/w,box.y+(y+.5)*box.height/h]
        const selected=pending('selection.create_mask')
        await page.mouse.move(...xy(x0,y0));await page.mouse.down()
        await page.mouse.move(...xy(xEnd,yEnd),{steps:8});await page.mouse.up()
        const sent=await selected
        assert.equal(sent.request().postDataJSON().args.combine,combine)
        const res=await sent.json()
        assert.ok(res.ok,res.error?.message)
      }
      await btn(flow,'Select on canvas').click()
      // Deliberately miss the first roof row and include two rows of adjoining art.
      await drawSelection(x1,y1+1,x2,y2+2,undefined)
      flow=await studio()
      await btn(flow,'Add rectangle to selection').click()
      await drawSelection(x1,y1,x2,y1,'add')
      await recordBoard('selection-before-trim')
      flow=await studio();await btn(flow,'Separate and reshape').click()
      let panel=page.getByRole('dialog',{name:'Separate and reshape'})
      await panel.getByLabel('Source image with the current selection and seam',{exact:true}).waitFor()
      if(config?.checkLooseSelection){
        await panel.getByLabel('Seam coordinate').fill(String(seam))
        await panel.getByLabel('Pixels to insert per side').fill(String(amount))
        const loosePending=pending('reference_component.reshape_preview')
        await btn(panel,'Preview reshape').click()
        const loose=await(await loosePending).json()
        assert.ok(loose.ok,loose.error?.message)
        const flat=pixels(loose.result.after)
        let touched=0
        for(let i=(y2+1)*w*4;i<flat.length;i+=4)
          if(!flat.subarray(i,i+4).equals(source.data.subarray(i,i+4)))touched++
        assert.ok(touched>0,'the broad selection should expose affected pixels below the roof')
        await panel.getByText('Show changed pixels',{exact:true}).click()
        const map=panel.getByRole('img',{name:/^Pixel change map:/})
        await map.waitFor()
        if(output&&width===1280)await map.screenshot({path:output+'/map-untrimmed.png'})
      }
      await btn(panel,'Trim selection on canvas').click()
      await panel.waitFor({state:'hidden'})
      // Drag backwards so the visual marquee and actual subtraction must both normalize.
      await drawSelection(x2,y2+2,x1,y2+1,'subtract')
      await recordBoard('selection-after-trim')
      const mask=PNG.sync.read(Buffer.from((await call(projectId,'render.preview',{assetId:src.id,selection:true})).result.data,'base64'))
      for(let y=0;y<h;y++)for(let x=0;x<w;x++){
        assert.equal(!!mask.data[(y*w+x)*4+3],x>=x1&&x<=x2&&y>=y1&&y<=y2)
      }
      assert.deepEqual(pixels((await call(projectId,'render.preview',{assetId:src.id})).result.data),source.data)
      const version=(await call(projectId,'workspace.inspect')).version
      flow=await studio();await btn(flow,'Separate and reshape').click()
      panel=page.getByRole('dialog',{name:'Separate and reshape'})
      const guide=panel.getByLabel('Source image with the current selection and seam',{exact:true})
      await guide.waitFor()
      const view=await guide.boundingBox()
      await guide.click({position:{x:(seam+.5)*view.width/w,y:view.height/2}})
      assert.equal(await panel.getByLabel('Seam coordinate').inputValue(),String(seam))
      const layer=panel.getByLabel('New layer name'), add=panel.getByLabel('Pixels to insert per side'),save=btn(panel,'Save as editable copy')
      await layer.fill('Canopy')
      await add.fill(String(amount))
      const review=async()=>{
        const requested=pending('reference_component.reshape_preview')
        await btn(panel,'Preview reshape').click()
        const result=await(await requested).json()
        assert.ok(result.ok,result.error?.message)
        assert.equal(result.version,version)
        assert.equal(result.result.metrics.afterBounds.w-result.result.metrics.beforeBounds.w,amount*2)
        assert.equal(result.result.metrics.beforeBounds.x-result.result.metrics.afterBounds.x,amount)
        return result.result
      }
      let result=await review()
      await panel.getByRole('img',{name:'After reshape · 1×',exact:true}).waitFor()
      await panel.getByRole('img',{name:'Selected part before reshape',exact:true}).waitFor()
      assert.equal(await panel.evaluate(n=>n.scrollWidth<=n.clientWidth+1),true)
      await panel.getByText('Show changed pixels',{exact:true}).click()
      await panel.getByRole('img',{name:/^Pixel change map:/}).waitFor()
      await layer.fill('Editable canopy')
      assert.equal(await save.isDisabled(),true)
      assert.equal(await panel.getByText('Show changed pixels',{exact:true}).count(),0)
      result=await review()
      assert.deepEqual(pixels(result.before),source.data)
      const after=pixels(result.after),component=pixels(result.component)
      let changed=0
      for(let i=0;i<after.length;i+=4){
        if(source.data.subarray(i,i+4).equals(after.subarray(i,i+4)))continue
        const j=i/4,x=j%w,y=Math.floor(j/w)
        assert.ok(y>=y1&&y<=y2&&x>=x1-amount&&x<=x2+amount,'pixels outside canopy changed')
        assert.ok(!source.data[i+3]||component[i+3],'an unselected opaque pixel changed')
        changed++
      }
      assert.ok(changed>0)
      const types={added:0,removed:0,modified:0}
      for(let i=0;i<after.length;i+=4){
        const a=source.data[i+3],b=after[i+3]
        if(!a&&b)types.added++
        else if(a&&!b)types.removed++
        else if(a&&b&&!source.data.subarray(i,i+4).equals(after.subarray(i,i+4)))types.modified++
      }
      await panel.getByText('Show changed pixels',{exact:true}).click()
      const map=panel.getByRole('img',{name:'Pixel change map: '+types.added+' added, '+types.removed+' removed, '+types.modified+' changed',exact:true})
      await map.waitFor()
      assert.equal(await panel.evaluate(n=>n.scrollWidth<=n.clientWidth+1),true)
      const data=await map.evaluate(c=>[...c.getContext('2d').getImageData(0,0,c.width,c.height).data])
      for(let i=0;i<data.length;i+=4){
        const a=source.data[i+3],b=after[i+3]
        if(!a&&b)assert.deepEqual(data.slice(i,i+4),[124,231,253,255])
        else if(a&&!b)assert.deepEqual(data.slice(i,i+4),[255,104,158,255])
        else if(a&&b&&!source.data.subarray(i,i+4).equals(after.subarray(i,i+4)))assert.deepEqual(data.slice(i,i+4),[255,197,99,255])
      }
      assert.equal((await call(projectId,'workspace.inspect')).version,version,'change map must not write the project')
      if(output&&width===1280)await map.screenshot({path:output+'/map-trimmed.png'})
      if(output)await panel.screenshot({path:output+'/reference-reshape-'+width+'.png'})
      const applying=pending('reference_component.reshape_apply')
      await save.click()
      const applied=await(await applying).json()
      assert.ok(applied.ok,applied.error?.message)
      assert.equal(applied.version,version+1)
      await panel.waitFor({state:'hidden'})
      let ws=(await call(projectId,'workspace.inspect')).result
      const copy=ws.assets.find(a=>a.id!==src.id)
      assert.ok(copy.layers.some(l=>l.name==='Editable canopy'))
      assert.deepEqual(pixels((await call(projectId,'render.preview',{assetId:src.id})).result.data),source.data)
      flow=await studio();await btn(flow,'Export asset').click()
      const downloads=page.waitForEvent('download')
      await btn(page.getByRole('dialog',{name:'Export Center'}),'Download').click()
      const file=await readFile(await(await downloads).path())
      assert.deepEqual(PNG.sync.read(file).data,after)
      if(output&&width===1280){
        await writeFile(output+'/before.png',Buffer.from(result.before,'base64'))
        await writeFile(output+'/after.png',file)
        await writeFile(output+'/review.json',JSON.stringify({...result.metrics,changed,types},null,2))
      }
      flow=await studio()
      const editable=page.waitForEvent('download')
      await btn(flow,'Download editable project').click()
      const projectBytes=await readFile(await(await editable).path())
      const reopen=await call(projectId,'project.import_file',{data:projectBytes.toString('base64')})
      const reopened=(await call(reopen.result.id,'workspace.inspect')).result.assets.find(a=>a.name===copy.name)
      assert.ok(reopened.layers.some(l=>l.name==='Editable canopy'))
      assert.deepEqual(pixels((await call(reopen.result.id,'render.preview',{assetId:reopened.id})).result.data),after)
      if(output&&width===1280)await writeFile(output+'/Handcart-before-and-after.spriteforge',projectBytes)
      const undo=pending('history.undo')
      await page.locator('[data-do=undo]').click()
      assert.ok((await(await undo).json()).ok)
      ws=(await call(projectId,'workspace.inspect')).result
      assert.deepEqual(ws.assets.map(a=>a.id),[src.id])
      assert.deepEqual(pixels((await call(projectId,'render.preview',{assetId:src.id})).result.data),source.data)
      const redo=pending('history.redo')
      await page.locator('[data-do=redo]').click()
      assert.ok((await(await redo).json()).ok)
      assert.deepEqual(pixels((await call(projectId,'render.preview',{assetId:copy.id})).result.data),after)
      assert.deepEqual(errors,[])
      console.log(width+' px: add/trim exact, original exact, '+changed+' roof changes, one Undo/Redo, PNG matches')
    }finally{await page.close();await test.stop()}
  }
}finally{await browser.close()}
