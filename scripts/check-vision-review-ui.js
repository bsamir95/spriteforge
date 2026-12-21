import assert from 'node:assert/strict'
import {mkdirSync,mkdtempSync,readFileSync,rmSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {chromium} from 'playwright'
import {testServer} from './test-server.js'

const input=process.argv[2], out=resolve(process.argv[3]??'output/vision-ui')
assert.ok(input,'Supply the editable potion shelf .spriteforge project')
mkdirSync(out,{recursive:true})
const temp=mkdtempSync(join(out,'runtime-'))
const server=await testServer(join(temp,'browser.sqlite'))
let browser
try{
  browser=await chromium.launch({executablePath:process.env.SPRITEFORGE_CHROMIUM||undefined})
  const page=await browser.newPage({viewport:{width:1280,height:940},acceptDownloads:true})
  page.setDefaultTimeout(15000)
  const failures=[]
  page.on('pageerror',e=>failures.push(e.message))
  const url=server.url+'/api/call'
  const response=tool=>page.waitForResponse(r=>r.url()===url&&r.request().postDataJSON()?.tool===tool)
  const btn=(name,root=page)=>root.getByRole('button',{name,exact:true})
  await page.goto(server.url)
  await page.locator('#first-use').getByRole('button',{name:'Start here',exact:true}).click()
  const importModal=page.getByRole('dialog')
  await btn('Open editable project',importModal).click()
  await importModal.getByLabel('Spriteforge project file').setInputFiles(input)
  const opening=response('project.import_file')
  await btn('Open project',importModal).click()
  const opened=await (await opening).json()
  assert.ok(opened.ok,opened.error?.message)
  await importModal.waitFor({state:'hidden'})
  const projectId=opened.result.id
  const api=async(tool,args={})=>{
    const r=await (await page.request.post(url,{data:{tool,args:{projectId,...args}}})).json()
    assert.ok(r.ok,r.error?.message)
    return r
  }
  const {assets}=(await api('workspace.inspect')).result
  const a=assets.find(asset=>asset.name.startsWith('00 Original'))
  assert.ok(a)
  const before=(await api('render.preview',{assetId:a.id})).result.data
  await page.locator('#assets').getByText(a.name,{exact:true}).click()
  await btn('Layer actions').click()
  await btn('Suggest material areas').click()
  const modal=page.getByRole('dialog',{name:'Suggest material areas'})
  const initialVersion=(await api('workspace.inspect')).version
  await modal.getByText('Optional vision review',{exact:true}).click()
  const creating=response('material_regions.analysis_packet')
  await btn('Create vision packet',modal).click()
  const packet=await (await creating).json()
  assert.ok(packet.ok,packet.error?.message)
  await modal.getByRole('img',{name:'Numbered vision packet'}).waitFor()
  assert.equal(await modal.getByRole('img',{name:'Numbered vision packet'}).getAttribute('src'),'data:image/png;base64,'+packet.result.data)
  assert.ok((await modal.getByLabel('Instructions to give a vision model').inputValue()).includes(packet.result.fingerprint))
  const waiting=page.waitForEvent('download')
  await modal.getByRole('link',{name:'Download packet PNG'}).click()
  const download=await waiting
  assert.equal(download.suggestedFilename(),'reference-analysis-packet.png')
  assert.deepEqual(readFileSync(await download.path()),Buffer.from(packet.result.data,'base64'))
  const paste=modal.getByLabel('Paste model response (JSON)'), review=btn('Review model suggestions',modal)
  const overlay=modal.getByRole('img',{name:'Model suggestions overlay'})
  await paste.fill('not JSON')
  await review.click()
  await modal.getByText('Paste a valid JSON response from the model',{exact:true}).waitFor()
  await paste.fill(JSON.stringify({fingerprint:'0'.repeat(64),labels:[]}))
  await review.click()
  await modal.getByText('This response is for a different vision packet',{exact:true}).waitFor()
  const answer={fingerprint:packet.result.fingerprint,labels:[
    {number:1,material:'wood',component:'wooden frame'},
    {number:2,material:'glass',component:'<b>plain text</b>'},
  ]}
  await paste.fill(JSON.stringify(answer))
  const reviewing=response('material_regions.review_labels')
  await review.click()
  const reviewed=await(await reviewing).json()
  assert.ok(reviewed.ok,reviewed.error?.message)
  await overlay.waitFor()
  assert.equal(await overlay.getAttribute('src'),'data:image/png;base64,'+reviewed.result.data)
  await modal.getByText(/\(\d+ px\) · <b>plain text<\/b>$/).waitFor()
  assert.equal(await modal.locator('li b').count(),0)
  assert.equal(await modal.getByRole('listitem').count(),packet.result.regions.length)
  assert.equal(await btn('Use as canvas selection',modal).isEnabled(),false)
  assert.equal((await api('workspace.inspect')).version,initialVersion)
  assert.equal((await api('render.preview',{assetId:a.id})).result.data,before)
  if(process.argv[4]){
    const labels=JSON.parse(readFileSync(process.argv[4],'utf8'))
    await paste.fill(JSON.stringify({...answer,labels}))
    const artReview=response('material_regions.review_labels')
    await review.click()
    assert.ok((await(await artReview).json()).ok)
    await modal.getByRole('region',{name:'Suggestions to check'}).screenshot({path:join(out,'SpriteForge-Vision-Review-UI.png')})
  }
  await api('image.import',{name:'Independent temporary edit',png:before})
  await paste.fill(JSON.stringify(answer,null,2))
  assert.equal(await overlay.count(),0)
  const waitingStale=response('material_regions.review_labels')
  await review.click()
  const stale=await(await waitingStale).json()
  assert.equal(stale.ok,false)
  assert.equal(await overlay.count(),0)
  await modal.getByLabel('Grouping',{exact:true}).selectOption('connected')
  assert.equal(await modal.getByRole('link',{name:'Download packet PNG'}).count(),0)
  assert.deepEqual(failures,[])
  console.log('Chromium: downloads exact packet; rejects invalid, mismatched, stale replies; escapes client text; valid overlay and unknown rows; no writes.')
} finally {
  await browser?.close()
  await server.stop()
  rmSync(temp,{recursive:true,force:true})
}
