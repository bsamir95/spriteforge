// Browser acceptance for the optional selected editable archive. Real source,
// real download (not a mocked API), real import as a new project.
import assert from 'node:assert/strict'
import {readFile,mkdir,writeFile} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {createHash} from 'node:crypto'
import {chromium} from 'playwright'
import {testServer} from '../../scripts/test-server.js'
const [file,outArg,flag]=process.argv.slice(2);assert.ok(file&&outArg,'Usage: ui-selection.mjs <source.spriteforge> <out> [--preset-disclosure]')
const out=resolve(outArg);await mkdir(out,{recursive:true})
const source=await readFile(file),archive=JSON.parse(source)
const selected=Object.values(archive.project.assets).find(a=>a.sceneStage?.player?.field)??Object.values(archive.project.assets).find(a=>a.sceneStage)
assert.ok(selected,'A real saved scene is required')
const sha=b=>createHash('sha256').update(b).digest('hex')
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/tmp/chromium',args:['--no-sandbox']})
const report=[]
try{
 for(const [locale,width,height] of [['en',1440,1050],['az',390,844],['ru',390,844]]){
  const server=await testServer(),page=await browser.newPage({viewport:{width,height},hasTouch:width===390,acceptDownloads:true})
  const errors=[],downloads=[];page.on('pageerror',e=>errors.push(e.message));page.on('download',d=>downloads.push(d));page.setDefaultTimeout(60000)
  try{
   const call=async(tool,args={})=>{const r=await(await page.request.post(server.url+'/api/call',{data:{tool,args}})).json();assert.ok(r.ok,tool+': '+r.error?.message);return r}
   const projectId=(await call('project.import_file',{data:source.toString('base64')})).result.id
   const go=(tool,args={})=>call(tool,{projectId,...args})
   // Exercise actual preset omission on the isolated RU test copy only;
   // previous source file and real field scene remain byte-exact.
   const presetDisclosure=flag==='--preset-disclosure'&&locale==='ru'
   if(presetDisclosure){
    const a=(await go('asset.create',{name:'Unrelated UI brush proof',width:16,height:16,category:'Props'})).result
    const assetId=a.assetId,layerId=a.asset.layers[0].id,color=archive.project.style.palette[0]
    await go('draw.stroke',{assetId,layerId,kind:'pencil',color,points:[[4,4],[7,4]]})
    await go('scene.prop_brush_preset.save',{name:'Excluded prop disclosure QA',members:[{assetId,anchor:[8,16]}],settings:{radius:24,requestedCount:6,minSpacing:32,seed:42,maxNeighborDistance:96,allowedTerrain:['0']}})
    await go('material_brush_preset.save',{name:'Excluded material disclosure QA',sourceAssetId:assetId,sourceLayerId:layerId,sourceRect:{x:4,y:4,width:4,height:1},settings:{baseColors:[color],spacing:9,rotation:0,variation:'fixed',seed:0,margin:1}})
   }
   const before=(await go('project.export_file')),beforeBytes=Buffer.from(before.result.data,'base64'),beforeHash=sha(beforeBytes),beforeArchive=JSON.parse(beforeBytes)
   const oldScene=(await go('scene.stage.preview',{assetId:selected.id})).result
   await page.addInitScript(language=>localStorage.setItem('spriteforge.preferences',JSON.stringify({language})),locale)
   await page.goto(server.url+'/?project='+projectId+'&asset='+selected.id)
   await page.locator('#project').waitFor();await page.waitForFunction(async([pid,id])=>{const a=await import('/app.js');return a.s.projectId===pid&&a.s.id===id&&a.asset()?.id===id},[projectId,selected.id])
   const t=k=>page.evaluate(async k=>(await import('/i18n.js')).t(k),k)
   const d=page.getByRole('dialog'),button=async(k,scope=d)=>scope.getByRole('button',{name:await t(k),exact:true})
   const pending=tool=>page.waitForResponse(r=>r.url().endsWith('/api/call')&&r.request().postDataJSON()?.tool===tool)
   const done=async p=>{const res=await p,j=await res.json();assert.ok(j.ok,j.error?.message);return {j,args:res.request().postDataJSON().args}}
   await page.locator('#project').click()
   const fullMenu=await button('Save editable project',page),selectedMenu=await button('Export selected asset and dependencies',page)
   assert.ok(await fullMenu.isVisible(),'legacy full project save remains visible')
   const menuBox=await selectedMenu.boundingBox();assert.ok(menuBox&&menuBox.x>=0&&menuBox.x+menuBox.width<=width+1,'new menu item not clipped')
   await selectedMenu.click()
   await d.getByRole('heading',{name:await t('Export selected asset and dependencies')}).waitFor()
   assert.ok(await d.locator('#selected-export-target').textContent().then(x=>x.includes(selected.name)))
   assert.ok(await d.getByText(await t('The file opens as a new project. Your existing projects are preserved.'),{exact:true}).isVisible())
   assert.equal(await d.locator('#selected-export-summary').isVisible(),false)
   const request=pending('project.export_file')
   await(await button('Prepare archive')).click()
   const {j,args}=await done(request),m=j.result.selection
   assert.equal(args.projectId,projectId);assert.deepEqual(args.assetIds,[selected.id]);assert.ok(Number.isInteger(args.expectedVersion))
   assert.equal(m.selectedCount,1);assert.ok(m.retainedCount>=1);assert.equal(m.omittedCount,Object.keys(beforeArchive.project.assets).length-m.retainedCount)
   assert.equal(downloads.length,0,'preparation must not download')
   const prepared=Buffer.from(j.result.data,'base64'),subset=JSON.parse(prepared)
   assert.ok(subset.project.assets[selected.id]);assert.deepEqual(Object.keys(subset.project.assets).sort(),[...m.retainedAssetIds].sort())
   assert.equal(prepared.length,m.portableBytes);assert.equal(Object.values(subset.blobs).reduce((sum,b)=>sum+Buffer.from(b,'base64').length,0),m.rawBytes)
   await d.locator('#selected-export-summary').waitFor({state:'visible'})
   for(const key of ['selectedCount','retainedCount','omittedCount','rawBytes','portableBytes']){
    const expected=await page.evaluate(async ({key,value})=>new Intl.NumberFormat((await import('/i18n.js')).localeTag()).format(value)+(key.endsWith('Bytes')?' B':''),{key,value:m[key]})
    assert.equal(await d.locator('[data-selected-export-stat="'+key+'"]').textContent(),expected)
   }
   const omittedPropPresets=(beforeArchive.project.propBrushPresets?.length??0)-(subset.project.propBrushPresets?.length??0)
   const omittedMaterialPresets=(beforeArchive.project.materialBrushPresets?.length??0)-(subset.project.materialBrushPresets?.length??0)
   assert.equal(m.omittedPropBrushPresetCount??0,omittedPropPresets)
   assert.equal(m.omittedMaterialBrushPresetCount??0,omittedMaterialPresets)
   if(presetDisclosure)assert.ok(omittedPropPresets>=1&&omittedMaterialPresets>=1)
   for(const [key,count] of [['omittedPropBrushPresetCount',omittedPropPresets],['omittedMaterialBrushPresetCount',omittedMaterialPresets]]){
    const label=d.locator('[data-selected-export-optional="'+key+'"]'),value=d.locator('[data-selected-export-stat="'+key+'"]')
    assert.equal(await label.isVisible(),count>0);assert.equal(await value.isVisible(),count>0)
    if(count>0)assert.equal(await value.textContent(),await page.evaluate(async n=>new Intl.NumberFormat((await import('/i18n.js')).localeTag()).format(n),count))
   }
   assert.equal(await d.locator('#selected-export-preset-notice').isVisible(),omittedPropPresets+omittedMaterialPresets>0)
   if(omittedPropPresets+omittedMaterialPresets>0)await d.locator('#selected-export-preset-notice').scrollIntoViewIfNeeded()
   const apply=await button('Download selected archive'),cancel=await button('Cancel')
   const [a,c]=await Promise.all([apply.boundingBox(),cancel.boundingBox()])
   assert.ok(a&&c&&a.height>=44&&c.height>=44&&a.x>=0&&a.x+a.width<=width+1&&a.y>=0&&a.y+a.height<=height+1&&c.y>=0&&c.y+c.height<=height+1,'download control needs usable touch target')
   assert.ok(a.x+a.width<=c.x||c.x+c.width<=a.x||a.y+a.height<=c.y||c.y+c.height<=a.y,'controls overlap')
   assert.ok(await d.evaluate(n=>n.scrollWidth<=n.clientWidth+1),'dialog horizontal overflow')
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'viewport horizontal overflow')
   await page.screenshot({path:join(out,'selection-'+locale+'-'+width+'.png')})
   const downloading=page.waitForEvent('download');await apply.click();const download=await downloading
   const downloaded=await readFile(await download.path())
   assert.equal(download.suggestedFilename(),j.result.fileName);assert.match(download.suggestedFilename(),/-selection\.spriteforge$/)
   assert.deepEqual(downloaded,prepared)
   await d.waitFor({state:'hidden'})
   const afterPrepare=await go('project.export_file')
   assert.equal(sha(Buffer.from(afterPrepare.result.data,'base64')),beforeHash,'source archive altered by selected export')
   assert.equal(afterPrepare.version,before.version)
   // Reimport through the actual existing Open editable project UI.
   await page.locator('#project').click();await(await button('Open editable project',page)).click()
   const importResponse=pending('project.import_file')
   await d.locator('input[name=projectFile]').setInputFiles({name:download.suggestedFilename(),mimeType:'application/json',buffer:downloaded})
   await(await button('Open project')).click()
   const imported=(await done(importResponse)).j.result.id
   assert.notEqual(imported,projectId)
   await page.waitForFunction(async id=>(await import('/app.js')).s.projectId===id,imported)
   const reopened=await call('project.export_file',{projectId:imported});const reopenedProject=JSON.parse(Buffer.from(reopened.result.data,'base64'))
   assert.deepEqual(Object.keys(reopenedProject.project.assets).sort(),Object.keys(subset.project.assets).sort())
   const newScene=(await call('scene.stage.preview',{projectId:imported,assetId:selected.id})).result
   assert.equal(newScene.data,oldScene.data,'selected scene preview differs after reimport')
   const after=await go('project.export_file')
   assert.equal(sha(Buffer.from(after.result.data,'base64')),beforeHash,'source archive altered by import')
   assert.equal(after.version,before.version);assert.deepEqual(errors,[])
   report.push({locale,width,sourceFileSha256:sha(source),sourceProjectVersion:before.version,selectedAssetId:selected.id,retained:m.retainedCount,omitted:m.omittedCount,rawBytes:m.rawBytes,portableBytes:m.portableBytes,exportSha256:sha(prepared),omittedPropPresets,omittedMaterialPresets,presetDisclosure,sourceUnchanged:true,downloadExact:true,reimportNewProject:true,scenePreviewExact:true,buttonsAtLeast44px:true,buttonsNoOverlap:true,menuNotClipped:true,horizontalOverflow:false,noPageErrors:true})
   await writeFile(join(out,'ui-selection-proof.json'),JSON.stringify(report,null,2)+'\n')
   console.log(locale,'selected archive UI PASS',m.retainedCount,m.omittedCount,m.portableBytes)
  }finally{await page.close();await server.stop()}
 }
 assert.deepEqual(await readFile(file),source,'source file changed during test')
 await writeFile(join(out,'ui-selection-proof.json'),JSON.stringify(report,null,2)+'\n')
}finally{await browser.close()}
