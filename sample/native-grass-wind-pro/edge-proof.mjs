// Minimal real Phaser Canvas control: animated sprite touches RIGHT and BOTTOM
// edge, with native integer origin. A source pixel never may appear outside.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync,mkdtempSync} from 'node:fs'
import {readFile,mkdir,writeFile} from 'node:fs/promises'
import {join,resolve,dirname} from 'node:path'
import {tmpdir} from 'node:os'
import {spawn} from 'node:child_process'
import {chromium} from 'playwright'
import {unzipSync} from 'fflate'
import {studio} from '../../sdk.js'
import {decode} from '../../core/raster.js'
import {watchProofServer,cleanupSceneProof} from '../../scripts/scene-proof-cleanup.js'
const out=resolve(process.argv[2]??'output/native-grass-wind'),mode=process.argv[3]??'after';mkdirSync(out,{recursive:true})
const work=mkdtempSync(join(tmpdir(),'sf-edge-proof-')),app=studio({database:':memory:'});let browser,server,stopServer
const call=async(tool,args={})=>(await app.call(tool,args)).result
const bytes=r=>Buffer.from(r.data,'base64')
try{
 const base='sample/asset-production-pro/pilot10-quiet-materials/'
 const b64=n=>readFileSync(base+n+'.png').toString('base64')
 const map=await call('tileset.save',{name:'Canvas edge proof',grid:['00','00'],baseTiles:{foregroundPng:b64('quiet-track-a'),backgroundPng:b64('quiet-meadow-a')}})
 const a=(await call('asset.create',{name:'Edge-touch animation control',width:8,height:8,category:'Nature'})).asset
 for(let i=0;i<2;i++){
  if(i)await call('timeline.frame',{assetId:a.id,index:0,action:'insert'})
  await call('draw.stroke',{assetId:a.id,layerId:a.layers[0].id,frame:i,kind:'rectangle',filled:true,color:i?'#a04020':'#f0b060',points:[[5,5],[7,7]]})
  await call('timeline.frame',{assetId:a.id,index:i,action:'update',tag:'breeze',duration:5000})
 }
 await call('timeline.clip',{assetId:a.id,tag:'breeze',direction:'none',loop:true})
 const prop={assetId:a.id,x:39,y:37,anchor:[4,7],animation:{tag:'breeze',phaseMs:0}}
 const draft={mapId:map.assetId,spawn:[0,0],blocked:[],props:[prop]},scene=await call('scene.stage.save',{scene:draft,name:'Edge touch controls'})
 const expected=[]
 for(const phaseMs of [0,5000])expected.push(decode(bytes(await call('scene.stage.preview',{scene:{...draft,props:[{...prop,animation:{...prop.animation,phaseMs}}]}}))))
 const archive=bytes(await call('scene.stage.export',{assetId:scene.assetId,target:'phaser'}))
 const files=unzipSync(archive)
 for(const [n,b] of Object.entries(files)){const dest=join(work,n);await mkdir(dirname(dest),{recursive:true});await writeFile(dest,b)}
 server=spawn(process.execPath,['serve.mjs'],{cwd:work,env:{...process.env,PORT:'0'},stdio:['ignore','pipe','inherit']});stopServer=watchProofServer(server)
 const url=await new Promise((resolve,reject)=>{let timer=setTimeout(()=>reject(Error('Phaser local server timeout')),5000);server.once('error',reject);server.stdout.once('data',b=>{clearTimeout(timer);resolve(String(b).trim())})})
 browser=await chromium.launch({executablePath:process.env.CHROMIUM??'/tmp/chromium',headless:true,args:['--no-sandbox']})
 const page=await browser.newPage({viewport:{width:400,height:400},deviceScaleFactor:1}),errors=[]
 page.on('pageerror',e=>errors.push(String(e)));await page.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort())
 await page.goto(url+'?proof=1');await page.waitForFunction(()=>window.spriteforgeProof||document.querySelector('#status')?.dataset.state==='error')
 assert.equal(await page.locator('#status').getAttribute('data-state'),'ready')
 const proofs=[]
 for(let i=0;i<2;i++){
  await page.evaluate(t=>window.spriteforgeProof.animationSeek(t),i*5000+1000)
  await page.waitForTimeout(32)
  const state=await page.evaluate(()=>window.spriteforgeProof.sample())
  assert.equal(state.animations[0].frame,i)
  const frame=decode(Buffer.from(await page.locator('canvas').evaluate(c=>c.toDataURL('image/png').split(',')[1]),'base64'))
  const left=35,top=30,w=8,h=8
  const differences=[]
  for(let y=top-1;y<=top+h;y++)for(let x=left-1;x<=left+w;x++){const k=(y*64+x)*4;if(frame.data.readUInt32BE(k)!==expected[i].data.readUInt32BE(k))differences.push({x,y,actual:frame.data.subarray(k,k+4).toString('hex'),expected:expected[i].data.subarray(k,k+4).toString('hex')})}
  proofs.push({frame:i,differences})
 }
 assert.deepEqual(errors,[])
 const report={mode,proofs,allFramesExact:proofs.every(p=>!p.differences.length)}
 writeFileSync(join(out,'edge-'+mode+'.json'),JSON.stringify(report,null,2)+'\n')
 console.log(report)
 if(mode==='before')assert.ok(proofs.every(p=>p.differences.length>0))
 else assert.ok(report.allFramesExact)
}finally{app.close();await cleanupSceneProof({browser,stopServer,work})}
