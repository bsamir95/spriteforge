import assert from 'node:assert/strict'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {resolve,join} from 'node:path'
import {chromium} from 'playwright'
import {Engine} from '../core/index.js'
import {decode,bitmap,blit,png,set} from '../core/raster.js'
import {testServer} from './test-server.js'
import {selectedArtwork} from '../public/raster-clipboard.js'

const out=resolve(process.argv[2]??'output/cross-raster-browser')
await mkdir(out,{recursive:true})
const baseline=process.env.SPRITEFORGE_BASELINE_CWD
const e=new Engine(':memory:')
const rawArchive=await readFile('sample/release-06-winter-props/northwind-props.spriteforge')
let archive,source,target,sourceLayer,paintedLayer,original,expected,clip,initialSource
const sourceId='97297da6-2d9',sourceLayerId='05b96dff-54b',px=16,py=18
try{
 const open=e.call('project.import_file',{data:rawArchive.toString('base64')})
 assert.ok(open.ok,open.error?.message)
 const projectId=open.result.id
 const go=(tool,args={})=>{const r=e.call(tool,{projectId,...args});assert.ok(r.ok,r.error?.message);return r}
 source=e.store.load(projectId).p.assets[sourceId]
 sourceLayer=e.store.render(source,0,sourceLayerId)
 initialSource=e.store.render(source)
 const targetId=go('asset.create',{name:'Northwind · windowless workshop facade study',category:'Props',width:60,height:64}).result.assetId
 const layerId=e.store.load(projectId).p.assets[targetId].layers[0].id
 const stroke=(color,kind,points,filled=false,layer=layerId)=>go('draw.stroke',{assetId:targetId,layerId:layer,color,kind,points,filled})
 // Independent native workshop facade; not a rescaled donor or flattened art.
 stroke('#4a3d3c','rectangle',[[7,11],[52,55]],true)
 stroke('#a78364','rectangle',[[9,13],[50,50]],true)
 for(let y=17;y<=48;y+=6)stroke('#886855','line',[[10,y],[49,y]])
 stroke('#685046','rectangle',[[8,13],[11,51]],true)
 stroke('#685046','rectangle',[[48,13],[51,51]],true)
 stroke('#657278','rectangle',[[7,51],[52,55]],true)
 stroke('#48555b','line',[[7,55],[52,55]])
 stroke('#4a3d3c','polygon',[[4,12],[28,3],[55,12],[52,16],[7,16]],true)
 stroke('#d5e3e2','polygon',[[6,11],[28,4],[53,11],[50,13],[8,13]],true)
 stroke('#b1cbd0','line',[[9,14],[50,14]])
 const paintedLayerId=go('layer.create',{assetId:targetId,name:'Editable window details'}).result.layerId
 const mask=new Uint8Array(source.width*source.height)
 for(let y=56;y<=80;y++)for(let x=18;x<=41;x++)mask[y*source.width+x]=255
 clip=selectedArtwork(sourceLayer.data,mask,source.width,source.height)
 const hole=clip.bytes.findIndex((v,i)=>i%4===3&&!v)
 assert.ok(hole>=0)
 const holeIndex=(hole-3)/4,holeX=holeIndex%clip.w,holeY=Math.floor(holeIndex/clip.w)
 // Existing detail in a transparent source hole must not be touched.
 stroke('#c3a27b','pencil',[[px+holeX,py+holeY]],false,paintedLayerId)
 target=e.store.load(projectId).p.assets[targetId]
 paintedLayer=e.store.render(target,0,paintedLayerId)
 original=e.store.render(target)
 expected=bitmap(target.width,target.height);expected.data.set(paintedLayer.data)
 for(let y=0;y<clip.h;y++)for(let x=0;x<clip.w;x++){
  const at=(y*clip.w+x)*4
  if(clip.bytes[at+3])expected.data.set(clip.bytes.subarray(at,at+4),((y+py)*expected.w+x+px)*4)
 }
 target={...target,paintedLayerId}
 archive=Buffer.from(go('project.export_file').result.data,'base64')
}finally{e.store.db.close()}
const native=data=>decode(Buffer.from(data,'base64'))
const browser=await chromium.launch({executablePath:process.env.SPRITEFORGE_BROWSER_PATH||'/tmp/chromium',args:['--no-sandbox']})
const results=[]
try{
 for(const width of baseline?[1440]:[1440,390]){
  const server=await testServer(':memory:',['server.js'],{cwd:baseline||undefined}),az=width===390
  const page=await browser.newPage({viewport:{width,height:az?844:1000},hasTouch:az})
  page.setDefaultTimeout(15000)
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  const t=key=>page.evaluate(async key=>(await import('/i18n.js')).t(key),key)
  const btn=async(key,scope=page)=>scope.getByRole('button',{name:await t(key),exact:true})
  const wait=tool=>page.waitForResponse(r=>r.url().endsWith('/api/call')&&r.request().postDataJSON()?.tool===tool)
  const done=async p=>{const r=await(await p).json();assert.ok(r.ok,r.error?.message);return r}
  const ready=()=>page.waitForFunction(()=>{const c=document.querySelector('#canvas');return c?.dataset.url&&c.dataset.url===c.dataset.ready})
  const posted=[]
  page.on('request',r=>{if(r.url().endsWith('/api/call')&&r.method()==='POST')posted.push(r.postDataJSON()?.tool)})
  try{
   if(az)await page.addInitScript(()=>localStorage.setItem('spriteforge.preferences',JSON.stringify({language:'az'})))
   await page.goto(server.url);await page.waitForFunction(()=>import('/app.js').then(a=>!!a.s.p))
   await page.locator('#project').click();await (await btn('Open editable project')).click()
   const open=page.getByRole('dialog',{name:await t('Open editable project')})
   await open.getByLabel(await t('Spriteforge project file')).setInputFiles({name:'workshop-native.spriteforge',mimeType:'application/json',buffer:archive})
   const opening=wait('project.import_file');await (await btn('Open project',open)).click()
   const projectId=(await done(opening)).result.id;await open.waitFor({state:'hidden'})
   const api=async(tool,args={})=>done(page.request.post(server.url+'/api/call',{data:{tool,args:{projectId,...args}}}))
   const selectAsset=async id=>{
    const item=page.locator('[data-id="'+id+'"]')
    if(!await item.isVisible())await page.locator('[data-do=toggleleft]').click()
    await item.click();await ready()
   }
   const selectLayer=async id=>{
    const item=page.locator('[data-layer="'+id+'"]')
    if(!await item.isVisible())await page.locator('[data-do=toggleright]').click()
    await item.click()
    if(az&&await page.evaluate(()=>document.body.classList.contains('mobile-right')))await page.locator('[data-do=toggleright]').click()
    await ready()
   }
   await selectAsset(sourceId);await selectLayer(sourceLayerId)
   await page.locator('[data-do="tool:select"]').click()
   const bounds=await page.locator('#canvas').boundingBox()
   const coord=(x,y)=>[bounds.x+(x+.3)*bounds.width/source.width,bounds.y+(y+.3)*bounds.height/source.height]
   const choosing=wait('selection.create_mask')
   await page.mouse.move(...coord(18,56));await page.mouse.down();await page.mouse.move(...coord(41,80));await page.mouse.up()
   await done(choosing)
   await page.waitForFunction(()=>import('/app.js').then(a=>a.asset().hasSelection))
   const mask=native((await api('render.preview',{assetId:sourceId,selection:true})).result.data)
   assert.deepEqual(selectedArtwork(sourceLayer.data,mask.data.filter((_,i)=>i%4===3),source.width,source.height),clip)
   const before=await api('workspace.inspect'),sourceMeta=before.result.assets.find(a=>a.id===sourceId)
   await page.locator('[data-do=selectionOptions]').click()
   if(baseline){
    assert.equal(await page.locator('[data-do=copySelectedRaster]').count(),0)
    assert.equal(await page.locator('[data-do=pasteSelectedRaster]').count(),0)
    await page.screenshot({path:join(out,'baseline-no-cross-asset-clipboard.png')})
    results.push({baseline:true,selectionPresent:true,noClipboard:true})
    continue
   }
   await (await btn('Copy selected pixels')).click()
   await page.waitForFunction(()=>import('/app.js').then(a=>a.s.rasterClipboard?.pixels>0))
   assert.equal((await api('workspace.inspect')).version,before.version)
   await selectAsset(target.id);await selectLayer(target.paintedLayerId)
   await page.locator('[data-do=selectionOptions]').click();await (await btn('Paste copied pixels')).click()
   const d=page.getByRole('dialog',{name:await t('Paste copied pixels')})
   await d.locator('[name=x]').fill(String(px));await d.locator('[name=y]').fill(String(py))
   await page.screenshot({path:join(out,'paste-dialog-'+width+'.png')})
   const submitting=wait('workflow.batch');await (await btn('Paste',d)).click();await done(submitting);await d.waitFor({state:'hidden'})
   const after=await api('workspace.inspect')
   assert.equal(after.version,before.version+1)
   assert.deepEqual(after.result.assets.find(a=>a.id===sourceId),sourceMeta)
   assert.deepEqual(native((await api('render.preview',{assetId:sourceId})).result.data),initialSource)
   assert.deepEqual(native((await api('render.preview',{assetId:sourceId,selection:true})).result.data),mask)
   assert.deepEqual(native((await api('render.preview',{assetId:target.id,layerId:target.paintedLayerId})).result.data),expected)
   for(const l of target.layers.filter(l=>l.id!==target.paintedLayerId))
    assert.deepEqual(after.result.assets.find(a=>a.id===target.id).layers.find(x=>x.id===l.id),before.result.assets.find(a=>a.id===target.id).layers.find(x=>x.id===l.id))
   const final=native((await api('render.preview',{assetId:target.id})).result.data)
   const composite=bitmap(original.w,original.h);composite.data.set(original.data);blit(composite,expected)
   assert.deepEqual(final,composite)
   assert.equal(posted.filter(x=>x==='workflow.batch').length,1)
   await ready();await page.screenshot({path:join(out,'after-'+width+'.png')})
   // Repeat placement onto occupied target pixels must fail without mutation.
   await page.locator('[data-do=selectionOptions]').click();await (await btn('Paste copied pixels')).click()
   const retry=page.getByRole('dialog',{name:await t('Paste copied pixels')})
   await retry.locator('[name=x]').fill(String(px));await retry.locator('[name=y]').fill(String(py));await (await btn('Paste',retry)).click()
   await retry.locator('#err').filter({hasText:await t('Copied pixels overlap visible pixels on the target layer. Choose an empty area or a new layer.')}).waitFor()
   assert.equal((await api('workspace.inspect')).version,after.version)
   await (await btn('Cancel',retry)).click()
   const undo=wait('history.undo');await page.locator('[data-do=undo]').click();await done(undo)
   assert.deepEqual(native((await api('render.preview',{assetId:target.id})).result.data),original)
   const redo=wait('history.redo');await page.locator('[data-do=redo]').click();await done(redo)
   assert.deepEqual(native((await api('render.preview',{assetId:target.id})).result.data),final)
   // An external MCP-style edit to the profile must be honored. The
   // clipboard is a snapshot, but paste always pins current target/version.
   const sync=async version=>{for(let i=0;i<100;i++){if(await page.evaluate(async v=>(await import('/app.js')).s.version===v,version))return;await page.waitForTimeout(100)}throw Error('Project version did not synchronize: '+version)}
   const pasteDialog=async()=>{
    await page.locator('[data-do=selectionOptions]').click()
    await (await btn('Paste copied pixels')).click()
    const dlg=page.getByRole('dialog',{name:await t('Paste copied pixels')})
    await dlg.locator('[name=x]').fill('0');await dlg.locator('[name=y]').fill('41')
    return dlg
   }
   const locked=await api('style.update',{patch:{locked:true,palette:['#101010','#202020']}})
   await sync(locked.version)
   const lockDialog=await pasteDialog()
   await (await btn('Paste',lockDialog)).click()
   await lockDialog.locator('#err').filter({hasText:/./}).waitFor()
   assert.equal(await lockDialog.locator('#err').textContent(),await t('Copied colors are outside the locked project palette.'))
   assert.equal((await api('workspace.inspect')).version,locked.version)
   await (await btn('Cancel',lockDialog)).click()
   const unlocked=await api('style.update',{patch:{locked:false}})
   await sync(unlocked.version)
   const staleDialog=await pasteDialog()
   const external=await api('asset.update',{assetId:target.id,patch:{name:'Northwind · workshop facade (external rename)'}})
   const stale=wait('canvas.read_region')
   await (await btn('Paste',staleDialog)).click()
   const staleResult=await (await stale).json()
   assert.equal(staleResult.ok,false);assert.equal(staleResult.error.code,'CONFLICT')
   await staleDialog.locator('#err').filter({hasText:/./}).waitFor()
   assert.equal((await api('workspace.inspect')).version,external.version)
   await (await btn('Cancel',staleDialog)).click()
   await api('selection.create_mask',{assetId:target.id,mode:'rectangle',x:0,y:0,width:2,height:2})
   await api('protected_regions.save',{assetId:target.id,name:'Protected target area'})
   const safe=await api('selection.create_mask',{assetId:target.id,mode:'clear'})
   await sync(safe.version)
   await page.locator('[data-do=selectionOptions]').click()
   await (await btn('Paste copied pixels')).click()
   await page.locator('#toast').filter({hasText:await t('Paste requires an aligned unlocked static raster layer, without active selection or protected areas.')}).waitFor()
   assert.equal((await api('workspace.inspect')).version,safe.version)
   assert.deepEqual(native((await api('render.preview',{assetId:target.id})).result.data),final)
   assert.equal(posted.filter(x=>x==='workflow.batch').length,1)
   assert.deepEqual(errors,[])
   if(width===1440){
    const board=bitmap(initialSource.w+original.w*2+32,Math.max(initialSource.h,original.h)+16)
    for(let y=0;y<board.h;y++)for(let x=0;x<board.w;x++)set(board,x,y,[211,203,185,255])
    blit(board,initialSource,8,8);blit(board,original,initialSource.w+16,8);blit(board,final,initialSource.w+original.w+24,8)
    await writeFile(join(out,'native-transfer.png'),png(board))
   }
   results.push({width,locale:az?'az':'en',copiedPixels:clip.pixels,crop:[clip.w,clip.h],nativeAlphaRgbaExact:true,sourceSelectionExact:true,sourceUntouched:true,otherLayersExact:true,oneUndoRedo:true,overlapRejected:true,lockedPaletteRejected:true,staleVersionRejected:true,protectedTargetRejected:true,noPageErrors:true})
   console.log('PASS',width,az?'AZ':'EN',clip.pixels,'native window pixels, one atomic paste and Undo/Redo')
  }finally{await page.close();await server.stop()}
 }
 await writeFile(join(out,baseline?'baseline.json':'report.json'),JSON.stringify(results,null,2)+'\n')
}finally{await browser.close()}
