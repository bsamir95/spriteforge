import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { readFile, mkdir, writeFile } from 'node:fs/promises'
import { unzipSync } from 'fflate'
import { testServer } from './test-server.js'

const server=await testServer()
let browser
try{
  browser=await chromium.launch({executablePath:process.env.SPRITEFORGE_BROWSER_PATH||undefined})
  const page=await browser.newPage({viewport:{width:1440,height:940}})
  const errors=[],offsite=[]
  page.on('pageerror',err=>errors.push(err.message))
  page.on('request',r=>{ if(!r.url().startsWith(server.url)&&!r.url().startsWith('data:')&&!r.url().startsWith('blob:'))offsite.push(r.url()) })
  const calls=[]
  page.on('response',r=>{
    if(r.url().endsWith('/api/call')&&r.request().method()==='POST')calls.push(r.request().postDataJSON().tool)
  })
  await page.goto(server.url)
  const affine=await readFile(new URL('../tests/fixtures/style-svg/affine-arcs.svg',import.meta.url),'utf8')
  const shapes=await page.evaluate(async source=>{
    const {importStyleSVG}=await import('/style-svg-import.js')
    const from=(body,attrs='')=>importStyleSVG('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" '+attrs+'>'+body+'</svg>')
    const outline=(d)=>{
      const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
      const path=document.createElementNS(svg.namespaceURI,'path')
      path.setAttribute('d',d)
      svg.style.position='absolute'
      svg.style.top='-2000px'
      svg.append(path)
      document.body.append(svg)
      const box=path.getBBox()
      const hole=path.isPointInFill(new DOMPoint(54,44))
      const ring=path.isPointInFill(new DOMPoint(48,44))
      svg.remove()
      return {box:[box.x,box.y,box.width,box.height],hole,ring}
    }
    const converted=importStyleSVG(source)
    const [circle,rotate]=converted.layers[0].paths
    const [donut]=converted.layers[1].paths
    const root=from('<g transform="translate(9,14)"><g transform="scale(2)"><path d="M 5 4 L 8 4 L 8 9 Z"/></g></g>','transform="translate(2 1)"')
    const compressed=from('<path d="M0 0 a10 10 0 0110 10 s2 2 4 0"/>').layers[0].paths[0].d
    const degenerate=from('<path d="M3 4 A0 8 0 0 1 10 11 A8 8 0 0 0 10 11"/>').layers[0].paths[0].d
    const skew=from('<path d="M 0 0 L 0 16 L 16 16 Z" transform="skewX(45)"/>').layers[0].paths[0].d
    const evenodd=from('<path fill-rule="evenodd" d="M4 4 H60 V60 H4 Z M20 20 H44 V44 H20 Z"/>').layers[0].paths[0]
    const errors=[]
    for(const bad of [
      '<path d="M 0 0 L 30 20" transform="translate(2) url(https://example.com/a)"/>',
      '<path d="M 0 0 L 30 20" transform="matrix(1 0 0 0 0 0)"/>',
      '<path d="M 0 0 A 10 10 0 2 1 10 10"/>',
      '<path d="M 0 0 L 30 20" fill="url(https://example.com/a)"/>',
      '<path d="M 0 0 L 30 20" fill-rule="inherit"/>',
      '<path d="M 0 0 L 30 20" filter="url(#soft)"/>',
      '<path d="M 0 0 L 30 20" mask="url(#a)"/>',
      '<text x="5" y="5">no text</text>',
      '<defs><linearGradient id="x"/></defs><path d="M 0 0 L 30 20"/>',
      '<script href="https://example.com/a"></script><path d="M 0 0 L 30 20"/>',
    ]) {
      try{from(bad)}catch(error){errors.push(error.message)}
    }
    return {converted,circle:outline(circle.d),rotate:outline(rotate.d),donut:outline(donut.d),
      root:outline(root.layers[0].paths[0].d),compressed,degenerate,skew,errors,evenodd}
  },affine)
  assert.deepEqual(shapes.circle.box,[4,3,40,40])
  assert.deepEqual(shapes.rotate.box,[37,18,9,10])
  assert.deepEqual(shapes.root.box,[21,23,6,10])
  assert.equal(shapes.donut.hole,false)
  assert.equal(shapes.donut.ring,true)
  assert.match(shapes.compressed,/C 10 10 12 12 14 10$/)
  assert.equal(shapes.degenerate,'M 3 4 L 10 11')
  assert.equal(shapes.skew,'M 0 0 L 16 16 L 32 16 Z')
  assert.equal(shapes.errors.length,10)
  assert.equal(shapes.evenodd.fillRule,'evenodd')
  const button=(name)=>page.getByRole('button',{name,exact:true})
  const launch=async()=>{
    await button("New asset").click()
    await button('Import SVG as linked styles').click()
  }
  await launch()
  const chooser=page.locator('input[name=styleSVG]')
  await chooser.setInputFiles({name:'raster.svg',mimeType:'image/svg+xml',
    buffer:Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><image width="10" height="10" href="sample.png"/></svg>')})
  await button('Import linked styles').click()
  await page.getByText(/SVG uses features not supported/).waitFor()
  assert.equal(calls.filter(n=>n==='style_family.create').length,0)
  const drawing=await readFile(new URL('../tests/fixtures/style-svg/cedar-workbench.svg',import.meta.url))
  await chooser.setInputFiles({name:'cedar-workbench.svg',mimeType:'image/svg+xml',buffer:drawing})
  await page.getByRole('spinbutton',{name:'Long edge · px'}).fill('80')
  await button('Import linked styles').click()
  await page.getByRole('heading',{name:'Style Family',exact:true}).waitFor()
  assert.equal(calls.filter(n=>n==='style_family.create').length,1)
  await page.waitForFunction(()=>[...document.querySelectorAll('#family-previews img')].filter(img=>img.complete&&img.naturalWidth).length===5)
  const [evt]=await Promise.all([page.waitForEvent('download'),button('Download all styles').click()])
  const zip=unzipSync(await readFile(await evt.path()))
  const meta=JSON.parse(Buffer.from(zip['asset.json']))
  assert.deepEqual(meta.canvas,{width:80,height:64})
  assert.deepEqual(meta.pivot.px,[40,56])
  assert.equal(meta.styles.length,5)
  assert.match(Buffer.from(zip['svg/cartoon.svg']).toString(),/<title>Worktop and brass details<\/title>/)
  // Upload transformed/arced geometry through the same product importer, not just
  // the isolated parser, and prove all style previews complete.
  await page.keyboard.press('Escape')
  await page.locator('dialog[open]').waitFor({state:'hidden'})
  await launch()
  await chooser.setInputFiles({name:'affine-arcs.svg',mimeType:'image/svg+xml',buffer:Buffer.from(affine)})
  await button('Import linked styles').click()
  await page.getByRole('heading',{name:'Style Family',exact:true}).waitFor()
  assert.equal(calls.filter(n=>n==='style_family.create').length,2)
  await page.waitForFunction(()=>[...document.querySelectorAll('#family-previews img')].filter(img=>img.complete&&img.naturalWidth).length===5)
  const paint=await readFile(new URL('../tests/fixtures/style-svg/paint-gradients.svg',import.meta.url))
  const verified=await page.evaluate(async source=>{
    const {importStyleSVG}=await import('/style-svg-import.js')
    const warnings=[]
    for(const bad of [
      source.replace('href="#daylight"','href="https://example.com/defs.svg#daylight"'),
      source.replace('href="#daylight"','href="#timber"'),
      source.replace('id="daylight"','id="timber"'),
      source.replace('id="daylight"','id="daylight" gradientUnits="invalid"'),
      source.replace('id="glass"','id="glass" spreadMethod="repeat"'),
      source.replace('fill="url(#timber)"','fill="url(#missing)"'),
      source.replace('fill="url(#timber)"','fill="url(#timber)" transform="scale(0)"'),
    ]) try{importStyleSVG(bad)}catch(e){warnings.push(e.message)}
    const {layers}=importStyleSVG(source)
    return {warnings, gradients:layers.map(l=>l.paths[0].gradient)}
  },paint.toString())
  assert.equal(verified.warnings.length,7)
  assert.deepEqual(verified.gradients.map(g=>g.kind),['linear','radial','linear'])
  assert.deepEqual(verified.gradients[0].stops.map(s=>s.role),['light','base','shade'])
  assert.equal(verified.gradients[1].stops[1].opacity,.35)
  await page.keyboard.press('Escape')
  await page.locator('dialog[open]').waitFor({state:'hidden'})
  await launch()
  await chooser.setInputFiles({name:'paint-gradients.svg',mimeType:'image/svg+xml',buffer:paint})
  await button('Import linked styles').click()
  await page.getByRole('heading',{name:'Style Family',exact:true}).waitFor()
  assert.equal(calls.filter(n=>n==='style_family.create').length,3)
  await page.waitForFunction(()=>[...document.querySelectorAll('#family-previews img')].filter(img=>img.complete&&img.naturalWidth).length===5)
  const [gradientDownload]=await Promise.all([page.waitForEvent('download'),button('Download all styles').click()])
  const gradientPack=await readFile(await gradientDownload.path())
  if(process.env.SPRITEFORGE_GRADIENT_PROOF){
    const folder=process.env.SPRITEFORGE_GRADIENT_PROOF
    await mkdir(folder,{recursive:true})
    await writeFile(folder+'/five-styles.zip',gradientPack)
    await page.locator('#family-previews').screenshot({path:folder+'/style-family.png'})
  }
  const gradZip=unzipSync(gradientPack)
  for(const style of ['flat','cartoon','wash','ink','neon']){
    const svg=Buffer.from(gradZip['svg/'+style+'.svg']).toString()
    assert.match(svg,/<linearGradient id="authored-gradient-0"/)
    assert.match(svg,/<radialGradient id="authored-gradient-1"/)
    assert.match(svg,/gradientTransform="matrix/)
    assert.match(svg,/stop-opacity="0.35"/)
    assert.ok(gradZip['png/'+style+'.png'].length>100)
  }
  // Reference is the actual Chromium SVG rasterizer, after matching the Flat
  // theme's stop colors since intentionally remapping those is the product behavior.
  const refSource=paint.toString().replaceAll('#fff4da','#efcb9e').replaceAll('#a96944','#bf866e')
    .replaceAll('#433223','#8b6054').replaceAll('#ebfaff','#efcb9e').replaceAll('#477db1','#41788a')
  const diff=await page.evaluate(async ({refSource,flatSvg})=>{
    const raster=async text=>{
      const url=URL.createObjectURL(new Blob([text],{type:'image/svg+xml'}))
      try{
        const image=new Image();image.src=url;await image.decode()
        const canvas=new OffscreenCanvas(64,64), context=canvas.getContext('2d')
        context.drawImage(image,0,0,64,64)
        return context.getImageData(0,0,64,64).data
      }finally{URL.revokeObjectURL(url)}
    }
    const [ref,out]=await Promise.all([raster(refSource),raster(flatSvg)])
    const samples=[[16,16],[32,22],[48,20],[29,42],[38,49],[13,45],[14,51]]
    return samples.map(([x,y])=>{
      const index=(64*y+x)*4
      return Math.max(...Array.from(ref.slice(index,index+4),(n,i)=>Math.abs(n-out[index+i])))
    })
  },{refSource,flatSvg:Buffer.from(gradZip['svg/flat.svg']).toString()})
  assert.ok(diff.every(v=>v<=3),JSON.stringify(diff))
  assert.deepEqual(offsite,[])
  assert.deepEqual(errors,[])
  console.log('Chromium: local SVG from a blank entry, retained groups and aspect, 5 variants in one ZIP, affine transforms, endpoint arcs, nonzero holes, editable affine paint gradients in PNG/SVG packs, and unsupported features refused without writes or network.')
}finally{await browser?.close();await server.stop()}
