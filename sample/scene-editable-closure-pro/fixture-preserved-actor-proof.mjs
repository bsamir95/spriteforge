// Independent pairwise audit of two actual native actor export packs and
// their source portable metadata; no renderer or source asset modified.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {join,resolve} from 'node:path'
import {createHash} from 'node:crypto'
import {unzipSync} from 'fflate'
import {decode,region} from '../../core/raster.js'
import {strip,sorted} from './fixture-dependency-oracle.mjs'
const [oldArg,nextArg,outArg]=process.argv.slice(2);assert.ok(oldArg&&nextArg&&outArg)
const old=resolve(oldArg),next=resolve(nextArg),out=resolve(outArg),read=p=>fs.readFileSync(p),sha=b=>createHash('sha256').update(b).digest('hex'),parse=p=>JSON.parse(read(p))
fs.mkdirSync(out,{recursive:true})
function actor(dir){
 const names=fs.readdirSync(dir).filter(n=>n.endsWith('.spriteforge'));assert.equal(names.length,1)
 const raw=read(join(dir,names[0])),proof=parse(join(dir,'proof.json'));assert.equal(sha(raw),proof.projectHash)
 return{raw,proof,p:JSON.parse(raw).project,file:join(dir,names[0])}
}
const a=actor(old),b=actor(next);assert.equal(a.proof.exportFrames,405);assert.equal(b.proof.exportFrames,420);assert.equal(a.proof.exportClips,62);assert.equal(b.proof.exportClips,64)
assert.deepEqual(a.proof.group,b.proof.group);assert.deepEqual(Object.keys(a.p.assets),Object.keys(b.p.assets));assert.deepEqual(a.p.style,b.p.style);assert.deepEqual(a.p.categories,b.p.categories)
const dirs=new Set(Object.values(a.proof.group)),leftId=a.proof.group.left
for(const[id,oldAsset]of Object.entries(a.p.assets))if(id!==leftId)assert.deepEqual(strip(b.p.assets[id]),strip(oldAsset),'Unrelated or other-view source changed '+id)
const l=a.p.assets[leftId],n=b.p.assets[leftId],oldFrames=l.frames.length;assert.equal(n.frames.length,oldFrames+15)
const extra=n.layers.slice(l.layers.length).map(x=>x.id);assert.equal(extra.length,4);assert.deepEqual(n.layers.slice(0,l.layers.length),l.layers);assert.deepEqual(n.skeleton,l.skeleton)
for(let i=0;i<oldFrames;i++){const copy=structuredClone(n.frames[i]);for(const id of extra){assert.deepEqual(copy.overrides[id],{opacity:0},'New layer leaks into old frame');delete copy.overrides[id]}assert.deepEqual(copy,l.frames[i])}
assert.deepEqual(n.clips.slice(0,l.clips.length),l.clips)
assert.deepEqual(n.clips.slice(l.clips.length).map(c=>c.tag).sort(),['dig','water'])
for(const tag of ['dig','water'])assert.deepEqual(sorted([...dirs].filter(id=>b.p.assets[id].clips.some(c=>c.tag===tag))),sorted([a.proof.group.left,a.proof.group.down,a.proof.group.right]))
const reports=[]
for(const engine of ['godot','phaser']){
 const oldRaw=read(join(old,engine+'.zip')),newRaw=read(join(next,engine+'.zip')),x=unzipSync(oldRaw),y=unzipSync(newRaw),ac=JSON.parse(Buffer.from(x['animations.json'])),bc=JSON.parse(Buffer.from(y['animations.json']))
 const xa=decode(Buffer.from(x['atlas.png'])),ya=decode(Buffer.from(y['atlas.png']));const by=new Map(bc.map(c=>[c.name,c]));let checked=0;const migrationAliases=[]
 for(const oldClip of ac){
  const newClip=by.get(oldClip.name);assert.ok(newClip,'Original clip missing '+oldClip.name);assert.equal(newClip.frames.length,oldClip.frames.length)
  // legacyName is documented position-dependent migration metadata;
  // the actual stable name/runtime keys and every other property are strict.
  const {frames:af,legacyName:oldAlias,...am}=oldClip,{frames:bf,legacyName:newAlias,...bm}=newClip
  if(oldAlias!==newAlias)migrationAliases.push({stableName:oldClip.name,before:oldAlias,after:newAlias})
  assert.deepEqual(bm,am,'Original stable clip metadata changed '+oldClip.name)
  for(let i=0;i<af.length;i++){
   const {rect:ar,...afm}=af[i],{rect:br,...bfm}=bf[i];assert.deepEqual(bfm,afm,'Original frame metadata changed '+oldClip.name+' '+i)
   assert.deepEqual(region(xa,...ar),region(ya,...br),'Original native RGBA changed '+oldClip.name+' '+i);checked++
  }
 }
 assert.equal(checked,405);assert.equal(ac.length,62);assert.equal(bc.length,64)
 reports.push({engine,oldZipHash:sha(oldRaw),newZipHash:sha(newRaw),oldStableClipsExact:62,oldNativeRgbaFrameOccurrencesExact:checked,migrationOnlyAliasChanges:migrationAliases})
}
assert.deepEqual(read(a.file),a.raw);assert.deepEqual(read(b.file),b.raw)
fs.writeFileSync(join(out,'preserved-405-proof.json'),JSON.stringify({sourceSha:a.proof.projectHash,outputSha:b.proof.projectHash,oldFramesExact:405,oldStableClipMetadataExact:62,atlasRectOrderAndLegacyNameMigrationAliasMayChange:true,sourceAssetMetadataExactExceptAppendedLeftNativeLayers:true,sourceRigExact:true,sourceFilesUnchanged:true,newActions:{dig:['down','left','right'],water:['down','left','right']},reports},null,2)+'\n')
console.log('PASS old 405 native atlas frames and stable metadata in both actual engine packs; left-only 15 additions and 4 hidden old-frame layers.')
