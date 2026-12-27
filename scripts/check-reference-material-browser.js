import {showReferenceStudioAll} from './reference-studio-navigation.js'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {chromium} from 'playwright'
import {PNG} from 'pngjs'
import {testServer} from './test-server.js'
const out=process.argv[2]
if(out)await mkdir(out,{recursive:true})
const colors={
 wood:[[136,85,50,255],[155,99,59,255],[178,119,73,255]],
 glass:[[53,114,151,255],[65,137,174,255],[86,159,190,255]],
 metal:[[90,96,105,255],[111,119,130,255],[138,145,157,255]]
}
const set=(a,x,y,value)=>a.data.set(value,(y*a.width+x)*4)
function patch(a,x,y,material,variant,jitter=0){
 for(let v=0;v<6;v++)for(let u=0;u<6;u++){
  const tone=material==='wood'?(Math.floor(v/2)+variant)%3:material==='glass'?Math.min(2,Math.floor(u/2)):((u+v+variant)%6<2?0:(u+v+variant)%6<4?1:2)
  set(a,x+u,y+v,colors[material][tone].map((n,i)=>i===3?n:n+jitter))
 }
}
const browser=await chromium.launch({executablePath:process.env.SPRITEFORGE_CHROMIUM||undefined})
try{
 for(const width of [1280,390]){
  const server=await testServer(),page=await browser.newPage({viewport:{width,height:900},hasTouch:width===390})
  page.setDefaultTimeout(15000)
  const errors=[];page.on('pageerror',e=>errors.push(e.message))
  page.on('response',r=>{if(r.status()>=400&&new URL(r.url()).pathname.endsWith('.js'))errors.push(r.url())})
  const b=(target,name)=>target.getByRole('button',{name,exact:true})
  const wait=tool=>page.waitForResponse(r=>r.request().method()==='POST'&&r.request().postDataJSON()?.tool===tool)
  try{
   await page.goto(server.url);await b(page,'Start here').click();await b(page,'Start a blank project').click()
   const project=page.getByRole('dialog',{name:'New project'})
   await project.locator('[name=name]').fill('Material layers '+width)
   const creating=wait('project.create');await b(project,'Create').click()
   const created=await(await creating).json();assert.ok(created.ok,created.error?.message)
   await project.waitFor({state:'hidden'})
   const projectId=created.result.id
   const call=async(tool,args={})=>{
    const r=await(await page.request.post(server.url+'/api/call',{data:{tool,args:{projectId,...args}}})).json()
    assert.ok(r.ok,r.error?.message);return r
   }
   const a=new PNG({width:64,height:48})
   for(let i=0;i<24;i++)patch(a,2+i%8*8,2+Math.floor(i/8)*10,Object.keys(colors)[i%3],i%2)
   set(a,60,45,[240,60,141,255]);set(a,61,45,[240,60,141,255])
   const importing=wait('image.import')
   await page.locator('#import').setInputFiles({name:'Material test source.png',mimeType:'image/png',buffer:PNG.sync.write(a)})
   const imported=await(await importing).json();assert.ok(imported.ok,imported.error?.message)
   const {assetId}=imported.result
   const open=async()=>{
    const entry=page.locator('#reference-studio-entry')
    if(!await entry.isVisible())await page.locator('[data-do=toggleleft]').click()
    await entry.click();await showReferenceStudioAll(page)
    const loading=wait('reference_material.eligibility')
    await b(page.getByRole('dialog',{name:'Reference Studio'}),'Suggest material layers').click()
    const eligible=await(await loading).json();assert.ok(eligible.ok,eligible.error?.message)
    return {panel:page.getByRole('dialog',{name:'Suggest material layers'}),eligible}
   }
   const chooseAsset=async name=>{
    const item=page.locator('#assets').getByText(name,{exact:true})
    if(!await item.isVisible())await page.locator('[data-do=toggleleft]').click()
    await item.click()
   }
   let {panel,eligible}=await open()
   assert.equal(eligible.result.eligibleMaterials.length,0)
   await panel.getByRole('status').filter({hasText:'At least two different materials'}).waitFor()
   assert.ok(await b(panel,'Preview suggested material layers').isDisabled())
   assert.ok(await b(panel,'Review or add material examples').isEnabled())
   // Reviewed exact source swatches work without learned examples and
   // preserve the original; old appearance workflow remains default.
   await panel.getByLabel('Material suggestion method').selectOption('reviewed-swatches')
   await panel.getByLabel('Reviewed source colors (one material per line)').fill(Object.entries(colors).map(([m,cs])=>m+' '+cs.map(c=>'#'+Buffer.from(c.slice(0,3)).toString('hex')).join(' ')).join('\n'))
   await panel.getByLabel('Use these reviewed source colors.').check()
   const previewExact=wait('reference_material.preview');await b(panel,'Preview suggested material layers').click()
   const exact=await(await previewExact).json();assert.ok(exact.ok,exact.error?.message);assert.equal(exact.result.counts.classifiedPixels,864);assert.equal(exact.result.counts.residualPixels,2)
   await panel.getByRole('img',{name:/Selected material layer preview/}).waitFor()
   assert.ok(await b(panel,'Save reviewed material copy').isDisabled())
   if(out)await panel.screenshot({path:out+'/swatches-'+width+'.png'})
   await panel.getByLabel('I reviewed these material suggestions and want one editable copy.').check()
   const saveExact=wait('reference_material.apply');await b(panel,'Save reviewed material copy').click()
   const exactSaved=await(await saveExact).json();assert.ok(exactSaved.ok,exactSaved.error?.message)
   assert.equal((await call('render.preview',{assetId:exactSaved.result.assetId})).result.data,(await call('render.preview',{assetId})).result.data)
   await call('history.undo')
   for(const material of Object.keys(colors))for(let variant=0;variant<2;variant++){
    const sample=new PNG({width:18,height:16});patch(sample,3+variant,4,material,variant,variant?3:-3)
    set(sample,15,13,[210,40+variant*25,140,255])
    const r=await call('image.import',{name:material+' source '+variant,png:PNG.sync.write(sample).toString('base64')})
    const asset=r.result.asset
    const selection=await call('selection.create_mask',{assetId:asset.id,mode:'rectangle',x:3+variant,y:4,width:6,height:6})
    if(material==='wood'&&variant===0){
     await page.reload();await chooseAsset(asset.name)
     const opened=await open()
     await b(opened.panel,'Review or add material examples').click()
     const teach=page.getByRole('dialog',{name:'Material examples'})
     await teach.waitFor()
     assert.equal(await teach.getByLabel('Material example method').inputValue(),'appearance-v2')
     await teach.getByLabel('Reviewed material').selectOption(material)
     const savingSample=wait('material_samples.add')
     await b(teach,'Save reviewed example').click()
     const sampleSaved=await(await savingSample).json();assert.ok(sampleSaved.ok,sampleSaved.error?.message)
     assert.equal(sampleSaved.result.example.appearanceVersion,2)
     await b(teach,'Close').click()
    }else await call('material_samples.add',{assetId:asset.id,layerId:asset.layers[0].id,material,descriptor:'appearance-v2',confirmed:true,expectedVersion:selection.version})
   }
   const before=await call('render.preview',{assetId})
   await page.reload()
   const sourceAsset=(await call('workspace.inspect')).result.assets.find(v=>v.id===assetId)
   await chooseAsset(sourceAsset.name)
   ;({panel,eligible}=await open())
   assert.equal(eligible.result.eligibleMaterials.length,3)
   await panel.getByText(/3 eligible materials/).waitFor()
   const opt=panel.getByLabel('Use reviewed independent material examples.')
   const preview=b(panel,'Preview suggested material layers')
   assert.ok(await preview.isDisabled())
   await opt.check()
   const reviewing=wait('reference_material.preview');await preview.click()
   const reviewed=await(await reviewing).json();assert.ok(reviewed.ok,reviewed.error?.message)
   assert.equal(reviewed.result.status,'ready',JSON.stringify(reviewed.result.counts))
   assert.equal(reviewed.result.groups.length,3)
   await panel.getByRole('img',{name:/Selected material layer preview/}).waitFor()
   const apply=b(panel,'Save reviewed material copy')
   await apply.waitFor();assert.ok(await apply.isDisabled())
   assert.ok(await panel.evaluate(n=>n.scrollWidth<=n.clientWidth+1))
   await panel.getByLabel('Inspect preview layer').selectOption('2')
   if(out)await panel.screenshot({path:out+'/material-'+width+'.png'})
   await panel.getByLabel('I reviewed these material suggestions and want one editable copy.').check()
   assert.ok(await apply.isEnabled())
   const method=panel.getByLabel('Material suggestion method')
   assert.equal(await method.inputValue(),'appearance-v2')
   await method.selectOption('local-prototypes')
   assert.equal(await apply.isVisible(),false)
   assert.equal(await opt.isChecked(),false);assert.ok(await preview.isDisabled())
   await panel.getByText(/eligible local prototypes/).waitFor()
   assert.ok(eligible.result.prototypeEligibility.eligibleMaterials.length>=2,'Synthetic control must have eligible local prototypes')
   {
    await opt.check()
    const local=wait('reference_material.preview');await preview.click()
    const observed=await local,proposal=await observed.json();assert.ok(proposal.ok,proposal.error?.message)
    assert.equal(observed.request().postDataJSON().args.method,'local-prototypes')
    assert.equal(proposal.result.method,'local-prototypes')
    await panel.getByRole('img',{name:/Selected material layer preview/}).waitFor()
    assert.ok(await apply.isDisabled())
   }
   await method.selectOption('appearance-v2')
   assert.equal(await apply.isVisible(),false)
   assert.equal(await opt.isChecked(),false);assert.ok(await preview.isDisabled())
   await opt.check()
   const returning=wait('reference_material.preview');await preview.click()
   const returned=await returning;assert.equal(returned.request().postDataJSON().args.method,'appearance-v2')
   assert.ok((await returned.json()).ok)
   await apply.waitFor();assert.ok(await apply.isDisabled())
   await panel.getByRole('button',{name:'Exclude this material'}).last().click()
   assert.equal(await apply.isVisible(),false)
   const narrow=wait('reference_material.preview');await preview.click()
   const narrowed=await(await narrow).json();assert.ok(narrowed.ok,narrowed.error?.message)
   assert.equal(narrowed.result.groups.length,2);assert.ok(narrowed.result.counts.excludedMaterialsPixels>0)
   await apply.waitFor();assert.ok(await apply.isDisabled())
   assert.equal((await call('workspace.inspect')).version,before.version)
   await panel.getByLabel('I reviewed these material suggestions and want one editable copy.').check()
   const saving=wait('reference_material.apply');await apply.click()
   const saved=await(await saving).json();assert.ok(saved.ok,saved.error?.message)
   assert.equal(saved.version,before.version+1);assert.notEqual(saved.result.assetId,assetId)
   await panel.waitFor({state:'hidden'})
   assert.equal((await call('render.preview',{assetId})).result.data,before.result.data)
   assert.equal((await call('render.preview',{assetId:saved.result.assetId})).result.data,before.result.data)
   await call('history.undo');assert.deepEqual((await call('workspace.inspect')).result.assets.some(v=>v.id===saved.result.assetId),false)
   assert.deepEqual(errors,[])
   console.log('Material suggestion browser acceptance PASS',width)
  }finally{await page.close();await server.stop()}
 }
}finally{await browser.close()}
