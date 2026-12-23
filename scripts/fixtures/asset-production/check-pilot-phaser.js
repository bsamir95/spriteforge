// Test a generated, verified local production bundle; never run third-party zip scripts.
import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {mkdir,mkdtemp,readFile,writeFile} from 'node:fs/promises'
import {dirname,join,resolve} from 'node:path'
import {tmpdir} from 'node:os'
import {unzipSync} from 'fflate'
import {chromium} from 'playwright'
import {decode} from '../../../core/raster.js'
import {scenePhaserProjectFiles} from '../../../core/scene-phaser-project.js'
import {cleanupSceneProof,watchProofServer} from '../../scene-proof-cleanup.js'
const folder=resolve(process.argv[2]??'output/asset-production')
const slug=process.argv[3]??'willow-court'
assert.match(slug,/^[a-z0-9][a-z0-9-]{0,63}$/)
const entries=unzipSync(await readFile(join(folder,slug+'-phaser.zip')))
const file=Object.fromEntries(Object.entries(entries).filter(([k])=>k.startsWith('assets/')).map(([k,v])=>[k.slice(7),v]))
const readJson=n=>JSON.parse(Buffer.from(file[n]).toString('utf8'))
const manifest=readJson('scene.json'),map=readJson('map.json'),tileset=readJson('tileset.json')
const expected=scenePhaserProjectFiles({manifest,map,tileset,atlas:file['atlas.png'],props:file,playerFrames:file,playerAudio:file})
assert.deepEqual(Object.keys(entries).sort(),Object.keys(expected).sort())
for(const [k,v] of Object.entries(expected))assert.deepEqual(Buffer.from(entries[k]),Buffer.from(v),k)
const reference=decode(await readFile(join(folder,slug+'-native.png')))
const work=await mkdtemp(join(tmpdir(),'sf-art-pilot-phaser-'))
let browser,stopServer
try {
 for(const [name,data] of Object.entries(expected)){
  const path=join(work,name);await mkdir(dirname(path),{recursive:true});await writeFile(path,data)
 }
 const server=spawn(process.execPath,['serve.mjs'],{cwd:work,env:{...process.env,PORT:'0'},stdio:['ignore','pipe','inherit']})
 stopServer=watchProofServer(server)
 const url=await new Promise((ok,no)=>{const timer=setTimeout(()=>no(Error('Server timeout')),5000);server.stdout.once('data',d=>{clearTimeout(timer);ok(d.toString().trim())})})
 browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']})
 const page=await browser.newPage({viewport:{width:800,height:647},deviceScaleFactor:1})
 const errors=[];page.on('pageerror',e=>errors.push(String(e)))
 await page.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort())
 await page.goto(url+'?proof=1')
 await page.waitForFunction(()=>window.spriteforgeProof)
 const state=()=>page.evaluate(()=>window.spriteforgeProof.sample())
 const initial=await state()
 assert.ok(initial.tilemap&&initial.physics)
 assert.deepEqual(initial.props,manifest.props.map(p=>({x:p.x,y:p.y,depth:p.y,origin:[p.anchor[0]/p.width,p.anchor[1]/p.height]})))
 assert.equal(initial.blocks.length,manifest.props.reduce((total,p)=>total+(p.collisionFootprints?.length??(p.collision?1:0)),0)+(manifest.blocked?.length??0))
 // Choose only native opaque sprite pixels visible in the SDK scene preview,
 // sample distinct positions across all 11 placements, no character overlap.
 await page.evaluate(()=>window.spriteforgeProof.place(24,24,true));await page.waitForTimeout(100)
 const samples=[]
 for(const p of manifest.props){
  const art=decode(Buffer.from(file[p.image]));let n=0
  for(let y=0;y<art.h&&n<4;y++)for(let x=0;x<art.w&&n<4;x++){
   const at=(y*art.w+x)*4;if(art.data[at+3]!==255||((x+y)%11)!==0)continue
   const X=p.x-p.anchor[0]+x,Y=p.y-p.anchor[1]+y
   if(X<38&&Y<38||X<0||Y<0||X>=reference.w||Y>=reference.h)continue
   const rgba=[...art.data.subarray(at,at+4)],i=(Y*reference.w+X)*4
   if(!reference.data.subarray(i,i+4).equals(Buffer.from(rgba)))continue
   samples.push({x:X,y:Y,rgba});n++
  }
  assert.ok(n>=1,'No visible prop sample '+p.image)
 }
 const observed=await page.evaluate(points=>points.map(({x,y})=>window.spriteforgeProof.pixel(x,y)),samples)
 assert.deepEqual(observed,samples.map(p=>p.rgba))
 const [sx,sy]=manifest.spawn.map(v=>v*32+16)
 await page.evaluate(([x,y])=>window.spriteforgeProof.place(x,y,false),[sx,sy])
 await page.locator('canvas').focus();await page.keyboard.down('ArrowRight');await page.waitForTimeout(450);await page.keyboard.up('ArrowRight')
 const moved=await state();assert.ok(moved.x>sx);assert.equal(moved.depth,moved.y)
 // On a real authored arch scene, exercise the two separate pillar feet.
 const arch=manifest.props.find(p=>p.collisionFootprints?.length===2)
 if(arch){
  const walkDown=async(x,y)=>{
   await page.evaluate(([u,v])=>window.spriteforgeProof.place(u,v),[x,y])
   await page.keyboard.down('ArrowDown');await page.waitForTimeout(850);await page.keyboard.up('ArrowDown');await page.waitForTimeout(50)
   return state()
  }
  const middle=await walkDown(arch.x,arch.y-40)
  assert.ok(middle.y>arch.y+25,JSON.stringify(middle))
  for(const footprint of arch.collisionFootprints){
   const side=await walkDown(arch.x+footprint.dx,arch.y-40)
   assert.ok(Math.abs(side.y-(arch.y+footprint.dy-footprint.height/2-5))<1.5,JSON.stringify(side))
  }
  console.log('PASS: real authored arch center is traversable, both pillar feet stop actor')
 }
 assert.deepEqual(errors,[])
 await page.screenshot({path:join(folder,slug+'-phaser-runtime.png')})
 console.log('PASS: Phaser actual '+manifest.props.length+' prop origins/depth/collision, '+samples.length+' byte-exact visible pixels, keyboard movement; no page errors')
}finally{await cleanupSceneProof({browser,stopServer,work})}
