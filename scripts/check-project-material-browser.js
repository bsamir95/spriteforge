import {showReferenceStudioAll} from './reference-studio-navigation.js'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { chromium } from 'playwright'
import { PNG } from 'pngjs'
import { testServer } from './test-server.js'

const dir=process.argv[2]
if(dir)await mkdir(dir,{recursive:true})
const browser=await chromium.launch({executablePath:process.env.SPRITEFORGE_CHROMIUM||undefined})
try{
  for(const width of [1280,390]){
    const server=await testServer()
    const page=await browser.newPage({viewport:{width,height:900}})
    page.setDefaultTimeout(8000)
    const errors=[];page.on('pageerror',e=>errors.push(e.message))
    const b=(scope,name)=>scope.getByRole('button',{name,exact:true})
    const wait=tool=>page.waitForResponse(r=>r.request().method()==='POST'&&r.request().postDataJSON()?.tool===tool)
    const source=['#3c2620','#82513d','#be9563']
    const extra='#573728'
    const tones=['#162637','#33465d','#648ea3','#c3e1df']
    try{
      await page.goto(server.url)
      await b(page,'Start here').click();await b(page,'Start a blank project').click()
      const newProject=page.getByRole('dialog',{name:'New project'})
      await newProject.locator('[name=name]').fill('Project material '+width)
      const creating=wait('project.create');await b(newProject,'Create').click()
      const created=await(await creating).json();assert.ok(created.ok,created.error?.message)
      const projectId=created.result.id
      await newProject.waitFor({state:'hidden'})
      const call=async(tool,args={})=>{
        const r=await(await page.request.post(server.url+'/api/call',{data:{tool,args:{projectId,...args}}})).json()
        assert.ok(r.ok,r.error?.message);return r
      }
      await call('style.update',{patch:{locked:true,palette:[...source,extra,...tones]}})
      await page.reload()
      const options=page.locator('[data-do=paletteMenu]').first()
      if(!await options.isVisible()) await page.locator('[data-do=toggleright]').click()
      await options.click()
      await page.getByText('Project material ramps',{exact:true}).click()
      const editor=page.getByRole('dialog',{name:'Project material ramps'})
      await editor.getByText('With a locked palette, include every tone you use: tones 1, 3 and 4 in three-tone mode, or all four in four-tone mode.',{exact:true}).waitFor()
      await editor.getByLabel('Profile material',{exact:true}).selectOption('wood')
      const labels=['Darkest','Lower midtone','Upper midtone','Lightest']
      for(const [i,label] of labels.entries())await editor.getByLabel(label,{exact:true}).fill(tones[i])
      await editor.getByLabel('Upper midtone',{exact:true}).fill(tones[0])
      await b(editor,'Save material to profile').click()
      await editor.getByText('Each tone must be lighter than the previous one.',{exact:true}).waitFor()
      await editor.getByLabel('Upper midtone',{exact:true}).fill(tones[2])
      const savingProfile=wait('style.update')
      await b(editor,'Save material to profile').click()
      const savedProfile=await(await savingProfile).json();assert.ok(savedProfile.ok,savedProfile.error?.message)
      assert.deepEqual(savedProfile.result.style.materials,{wood:tones})
      await editor.getByText('Saved in this profile.',{exact:true}).waitFor()
      if(dir)await editor.screenshot({path:dir+'/material-setup-'+width+'.png'})
      await b(editor,'Close').click()
      const png=new PNG({width:24,height:24})
      for(let y=4;y<20;y++)for(let x=4;x<20;x++){
        const c=x>=7&&x<9?extra:source[x<9?0:x<15?1:2]
        png.data.set([...Buffer.from(c.slice(1),'hex'),255],(y*24+x)*4)
      }
      const loading=wait('image.import')
      await page.locator('#import').setInputFiles({name:'Four native bands.png',mimeType:'image/png',buffer:PNG.sync.write(png)})
      const loaded=await(await loading).json();assert.ok(loaded.ok,loaded.error?.message)
      const assetId=loaded.result.assetId
      await call('selection.create_mask',{assetId,mode:'rectangle',x:10,y:10,width:3,height:3})
      await call('protected_regions.save',{assetId,name:'Lacquer badge'})
      await call('selection.create_mask',{assetId,mode:'rectangle',x:4,y:4,width:16,height:16})
      await page.reload()
      const entry=page.locator('#reference-studio-entry')
      if(!await entry.isVisible())await page.locator('[data-do=toggleleft]').click()
      await entry.click();await showReferenceStudioAll(page)
      const studio=page.getByRole('dialog',{name:'Reference Studio'})
      await b(studio,'Material tones').click()
      const panel=page.getByRole('dialog',{name:'Material tones'})
      for(const c of source)await panel.locator('[data-source-swatch="'+c+'"]').click()
      for(const [role,color] of [['shadow',extra],['midtone',tones[2]],['highlight',tones[3]]])await panel.getByLabel('New '+role+' color',{exact:true}).selectOption(color)
      const warningPreview=wait('material_ramp.preview')
      await b(panel,'Compare material tones').click()
      const warned=await(await warningPreview).json()
      assert.ok(warned.ok,warned.error?.message)
      assert.ok(warned.result.mergedEdges.count>0)
      const warning=panel.getByRole('status').filter({hasText:'Some color boundaries disappear.'})
      await warning.waitFor()
      assert.ok(await panel.evaluate(n=>n.scrollWidth<=n.clientWidth+1),'material warning fits without horizontal scroll')
      if(dir){await warning.scrollIntoViewIfNeeded();await panel.screenshot({path:dir+'/tone-boundary-'+width+'.png'})}
      assert.match(await warning.innerText(),/Review the before and after/)
      assert.ok(await b(panel,'Save tones as editable copy').isEnabled(),'warning is nonblocking')
      await panel.getByLabel('New tones from',{exact:true}).selectOption('project')
      assert.ok(await warning.isHidden(),'changing recipe hides stale preview warning')
      await panel.getByLabel('Profile material',{exact:true}).selectOption('wood')
      for(const c of source)await panel.locator('[data-source-swatch="'+c+'"]').click()
      const comparing=wait('material_ramp.preview')
      await b(panel,'Compare material tones').click()
      const observed=await comparing, reviewed=await observed.json()
      assert.equal(observed.request().postDataJSON().args.projectMaterial,'wood')
      assert.equal(observed.request().postDataJSON().args.recipe,undefined)
      assert.ok(reviewed.ok,reviewed.error?.message)
      assert.deepEqual(reviewed.result.recipe.tones,[tones[0],tones[2],tones[3]])
      assert.equal(reviewed.result.metrics.protectedPixels,9)
      await panel.locator('span:visible').filter({hasText:new RegExp('^'+tones[3]+'$')}).waitFor()
      assert.ok(await panel.evaluate(n=>n.scrollWidth<=n.clientWidth+1))
      if(dir)await panel.screenshot({path:dir+'/material-preview-'+width+'.png'})
      assert.ok(await b(panel,'Download tone recipe JSON').isEnabled())
      await panel.getByLabel('Map all four project tones',{exact:true}).check()
      assert.ok(await b(panel,'Save tones as editable copy').isDisabled())
      await b(panel,'Low midtone').click()
      await panel.locator('[data-source-swatch="'+extra+'"]').click()
      const compareFour=wait('material_ramp.preview')
      await b(panel,'Compare material tones').click()
      const resultFour=await compareFour
      assert.deepEqual(resultFour.request().postDataJSON().args.sourceColors,[source[0],extra,source[1],source[2]])
      const four=await resultFour.json()
      assert.ok(four.ok,four.error?.message)
      assert.deepEqual(four.result.recipe.tones,tones)
      assert.equal(four.result.metrics.protectedPixels,9)
      assert.ok(four.result.metrics.tones.every(t=>t.changed>0))
      await panel.getByText(/Pixels changed by project tone/).waitFor()
      assert.ok(await b(panel,'Download tone recipe JSON').isDisabled())
      const saving=wait('material_ramp.apply')
      await b(panel,'Save tones as editable copy').click()
      const saved=await(await saving).json();assert.ok(saved.ok,saved.error?.message)
      assert.notEqual(saved.result.assetId,assetId)
      const raster=base64=>PNG.sync.read(Buffer.from(base64,'base64')).data
      assert.deepEqual(raster((await call('render.preview',{assetId})).result.data),png.data)
      assert.deepEqual(raster((await call('render.preview',{assetId:saved.result.assetId})).result.data),raster(four.result.after))
      assert.deepEqual(errors,[])
      console.log(width+' px: authored only wood ramp; out-of-order blocked; protected 9; preview and copy exact; original unchanged.')
    }catch(error){
      console.error('Visible dialogs:',await page.locator('dialog[open]').allTextContents(),errors)
      throw error
    }finally{await page.close();await server.stop()}
  }
}finally{await browser.close()}
