// Real authored Q archive supplied by the caller. Optional baseline runtime
// path (cedf64f minimal git archive) allows same-host before/after measurements.
import assert from 'node:assert/strict'
import { readFile, mkdir, writeFile } from 'node:fs/promises'
import { resolve, join } from 'node:path'
import { createHash } from 'node:crypto'
import { chromium } from 'playwright'
import { decode } from '../core/raster.js'
import { testServer } from './test-server.js'

const [file, outArg, baselinePath] = process.argv.slice(2)
assert.ok(file, 'Supply the original Q editable project archive.')
const archivePath=resolve(file), source=await readFile(archivePath), archive=JSON.parse(source).project
const sourceAssets=Object.values(archive.assets)
assert.equal(sourceAssets.length,255)
const sourceHash=createHash('sha256').update(source).digest('hex')
const output=resolve(outArg??'output/large-project-library-performance')
await mkdir(output,{recursive:true})
const browser=await chromium.launch({executablePath:process.env.SPRITEFORGE_BROWSER_PATH||process.env.CHROMIUM||undefined})
const results=[]
const median=values=>[...values].sort((a,b)=>a-b)[Math.floor(values.length/2)]
const round=value=>Math.round(value*10)/10
try {
  for (const baseline of baselinePath?[true,false]:[false]) for (const width of [1440,390]) {
    const az=width===390
    const server=await testServer(':memory:',['server.js'],{cwd:baseline?resolve(baselinePath):process.cwd()})
    const page=await browser.newPage({viewport:{width,height:az?844:960}})
    await page.setDefaultTimeout(30000)
    const session=await page.context().newCDPSession(page)
    const errors=[], records=[], requests=new Map()
    let phase='initial'
    page.on('pageerror',error=>errors.push(error.message))
    await session.send('Network.enable')
    session.on('Network.requestWillBeSent',({requestId,request,timestamp})=>{
      if(!request.url.startsWith(server.url+'/api/'))return
      const url=new URL(request.url)
      const row={phase,path:url.pathname,assetId:url.searchParams.get('assetId'),
        key:url.searchParams.get('v'),layerId:url.searchParams.get('layerId'),
        tool:request.postData?JSON.parse(request.postData).tool:null,at:timestamp}
      requests.set(requestId,row);records.push(row)
    })
    session.on('Network.requestServedFromCache',({requestId})=>{const row=requests.get(requestId);if(row)row.cache=true})
    session.on('Network.responseReceived',({requestId,response})=>{const row=requests.get(requestId);if(row){row.status=response.status;row.cache||=!!(response.fromDiskCache||response.fromPrefetchCache)}})
    session.on('Network.loadingFinished',({requestId,encodedDataLength,timestamp})=>{const row=requests.get(requestId);if(row){row.bytes=encodedDataLength;row.ms=round((timestamp-row.at)*1000)}})
    session.on('Network.loadingFailed',({requestId,errorText})=>{const row=requests.get(requestId);if(row)row.failed=errorText})
    const translate=(key,params={})=>page.evaluate(async ({key,params})=>(await import('/i18n.js')).t(key,params),{key,params})
    const button=async(key,scope=page)=>scope.getByRole('button',{name:await translate(key),exact:true})
    const read=async promise=>{const r=await(await promise).json();assert.ok(r.ok,r.error?.message);return r}
    const state=()=>page.evaluate(()=>{const {s}=window.performanceApp;return {projectId:s.projectId,version:s.version,id:s.id,layer:s.layer,query:s.query,filter:s.filter,list:s.list,keys:Object.fromEntries(s.p.assets.map(a=>[a.id,a.previewKey]))}})
    const ready=()=>page.waitForFunction(()=>{const c=document.querySelector('#canvas');return c?.dataset.url&&c.dataset.ready===c.dataset.url})
    const versionAfter=v=>page.waitForFunction(v=>window.performanceApp.s.version>v,v)
    const openLibrary=async()=>{if(!await page.locator('#search').isVisible())await page.locator('[data-do=toggleleft]').click()}
    const openInspector=async()=>{if(!await page.locator('#insBody').isVisible())await page.locator('[data-do=toggleright]').click()}
    const card=id=>page.locator('#assets .asset[data-id="'+id+'"]')
    const importProject=async()=>{
      await page.locator('#project').click()
      await(await button('Open editable project')).click()
      const d=page.getByRole('dialog')
      await d.getByLabel(await translate('Spriteforge project file')).setInputFiles({name:'Rural-Craft-Village-Q-Modular.spriteforge',mimeType:'application/json',buffer:source})
      const pending=page.waitForResponse(r=>r.url().endsWith('/api/call')&&r.request().postDataJSON()?.tool==='project.import_file')
      await(await button('Open project',d)).click()
      const id=(await read(pending)).result.id
      await d.waitFor({state:'hidden'})
      await page.waitForFunction(id=>window.performanceApp.s.projectId===id&&window.performanceApp.s.p.assets.length===255,id)
      await ready()
      return id
    }
    const phaseResults=[]
    const settle=async name=>{
      let previous=-1,quiet=0
      for(let i=0;i<100;i++){
        await page.waitForTimeout(60)
        const rows=records.filter(row=>row.phase===name)
        const pending=rows.filter(row=>row.bytes==null&&!row.failed)
        if(!pending.length&&rows.length===previous){if(++quiet===2)return}
        else quiet=0
        previous=rows.length
      }
      assert.fail('Timed out waiting for '+name+' API network events')
    }
    const measured=async(name,fn,{stable=false}={})=>{
      phase=name
      await page.evaluate(()=>window.performanceMutations={added:0,removed:0})
      const start=performance.now()
      await fn()
      const actionMs=round(performance.now()-start)
      await settle(name)
      const metrics=await page.evaluate(()=>({
        ...(window.performanceMutations??{}),
        count:document.querySelectorAll('#assets .asset').length,
        reused:[...document.querySelectorAll('#assets .asset')].filter(n=>window.originalCards?.get(n.dataset.id)===n).length,
        focused:document.activeElement?.dataset.id??document.activeElement?.dataset.do??document.activeElement?.tagName,
        scroll:document.querySelector('#assets').scrollTop,
      }))
      const rows=records.filter(row=>row.phase===name)
      const previews=rows.filter(row=>row.path==='/api/preview')
      const cache=row=>row.cache||row.bytes===0&&!row.failed
      const row={name,actionMs,...metrics,preview:{requests:previews.length,
        wire:previews.filter(r=>!cache(r)&&!r.failed&&r.bytes>0).length,
        cache:previews.filter(cache).length,failed:previews.filter(r=>r.failed).length,
        bytes:previews.filter(r=>!cache(r)).reduce((n,r)=>n+(r.bytes||0),0)},
        rest:rows.filter(r=>r.path==='/api/call').map(({tool,bytes,ms,status})=>({tool,bytes,ms,status}))}
      if(stable&&!baseline){assert.equal(row.added,0,name+': added cards');assert.equal(row.removed,0,name+': removed cards')}
      phaseResults.push(row)
      console.log((baseline?'BEFORE':'AFTER'),width,JSON.stringify(row))
      return row
    }
    try{
      if(az)await page.addInitScript(()=>localStorage.setItem('spriteforge.preferences',JSON.stringify({language:'az'})))
      await page.goto(server.url)
      await page.evaluate(async()=>{window.performanceApp=await import('/app.js')})
      await page.waitForFunction(()=>!!window.performanceApp.s.p)
      await page.waitForLoadState('networkidle')
      await page.evaluate(()=>{
        window.originalCards=new Map()
        window.performanceMutations={added:0,removed:0}
        new MutationObserver(rs=>{for(const r of rs){
          window.performanceMutations.added += [...r.addedNodes].filter(n=>n.nodeType===1&&n.matches('.asset')).length
          window.performanceMutations.removed += [...r.removedNodes].filter(n=>n.nodeType===1&&n.matches('.asset')).length
        }}).observe(document.querySelector('#assets'),{childList:true})
      })
      let projectId
      await measured('cold-import',async()=>{projectId=await importProject();await openLibrary()})
      assert.equal(await page.locator('#assets .asset').count(),255)
      await page.evaluate(()=>window.originalCards=new Map([...document.querySelectorAll('#assets .asset')].map(n=>[n.dataset.id,n])))
      const initial=await state()
      const ids=sourceAssets.map(a=>a.id), one=sourceAssets[0], two=sourceAssets[1]
      const api=(tool,args={})=>read(page.request.post(server.url+'/api/call',{data:{tool,args:{projectId,...args}}}))
      const original=(await api('project.export_file')).result.data
      const select=async id=>{await openLibrary();await card(id).click({position:{x:8,y:8}});await page.waitForFunction(id=>window.performanceApp.s.id===id,id);await ready()}

      await measured('select-cold',()=>select(two.id),{stable:true})
      await openLibrary()
      const warm=await measured('warm-keyboard-select',async()=>{
        await card(one.id).focus();await page.keyboard.press('Enter')
        await page.waitForFunction(id=>window.performanceApp.s.id===id,one.id)
        await ready()
      },{stable:true})
      // Desktop keyboard focus must not disappear when opening the selected
      // asset; mobile intentionally hides the open library panel after select.
      if(!baseline&&!az)assert.equal(warm.focused,one.id)

      const warmTimings=[]
      await measured('warm-switches',async()=>{
        for(let i=0;i<8;i++){
          const id=i%2===0?two.id:one.id
          await openLibrary()
          // Real click event path; measure synchronous UI work separately
          // from the automation/browser compositing overhead.
          warmTimings.push(await card(id).evaluate(node=>{const start=performance.now();node.click();return performance.now()-start}))
          await ready()
        }
      },{stable:true})

      const beforeFavorite=await state()
      await measured('favorite',async()=>{
        await openLibrary();await card(one.id).locator('[data-do^="favorite:"]').click({force:true})
        await versionAfter(beforeFavorite.version);await ready()
      },{stable:true})
      const favorite=await state();assert.deepEqual(favorite.keys,initial.keys)
      assert.equal(await card(one.id).locator('.star').evaluate(n=>n.classList.contains('on')),!one.favorite)

      await measured('undo-favorite',async()=>{await page.locator('[data-do=undo]').click();await versionAfter(favorite.version);await ready()},{stable:true})
      let afterUndo=await state();assert.deepEqual(afterUndo.keys,initial.keys)
      await measured('redo-favorite',async()=>{await page.locator('[data-do=redo]').click();await versionAfter(afterUndo.version);await ready()},{stable:true})
      let afterRedo=await state();assert.deepEqual(afterRedo.keys,initial.keys)
      assert.equal(await card(one.id).locator('.star').evaluate(n=>n.classList.contains('on')),!one.favorite)
      await openLibrary()
      await page.locator('#filter [data-do=filter]').click()
      await page.locator('#popover [data-do="category:Favorites"]').click()
      assert.equal(await card(one.id).count(),one.favorite?0:1)
      if(!baseline&&!one.favorite)assert.ok(await card(one.id).evaluate(n=>window.originalCards.get(n.dataset.id)===n))
      await page.locator('#filter [data-do=filter]').click()
      await page.locator('#popover [data-do="category:All assets"]').click()
      await page.locator('[data-do=undo]').click();await versionAfter(afterRedo.version);await ready()

      const beforeRename=await state()
      await measured('rename',async()=>{
        await openLibrary();await card(one.id).click({button:'right',position:{x:8,y:8}})
        await page.locator('#popover [data-do=metadata]').click()
        const d=page.getByRole('dialog')
        await d.locator('input[name=name]').fill(one.name+' Performance test')
        await(await button('Save',d)).click()
        await versionAfter(beforeRename.version);await ready()
      },{stable:true})
      const renamed=await state();assert.deepEqual(renamed.keys,initial.keys)
      assert.ok((await card(one.id).getAttribute('title')).startsWith(one.name+' Performance test'))
      await measured('undo-rename',async()=>{await page.locator('[data-do=undo]').click();await versionAfter(renamed.version);await ready()},{stable:true})
      assert.ok((await card(one.id).getAttribute('title')).startsWith(one.name+' ·'))

      // Pixel edit targets the authored visible layer on this temporary copy,
      // verifies changed thumbnail pixels plus Undo/Redo, not just URL changes.
      const layer=one.layers.find(l=>l.visible&&!l.locked)
      await openInspector()
      await page.locator('[data-layer="'+layer.id+'"]').click()
      if(az&&await page.locator('#insBody').isVisible())await page.locator('[data-do=toggleright]').click()
      await ready()
      const beforeEdit=await state()
      const readPixels=async()=>decode(Buffer.from((await api('render.preview',{assetId:one.id})).result.data,'base64'))
      const originalPixels=await readPixels()
      let point
      for(let y=1;y<one.height-1&&!point;y++)for(let x=1;x<one.width-1;x++){
        if(originalPixels.data[(y*one.width+x)*4+3]===0){point=[x,y];break}
      }
      assert.ok(point)
      const color=archive.style.palette[0]
      await page.evaluate(async color=>{const m=await import('/app.js');await m.action('pick:'+color);await m.action('tool:pencil')},color)
      const thumb=card(one.id).locator('img')
      const oldSrc=await thumb.getAttribute('src')
      const verifyThumb=async expected=>{
        await openLibrary()
        const rgba=await thumb.evaluate(async img=>{
          if(!img.complete||!img.naturalWidth)await img.decode()
          const canvas=document.createElement('canvas')
          canvas.width=img.naturalWidth;canvas.height=img.naturalHeight
          canvas.getContext('2d').drawImage(img,0,0)
          return Array.from(canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data)
        })
        assert.deepEqual(Buffer.from(rgba),expected.data)
      }
      await measured('one-pixel-edit',async()=>{
        if(az&&await page.locator('#search').isVisible())await page.locator('[data-do=toggleleft]').click()
        const box=await page.locator('#board').boundingBox();assert.ok(box)
        await page.mouse.click(box.x+(point[0]+.5)*box.width/one.width,box.y+(point[1]+.5)*box.height/one.height)
        await versionAfter(beforeEdit.version)
        await page.waitForFunction(({id,key})=>window.performanceApp.s.p.assets.find(a=>a.id===id)?.previewKey!==key,{id:one.id,key:beforeEdit.keys[one.id]})
        await ready()
      },{stable:true})
      const edited=await state(), editedPixels=await readPixels()
      assert.deepEqual(Object.keys(initial.keys).filter(id=>edited.keys[id]!==initial.keys[id]),[one.id])
      let changedPixels=0;for(let i=0;i<editedPixels.data.length;i+=4)if(!editedPixels.data.subarray(i,i+4).equals(originalPixels.data.subarray(i,i+4)))changedPixels++
      assert.equal(changedPixels,1)
      assert.notEqual(await thumb.getAttribute('src'),oldSrc)
      await verifyThumb(editedPixels)
      await measured('undo-pixel',async()=>{await page.locator('[data-do=undo]').click();await versionAfter(edited.version);await ready()},{stable:true})
      const undone=await state();assert.deepEqual(undone.keys,initial.keys)
      assert.equal(await thumb.getAttribute('src'),oldSrc)
      await verifyThumb(originalPixels)
      await measured('redo-pixel',async()=>{await page.locator('[data-do=redo]').click();await versionAfter(undone.version);await ready()},{stable:true})
      assert.deepEqual((await state()).keys,edited.keys);await verifyThumb(editedPixels)
      const redoPixel=await state()
      await measured('undo-redone-pixel',async()=>{
        const response=page.waitForResponse(r=>r.url().endsWith('/api/call')&&r.request().postDataJSON()?.tool==='history.undo')
        await page.locator('[data-do=undo]').click()
        const result=await read(response)
        assert.ok(result.version>redoPixel.version)
        await versionAfter(redoPixel.version)
        await page.waitForFunction(({id,key})=>window.performanceApp.s.p.assets.find(a=>a.id===id)?.previewKey===key,{id:one.id,key:initial.keys[one.id]})
        await ready()
      },{stable:true})
      assert.deepEqual((await state()).keys,initial.keys)

      const target=sourceAssets.find(a=>a.name==='02-stone-cottage / door / glazed')
      assert.ok(target)
      await openLibrary()
      await measured('search',()=>page.locator('#search').fill('stone cottage glazed door'))
      assert.equal(await page.locator('#assets .asset').count(),1)
      if(!baseline)assert.ok(await card(target.id).evaluate(n=>window.originalCards.get(n.dataset.id)===n))
      await measured('list',()=>page.locator('#filter [data-do=list]').click(),{stable:true})
      assert.ok(await page.locator('#assets').evaluate(n=>n.classList.contains('list')))
      await measured('grid',()=>page.locator('#filter [data-do=thumbs]').click(),{stable:true})
      assert.ok(!await page.locator('#assets').evaluate(n=>n.classList.contains('list')))
      await page.locator('#filter [data-do=filter]').click()
      await page.locator('#popover [data-do="category:Rural modular sources"]').click()
      assert.equal(await page.locator('#assets .asset').count(),1)
      assert.equal((await state()).query,'stone cottage glazed door')
      await page.locator('#filter [data-do=filter]').click()
      await page.locator('#popover [data-do="category:All assets"]').click()
      await measured('clear-search',()=>page.locator('#search').fill(''))
      if(!baseline)assert.equal(await page.locator('#assets .asset').evaluateAll(nodes=>nodes.filter(n=>window.originalCards.get(n.dataset.id)===n).length),255)
      await measured('empty-search',()=>page.locator('#search').fill('no asset matches 9706x'))
      assert.equal(await page.locator('#assets .asset').count(),0)
      assert.equal(await page.locator('#assets small').textContent(),await translate('No assets found'))
      await measured('restore-search',()=>page.locator('#search').fill(''))
      if(!baseline)assert.equal(await page.locator('#assets .asset').evaluateAll(nodes=>nodes.filter(n=>window.originalCards.get(n.dataset.id)===n).length),255)
      // Scroll mid-library and repaint without touching focus or viewport position.
      phase='scroll-preflight'
      const focusId=ids[30]
      await card(focusId).evaluate(node=>node.focus({preventScroll:true}))
      const scrollBefore=await page.locator('#assets').evaluate(n=>{n.scrollTop=1000;return n.scrollTop})
      await settle(phase)
      const afterScroll=await measured('metadata-with-scroll',async()=>{
        const v=(await state()).version
        await page.evaluate(async id=>{const {change}=await import('/app.js');await change('asset.update',{assetId:id,patch:{favorite:true}})},one.id)
        await versionAfter(v)
      },{stable:true})
      if(!baseline){assert.equal(afterScroll.scroll,scrollBefore);assert.equal(afterScroll.focused,focusId)}
      const beforeFinalUndo=await state()
      await page.locator('[data-do=undo]').click();await versionAfter(beforeFinalUndo.version);await ready()
      const originalProjectExport=(await api('project.export_file')).result.data
      assert.equal(originalProjectExport,original,'Source project editable export changed after Undo.')

      let copy
      const switched=await measured('switch-to-imported-copy',async()=>{copy=await importProject();await openLibrary()})
      if(!baseline)assert.equal(switched.scroll,afterScroll.scroll)
      assert.notEqual(copy,projectId)
      assert.equal(await page.locator('#assets .asset').count(),255)
      assert.equal(await page.locator('#assets .asset').evaluateAll(nodes=>nodes.filter(n=>window.originalCards.get(n.dataset.id)===n).length),0)
      assert.equal(new URL(await card(one.id).locator('img').getAttribute('src'),server.url).searchParams.get('projectId'),copy)
      assert.equal(await page.locator('#assets .asset .star svg').count(),255)
      assert.deepEqual(errors,[])
      if(!baseline)await page.screenshot({path:join(output,'library-'+width+'.png')})
      const result={baseline,width,locale:az?'az':'en',sourceHash,phases:phaseResults,warmHandlerMs:warmTimings.map(round),warmMedianMs:round(median(warmTimings)),
        changedPixels,sourceProjectExact:true,newProjectCards:true,errors}
      results.push(result)
      await writeFile(join(output,'report.json'),JSON.stringify(results,null,2))
      console.log('PASS',baseline?'BEFORE':'AFTER',width,JSON.stringify({warmMedianMs:result.warmMedianMs,changedPixels}))
    }finally{await page.close();await server.stop()}
  }
}finally{await browser.close()}
