// Actual native grip socket and exported engine pack proof, no source writes.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {studio} from '../../../sdk.js'
import {decode,region} from '../../../core/raster.js'
import {unzipSync} from 'fflate'
const dir=resolve(process.argv[2]??'sample/character-rig-pro-next/grip'),out=resolve(process.argv[3]??'sample/character-rig-pro-next/qa/grip-engine');mkdirSync(out,{recursive:true})
const proof=JSON.parse(readFileSync(join(dir,'crate-grip-proof.json'))),source=readFileSync(join(dir,'crate-grip.spriteforge')),assetId=proof.assetId
const app=studio({database:':memory:'})
try{
 const r=await app.call('project.import_file',{data:source.toString('base64')});assert.ok(r.ok);const projectId=r.result.id
 const go=async(t,args={})=>{const r=await app.call(t,{projectId,...args});assert.ok(r.ok,t+': '+r.error?.message);return r.result}
 const base=(await go('asset.inspect',{assetId})).asset
 const original=await Promise.all(base.frames.map((_,frame)=>go('render.preview',{assetId,frame})))
 for(const [name,boneId] of [['left-grip','near-hand'],['right-grip','far-hand']])await go('game.socket',{assetId,name,boneId,point:[0,0]})
 const solved=[]
 for(const rec of proof.records){
  const frame=rec.frame,a=await go('game.inspect',{assetId,index:frame}),s=a.sockets??a.metadata?.sockets
  assert.equal(s.length,2)
  for(const [name,bone] of [['left-grip','near-hand'],['right-grip','far-hand']]){
   const p=s.find(x=>x.name===name),j=rec.solved[bone];assert.ok(p)
   assert.ok(Math.hypot(p.x-j.x,p.y-j.y)<1e-8);assert.ok(Math.abs(p.angle-j.angle)<1e-8)
  }
  solved.push({frame,sockets:s})
 }
 const packs={}
 for(const engine of ['godot','phaser']){
  const data=Buffer.from((await go('export.engine',{engine,ids:[assetId]})).data,'base64');writeFileSync(join(out,engine+'.zip'),data);packs[engine]=unzipSync(data)
 }
 const atlas=decode(Buffer.from(packs.godot['atlas.png'])),meta=JSON.parse(Buffer.from(packs.godot['animations.json']))
 assert.deepEqual(packs.godot['atlas.png'],packs.phaser['atlas.png']);assert.deepEqual(packs.godot['animations.json'],packs.phaser['animations.json'])
 const expected=[]
 for(const c of meta){
 const frames=[]
 for(const f of c.frames){
  const actual=decode(Buffer.from(original[f.index].data,'base64'));assert.deepEqual(region(atlas,...f.rect),actual)
  assert.equal(f.ms,base.frames[f.index].duration);assert.equal(f.event??null,base.frames[f.index].event??null)
  if(c.tag==='crate-lift')assert.deepEqual(f.sockets,solved.find(x=>x.frame===f.index).sockets)
  frames.push({ms:f.ms,event:f.event??null,rgba:actual.data.toString('hex')})
 }
 expected.push({name:c.name,direction:c.direction,tag:c.tag,loop:c.loop,frames})
 }
 assert.equal(expected.reduce((n,c)=>n+c.frames.length,0),base.frames.length);assert.equal(expected.find(c=>c.tag==='crate-lift').frames.length,proof.records.length)
 for(let i=0;i<base.frames.length;i++)assert.equal((await go('render.preview',{assetId,frame:i})).data,original[i].data)
 const portable=Buffer.from((await go('project.export_file')).data,'base64');writeFileSync(join(out,'grip-sockets.spriteforge'),portable)
 assert.deepEqual(readFileSync(join(dir,'crate-grip.spriteforge')),source)
 writeFileSync(join(out,'generic-proof.json'),JSON.stringify(expected));writeFileSync(join(out,'socket-proof.json'),JSON.stringify({frameChecks:proof.records.length,socketChecks:proof.records.length*2,enginePngMetadataExact:true,sourceUnchanged:true,allFramePixelsExact:true,frameCount:base.frames.length,solved},null,2))
 console.log('PASS',proof.records.length*2,'resolved hand sockets, exact Godot/Phaser export and',base.frames.length,'frame pixels')
}finally{app.close()}
