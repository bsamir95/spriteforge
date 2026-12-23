// Real browser acceptance for explicit authored alternates. With --native
// manifest.json the same checks use the supplied authored 32px artwork.
// Manifest: {foreground,background,foregroundVariants:[2–3],backgroundVariants:[2–3]}
import assert from 'node:assert/strict'
import { readFile,writeFile,mkdir } from 'node:fs/promises'
import { resolve,join,dirname } from 'node:path'
import { chromium } from 'playwright'
import { unzipSync } from 'fflate'
import { bitmap,decode,png,region,set } from '../core/raster.js'
import { testServer } from './test-server.js'
const args=process.argv.slice(2)
const output=resolve(args[0]??'output/multibase-variants-browser')
const nativeAt=args.indexOf('--native')
await mkdir(output,{recursive:true})
const grid=['000000000000','001111111100','001111111100','001111111100','001111111100','001111111100','001111111100','000000000000','000000000000']
function fixture(color,mark,offset=0){
 const b=bitmap(32,32)
 for(let y=0;y<32;y++)for(let x=0;x<32;x++)set(b,x,y,x>3&&x<28&&y>3&&y<28&&((x+offset*3)%9===0&&(y+offset)%5<2)?mark:color)
 return png(b)
}
let front=fixture([174,123,78,255],[210,156,94,255]),back=fixture([196,162,113,255],[222,194,147,255]),
 fv=[fixture([174,123,78,255],[210,156,94,255],1),fixture([174,123,78,255],[210,156,94,255],2)],
 bv=[fixture([196,162,113,255],[222,194,147,255],1),fixture([196,162,113,255],[222,194,147,255],2)]
