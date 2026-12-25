import test from 'node:test'
import assert from 'node:assert/strict'
import {studio} from '../sdk.js'
import {unzipSync} from 'fflate'
test('engine export helper encodes documented Phaser 3 additive and Phaser 4 absolute frame durations',async()=>{
 const app=studio({database:':memory:'})
 try{
  const call=async(tool,args={})=>(await app.call(tool,args)).result
  const {assetId}=await call('asset.create',{name:'Variable durations',width:8,height:8})
  for(let i=0;i<3;i++){
   if(i)await call('timeline.frame',{assetId,index:i-1,action:'duplicate'})
   await call('draw.set_pixel',{assetId,frame:i,x:i+1,y:2,color:'#342a32'})
   await call('timeline.frame',{assetId,index:i,action:'update',tag:'cycle',duration:[75,210,115][i]})
  }
  const pack=unzipSync(Buffer.from((await call('export.engine',{ids:[assetId],engine:'phaser'})).data,'base64'))
  const clips=JSON.parse(Buffer.from(pack['animations.json'])),helper=await import('data:text/javascript;base64,'+Buffer.from(pack['spriteforge.js']).toString('base64'))
  const configured=[]
  const scene={cache:{json:{get:()=>clips}},anims:{create:v=>configured.push(v)}}
  const load=version=>{configured.length=0;helper.createClips(scene,'asset',version);assert.equal(configured.length,1);return configured[0]}
  assert.deepEqual(load('3.90.0').frames.map(f=>f.duration),[0,135,40])
  const v4=load('4.0.0')
  assert.deepEqual(v4.frames.map(f=>f.duration),[75,210,115])
  assert.deepEqual(v4.frames.map(f=>f.duration||1000/v4.frameRate),clips[0].frames.map(f=>f.ms))
  const original=globalThis.Phaser
  try{globalThis.Phaser={VERSION:'4.0.0'};assert.deepEqual(load(undefined).frames.map(f=>f.duration),[75,210,115])}
  finally{if(original===undefined)delete globalThis.Phaser;else globalThis.Phaser=original}
  assert.throws(()=>load('5.0.0'),/supports Phaser 3 or 4/)
  assert.match(Buffer.from(pack['README.txt']).toString(),/Phaser.VERSION/)
 }finally{app.close()}
})
