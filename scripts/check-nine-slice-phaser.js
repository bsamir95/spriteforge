import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { createRequire } from 'node:module'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { chromium } from 'playwright'
import { unzipSync } from 'fflate'
import { bitmap, decode, get, png, set } from '../core/raster.js'
import { Engine } from '../core/index.js'

const output = resolve(process.argv[2] ?? 'output/nine-slice-engines')
const require = createRequire(import.meta.url)
const phaser = process.env.NINE_SLICE_PHASER_ROOT || dirname(require.resolve('phaser/package.json'))
const version = JSON.parse(await readFile(join(phaser,'package.json'),'utf8')).version
assert.equal(version,'4.0.0')
const sprites = bitmap(16,14)
const margins = {left:3,top:4,right:5,bottom:2}
for(let y=0;y<sprites.h;y++)for(let x=0;x<sprites.w;x++) {
  const xi=x<3?0:x>=sprites.w-5?2:1, yi=y<4?0:y>=sprites.h-2?2:1
  const index=3*yi+xi
  // Varied pixels inside each corner; flat edges and center for exact
  // checks even when browser/engine center stretch differs in sampling.
  const detail=xi!==1&&yi!==1?(x%4)*4+(y%4):0
  set(sprites,x,y,[23+index*19+detail,198-index*13,69+index*8,255])
}
const engine = new Engine(':memory:')
function call(tool,args) {
  const response=engine.call(tool,args)
  assert.ok(response.ok,tool+': '+response.error?.message)
  return response.result
}
let web,css
try {
  const {assetId}=call('image.import',{name:'Nine-slice proof',png:png(sprites).toString('base64')})
  call('nine_slice.save',{assetId,margins})
  web=call('nine_slice.export',{assetId,target:'phaser',width:73,height:43})
  css=call('nine_slice.export',{assetId,target:'css',width:73,height:43})
} finally { engine.store.db.close() }
assert.deepEqual(web.metadata,css.metadata)
const {width,height}=web.metadata.target
const webFiles=unzipSync(Buffer.from(web.data,'base64'))
const cssFiles=unzipSync(Buffer.from(css.data,'base64'))
assert.deepEqual(Buffer.from(webFiles['panel.png']),Buffer.from(cssFiles['panel.png']))
assert.deepEqual(decode(Buffer.from(webFiles['panel.png'])),sprites)
const phaserHtml=`<!doctype html><meta charset="utf-8"><style>body{margin:0} canvas{display:block}</style>
<script src="./phaser.min.js"></script><script type="module">
import { preloadPanel, addPanel } from './phaser-nine-slice.js';
new Phaser.Game({
  type:Phaser.WEBGL, width:${width}, height:${height}, backgroundColor:'#000000',
  pixelArt:true, roundPixels:true, scale:{mode:Phaser.Scale.NONE},
  scene:{preload(){preloadPanel(this)},create(){
    const object=addPanel(this);
    window.nineSliceProof={runtime:Phaser.VERSION, renderer:this.game.renderer.type, native:object instanceof Phaser.GameObjects.NineSlice,
      edges:[object.leftWidth,object.topHeight,object.rightWidth,object.bottomHeight], size:[object.width,object.height]};
  }}
});
</script>`
const routes = {
  ...Object.fromEntries(Object.entries({...webFiles,...cssFiles}).map(([name,bytes])=>['/'+name,bytes])),
  '/proof.html':phaserHtml,
  '/phaser.min.js':await readFile(join(phaser,'dist','phaser.min.js')),
}
const mime = {'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.png':'image/png','.css':'text/css','.json':'application/json'}
const server = createServer((req,res)=>{
  const path=new URL(req.url,'http://127.0.0.1').pathname
  const value=routes[path]
  if(value===undefined){res.writeHead(404).end();return}
  res.writeHead(200,{'Content-Type':mime[path.match(/\.[^.]+$/)?.[0]] || 'text/plain'})
  res.end(value)
})
await new Promise((ready,fail)=>{server.once('error',fail);server.listen(0,'127.0.0.1',ready)})
let browser
const origin='http://127.0.0.1:'+server.address().port
async function verifyPicture(bytes,label) {
  const image=decode(bytes)
  assert.deepEqual([image.w,image.h],[width,height],label+' dimensions')
  // All corner pixels are unchanged, and the four edge bands + center
  // retain colors over the full stretched rectangle.
  const coord=(i,n,S,a,b)=>i<a?i:i>=n-b?S-(n-i):a
  for(let y=0;y<height;y++)for(let x=0;x<width;x++) {
    const [u,v]=[coord(x,width,sprites.w,margins.left,margins.right),coord(y,height,sprites.h,margins.top,margins.bottom)]
    assert.deepEqual(get(image,x,y),get(sprites,u,v),label+' at '+x+','+y)
  }
  await writeFile(join(output,label+'.png'),bytes)
}
try {
  await mkdir(output,{recursive:true})
  browser=await chromium.launch({executablePath:process.env.SPRITEFORGE_BROWSER_PATH||undefined,
    args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl']})
  const page=await browser.newPage({viewport:{width:300,height:220},deviceScaleFactor:1})
  const errors=[],externals=[]
  page.on('pageerror',error=>errors.push(error.message))
  await page.route('**/*',route=>{
    if(!route.request().url().startsWith(origin+'/')){externals.push(route.request().url());return route.abort()}
    return route.continue()
  })
  await page.goto(origin+'/proof.html')
  await page.waitForFunction(()=>window.nineSliceProof)
  const proven=await page.evaluate(()=>window.nineSliceProof)
  assert.deepEqual(proven,{runtime:'4.0.0',renderer:2,native:true,edges:[3,4,5,2],size:[width,height]})
  await page.evaluate(()=>new Promise(requestAnimationFrame))
  await verifyPicture(await page.locator('canvas').screenshot(),'phaser-webgl-nine-slice')
  await page.goto(origin+'/nine-slice.html')
  const panel=page.locator('.spriteforge-nine-slice')
  const computed=await panel.evaluate(element=>{
    const s=getComputedStyle(element)
    return {slice:s.borderImageSlice,repeat:s.borderImageRepeat,source:s.borderImageSource}
  })
  assert.deepEqual(computed,{slice:'4 5 2 3 fill',repeat:'stretch',source:'url("'+origin+'/panel.png")'})
  await page.evaluate(()=>new Promise(requestAnimationFrame))
  await verifyPicture(await panel.screenshot(),'css-nine-slice')
  assert.deepEqual(errors,[])
  assert.deepEqual(externals,[])
  await writeFile(join(output,'nine-slice-phaser.zip'),Buffer.from(web.data,'base64'))
  await writeFile(join(output,'nine-slice-css.zip'),Buffer.from(css.data,'base64'))
  console.log('PASS: real Phaser 4 WebGL NineSlice and CSS border-image from production ZIPs; '+width+'×'+height+' exact corner, edge and center pixels in each; no runtime CDN.')
} finally {
  try { await browser?.close() } finally { await new Promise(resolve=>server.close(resolve)) }
}
