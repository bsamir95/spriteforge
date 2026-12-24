import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {createServer} from 'node:http'
import {chromium} from 'playwright'
import {unzipSync} from 'fflate'
const out=resolve(process.argv[2]??'sample/character-rig-pro-next/qa/grip-engine'),pack=unzipSync(readFileSync(join(out,'phaser.zip'))),library=readFileSync('node_modules/phaser/dist/phaser.js')
const html=`<!doctype html><meta charset="utf-8"><script src="/phaser.js"></script><script type="module">
import {preloadPack,createClips} from '/pack/spriteforge.js';
let game=new Phaser.Game({type:Phaser.CANVAS,width:96,height:96,pixelArt:true,backgroundColor:'#e8e3d3',audio:{noAudio:true},scene:{
preload(){preloadPack(this,'grip','/pack')},
create(){
 const keys=createClips(this,'grip'), clips=this.cache.json.get('grip-clips'), i=clips.findIndex(c=>c.tag==='crate-lift'), clip=clips[i], key=keys[i], sprite=this.add.sprite(48,48,'grip',clip.frames[0].key).setScale(3);
 const visit=[],push=f=>{const name=f?.textureFrame||f?.frame?.name;if(name&&visit.at(-1)!==name)visit.push(name)};
 sprite.on('animationstart',(_a,f)=>push(f));sprite.on('animationupdate',(_a,f)=>push(f));
 sprite.on('animationcomplete',(_a,f)=>{push(f);window.result={visit,expected:clip.frames.map(f=>f.key),timing:clip.frames.map(f=>f.ms),events:clip.frames.map(f=>f.event??null),sockets:clip.frames.map(f=>f.sockets),loop:clip.loop,key,frameCount:sprite.anims.currentAnim.frames.length}});
 sprite.play(key);
}
}});
</script>`
const server=createServer((req,res)=>{const url=new URL(req.url,'http://localhost').pathname;let data,mime
 if(url==='/'){data=html;mime='text/html'}
 else if(url==='/phaser.js'){data=library;mime='text/javascript'}
 else if(url.startsWith('/pack/')){const name=url.slice(6);data=pack[name];mime=name.endsWith('.png')?'image/png':name.endsWith('.js')?'text/javascript':'application/json'}
 if(data===undefined){res.writeHead(404);res.end();return}
 res.writeHead(200,{'content-type':mime});res.end(Buffer.from(data))
})
await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser
try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/tmp/chromium',args:['--no-sandbox']})
 const page=await browser.newPage({viewport:{width:300,height:200}}),errors=[];page.on('pageerror',e=>errors.push(e.message))
 await page.goto('http://127.0.0.1:'+server.address().port);await page.waitForFunction(()=>window.result,undefined,{timeout:15000})
 const p=await page.evaluate(()=>window.result);assert.deepEqual(p.visit,p.expected);assert.equal(p.frameCount,p.expected.length);assert.ok([4,6].includes(p.frameCount));assert.equal(p.loop,false);assert.deepEqual(p.events.filter(Boolean),['crate_grip','crate_lifted','crate_lowered']);assert.ok(p.sockets.every(a=>a.length===2));assert.deepEqual(errors,[])
 await page.locator('canvas').screenshot({path:join(out,'phaser-runtime.png')});writeFileSync(join(out,'phaser-runtime-proof.json'),JSON.stringify(p,null,2)+'\n');console.log('PASS exported Phaser one-shot frame events/metadata',p.visit)
}finally{await browser?.close();await new Promise(r=>server.close(r))}
