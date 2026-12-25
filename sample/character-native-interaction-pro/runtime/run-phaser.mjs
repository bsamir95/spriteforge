import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {createServer} from 'node:http'
import {chromium} from 'playwright'
import {unzipSync} from 'fflate'
import {createHash} from 'node:crypto'
const [zip,outArg]=process.argv.slice(2);assert.ok(zip&&outArg,'usage: node run-phaser.mjs PHASER.ZIP OUT');const out=resolve(outArg);mkdirSync(out,{recursive:true})
const zipBytes=readFileSync(zip),pack=unzipSync(zipBytes),library=readFileSync('node_modules/phaser/dist/phaser.js')
const meta=JSON.parse(Buffer.from(pack['animations.json']))
const html=`<!doctype html><meta charset="utf-8"><script src="/phaser.js"></script><script type="module">
import {preloadPack,createClips} from '/pack/spriteforge.js';
let failure=null;
window.addEventListener('error',e=>window.failure=e.message);
const check=(condition,message)=>{if(!condition)throw new Error(message)};
new Phaser.Game({type:Phaser.CANVAS,width:256,height:256,pixelArt:true,backgroundColor:'#e8e3d3',audio:{noAudio:true},scene:{
preload(){preloadPack(this,'catalog','/pack')},
create(){
 const scene=this, keys=createClips(scene,'catalog'), clips=scene.cache.json.get('catalog-clips');
 scene.cameras.main.setRoundPixels(false);
 const output=[],shots=[];
 const captureTags=new Set(['dig','water','plant','harvest','fish','fish-cast','fish-wait','fish-reel','chop']);
 let next=0;
 const batch=()=>{
  try{
  let active=0;
  const pending=clips.slice(next,next+16);const first=next;next+=pending.length;
  if(!pending.length){window.shots=shots;window.result=output;return}
  for(const [j,clip] of pending.entries()){
   const key=keys[first+j],animation=scene.anims.get(key);
   check(animation.frames.length===clip.frames.length&&animation.repeat===(clip.loop? -1:0),'count/repeat '+clip.name);
   const base=1000/animation.frameRate;
   for(const [i,f] of clip.frames.entries()){
    const tex=scene.textures.get('catalog').get(f.key),r=f.rect,af=animation.frames[i];
    check(af.textureKey==='catalog'&&af.textureFrame===f.key&&af.frame===tex,'wrong authored frame mapping '+clip.name+' '+i);
    check(tex&&tex.cutX===r[0]&&tex.cutY===r[1]&&tex.cutWidth===r[2]&&tex.cutHeight===r[3],'texture rect '+clip.name+' '+i);
    check(Math.abs((Number(String(Phaser.VERSION).split('.')[0])===4?Number(af.duration??0):base+Number(af.duration??0))-f.ms)<0.001,'frame duration '+clip.name+' '+i);
   }
   const sprite=scene.add.sprite(32+64*(j%4),32+64*Math.floor(j/4),'catalog',clip.frames[0].key);
   const visited=[],observedEvents=[],observedSourceIndices=[];
   const push=f=>{let i=Number(f.index)-1;check(Number.isInteger(i)&&i>=0&&i<clip.frames.length,'frame index '+clip.name);
    if(visited.length>=clip.frames.length||visited.at(-1)===i)return;
    const entry=clip.frames[i];
    check(f.textureFrame===entry.key&&sprite.frame.name===entry.key,'runtime authored frame mismatch '+clip.name+' '+i);
    visited.push(i);observedSourceIndices.push(entry.index);
    if(entry.event){
     observedEvents.push({position:i,event:entry.event});
     if(captureTags.has(clip.tag)&&entry.rect[2]===32&&entry.rect[3]===32){
      scene.game.events.once('postrender',()=>{
       try{
        check(sprite.frame.name===entry.key,'event framebuffer advanced before render '+clip.name+' '+i);
        const [sx,sy,w,h]=entry.rect,x=Math.round(sprite.x-sprite.displayOriginX),y=Math.round(sprite.y-sprite.displayOriginY);
        const cv=document.createElement('canvas');cv.width=w;cv.height=h;const ctx=cv.getContext('2d',{willReadFrequently:true});
        ctx.drawImage(scene.game.canvas,x,y,w,h,0,0,w,h);
        const actual=ctx.getImageData(0,0,w,h).data,native=cv.toDataURL('image/png').split(',')[1];
        ctx.clearRect(0,0,w,h);ctx.drawImage(scene.textures.get('catalog').getSourceImage(),sx,sy,w,h,0,0,w,h);
        const expected=ctx.getImageData(0,0,w,h).data;
        let opaque=0;
        for(let k=0;k<expected.length;k+=4)if(expected[k+3]===255){opaque++;check(actual[k+3]===255&&actual[k]===expected[k]&&actual[k+1]===expected[k+1]&&actual[k+2]===expected[k+2],'event framebuffer opaque pixel mismatch '+clip.name+' '+i+' '+k/4);}
        check(opaque>0,'empty event art '+clip.name);
        const enlarged=document.createElement('canvas');enlarged.width=w*4;enlarged.height=h*4;const zoom=enlarged.getContext('2d');zoom.imageSmoothingEnabled=false;ctx.clearRect(0,0,w,h);ctx.putImageData(new ImageData(new Uint8ClampedArray(actual),w,h),0,0);zoom.drawImage(cv,0,0,w*4,h*4);
        shots.push({clip:clip.name,tag:clip.tag,direction:clip.direction,position:i,event:entry.event,opaque,native,enlarged:enlarged.toDataURL('image/png').split(',')[1]});
       }catch(e){window.failure=String(e.stack||e)}
      });
     }
    }
   };
   let ended=false;active++;
   sprite.on('animationstart',(_a,f)=>push(f));sprite.on('animationupdate',(_a,f)=>{if(!ended)push(f)});
   const done=(_a,f)=>{
    if(ended)return;ended=true;
    // A repeat callback can already be at frame zero; compare first cycle.
    push(f);
    const order=visited.slice(0,clip.frames.length);
    const missing=clip.frames.map((_,i)=>i).filter(i=>!order.includes(i));
    output.push({clip:clip.name,tag:clip.tag,direction:clip.direction,frames:clip.frames.length,loop:clip.loop,order,missing,durationMs:clip.frames.reduce((n,f)=>n+f.ms,0),events:clip.frames.flatMap((f,i)=>f.event?[{position:i,event:f.event}]:[]),observedEvents,observedSourceIndices,sourceIndices:clip.frames.map(f=>f.index)});
    // Do not destroy inside Phaser's animation callback: its own frame update still runs.
    setTimeout(()=>{sprite.destroy();active--;if(active===0)queueMicrotask(batch)},0);
   };
   sprite.on(clip.loop?'animationrepeat':'animationcomplete',done);
   sprite.play(key);
  }
  }catch(e){window.failure=String(e.stack||e)}
 };
 batch()
}
}});
</script>`
const server=createServer((req,res)=>{const path=new URL(req.url,'http://localhost').pathname;let data,mime
if(path==='/'){data=html;mime='text/html'}else if(path==='/phaser.js'){data=library;mime='text/javascript'}else if(path.startsWith('/pack/')){const name=path.slice(6);data=pack[name];mime=name.endsWith('.png')?'image/png':name.endsWith('.js')?'text/javascript':'application/json'}
if(data===undefined){res.writeHead(404);res.end();return};res.writeHead(200,{'content-type':mime});res.end(Buffer.from(data))})
await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser
try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/tmp/chromium',args:['--no-sandbox']})
 const page=await browser.newPage({viewport:{width:300,height:300}}),errors=[];page.on('pageerror',e=>errors.push(e.message))
 await page.goto('http://127.0.0.1:'+server.address().port);await page.waitForFunction(()=>window.result||window.failure,undefined,{timeout:120000})
 const {result,failure,shots}=await page.evaluate(()=>({result:window.result,failure:window.failure,shots:window.shots}))
 assert.ok(!failure,failure);assert.deepEqual(errors,[]);assert.equal(result.length,meta.length);assert.equal(new Set(meta.map(c=>c.name)).size,meta.length);assert.equal(new Set(result.map(c=>c.clip)).size,result.length)
 const byName=new Map(result.map(r=>[r.clip,r]))
 for(const c of meta){const r=byName.get(c.name);assert.ok(r);assert.equal(r.frames,c.frames.length);assert.equal(r.loop,c.loop);assert.deepEqual(r.events,c.frames.flatMap((f,i)=>f.event?[{position:i,event:f.event}]:[]));assert.deepEqual(r.observedEvents,r.events);assert.deepEqual(r.sourceIndices,c.frames.map(f=>f.index));assert.deepEqual(r.observedSourceIndices,r.sourceIndices)}
 const failed=result.filter(r=>r.missing.length||r.order.some((i,j)=>i!==j))
 const captureTags=new Set(['dig','water','plant','harvest','fish','fish-cast','fish-wait','fish-reel','chop']),expectedShots=meta.flatMap(c=>c.frames.flatMap((f,i)=>captureTags.has(c.tag)&&f.event&&f.rect[2]===32&&f.rect[3]===32?[c.name+':'+i]:[]))
 assert.deepEqual(shots.map(s=>s.clip+':'+s.position).sort(),expectedShots.sort(),'event framebuffer capture incomplete')
 const shotDir=join(out,'events');mkdirSync(shotDir,{recursive:true});
 const eventFrames=shots.map(({native,enlarged,...info})=>{
  const prefix=info.clip+'-'+info.position;
  assert.ok(/^[A-Za-z0-9_-]+$/.test(prefix));
  writeFileSync(join(shotDir,prefix+'.png'),Buffer.from(native,'base64'));
  writeFileSync(join(shotDir,prefix+'-4x.png'),Buffer.from(enlarged,'base64'));
  return {...info,native:prefix+'.png',nearest4x:prefix+'-4x.png'};
 });
 const summary={eventFramebufferScreenshots:eventFrames,clipCount:result.length,frameCount:result.reduce((a,r)=>a+r.frames,0),fullActualPlayback:failed.length===0,textureRectsExact:true,frameDurationExact:true,eventCallbacksExact:true,sourceIndicesExact:true,zipSha256:createHash('sha256').update(zipBytes).digest('hex'),missedClips:failed,clips:result}
 writeFileSync(join(out,'phaser-runtime-proof.json'),JSON.stringify(summary,null,2)+'\n')
 assert.deepEqual(failed,[],'Missed actual animation frame(s)');console.log('PASS',summary.clipCount,'actual Phaser clips /',summary.frameCount,'frame occurrences')
}finally{await browser?.close();await new Promise(r=>server.close(r))}
