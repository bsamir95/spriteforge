// Package the actual manually edited native human and gazelle projects.
// No asset generator, no fresh drawing. Every exported occurrence is verified.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import {unzipSync,zipSync} from 'fflate'
import {Engine} from '../../core/index.js'
import {decode,region} from '../../core/raster.js'
import {clipOrder,clipSettings} from '../../core/clips.js'

const base='output/manual-animation-workflow'
const humanDir=base+'/human-master-fitted',animalDir='output/manual-animation-animal/final'
const specs=[
 {name:'human-right',file:humanDir+'/manual-human-master.spriteforge',id:JSON.parse(readFileSync(humanDir+'/proof.json')).assetId,required:['run','jump','floor-pickup','fish-cast','fish-wait','fish-reel','attack','death']},
 {name:'gazelle-right',file:animalDir+'/gazelle-run-editable.spriteforge',id:JSON.parse(readFileSync(animalDir+'/gazelle-run-proof.json')).assetId,required:['Run']},
]
const out=process.argv[2]??'output/manual-animation-workflow-pro/action-package'
mkdirSync(out,{recursive:true})
const hash=x=>createHash('sha256').update(x).digest('hex')
const zipFiles={},report=[]
const e=new Engine(':memory:')
const call=(tool,args)=>{const r=e.call(tool,args);assert.ok(r.ok,tool+': '+r.error?.message);return r.result}
try{
 for(const spec of specs){
  const source=readFileSync(spec.file),pid=call('project.import_file',{data:source.toString('base64')}).id
  const sourceState=e.store.load(pid)
  const a=sourceState.p.assets[spec.id];assert.ok(a.skeleton)
  const api=(tool,args={})=>call(tool,{projectId:pid,...args})
  const produce=(name,r)=>{const raw=Buffer.from(r.data,'base64');zipFiles[spec.name+'/'+name]=raw;writeFileSync(join(out,spec.name+'-'+name),raw);return raw}
  const portable=produce('editable.spriteforge',api('project.export_file',{assetIds:[a.id]}))
  const reopened=call('project.import_file',{data:portable.toString('base64')}).id
  const same=e.store.load(reopened).p.assets[a.id]
  assert.deepEqual(same.skeleton,a.skeleton);assert.deepEqual(same.frames,a.frames);assert.deepEqual(same.clips,a.clips)
  for(let i=0;i<a.frames.length;i++)assert.deepEqual(e.store.render(same,i),e.store.render(a,i))
  const clipZip=unzipSync(produce('native-clips.zip',api('export.asset',{assetId:a.id,format:'clips',columns:8})))
  const inventory=JSON.parse(Buffer.from(clipZip['clips.json']))
  assert.ok(spec.required.every(tag=>inventory.clips.some(c=>c.tag===tag)))
  let occurrences=0
  for(const c of inventory.clips){
   const order=clipOrder(a,c.tag),meta=JSON.parse(Buffer.from(clipZip[c.metadata])),atlas=decode(Buffer.from(clipZip[c.image]))
   const seq=meta.clips?.find(x=>x.tag===c.tag)?.order??meta.frames.map((_,i)=>i)
   assert.deepEqual(seq.map(i=>meta.frames[i].frame),order)
   assert.equal(c.loop,clipSettings(a,c.tag)?.loop??true)
   for(const f of meta.frames){assert.deepEqual(region(atlas,...f.rect),e.store.render(a,f.frame));assert.equal(f.duration,a.frames[f.frame].duration);assert.equal(f.event,a.frames[f.frame].event)}
   occurrences+=order.length
  }
  produce('editable-parts.zip',api('export.asset',{assetId:a.id,format:'parts'}))
  let prior
  for(const engine of ['godot','phaser']){
   const pack=unzipSync(produce(engine+'.zip',api('export.engine',{ids:[a.id],engine})))
   if(prior){assert.deepEqual(pack['atlas.png'],prior['atlas.png']);assert.deepEqual(pack['animations.json'],prior['animations.json'])}prior=pack
   const clips=JSON.parse(Buffer.from(pack['animations.json'])),atlas=decode(Buffer.from(pack['atlas.png']))
   for(const c of clips){
    assert.deepEqual(c.frames.map(f=>f.index),clipOrder(a,c.tag))
    for(const f of c.frames){assert.deepEqual(region(atlas,...f.rect),e.store.render(a,f.index));assert.equal(f.ms,a.frames[f.index].duration);assert.equal(f.event,a.frames[f.index].event)}
   }
  }
  for(const tag of spec.required)produce('preview-'+tag+'.apng',api('export.asset',{assetId:a.id,format:'apng',tag,scale:3}))
  // The existing front-facing crop actions are included as a separate
  // native supplement. They are not a right-facing harvest claim.
  if(spec.name==='human-right'){
   const id='ce1e5896-612',front=sourceState.p.assets[id],reopenedFront=e.store.load(reopened).p.assets[id]
   assert.ok(front&&reopenedFront);assert.deepEqual(front.frames,reopenedFront.frames)
   for(const tag of ['harvest','plant']){
    const raw=Buffer.from(api('export.asset',{assetId:id,format:'sheet',tag,columns:8}).data,'base64')
    const files=unzipSync(raw),meta=JSON.parse(Buffer.from(files['sheet.json'])),atlas=decode(Buffer.from(files['sheet.png']))
    const seq=meta.clips.find(x=>x.tag===tag).order??meta.frames.map((_,i)=>i)
    assert.deepEqual(seq.map(i=>meta.frames[i].frame),clipOrder(front,tag))
    for(const f of meta.frames)assert.deepEqual(region(atlas,...f.rect),e.store.render(front,f.frame))
    zipFiles['human-front/'+tag+'-sheet.zip']=raw
    zipFiles['human-front/preview-'+tag+'.apng']=Buffer.from(api('export.asset',{assetId:id,format:'apng',tag,scale:3}).data,'base64')
   }
   report.push({name:'human-front-supplement',scope:'existing plant and harvest only; editable front asset retained by dependency in the human-right portable project',clips:['harvest','plant'].map(tag=>({tag,direction:'down',occurrences:clipOrder(front,tag).length})),nativeRGBAExact:true,portableExact:true})
  }
  assert.deepEqual(e.store.load(pid),sourceState);assert.deepEqual(readFileSync(spec.file),source)
  report.push({name:spec.name,sourceSha256:hash(source),frames:a.frames.length,clips:inventory.clips.map(c=>({tag:c.tag,loop:c.loop,direction:c.direction,occurrences:clipOrder(a,c.tag).length})),occurrences,nativeRGBAExact:true,portableExact:true,sourceUnchanged:true})
  console.log(spec.name,inventory.clips.length,a.frames.length,occurrences)
 }
 const intro=`# SpriteForge — redaktə edilə bilən animasiya paketi\n\nBu, avtomatik generasiya deyil: mövcud native rəsm, rig və əl ilə yaradılmış hərəkət klipləri. Human-right: sağ görünüş 16 klip; gazelle-right: sağ görünüş 2 klip. Human-front qovluğunda əvvəlki əkim və məhsul yığımı klipləri ayrıca native PNG/JSON və APNG kimi verilir; front editable asset human-right layihəsində asılılıq kimi saxlanır. Premium keyfiyyət və bütün istiqamətlər iddiası deyil.\n\n- editable.spriteforge: SpriteForge daxilində Project → Import project ilə ayrı layihə kimi açın. Öz PNG-nizi həmin layihəyə import edin, hissələri qata ayırın, Rig → Reuse skeleton ilə explicit bağlar qurun və kliplər seçin. Uyğun rig-dən əlavə klipləri seçmək üçün Rig → Append motion pack və əvvəlcə Preview. Fərqli skelet/ölçü avtomatik retarget edilmir. Mənbə per-frame rəsmi, avadanlıq, su, oyun mexanikası və effektlər skeletal motion transfer zamanı üzərinə köçürülmür. Əsl native donor klipləri isə həmin detalları saxlayır.\n- native-clips.zip: hər klip üçün PNG+JSON, clips.json inventarı. JSON-dakı order təkrar/held kadrları saxlayır.\n- editable-parts.zip: hissələr atlası və per-frame yerləşdirmə; tam redaktə layihəsi üçün .spriteforge istifadə edin.\n- godot.zip / phaser.zip: ixrac olunmuş sprite animasiya paketi, tam oyun deyil.\n- preview-*.apng: mövcud kliplərin böyük ölçüdə piksel-kəskin səssiz önbaxışı.\n\nHər kadrın native RGBA-sı, sıra, timing və event metadata-sı mənbə ilə müqayisə edilib.\n`
 zipFiles['README.az.md']=Buffer.from(intro);zipFiles['verification.json']=Buffer.from(JSON.stringify(report,null,2)+'\n')
 writeFileSync(join(out,'verification.json'),zipFiles['verification.json'])
 writeFileSync(join(out,'README.az.md'),zipFiles['README.az.md'])
 const zip=Buffer.from(zipSync(zipFiles,{level:6}))
 writeFileSync(join(out,'SpriteForge-Editable-Action-Pack.zip'),zip)
 assert.deepEqual(Object.keys(unzipSync(zip)).sort(),Object.keys(zipFiles).sort())
 console.log('PASS verified user action pack',zip.length)
}finally{e.store.db.close()}
