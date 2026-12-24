import {showReferenceStudioAll} from './reference-studio-navigation.js'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {join} from 'node:path'
import {chromium} from 'playwright'
import {bitmap,color,png,set} from '../core/raster.js'
import {testServer} from './test-server.js'

const out=process.argv[2]
if(out)await mkdir(out,{recursive:true})
const browser=await chromium.launch({executablePath:process.env.SPRITEFORGE_CHROMIUM||undefined,args:['--no-sandbox']})
try{
  for(const width of [1280,390]){
    const host=await testServer(), page=await browser.newPage({viewport:{width,height:900},hasTouch:width===390})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.setDefaultTimeout(10000)
    const b=(scope,name)=>scope.getByRole('button',{name,exact:true})
    const wait=tool=>page.waitForResponse(r=>r.request().method()==='POST'&&r.request().postDataJSON()?.tool===tool)
    const done=async p=>{const r=await(await p).json();assert.ok(r.ok,r.error?.message);return r}
    try{
      await page.goto(host.url)
      await b(page,'Start here').click();await b(page,'Start a blank project').click()
      const newProject=page.getByRole('dialog',{name:'New project'})
      await newProject.getByLabel('Project name').fill('Draft mask '+width)
      const creating=wait('project.create')
      await b(newProject,'Create').click()
      const projectId=(await done(creating)).result.id
      await newProject.waitFor({state:'hidden'})
      const api=(tool,args={})=>done(page.request.post(host.url+'/api/call',{data:{tool,args:{projectId,...args}}}))
      const art=bitmap(24,24)
      const fill=(x,y,w,h,ink)=>{for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)set(art,i,j,color(ink))}
      fill(4,5,6,6,'#9e462f');fill(10,5,4,6,'#2d7e8b');fill(18,15,4,4,'#aa824a')
      const importing=wait('image.import')
      await page.locator('#import').setInputFiles({name:'In-preview native corrections.png',mimeType:'image/png',buffer:png(art)})
      const assetId=(await done(importing)).result.assetId
      await api('selection.create_mask',{assetId,mode:'rectangle',x:18,y:15,width:4,height:4})
      await api('protected_regions.save',{assetId,name:'Protected latch'})
      const amt=()=>api('workspace.inspect')
      const before=(await amt()).version
      const original=(await api('render.preview',{assetId})).result.data
      const selection=async()=>(await api('render.preview',{assetId,selection:true})).result.data
      const oldSelection=await selection()
      await page.reload()
      const open=async()=>{
        const entry=page.locator('#reference-studio-entry')
        if(!await entry.isVisible())await page.locator('[data-do=toggleleft]').click()
        await entry.click();await showReferenceStudioAll(page)
        await b(page.getByRole('dialog',{name:'Reference Studio'}),'Suggest a sprite part').click()
        const panel=page.getByRole('dialog',{name:'Suggest a sprite part'})
        const im=panel.getByAltText('Source sprite; click a pixel to set the seed')
        await im.scrollIntoViewIfNeeded()
        const {width:w,height:h}=await im.boundingBox()
        const option={position:{x:5.5*w/24,y:7.5*h/24}}
        const pending=wait('reference_part.preview')
        if(width===390)await im.tap(option);else await im.click(option)
        assert.equal((await done(pending)).result.candidate.pixels,36)
        await panel.getByAltText('Suggested part overlay').waitFor()
        return panel
      }
      async function trace(panel,mode,points){
        const tool=b(panel,mode==='add'?'Add to preview':'Remove from preview')
        if(await tool.getAttribute('aria-pressed')!=='true')await tool.click()
        if(width===390){
          const summary=panel.getByText('Place correction vertices with keyboard',{exact:true})
          if(!await summary.locator('..').evaluate(n=>n.open))await summary.click()
          for(const [x,y] of points){
            await panel.getByLabel('Correction X · px',{exact:true}).fill(String(x))
            await panel.getByLabel('Correction Y · px',{exact:true}).fill(String(y))
            await b(panel,'Add correction vertex').click()
          }
          const pending=wait('reference_part.preview')
          await b(panel,'Preview this correction').click()
          return done(pending)
        }
        const overlay=panel.getByAltText('Suggested part overlay')
        await overlay.scrollIntoViewIfNeeded()
        const box=await overlay.boundingBox()
        const project=([x,y])=>[box.x+x*box.width/24,box.y+y*box.height/24]
        const pending=wait('reference_part.preview')
        await page.mouse.move(...project(points[0]));await page.mouse.down()
        for(const point of points.slice(1))await page.mouse.move(...project(point))
        await page.mouse.move(...project(points[0]));await page.mouse.up()
        return done(pending)
      }
      let panel=await open()
      const add=[[9,5],[14,5],[14,11],[9,11]], subtract=[[6,6],[9,6],[9,8],[6,8]]
      assert.equal((await trace(panel,'add',add)).result.candidate.pixels,60)
      await b(panel,'Close').click()
      assert.equal((await amt()).version,before);assert.equal(await selection(),oldSelection)
      panel=await open()
      const added=await trace(panel,'add',add)
      assert.equal(added.result.refinement.addedPixels,24)
      const trimmed=await trace(panel,'subtract',subtract)
      assert.equal(trimmed.result.candidate.pixels,54)
      assert.equal(trimmed.result.refinement.removedPixels,6)
      assert.equal((await amt()).version,before);assert.equal(await selection(),oldSelection)
      const pending=wait('reference_part.preview')
      await b(panel,'Undo last draft').click()
      assert.equal((await done(pending)).result.mask,added.result.mask)
      const final=await trace(panel,'subtract',subtract)
      assert.equal(final.result.mask,trimmed.result.mask)
      await panel.getByRole('status').filter({hasText:'24 added'}).waitFor()
      assert.ok(await panel.evaluate(n=>n.scrollWidth<=n.clientWidth+1))
      if(out)await panel.screenshot({path:join(out,'draft-'+width+'.png')})
      const previously=wait('reference_part.select')
      await b(panel,'Use as canvas selection').click()
      assert.equal((await done(previously)).version,before+1)
      assert.equal(await selection(),final.result.mask)
      assert.equal((await api('render.preview',{assetId})).result.data,original)
      assert.equal((await api('protected_regions.list',{assetId})).result.regions[0].pixels,16)
      const undo=wait('history.undo')
      await page.locator('[data-do=undo]').click();await done(undo)
      assert.equal(await selection(),oldSelection)
      assert.deepEqual(errors,[])
      console.log(width+' px: add/remove, discard, draft Undo and one exact saved revision; one project Undo restores the old mask.')
    }finally{await page.close();await host.stop()}
  }
}finally{await browser.close()}
