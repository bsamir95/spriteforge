import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {readFileSync,writeFileSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {unzipSync} from 'fflate'
import {chromium} from 'playwright'
const folder=resolve(process.argv[2]??'sample/blank-asset-benchmark/chicken')
const pack=unzipSync(readFileSync(join(folder,'phaser.zip')))
const files=new Map(Object.entries(pack).map(([k,v])=>['/pack/'+k,Buffer.from(v)]))
files.set('/phaser.js',readFileSync('node_modules/phaser/dist/phaser.min.js'))
files.set('/',Buffer.from('<!doctype html><script src="/phaser.js"></script><script type="module" src="/probe.js"></script><div id="game"></div>'))
files.set('/probe.js',Buffer.from(`import{preloadPack,createClips}from'/pack/spriteforge.js'
const config={type:Phaser.CANVAS,width:192,height:96,parent:'game',pixelArt:true,scene:{
preload(){preloadPack(this,'hen','/pack')},
create(){
 const clips=this.cache.json.get('hen-clips'),keys=createClips(this,'hen'),results=[]
 for(const [i,clip]of clips.entries()){
  const anim=this.anims.get(keys[i]),sprite=this.add.sprite(12+(i%6)*30,12+Math.floor(i/6)*40,'hen',clip.frames[0].key)
  if(!anim||anim.frames.length!==clip.frames.length||anim.repeat!==(clip.loop?-1:0))throw Error('clip mismatch')
  for(const [j,f] of clip.frames.entries()){const a=anim.frames[j];if(a.textureFrame!==f.key||Math.abs(1000/anim.frameRate+a.duration-f.ms)>0.001)throw Error('frame mismatch')}
  const visited=new Set([clip.frames[0].key]);let wrapped=false,complete=false,last=0
  sprite.on('animationupdate',(animation,frame)=>{visited.add(frame.textureFrame);if(frame.index<last)wrapped=true;last=frame.index})
  sprite.on('animationrepeat',()=>{wrapped=true});sprite.on('animationcomplete',()=>{complete=true});sprite.play(keys[i])
  results.push({clip,visited,get wrapped(){return wrapped},get complete(){return complete}})
 }
 setTimeout(()=>{window.proof=results.map(r=>({direction:r.clip.direction,tag:r.clip.tag,visited:r.visited.size,expected:r.clip.frames.length,loop:r.clip.loop,wrapped:r.wrapped,complete:r.complete}))},1900)
}
}}
new Phaser.Game(config)
`))
const server=createServer((req,res)=>{const data=files.get(req.url);if(!data){res.writeHead(404);res.end();return}res.writeHead(200,{'Content-Type':req.url==='/'?'text/html':req.url.endsWith('.js')?'text/javascript':req.url.endsWith('.json')?'application/json':'image/png'});res.end(data)})
await new Promise(r=>server.listen(0,'127.0.0.1',r))
let browser
try{
 browser=await chromium.launch({executablePath:process.env.SPRITEFORGE_BROWSER_PATH||'/usr/bin/chromium',args:['--no-sandbox']})
 const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message))
 await page.goto('http://127.0.0.1:'+server.address().port)
 await page.waitForFunction(()=>window.proof!==undefined,{timeout:10000})
 assert.deepEqual(errors,[])
 const results=await page.evaluate(()=>window.proof)
 assert.equal(results.length,12)
 for(const row of results){assert.equal(row.visited,row.expected);assert.equal(row.wrapped,row.loop);assert.equal(row.complete,!row.loop)}
 const report={engine:'Phaser',headless:true,clips:12,frames:36,allFramesVisited:true,loopPlaybackConfirmed:true,nonLoopPeckFinishes:true,results}
 writeFileSync(join(folder,'phaser-runtime.json'),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report))
}finally{await browser?.close();await new Promise(r=>server.close(r))}
