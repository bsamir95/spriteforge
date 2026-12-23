import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {readFile,mkdir,writeFile} from 'node:fs/promises'
import {resolve,join} from 'node:path'
import {unzipSync} from 'fflate'
import {testServer} from './test-server.js'
const output=resolve(process.argv[2]??'output/tile-variant-overrides-browser')
await mkdir(output,{recursive:true})
const grid=['00000000','01111100','01111100','01111100','00000000','00000000']
const dir=new URL('../sample/asset-production-pro/pilot10-quiet-materials/',import.meta.url)
const upload=async name=>({name:name+'.png',mimeType:'image/png',buffer:await readFile(new URL(name+'.png',dir))})
const server=await testServer();let browser
try{
 browser=await chromium.launch({executablePath:process.env.SPRITEFORGE_BROWSER_PATH||process.env.CHROMIUM||undefined})
 const p=await browser.newPage({viewport:{width:1440,height:1000}})
 p.setDefaultTimeout(20000)
 const errors=[];p.on('pageerror',e=>errors.push(e.message))
 const d=p.getByRole('dialog'),button=name=>d.getByRole('button',{name,exact:true}),ready=()=>d.getByText('Preview ready.',{exact:true}).waitFor()
 const wait=(tool,predicate=()=>true)=>p.waitForResponse(r=>r.url()===server.url+'/api/call'&&r.request().method()==='POST'&&r.request().postDataJSON()?.tool===tool&&predicate(r.request().postDataJSON().args))
 const read=async event=>{const r=await(await event).json();assert.ok(r.ok,r.error?.message);return r}
 const cell=(x,y)=>d.locator('[data-terrain-cell="'+x+','+y+'"]')
 await p.goto(server.url)
 await p.getByRole('button',{name:'Environment',exact:true}).click();await button('Tileset Creator').click();await ready()
 await d.getByText('Edit map rows (0 or 1)',{exact:true}).click()
 await d.getByLabel('Map rows',{exact:true}).fill(grid.join('\n'))
 await d.getByText('Build atlas from two PNG tiles',{exact:true}).click()
 await d.getByText('Reduce repeated textures',{exact:true}).click()
 for(const [label,paths] of [['Foreground tile PNG',['quiet-track-a']],['Background tile PNG',['quiet-meadow-a']],['Foreground alternate PNGs',['quiet-track-b','quiet-track-c']],['Background alternate PNGs',['quiet-meadow-b','quiet-meadow-c']]])
  await d.getByLabel(label,{exact:true}).setInputFiles(await Promise.all(paths.map(upload)))
 await d.locator('#baseForeground-feedback[data-state=ready]').waitFor();await d.locator('#baseBackground-feedback[data-state=ready]').waitFor()
 await d.locator('#foregroundVariantPngs-feedback[data-state=ready]').waitFor();await d.locator('#backgroundVariantPngs-feedback[data-state=ready]').waitFor()
 const generated=wait('tileset.preview',a=>!!a.baseTiles);await button('Generate 47-tile atlas').click()
 const first=await read(generated);await ready()
 const brush=d.getByLabel('Map brush',{exact:true}),variant=d.getByLabel('Visual tile choice',{exact:true})
 await brush.selectOption('inspect');await cell(3,2).click();await variant.waitFor()
 const current=first.result.map.cells[19],choice=first.result.tileset.tiles.find(v=>v.mask===255&&v.id!==current).id
 assert.ok(await variant.locator('option[value="'+choice+'"]').count())
 const changed=wait('tileset.preview',a=>a.variantOverrides?.length===1)
 await d.locator('[data-variant-choice="'+choice+'"]').click();const a=await read(changed);await ready()
 assert.equal(a.result.map.cells[19],choice);assert.deepEqual(a.result.map.variantOverrides,[{x:3,y:2,tileId:choice}])
 assert.equal(a.version,first.version)
 await d.locator('#terrain-inspection').filter({hasText:/Manual tile/}).waitFor()
 await d.locator('#terrain-variant-control').scrollIntoViewIfNeeded();await p.screenshot({path:join(output,'manual-variant-inspector.png')})
 const undo=wait('tileset.preview',a=>a.variantOverrides?.length===0)
 await button('Undo map stroke').click();const b=await read(undo);await ready();assert.deepEqual(b.result,first.result)
 await cell(3,2).click();await variant.waitFor()
 const choose=wait('tileset.preview',a=>a.variantOverrides?.length===1);await variant.selectOption(String(choice));await read(choose);await ready()
 await brush.selectOption('toggle');await cell(3,1).click()
 const repaint=wait('tileset.preview');await button('Preview terrain').click();const c=await read(repaint);await ready()
 assert.equal(c.result.map.variantOverrides,undefined)
 const undoPaint=wait('tileset.preview',a=>a.variantOverrides?.length===1);await button('Undo map stroke').click();const restored=await read(undoPaint);await ready();assert.deepEqual(restored.result,a.result)
 const saving=wait('tileset.save');await button('Save editable tileset').click();const saved=await read(saving)
 await d.getByText('Editable tileset saved to Asset Library.',{exact:true}).waitFor()
 assert.equal(saved.version,first.version+1);assert.deepEqual(saved.result.map.variantOverrides,a.result.map.variantOverrides)
 const download=p.waitForEvent('download');await button('Download tileset ZIP').click()
 const zip=await readFile(await(await download).path()),files=unzipSync(zip)
 assert.deepEqual(JSON.parse(Buffer.from(files['map.json'])).variantOverrides,a.result.map.variantOverrides)
 await writeFile(join(output,'manual-variant.zip'),zip)
 assert.deepEqual(errors,[])
 console.log('PASS browser manual visual selection, exact tile ID, no read revision, Undo, neighbor change/Undo, save and download')
}finally{await browser?.close();await server.stop()}
