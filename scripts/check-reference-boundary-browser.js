import {showReferenceStudioAll} from './reference-studio-navigation.js'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {chromium} from 'playwright'
import {PNG} from 'pngjs'
import {testServer} from './test-server.js'

const output=process.argv[2]
if(output) await mkdir(output,{recursive:true})
const browser=await chromium.launch({executablePath:process.env.SPRITEFORGE_CHROMIUM||undefined})
try{
  for(const width of [1280,390]){
    const server=await testServer()
    const page=await browser.newPage({viewport:{width,height:900},hasTouch:width===390})
    const errors=[]
    page.setDefaultTimeout(9000)
    page.on('pageerror',e=>errors.push(e.message))
    const b=(target,name)=>target.getByRole('button',{name,exact:true})
    const wait=tool=>page.waitForResponse(r=>r.request().method()==='POST'&&r.request().postDataJSON()?.tool===tool)
    try{
      await page.goto(server.url)
      await b(page,'Start here').click()
      await b(page,'Start a blank project').click()
      const project=page.getByRole('dialog',{name:'New project'})
      await project.locator('[name=name]').fill('Boundary demo '+width)
      const creating=wait('project.create')
      await b(project,'Create').click()
      const created=await(await creating).json()
      assert.ok(created.ok,created.error?.message)
      const projectId=created.result.id
      await project.waitFor({state:'hidden'})
      const call=async(tool,args={})=>{
        const r=await(await page.request.post(server.url+'/api/call',{data:{tool,args:{projectId,...args}}})).json()
        assert.ok(r.ok,r.error?.message)
        return r
      }
      const png=new PNG({width:24,height:24})
      for(let y=5;y<=13;y++)for(let x=4;x<=19;x++)png.data.set([142,99,58,255],(y*24+x)*4)
      for(let y=17;y<=20;y++)for(let x=4;x<=9;x++)png.data.set([62,108,156,255],(y*24+x)*4)
      const importing=wait('image.import')
      await page.locator('#import').setInputFiles({name:'Touching workshop panels.png',mimeType:'image/png',buffer:PNG.sync.write(png)})
      const loaded=await(await importing).json(); assert.ok(loaded.ok,loaded.error?.message)
      const assetId=loaded.result.assetId
      await call('selection.create_mask',{assetId,mode:'rectangle',x:4,y:17,width:6,height:4})
      await call('protected_regions.save',{assetId,name:'Keep plaque'})
      const original=await call('render.preview',{assetId})
      await page.reload()
      const open=async()=>{
        const entry=page.locator('#reference-studio-entry')
        if(!await entry.isVisible())await page.locator('[data-do=toggleleft]').click()
        await entry.click();await showReferenceStudioAll(page)
        await b(page.getByRole('dialog',{name:'Reference Studio'}),'Suggest a sprite part').click()
        return page.getByRole('dialog',{name:'Suggest a sprite part'})
      }
      let panel=await open()
      function controls(){
        return {
          mode:panel.getByLabel('Guidance mode'),x:panel.getByLabel('Seed X · px'),y:panel.getByLabel('Seed Y · px'),
          image:panel.getByAltText('Source sprite; click a pixel to set the seed'),
          accept:b(panel,'Use as canvas selection'),
        }
      }
      async function place(u,v,keyboard=false){
        const {image,x,y}=controls()
        if(keyboard){
          await x.fill(String(u));await y.fill(String(v));await y.press('Enter')
        }else{
          const {width:w,height:h}=await image.boundingBox()
          const position={x:(u+.5)*w/24,y:(v+.5)*h/24}
          if(width===390)await image.tap({position});else await image.click({position})
        }
      }
      const inspect=async(pending)=>{
        const event=await pending, result=await event.json()
        assert.ok(result.ok,result.error?.message)
        return {result,args:event.request().postDataJSON().args}
      }
      const scan=async()=>{
        const pending=wait('reference_part.preview')
        await b(panel,'Preview suggested part').click()
        return inspect(pending)
      }
      async function seeds(){
        let pending=wait('reference_part.preview')
        await place(6,9)
        await inspect(pending)
        await controls().mode.selectOption('exclude')
        pending=wait('reference_part.preview')
        await place(17,9)
        const {result,args}=await inspect(pending)
        assert.deepEqual(args.exclude,[17,9])
        assert.equal(result.result.reason,'excluded-reachable')
        assert.equal(result.version,original.version)
        await controls().mode.selectOption('boundary')
        assert.ok(await controls().accept.isDisabled())
      }
      await seeds()
      await place(11,7,true)
      let networkCount=0
      const observe=r=>{if(r.method()==='POST'&&r.postDataJSON()?.tool==='reference_part.preview')networkCount++}
      page.on('request',observe)
      await b(panel,'Preview suggested part').click()
      await panel.getByRole('status').filter({hasText:'at least two boundary points'}).waitFor()
      assert.equal(networkCount,0)
      await place(11,10)
      const short=await scan()
      assert.deepEqual(short.args.boundary,[[11,7],[11,10]])
      assert.equal(short.result.result.reason,'excluded-reachable')
      assert.ok(await controls().accept.isDisabled())
      await b(panel,'Remove last boundary point').click()
      await b(panel,'Remove last boundary point').click()
      await place(11,4,true);await place(11,14)
      const good=await scan()
      assert.equal(good.result.result.status,'candidate')
      assert.equal(good.result.version,original.version)
      const mask=PNG.sync.read(Buffer.from(good.result.result.mask,'base64'))
      const alpha=(x,y)=>mask.data[(y*24+x)*4+3]
      assert.equal(alpha(6,9),255);assert.equal(alpha(17,9),0);assert.equal(alpha(11,9),0);assert.equal(alpha(7,19),0)
      await panel.getByAltText('Suggested part overlay').waitFor()
      assert.ok(await panel.evaluate(n=>n.scrollWidth<=n.clientWidth+1))
      if(output)await panel.screenshot({path:output+'/boundary-'+width+'.png'})
      const selecting=wait('reference_part.select')
      await controls().accept.click()
      const selected=await inspect(selecting)
      assert.deepEqual(selected.args.boundary,[[11,4],[11,14]])
      await panel.waitFor({state:'hidden'})
      assert.equal((await call('render.preview',{assetId})).result.data,original.result.data)
      assert.equal((await call('protected_regions.list',{assetId})).result.regions.length,1)
      const undoing=wait('history.undo')
      await page.locator('[data-do=undo]').click()
      assert.ok((await(await undoing).json()).ok)
      assert.equal((await call('render.preview',{assetId})).result.data,original.result.data)
      panel=await open()
      let pending=wait('reference_part.preview')
      await place(6,9);await inspect(pending)
      await controls().mode.selectOption('exclude')
      pending=wait('reference_part.preview')
      await place(17,9);await inspect(pending)
      await controls().mode.selectOption('boundary')
      for(const [u,v] of [[3,4],[10,4],[10,14],[3,14],[3,4]])await place(u,v)
      const closed=await scan()
      assert.equal(closed.result.result.status,'candidate')
      assert.deepEqual(closed.args.boundary,[[3,4],[10,4],[10,14],[3,14],[3,4]])
      await b(panel,'Clear unwanted mark and boundary').click()
      assert.ok(await controls().accept.isDisabled())
      assert.deepEqual(errors,[])
      console.log(width+' px: incomplete line refused; edge-to-edge and closed boundary accepted; immutable source + Undo.')
    }catch(error){
      console.error(errors,await page.locator('dialog[open]').allTextContents())
      throw error
    }finally{await page.close();await server.stop()}
  }
}finally{await browser.close()}
