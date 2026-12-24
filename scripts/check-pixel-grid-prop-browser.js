import {showReferenceStudioAll} from './reference-studio-navigation.js'
import assert from 'node:assert/strict'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {chromium} from 'playwright'
import {bitmap,blit,bounds,decode,png,region,resize} from '../core/raster.js'
import {testServer} from './test-server.js'
const out=resolve(process.argv[2]??'output/pixel-grid-prop-browser');await mkdir(out,{recursive:true})
const source=decode(await readFile('sample/asset-production-pro/pilot18-cart/cart-final.png'))
const scaled=bitmap(source.w*4+3,source.h*4+5);blit(scaled,resize(source,source.w*4,source.h*4),1,2)
const box=bounds(source),native=region(source,box.x,box.y,box.w,box.h)
const original=png(scaled);await writeFile(join(out,'cart-upscale-input.png'),original);await writeFile(join(out,'cart-native-source.png'),png(native))
const server=await testServer(),browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--no-sandbox']})
try{
 const page=await browser.newPage({viewport:{width:1440,height:1000}})
 const errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(15000)
 await page.goto(server.url);await page.waitForFunction(()=>import('/app.js').then(a=>!!a.s.p))
 await page.locator('#reference-studio-entry').click();await showReferenceStudioAll(page)
 await page.getByRole('dialog',{name:'Reference Studio',exact:true}).getByRole('button',{name:'Recover native pixel grid',exact:true}).click()
 const d=page.getByRole('dialog',{name:'Recover native pixel grid',exact:true})
 await d.getByLabel('Reference PNG or JPEG file').setInputFiles({name:'Native cart exact 4x.png',mimeType:'image/png',buffer:original})
 const pending=tool=>page.waitForResponse(r=>r.url().endsWith('/api/call')&&r.request().postDataJSON()?.tool===tool)
 const done=async p=>{const r=await(await p).json();assert.ok(r.ok,r.error?.message);return r}
 const before=await page.evaluate(async()=>(await import('/app.js')).api('workspace.inspect'))
 const req=pending('pixel_refinement.grid_inspect');await d.getByRole('button',{name:'Inspect pixel grid',exact:true}).click();const inspected=await done(req)
 const i=inspected.result.candidates.findIndex(c=>c.scale===4);assert.ok(i>=0)
 await d.getByRole('radio').nth(i).check()
 const pre=pending('pixel_refinement.grid_preview');await d.getByRole('button',{name:'Preview selected grid',exact:true}).click();const reviewed=await done(pre)
 assert.equal(reviewed.version,before.version);assert.deepEqual(decode(Buffer.from(reviewed.result.data,'base64')),native)
 await d.getByLabel('Pixel comparison zoom',{exact:true}).selectOption('1');await d.getByLabel('Native preview zoom',{exact:true}).selectOption('4')
 await d.getByAltText('Recovered native pixel sprite',{exact:true}).waitFor()
 await d.locator('.refinement-pictures').scrollIntoViewIfNeeded()
 const a=await d.getByAltText('Original pixel image',{exact:true}).boundingBox(),b=await d.getByAltText('Recovered native pixel sprite',{exact:true}).boundingBox()
 assert.equal(a.width,scaled.w);assert.equal(b.width,native.w*4)
 await page.screenshot({path:join(out,'cart-grid-review.png')})
 await writeFile(join(out,'cart-recovered-native.png'),Buffer.from(reviewed.result.data,'base64'))
 const save=pending('pixel_refinement.grid_create_copy');await d.getByRole('button',{name:'Create recovered editable copy',exact:true}).click();const saved=await done(save);await d.waitFor({state:'hidden'})
 assert.equal(saved.version,before.version+1)
 const actual=await page.evaluate(async id=>(await import('/app.js')).api('render.preview',{assetId:id}),saved.result.assetId);assert.equal(actual.result.data,reviewed.result.data);assert.deepEqual(errors,[])
 await writeFile(join(out,'proof.json'),JSON.stringify({source:'Pilot18 original market handcart',input:[scaled.w,scaled.h],sourceBounds:box,output:[native.w,native.h],scale:4,sourceZoom:1,recoveredZoom:4,pixelsExact:true,reviewReadOnly:true,copyRevision:true},null,2))
 console.log('PASS: actual native authored cart exact grid, matched visual pixel size and saved copy.')
}finally{await browser.close();await server.stop()}