if(nativeAt>=0){
 const path=resolve(args[nativeAt+1]),m=JSON.parse(await readFile(path,'utf8')),read=p=>readFile(resolve(dirname(path),p))
 front=await read(m.foreground);back=await read(m.background)
 fv=await Promise.all(m.foregroundVariants.map(read));bv=await Promise.all(m.backgroundVariants.map(read))
 assert.ok(fv.length>=2&&fv.length<=3);assert.ok(bv.length>=2&&bv.length<=3)
}
const upload=(name,buffer)=>({name,mimeType:'image/png',buffer})
const version=async page=>(await(await page.request.get(server.url+'/api/version')).json()).version
const server=await testServer()
let browser
try{
 browser=await chromium.launch({executablePath:process.env.SPRITEFORGE_BROWSER_PATH||process.env.CHROMIUM||undefined})
 const page=await browser.newPage({viewport:{width:1440,height:960}})
 page.setDefaultTimeout(20000)
 const errors=[];page.on('pageerror',error=>errors.push(error.message))
 const d=page.getByRole('dialog'),button=name=>d.getByRole('button',{name,exact:true}),ready=()=>d.getByText('Preview ready.',{exact:true}).waitFor()
 const request=(tool,predicate=()=>true,p=page)=>p.waitForResponse(r=>r.url()===server.url+'/api/call'&&r.request().method()==='POST'&&r.request().postDataJSON()?.tool===tool&&predicate(r.request().postDataJSON().args))
 const read=async event=>{const r=await(await event).json();assert.ok(r.ok,r.error?.message);return r}
 async function open(p=page,az=false){
  await p.getByRole('button',{name:az?'Mühit':'Environment',exact:true}).click()
  const dia=p.getByRole('dialog')
  await dia.getByRole('button',{name:az?'Tayl dəsti yaradıcısı':'Tileset Creator',exact:true}).click()
  await dia.getByText(az?'Önizləmə hazırdır.':'Preview ready.',{exact:true}).waitFor()
 }
 const checkMetadata=(value)=>{
  assert.equal(value.tileset.authored.distribution,'neighbor')
  assert.equal(value.tileset.authored.variants.filter(v=>v.mask===null).length,bv.length)
  assert.equal(value.tileset.authored.variants.filter(v=>v.mask===255).length,fv.length)
  assert.equal(value.tileset.authored.assignments.length,47)
  assert.equal(value.validation.seams,0)
  assert.equal(value.validation.status,'Passed')
  const image=decode(Buffer.from(value.sourceAtlasData,'base64'))
  const extract=id=>region(image,(id%8)*32,Math.floor(id/8)*32,32,32)
  assert.deepEqual(extract(value.tileset.lookup[255]),decode(front))
  assert.deepEqual(extract(value.tileset.authored.backgroundTileId),decode(back))
  for(const [mask,pngs] of [[255,fv],[null,bv]]){
   const slots=value.tileset.authored.variants.filter(v=>v.mask===mask)
   const art=slots.map(v=>extract(v.tileId).data.toString('base64'))
   assert.deepEqual(new Set(art),new Set(pngs.map(b=>decode(b).data.toString('base64'))))
  }
  const cells=value.map.cells
  if(Array.isArray(cells)){
   const allIds=new Set(value.map.cells)
   const canonicalIds=new Set([value.tileset.lookup[255],value.tileset.backgroundTileId]);
   const normalized=value.tileset.tiles.filter(t=>!canonicalIds.has(t.id)&&(t.mask===255||t.mask===null));
   assert.equal(normalized.length,fv.length+bv.length);
   for(const v of normalized)assert.ok(allIds.has(v.id),'Every normalized alternate used on fixture map')
  }
 }
 await page.goto(server.url);await open()
 await d.getByText('Edit map rows (0 or 1)',{exact:true}).click()
 const rows=d.getByLabel('Map rows',{exact:true})
 await rows.fill(grid.join('\n'))
 await d.getByText('Build atlas from two PNG tiles',{exact:true}).click()
 await d.getByText('Reduce repeated textures',{exact:true}).click()
 const gen=button('Generate 47-tile atlas')
 const foreground=d.getByLabel('Foreground tile PNG',{exact:true}),background=d.getByLabel('Background tile PNG',{exact:true})
 const fvariants=d.getByLabel('Foreground alternate PNGs',{exact:true}),bvariants=d.getByLabel('Background alternate PNGs',{exact:true})
 const baseVersion=await version(page)
 await foreground.setInputFiles(upload('foreground.png',front));await background.setInputFiles(upload('background.png',back))
 await d.locator('#baseForeground-feedback[data-state=ready]').waitFor();await d.locator('#baseBackground-feedback[data-state=ready]').waitFor()
 await fvariants.setInputFiles([0,1,2,3].map(i=>upload('too-many-'+i+'.png',fv[i%2])))
 await d.getByText('Choose at most three alternate PNGs per material.',{exact:true}).waitFor()
 assert.equal(await fvariants.getAttribute('aria-invalid'),'true');assert.ok(await gen.isDisabled())
 await fvariants.setInputFiles(upload('fake.png',Buffer.from('not a png')))
 await d.getByText('fake.png is not a PNG. Choose a PNG file.',{exact:true}).waitFor()
 assert.ok(await gen.isDisabled())
 await fvariants.setInputFiles(upload('small.png',png(bitmap(16,16))))
 await d.getByText('small.png is 16 × 16 px. This tile must be 32 × 32 px.',{exact:true}).waitFor()
 assert.ok(await gen.isDisabled())
 // A well-formed 32px PNG but an incompatible authored edge. The server must
 // refuse it even if the primitive file checks allowed preview.
 const mismatched=decode(fv[0]);const pixel=Buffer.from(mismatched.data.subarray(0,4));pixel[0]^=0xff
 set(mismatched,0,0,pixel)
 await fvariants.setInputFiles(upload('different-edge.png',png(mismatched)))
 await d.locator('#foregroundVariantPngs-feedback[data-state=ready]').waitFor()
 const failure=request('tileset.preview',a=>Boolean(a.baseTiles))
 await gen.click();const refused=await(await failure).json();assert.equal(refused.ok,false)
 await d.locator('#base-tile-remedy').filter({hasText:/edge/i}).waitFor()
 assert.equal(await version(page),baseVersion)
 await fvariants.setInputFiles(fv.map((b,i)=>upload('foreground-'+i+'.png',b)))
 await bvariants.setInputFiles(bv.map((b,i)=>upload('background-'+i+'.png',b)))
 await d.locator('#foregroundVariantPngs-feedback[data-state=ready]').waitFor();await d.locator('#backgroundVariantPngs-feedback[data-state=ready]').waitFor()
 assert.equal(await fvariants.getAttribute('aria-invalid'),null)
 await d.locator('#base-variants-panel').scrollIntoViewIfNeeded()
 await page.screenshot({path:join(output,'variant-inputs.png')})
 let generated=request('tileset.preview',a=>Boolean(a.baseTiles))
 await gen.click()
 const event=await generated,args=event.request().postDataJSON().args
 assert.equal(args.baseTiles.foregroundVariantPngs.length,fv.length);assert.equal(args.baseTiles.backgroundVariantPngs.length,bv.length)
 const first=await read(event);await ready();assert.equal(await version(page),baseVersion)
 checkMetadata(first.result)
 const bgslot=first.result.tileset.authored.variants.find(v=>v.mask===null).tileId
 const slot=d.locator('[data-authored-cell="'+bgslot+'"]')
 await slot.click();assert.match(await slot.getAttribute('aria-label'),/Alternate for Background/)
 assert.ok(await button('Assign selected cell').isDisabled())
 // Re-preview through authored source rather than base PNGs, preserving the
 // exact source, explicit null background mask and distribution contract.
 let preview=request('tileset.preview',a=>Boolean(a.authored))
 await button('Preview terrain').click();const re=await read(preview);await ready()
 assert.deepEqual(re.result,first.result);assert.equal(await version(page),baseVersion)
 // Paint a real editor cell, preview the modified grid and keep the authored
 // source atlas. Existing tile choices outside the edit are not altered.
 const cell=d.locator('[data-terrain-cell="5,3"]')
 const oldBit=await cell.getAttribute('data-bit');await cell.click()
 assert.notEqual(await cell.getAttribute('data-bit'),oldBit)
 preview=request('tileset.preview',a=>Boolean(a.authored))
 await button('Preview terrain').click();const painted=await read(preview);await ready()
 checkMetadata(painted.result)
 assert.notEqual(painted.result.data,first.result.data)
 assert.equal(painted.result.sourceAtlasData,first.result.sourceAtlasData)
 assert.equal(await version(page),baseVersion)
 const capture=page.waitForEvent('download')
 await button('Download tileset ZIP').click()
 const file=await capture
 const zip=await readFile(await file.path()),z=unzipSync(zip)
 const contract=JSON.parse(Buffer.from(z['tileset.json']))
 assert.deepEqual(contract.authored,painted.result.tileset.authored)
 assert.deepEqual(JSON.parse(Buffer.from(z['map.json'])),painted.result.map)
 assert.deepEqual(Buffer.from(z['source-atlas.png']),Buffer.from(painted.result.sourceAtlasData,'base64'))
 assert.equal(await version(page),baseVersion)
 await writeFile(join(output,'authored-multibase-proof.zip'),zip)
 const saving=request('tileset.save')
 await button('Save editable tileset').click();const saved=await read(saving)
 await d.getByText('Editable tileset saved to Asset Library.',{exact:true}).waitFor()
 assert.equal(saved.version,baseVersion+1)
 await button('Close').click();await open()
 const reopen=request('tileset.preview',a=>a.assetId===saved.result.assetId)
 await button('Use selected tilemap layout').click()
 const loaded=await read(reopen);await ready()
 assert.deepEqual(loaded.result.map,painted.result.map)
 assert.deepEqual(loaded.result.tileset.authored,contract.authored)
 assert.equal(loaded.result.data,painted.result.data)
 assert.equal(loaded.result.sourceAtlasData,painted.result.sourceAtlasData)
 await d.locator('#terrain-preview').scrollIntoViewIfNeeded()
 await page.screenshot({path:join(output,'reopened-authored-map.png')})
 await d.getByText('Import tileset ZIP',{exact:true}).click()
 const importing=request('tileset.import')
 await d.getByLabel('Open tileset ZIP',{exact:true}).setInputFiles({name:'authored-multibase.zip',mimeType:'application/zip',buffer:zip})
 const imported=await read(importing)
 await d.getByText('Tileset imported as editable assets.',{exact:true}).waitFor()
 assert.notEqual(imported.result.assetId,saved.result.assetId)
 assert.equal(imported.version,saved.version+1)
 const restored=await (await page.request.post(server.url+'/api/call',{data:{tool:'tileset.preview',args:{assetId:imported.result.assetId}}})).json()
 assert.ok(restored.ok,restored.error?.message)
 assert.deepEqual(restored.result.map,painted.result.map)
 assert.deepEqual(restored.result.tileset.authored,contract.authored)
 assert.equal(restored.result.sourceAtlasData,painted.result.sourceAtlasData)
 assert.equal(restored.result.data,painted.result.data)
 assert.equal(await version(page),imported.version)
 assert.deepEqual(errors,[])
 // Narrow screen: validate the real translated controls and the imported
 // source metadata, not a claim of arbitrary mobile terrain editing.
 const az=await browser.newPage({viewport:{width:390,height:844},hasTouch:true})
 const azErrors=[];az.on('pageerror',e=>azErrors.push(e.message))
 await az.addInitScript(()=>localStorage.setItem('spriteforge.preferences',JSON.stringify({language:'az'})))
 await az.goto(server.url);await open(az,true)
 const ad=az.getByRole('dialog')
 await ad.getByText('İki PNG tayldan atlas yarat',{exact:true}).click()
 await ad.getByText('Tekstura təkrarını azalt',{exact:true}).click()
 await ad.getByLabel('Ön zəminin alternativ PNG-ləri',{exact:true}).setInputFiles(fv.map((b,i)=>upload('foreground-'+i+'.png',b)))
 await ad.locator('#foregroundVariantPngs-feedback[data-state=ready]').waitFor()
 assert.ok(await az.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 await ad.locator('#base-variants-panel').scrollIntoViewIfNeeded()
 await az.screenshot({path:join(output,'variant-inputs-390.png')})
 assert.deepEqual(azErrors,[])
 const report={nativeFixture:nativeAt>=0,distribution:contract.authored.distribution,variants:contract.authored.variants,invalidCount:4,readOnlyPreview:true,paintPreservedContract:true,zipImportExact:true,desktop:1440,mobileControls:390,assetVersion:imported.version}
 await writeFile(join(output,'report.json'),JSON.stringify(report,null,2)+'\n')
 console.log(JSON.stringify(report))
}finally{await browser?.close();await server.stop()}
