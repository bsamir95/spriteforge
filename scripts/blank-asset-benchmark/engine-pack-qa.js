// Actual exported pack helpers exercised in Godot headless and Phaser Chromium.
// This fixture creates only test scenes; art and helper bytes are untouched.
import {readFileSync,writeFileSync,mkdtempSync,mkdirSync,rmSync,existsSync,copyFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {spawnSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {createServer} from 'node:http'
import {unzipSync} from 'fflate'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {studio} from '../../sdk.js'
const root=resolve(fileURLToPath(new URL('../../',import.meta.url))),sample=join(root,'sample/blank-asset-benchmark'),out=join(sample,'qa')
const sha=b=>createHash('sha256').update(b).digest('hex')
const godot=process.env.GODOT??'godot'
const allowed=['atlas.png','atlas.json','animations.json','metadata.json','spriteforge.gd','spriteforge.js','README.txt']
const godotScript=`extends SceneTree
const Helper = preload("res://pack/spriteforge.gd")
var failed = ""
var rows = []
var sprites = []
var states = []
func die(message):
    push_error(message)
    quit(1)
func _initialize():
    call_deferred("run")
func run():
    var clips = Helper.load_animations("res://pack")
    var pack = Helper.load_pack("res://pack")
    if pack.get_animation_names().size() != clips.size(): return die("clip count")
    for c in clips:
        var name = StringName(c.name)
        if not pack.has_animation(name) or pack.get_frame_count(name) != c.frames.size() or pack.get_animation_loop(name) != c.loop:
            return die("clip shape " + c.name)
        var duration = 0.0
        for i in range(c.frames.size()):
            var f = c.frames[i]
            var tex = pack.get_frame_texture(name, i)
            var r = tex.region
            if not tex is AtlasTexture or r != Rect2(f.rect[0],f.rect[1],f.rect[2],f.rect[3]): return die("atlas rect " + c.name)
            var ms = pack.get_frame_duration(name,i) / pack.get_animation_speed(name)*1000.0
            if abs(ms - f.ms) > 0.01: return die("duration " + c.name)
            duration += ms
        var sprite = AnimatedSprite2D.new()
        sprite.sprite_frames = pack
        root.add_child(sprite)
        sprites.append(sprite)
        var state = {"name":c.name, "direction":c.direction,"tag":c.tag,"frames":c.frames.size(),"declaredMs":duration,"visited":[0],"loop":c.loop,"completed":false,"elapsedMs":0}
        states.append(state)
        sprite.frame_changed.connect(func():
            if not state.completed and state.visited.back() != sprite.frame: state.visited.append(sprite.frame)
        )
        sprite.animation_looped.connect(func():
            if state.loop and not state.completed:
                state.completed = true
                state.elapsedMs = Time.get_ticks_msec() - state.start
        )
        sprite.animation_finished.connect(func():
            if not state.loop and not state.completed:
                state.completed = true
                state.elapsedMs = Time.get_ticks_msec() - state.start
        )
        state.start = Time.get_ticks_msec()
        sprite.play(name)
    var begin = Time.get_ticks_msec()
    while Time.get_ticks_msec() - begin < 10000:
        await process_frame
        if states.all(func(s): return s.completed): break
    for s in states:
        if not s.completed: return die("playback not complete: " + s.name)
        for i in range(s.frames):
            if not s.visited.has(i): return die("missing frame: " + s.name + " " + str(i))
        s.erase("start")
    print("QA_RESULT=" + JSON.stringify({"clips":states,"metadataExact":true,"headlessPlayback":true,"framebuffer":false}))
    quit()`
const html=`<!doctype html><html><head><meta charset="utf-8"><script src="/phaser.min.js"></script></head><body style="margin:0"><div id="game"></div><script type="module">
import {preloadPack,createClips} from '/pack/spriteforge.js';
const fail=(m)=>{window.qaError=String(m);throw Error(m)};
window.addEventListener('error',e=>{window.qaError=e.message});
new Phaser.Game({type:Phaser.AUTO,width:960,height:640,parent:'game',pixelArt:true,antialias:false,backgroundColor:'#57756b',scene:{
preload(){preloadPack(this,'proof','/pack')},
create(){
 const clips=this.cache.json.get('proof-clips'), keys=createClips(this,'proof'), states=[];
 if(keys.length!==clips.length)fail('clip count');
 clips.forEach((c,j)=>{
  const name=keys[j],a=this.anims.get(name);
  if(!a||a.frames.length!==c.frames.length||a.repeat!==(c.loop?-1:0))fail('clip '+c.name);
  a.frames.forEach((f,i)=>{
   const e=c.frames[i],r=f.frame;
   if(f.textureFrame!==e.key||r.cutX!==e.rect[0]||r.cutY!==e.rect[1]||r.cutWidth!==e.rect[2]||r.cutHeight!==e.rect[3])fail('frame rect '+c.name);
   if(!Number.isFinite(f.duration))fail('invalid animation frame duration '+c.name);
  });
  const col=j%6,row=Math.floor(j/6),s=this.add.sprite(80+col*160,75+row*150,'proof',c.frames[0].key).setScale(1.5);
  const effective=a.frames.map(f=>f.duration||a.msPerFrame);const timingExact=effective.every((ms,i)=>Math.abs(ms-c.frames[i].ms)<.01);
  const state={effectiveMs:effective,timingExact,name:c.name,tag:c.tag,direction:c.direction,frames:c.frames.length,loop:c.loop,declaredMs:c.frames.reduce((n,f)=>n+f.ms,0),visited:[c.frames[0].key],completed:false,elapsedMs:0};
  states.push(state);
  this.add.text(8+col*160,142+row*150,c.direction+' '+c.tag,{fontSize:'14px',color:'#f0e0d0'});
  const start=performance.now();
  const finish=()=>{if(!state.completed){state.completed=true;state.elapsedMs=performance.now()-start}};
  s.on('animationupdate',(_a,f)=>{if(!state.completed&&state.visited.at(-1)!==f.textureFrame)state.visited.push(f.textureFrame)});
  s.on(c.loop?'animationrepeat':'animationcomplete',finish);
  s.play(name);
 });
 const poll=setInterval(()=>{
  if(states.every(s=>s.completed)){
   clearInterval(poll);
   clips.forEach((c,i)=>c.frames.forEach(f=>{if(!states[i].visited.includes(f.key))fail('missed frame '+c.name+' '+f.key)}));
   window.qaResult={clips:states,rectsExact:true,timingExact:states.every(s=>s.timingExact),playback:true,framebuffer:'canvas screenshot',phaserVersion:Phaser.VERSION};
  }
 },25);
}
}});</script></body></html>`
function extract(zip,dir){
 const files=unzipSync(zip);assert.ok(Object.keys(files).every(x=>allowed.includes(x)))
 for(const [name,b] of Object.entries(files))writeFileSync(join(dir,name),b)
 return files
}
function runGodot(gzip,tmp){
 const project=join(tmp,'godot');mkdirSync(join(project,'pack'),{recursive:true});extract(gzip,join(project,'pack'))
 writeFileSync(join(project,'project.godot'),'[application]\nconfig/name="SpriteForge pack QA"\n[rendering]\nrenderer/rendering_method="gl_compatibility"\n')
 writeFileSync(join(project,'qa.gd'),godotScript)
 const env={...process.env,XDG_DATA_HOME:project,XDG_CACHE_HOME:project}
 const imp=spawnSync(godot,['--headless','--editor','--import','--path',project,'--quit'],{env,encoding:'utf8',timeout:30000,maxBuffer:2e6})
 assert.equal(imp.status,0,imp.stderr+imp.stdout)
 const test=spawnSync(godot,['--headless','--audio-driver','Dummy','--path',project,'--script','res://qa.gd'],{env,encoding:'utf8',timeout:30000,maxBuffer:2e6})
 assert.equal(test.status,0,test.stderr+test.stdout)
 const line=test.stdout.split('\n').find(x=>x.startsWith('QA_RESULT='));assert.ok(line,test.stderr+test.stdout)
 return JSON.parse(line.slice(10))
}
async function runPhaser(pzip,tmp,screenshot){
 const project=join(tmp,'phaser');mkdirSync(join(project,'pack'),{recursive:true});extract(pzip,join(project,'pack'))
 copyFileSync(join(root,'node_modules/phaser/dist/phaser.min.js'),join(project,'phaser.min.js'));writeFileSync(join(project,'index.html'),html)
 const mime={'.js':'text/javascript','.json':'application/json','.png':'image/png','.html':'text/html'}
 const server=createServer((req,res)=>{
  const path=req.url==='/'?'index.html':req.url.slice(1)
  if(!/^([a-zA-Z0-9_.-]+|pack\/[a-zA-Z0-9_.-]+)$/.test(path)){res.writeHead(404);return res.end()}
  try{const b=readFileSync(join(project,path));res.writeHead(200,{'content-type':mime[path.slice(path.lastIndexOf('.'))]??'application/octet-stream'});res.end(b)}catch{res.writeHead(404);res.end()}
 })
 await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser
 try{
  browser=await chromium.launch({executablePath:process.env.SPRITEFORGE_BROWSER_PATH??'/tmp/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
  const page=await browser.newPage({viewport:{width:960,height:640}});const errors=[];page.on('pageerror',e=>errors.push(e.message))
  await page.goto('http://127.0.0.1:'+server.address().port)
  await page.waitForFunction(()=>window.qaResult||window.qaError,undefined,{timeout:15000})
  const v=await page.evaluate(()=>({result:window.qaResult,error:window.qaError}));assert.ok(!v.error,v.error);assert.deepEqual(errors,[])
  assert.ok(v.result);await page.locator('canvas').screenshot({path:screenshot})
  return v.result
 }finally{await browser?.close();await new Promise(r=>server.close(r))}
}
async function portableExports(group,priorZip){
 const app=studio({database:':memory:'})
 try{
  const isEnv=group==='environment'
  const source=isEnv?'environment/environment-motion.spriteforge':group+'/'+group+'.spriteforge'
  const imported=(await app.call('project.import_file',{data:readFileSync(join(sample,source)).toString('base64')})).result.id
  const ids=priorZip?[...new Set(JSON.parse(Buffer.from(unzipSync(priorZip)['animations.json'])).map(c=>c.assetId))]:
   isEnv?JSON.parse(readFileSync(join(sample,'environment/report.json'))).reports.map(r=>r.assetId):
   (await app.call('workspace.inspect',{projectId:imported})).result.assets.filter(a=>a.name.startsWith('Original gazelle · four views · ')).map(a=>a.id)
  assert.equal(ids.length,group==='architecture'?6:isEnv?3:4)
  const packs={}
  for(const engine of ['godot','phaser']){
   const r=await app.call('export.engine',{projectId:imported,ids,engine,pixelsPerUnit:32})
   packs[engine]=Buffer.from(r.result.data,'base64')
   writeFileSync(join(out,group+'-'+engine+(fixed?'-fixed':'')+'.zip'),packs[engine])
  }
  return packs
 }finally{app.close()}
}
mkdirSync(out,{recursive:true})
const fixed=process.argv.includes('--fixed')
const args=process.argv.slice(2).filter(x=>x!=='--fixed')
const groups=args.length?args:['architecture','chicken','environment','gazelle']
for(const group of groups){
 const gp=group==='architecture'?join(sample,'architecture/architecture-godot.zip'):join(sample,group,'godot.zip')
 const pp=group==='architecture'?join(sample,'architecture/architecture-phaser.zip'):join(sample,group,'phaser.zip')
 let packs
 if(fixed){
  const prior=group==='environment'||group==='gazelle'?readFileSync(join(out,group+'-godot.zip')):readFileSync(gp)
  packs=await portableExports(group,prior)
  const baseline=unzipSync(prior),now=unzipSync(packs.godot)
  for(const key of Object.keys(baseline))assert.deepEqual(Buffer.from(now[key]),Buffer.from(baseline[key]),'unchanged Godot pack entry '+key)
 }
 else if(group==='environment'||group==='gazelle')packs=await portableExports(group)
 else if(existsSync(gp)&&existsSync(pp))packs={godot:readFileSync(gp),phaser:readFileSync(pp)}
 else{console.log(group,'not present');continue}
 const tmp=mkdtempSync(join(tmpdir(),'sf-pack-engine-qa-'))
 const result={group,phase:fixed?'fixed':'before-fix',godotSha256:sha(packs.godot),phaserSha256:sha(packs.phaser),engines:{}}
 try{
  for(const e of ['godot','phaser']){
   try{result.engines[e]=e==='godot'?runGodot(packs.godot,tmp):await runPhaser(packs.phaser,tmp,join(out,'engine-'+group+(fixed?'-fixed':'')+'-phaser.png'))}
   catch(error){result.engines[e]={status:'failed',message:String(error.message).slice(0,5000)}}
  }
  writeFileSync(join(out,'engine-'+group+(fixed?'-fixed':'')+'.json'),JSON.stringify(result,null,2)+'\n')
  console.log(group,Object.fromEntries(Object.entries(result.engines).map(([k,v])=>[k,v.clips?.length??v.message])))
 }finally{rmSync(tmp,{recursive:true,force:true,maxRetries:5,retryDelay:50})}
}
