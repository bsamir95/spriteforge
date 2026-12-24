// Run from repository root: node sample/character-animation-catalog-audit/legacy/audit.mjs farmer|knight|orc|courier
// The exact four advertised README gallery recipes, not recent native archetype masters.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync,mkdtempSync,rmSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {join,dirname} from 'node:path'
import {tmpdir} from 'node:os'
import {createHash} from 'node:crypto'
import {unzipSync} from 'fflate'
import {Engine} from '../../../core/index.js'
import {studio} from '../../../sdk.js'
import {decode,region,png} from '../../../core/raster.js'
import {clipOrder} from '../../../core/clips.js'
import {skeletonContacts} from '../../../core/skeleton.js'
import {frameGameMetadata} from '../../../core/game-metadata.js'
const configs={
 farmer:{name:'Copperfield Keeper',archetype:'farmer',character:'orchard-keeper',outfit:'#875636',hood:'#496d56',hair:'#a25538',hairstyle:'long',showScarf:false},
 knight:{name:'Harbor Sentinel',archetype:'temple-knight',outfit:'#44716e',scarf:'#397d78',feather:false,backpack:false},
 orc:{name:'Ashridge Bruiser',archetype:'orc',outfit:'#825446',skin:'#93a960',bodyShape:'compact',backpack:false},
 courier:{name:'Lantern Courier',archetype:'female',outfit:'#4b647d',hood:'#7b493e',hair:'#483049',handProp:'lantern',showScarf:false,feather:false,backpack:false},
}
const preset=process.argv[2];assert.ok(configs[preset])
const out=join(dirname(fileURLToPath(import.meta.url)),preset);mkdirSync(out,{recursive:true})
const tmp=mkdtempSync(join(tmpdir(),'sf-legacy-catalog-')),db=join(tmp,'catalog.sqlite'),engine=new Engine(db),sdk=studio({database:db})
const sha=b=>createHash('sha256').update(b).digest('hex'),directions=['down','left','right','up']
const run=(t,args={})=>{const r=engine.call(t,args);assert.ok(r.ok,t+': '+r.error?.message);return r.result}
const archive=z=>unzipSync(Buffer.from(z.data,'base64'))
const opacityStats=im=>{
 const pixels=new Set(),edge={left:0,right:0,top:0,bottom:0};let partialAlpha=0
 for(let i=0;i<im.w*im.h;i++){
  const a=im.data[i*4+3];if(!a)continue;pixels.add(i);if(a!==255)partialAlpha++
  const x=i%im.w,y=Math.floor(i/im.w);if(!x)edge.left++;if(x===im.w-1)edge.right++;if(!y)edge.top++;if(y===im.h-1)edge.bottom++
 }
 const components=conn=>{const left=new Set(pixels),sizes=[];while(left.size){const first=left.values().next().value,q=[first];left.delete(first);for(let k=0;k<q.length;k++){const x=q[k]%im.w,y=Math.floor(q[k]/im.w);for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){if(!dx&&!dy||conn===4&&Math.abs(dx)+Math.abs(dy)!==1||x+dx<0||x+dx>=im.w||y+dy<0||y+dy>=im.h)continue;const n=(y+dy)*im.w+x+dx;if(left.delete(n))q.push(n)}}sizes.push(q.length)}return sizes.sort((a,b)=>b-a)}
 return {occupied:pixels.size,partialAlpha,edge,components4:components(4),components8:components(8)}
}
const equipmentNames=['Sword','Hand prop','Watering can','Watering can tilted','Axe','Pickaxe','Scythe','Fishing rod','Fishing line','Shovel','Basket','Crop','Seed','Bag','Shield']
const fieldExpected={mine:['Pickaxe'],scythe:['Scythe'],'fish-cast':['Fishing rod'],'fish-wait':['Fishing rod'],'fish-reel':['Fishing rod'],dig:['Shovel']}
const swordTags=new Set(['attack','heavy-attack'])
const fieldTools=['Pickaxe','Scythe','Fishing rod','Fishing line','Shovel']
try{
 const opts={...configs[preset],motion:'modular-study',facing:'all',actionPack:'extended',scale:1}
 const members=run('generator.create_character',opts).directionSet.members,ids=Object.values(members),state=engine.store.load('woodland').p
 assert.deepEqual(Object.keys(members),directions)
 const tags=state.assets[members.down].clips.map(c=>c.tag);assert.equal(tags.length,37);assert.equal(new Set(tags).size,37)
 for(const d of directions){const a=state.assets[members[d]];assert.deepEqual([a.width,a.height],[32,32]);assert.deepEqual(a.clips.map(c=>c.tag),tags)}
 const exp=run('character.export_direction_set',{assetId:members.down,tags,columns:16}),z=archive(exp),meta=exp.metadata
 const sheet=decode(Buffer.from(z['sheet.png']))
 assert.deepEqual(JSON.parse(Buffer.from(z['animations.json'])),meta);assert.equal(meta.clips.length,148)
 const parity=await sdk.call('character.export_direction_set',{assetId:members.down,tags,columns:16});assert.ok(parity.ok,parity.error?.message)
 assert.deepEqual(archive(parity.result)['sheet.png'],z['sheet.png']);assert.deepEqual(parity.result.metadata,meta)
 writeFileSync(join(out,'directional.zip'),Buffer.from(exp.data,'base64'))
 const god=run('export.engine',{engine:'godot',ids}),ph=run('export.engine',{engine:'phaser',ids}),gz=archive(god),pz=archive(ph)
 assert.equal(god.metadata.clips.length,148);assert.deepEqual(god.metadata.clips,ph.metadata.clips)
 for(const n of ['atlas.png','atlas.json','animations.json','metadata.json'])assert.deepEqual(gz[n],pz[n])
 writeFileSync(join(out,'godot.zip'),Buffer.from(god.data,'base64'));writeFileSync(join(out,'phaser.zip'),Buffer.from(ph.data,'base64'))
 writeFileSync(join(out,'manifest.json'),JSON.stringify({preset,recipe:opts,members,tags,clips:meta.clips.length,frames:meta.frames.length,engine:god.metadata.clips.length,atlasHash:sha(gz['atlas.png'])},null,2)+'\n')
 console.log(preset,'engine packs frozen',meta.clips.length,'clip occurrences',meta.frames.length,'frames')
 const atlas=decode(Buffer.from(gz['atlas.png'])),index=new Map(god.metadata.clips.map(c=>[c.assetId+'|'+c.tag,c])),records=[],issues=[]
 let frameCount=0,contactsChecked=0,contactAbove01=0,contactAbove1=0,equipmentChecks=0
 for(const d of directions){
  const a=state.assets[members[d]]
  for(const layer of a.layers)if(!equipmentNames.includes(layer.name)&&/^(water|can|carry|basket|crop|seed|hoe)/i.test(layer.name))equipmentNames.push(layer.name)
  for(const tag of tags){
   const source=a.clips.find(c=>c.tag===tag),clip=meta.clips.find(c=>c.tag===tag&&c.direction===d),pack=index.get(a.id+'|'+tag)
   assert.ok(source&&clip&&pack);const order=clipOrder(a,tag)
   assert.deepEqual(clip.frames.map(i=>meta.frames[i].index),order);assert.deepEqual(pack.frames.map(f=>f.index),order)
   assert.equal(clip.loop,source.loop);assert.equal(pack.loop,source.loop);assert.equal(pack.direction,d)
   const frames=[]
   for(const [i,fi] of clip.frames.entries()){
    const f=meta.frames[fi],p=pack.frames[i],original=a.frames[f.index],render=engine.store.render(a,f.index)
    assert.equal(f.assetId,a.id);assert.equal(f.duration,original.duration);assert.equal(f.event,original.event??null)
    assert.equal(p.ms,original.duration);assert.equal(p.event??null,original.event??null)
    assert.deepEqual(f.anchor,a.anchor);assert.deepEqual(f.pivot,a.pivot);assert.deepEqual(p.anchor,a.anchor);assert.deepEqual(p.pivot,a.pivot)
    assert.deepEqual(render,region(sheet,...f.rect));assert.deepEqual(render,region(atlas,...p.rect))
    const gameplay=frameGameMetadata(a,f.index);for(const [k,v] of Object.entries(gameplay)){assert.deepEqual(f[k],v);assert.deepEqual(p[k],v)}
    const qa=opacityStats(render);assert.ok(qa.occupied,'empty '+preset+' '+d+' '+tag+' '+i)
    const contact=skeletonContacts(a.skeleton,original);contactsChecked+=contact.length;contactAbove01+=contact.filter(c=>c.error>.01).length;contactAbove1+=contact.filter(c=>c.error>1).length
    const equipment={}
    for(const layer of a.layers.filter(l=>equipmentNames.includes(l.name))){
     const active=layer.visible&&layer.opacity*(original.overrides[layer.id]?.opacity??1)>0
     const isolated=active?engine.store.render(a,f.index,layer.id):null
     const placed=isolated?isolated.data.reduce((n,v,k)=>n+(k%4===3&&v>0?1:0),0):0
     equipment[layer.name]={active,placed};equipmentChecks++
    }
    const unexpected=[]
    for(const name of fieldTools)if(equipment[name]?.placed&&!(fieldExpected[tag]?.includes(name)||tag.startsWith('fish-')&&name==='Fishing line'))unexpected.push(name)
    if(equipment.Sword?.placed&&!swordTags.has(tag))unexpected.push('Sword')
    const expected=fieldExpected[tag]??(swordTags.has(tag)?['Sword']:[])
    const missing=expected.filter(n=>!equipment[n]?.placed)
    const flags=[...(Object.values(qa.edge).some(Boolean)?['edge-contact']:[]),...(qa.components8.length>1?['disconnected-8']:[]),...(qa.partialAlpha?['partial-alpha']:[]),...(unexpected.length?['tool-outside-clip']:[]),...(missing.length?['expected-tool-absent']:[])]
    if(flags.length||contact.some(c=>c.error>1))issues.push({direction:d,tag,position:i,index:f.index,flags,unexpected,missing,maxContactError:Math.max(0,...contact.map(c=>c.error))})
    frames.push({index:f.index,ms:f.duration,event:f.event,imageHash:sha(render.data),...qa,contacts:contact.map(({chainId,error})=>({chainId,error})),equipment,flags})
    frameCount++
   }
   records.push({direction:d,tag,loop:clip.loop,frameCount:frames.length,distinctImages:new Set(frames.map(f=>f.imageHash)).size,durationMs:frames.reduce((n,f)=>n+f.ms,0),events:frames.flatMap((f,i)=>f.event?[{position:i,event:f.event}]:[]),frames})
  }
 }
 const proof={preset,recipe:opts,directions,tagCount:tags.length,tags,clips:records.length,frameCount,contactsChecked,contactAbove01,contactAbove1,equipmentChecks,engineAtlasParity:true,sdkPreviewExact:true,everySourcePngExportExact:true,emptyFrames:0,
 edgeContactFrames:issues.filter(x=>x.flags.includes('edge-contact')).length,disconnected8Frames:issues.filter(x=>x.flags.includes('disconnected-8')).length,partialAlphaFrames:issues.filter(x=>x.flags.includes('partial-alpha')).length,toolLeakCandidates:issues.filter(x=>x.flags.includes('tool-outside-clip')).length,missingExpectedToolCandidates:issues.filter(x=>x.flags.includes('expected-tool-absent')).length,
 intentionalUnarmedBlockFrames:records.filter(c=>c.tag==='block').flatMap(c=>c.frames).filter(f=>!f.equipment.Sword?.placed).length,
 limitations:'Block is authored unarmed in extended-actions.js; no Sword expected. Contact errors are solved target residuals, not world foot drift or hand ownership. Isolated placed tool pixels are not proof of topmost visible pixels. Edges may be intentional, connectivity may reflect held equipment/fishing line. No aesthetic inference.',
 issues,records}
 writeFileSync(join(out,'proof.json'),JSON.stringify(proof,null,2)+'\n')
 // Portable source as an editable master; not the new authored knight/orc/woman.
 const portable=run('project.export_file');writeFileSync(join(out,'master.spriteforge'),Buffer.from(portable.data,'base64'))
 const reopened=run('project.import_file',{data:portable.data}).id,reopen=engine.store.load(reopened).p
 for(const id of ids){const {projectId,...a}=state.assets[id],{projectId:newId,...b}=reopen.assets[id];assert.deepEqual(a,b)}
 console.log(preset,{...proof,issues:undefined,records:undefined})
}finally{sdk.close();engine.store.db.close();rmSync(tmp,{recursive:true,force:true,maxRetries:5,retryDelay:50})}
