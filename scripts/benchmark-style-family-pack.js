import assert from 'node:assert/strict'
import {performance} from 'node:perf_hooks'
import {Engine} from '../core/index.js'

const engine=new Engine(':memory:')
const call=(name,args={})=>{
  const result=engine.call(name,{projectId:'woodland',...args})
  assert.ok(result.ok,JSON.stringify(result.error))
  return result.result
}
const gradient={kind:'linear',coords:[0,0,1,1],stops:[
  {offset:0,role:'light',opacity:1},{offset:1,role:'shade',opacity:.62},
]}
const cold=[],warm=[]
for(let seed=0;seed<16;seed++){
  const {assetId}=call('style_family.create',{name:'Benchmark '+seed,width:128,height:128,
    layers:Array.from({length:7},(_,i)=>{
      const y=6+16*i,x=10+seed
      return {name:'Row '+i,paths:[{id:'row-'+i,role:'base',gradient,d:`M ${x} ${y} H 108 Q 118 ${y} 118 ${y+6} V ${y+11} H ${x} Z`}]}
    })})
  const timed=arr=>{
    const start=performance.now()
    const {data}=call('style_family.pack',{assetId})
    arr.push(performance.now()-start)
    return data
  }
  const before=timed(cold)
  const after=timed(warm)
  assert.equal(after,before)
}
const median=values=>{
  const sorted=values.slice(2).sort((a,b)=>a-b)
  return ((sorted[6]+sorted[7])/2).toFixed(2)
}
console.log('128x128 / 7 layers / 5 styles; 14 samples after 2 warmups. Cold',median(cold),'ms. Warm',median(warm),'ms. All 16 ZIP pairs byte-identical.')
