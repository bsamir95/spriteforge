import {showReferenceStudioAll} from './reference-studio-navigation.js'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { chromium } from 'playwright'
import { PNG } from 'pngjs'
import { testServer } from './test-server.js'

const dir=process.argv[2]
if(dir)await mkdir(dir,{recursive:true})
const raster=b64=>PNG.sync.read(Buffer.from(b64,'base64'))
const browser=await chromium.launch({executablePath:process.env.SPRITEFORGE_CHROMIUM||undefined})
try{
  for(const width of [1280,390]){
    const server=await testServer()
    const page=await browser.newPage({viewport:{width,height:900}})
    page.setDefaultTimeout(8000)
    const errors=[];page.on('pageerror',e=>errors.push(e.message))
    const b=(w,key)=>w.getByRole('button',{name:key,exact:true})
    const wait=tool=>page.waitForResponse(r=>r.request().method()==='POST'&&r.request().postDataJSON()?.tool===tool)
    const openStudio=async()=>{
      const entry=page.locator('#reference-studio-entry')
      if(!await entry.isVisible())await page.locator('[data-do=toggleleft]').click()
      await entry.click();await showReferenceStudioAll(page)
      return page.getByRole('dialog',{name:'Reference Studio'})
    }
    try{
      await page.goto(server.url)
      await b(page,'Start here').click();await b(page,'Start a blank project').click()
      const newProject=page.getByRole('dialog',{name:'New project'})
      await newProject.locator('[name=name]').fill('Same sprite two profiles '+width)
      const creating=wait('project.create');await b(newProject,'Create').click()
      const created=await(await creating).json();assert.ok(created.ok,created.error?.message)
      const projectId=created.result.id
      await newProject.waitFor({state:'hidden'})
      const call=async(tool,args={})=>{
        const r=await(await page.request.post(server.url+'/api/call',{data:{tool,args:{projectId,...args}}})).json()
        assert.ok(r.ok,r.error?.message);return r
      }
      const base=(await call('style_profile.export')).result.profile
      const applyProfile=async lighting=>{
        const profile=structuredClone(base);profile.style.lighting=lighting;profile.style.locked=false
        const p=await call('style_profile.preview',{profile})
        if(p.result.changes.length)await call('style_profile.apply',{profile,fingerprint:p.result.fingerprint,expectedVersion:p.version})
      }
      await applyProfile('Upper left')
      await page.reload()
      const png=new PNG({width:24,height:24})
      png.data.fill(0)
      for(let y=4;y<20;y++)for(let x=4;x<20;x++)png.data.set([133,103,82,255],(y*24+x)*4)
      const loading=wait('image.import')
      await page.locator('#import').setInputFiles({name:'Profile material.png',mimeType:'image/png',buffer:PNG.sync.write(png)})
      const loaded=await(await loading).json();assert.ok(loaded.ok,loaded.error?.message)
      const assetId=loaded.result.assetId
      await call('selection.create_mask',{assetId,mode:'rectangle',x:10,y:10,width:3,height:3})
      await call('protected_regions.save',{assetId,name:'Badge'})
      await call('selection.create_mask',{assetId,mode:'rectangle',x:4,y:4,width:16,height:16})
      await page.reload()
      const openFinish=async()=>{
        const flow=await openStudio();await b(flow,'Material finish').click()
        return page.getByRole('dialog',{name:'Material finish'})
      }
      const preview=async(panel,mode,expected)=>{
        await panel.getByLabel('Light direction',{exact:true}).selectOption(mode)
        const pending=wait('material_finish.preview')
        await b(panel,'Preview finish').click()
        const req=await pending, r=await req.json()
        const args=req.request().postDataJSON().args
        if(mode==='project'){assert.equal(args.lightSource,'project');assert.equal(args.light,undefined)}
        assert.equal(r.ok,expected)
        return r
      }
      let finish=await openFinish()
      const left=await preview(finish,'project',true)
      assert.equal(left.result.light,'top-left')
      assert.equal(left.result.lighting.protectedPixels,9)
      await finish.getByText('Applied profile light: Top left.',{exact:false}).waitFor()
      await b(finish,'Close').click()
      await applyProfile('Upper right')
      await page.reload()
      finish=await openFinish()
      const right=await preview(finish,'project',true)
      assert.equal(right.result.light,'top-right')
      assert.notEqual(right.result.after,left.result.after)
      assert.equal(right.result.before,left.result.before)
      for(const f of [left,right]){
        const before=raster(f.result.before),after=raster(f.result.after)
        for(let j=0;j<before.data.length;j+=4){
          assert.equal(before.data[j+3],after.data[j+3])
          const x=(j/4)%24,y=Math.floor(j/4/24)
          if(x>=10&&x<13&&y>=10&&y<13)
            assert.deepEqual(before.data.subarray(j,j+4),after.data.subarray(j,j+4))
        }
      }
      assert.equal(await finish.evaluate(n=>n.scrollWidth<=n.clientWidth+1),true)
      await finish.getByText('Applied profile light: Top right.',{exact:false}).waitFor()
      if(dir)await finish.screenshot({path:dir+'/profile-finish-'+width+'.png'})
      const saving=wait('material_finish.apply')
      await b(finish,'Save as editable copy').click()
      const saved=await(await saving).json();assert.ok(saved.ok,saved.error?.message)
      assert.notEqual(saved.result.assetId,assetId)
      const check=await call('render.preview',{assetId:saved.result.assetId})
      assert.deepEqual(raster(check.result.data).data,raster(right.result.after).data)
      assert.deepEqual(raster((await call('render.preview',{assetId})).result.data).data,png.data)
      await finish.waitFor({state:'hidden'})
      await applyProfile('Backlit silhouette')
      await page.reload()
      finish=await openFinish()
      const fail=await preview(finish,'project',false)
      assert.match(fail.error.message,/Project lighting is not supported/)
      assert.equal(await b(finish,'Save as editable copy').isDisabled(),true)
      const manual=await preview(finish,'top-right',true)
      assert.equal(manual.result.lightSource,'manual')
      assert.deepEqual(raster(manual.result.after).data,raster(right.result.after).data)
      assert.deepEqual(errors,[])
      console.log(width+' px: two applied portable profiles produce distinct render; protection and original exact; unsupported profile blocked, manual works.')
    }finally{await page.close();await server.stop()}
  }
}finally{await browser.close()}
