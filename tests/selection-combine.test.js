import test from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdtempSync,rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { studio } from '../sdk.js'
import { bitmap,color,decode,get,png,set } from '../core/raster.js'

const selection='selection.create_mask'
const pngMask=(data)=>decode(Buffer.from(data,'base64'))
const findSelected=(image)=>{
  const out=[]
  for(let y=0;y<image.h;y++)for(let x=0;x<image.w;x++){
    const pixel=get(image,x,y)
    if(pixel[3])out.push([x,y])
    assert.deepEqual(pixel,pixel[3]?[255,255,255,255]:[0,0,0,0])
  }
  return out
}
const rect=(x,y,width,height,combine)=>({mode:'rectangle',x,y,width,height,...(combine?{combine}:{})})
const ellipse=(x,y,width,height,combine)=>({...rect(x,y,width,height,combine),mode:'ellipse'})

test('SDK and REST support clipped shape addition/subtraction, one Undo per edit and deterministic replay',async t=>{
  const temp=mkdtempSync(join(tmpdir(),'spriteforge-selection-combine-')),database=join(temp,'selection.sqlite')
  t.after(()=>rmSync(temp,{recursive:true,force:true}))
  const sdk=studio({database})
  const server=spawn(process.execPath,['server.js'],{env:{...process.env,SPRITEFORGE_DB:database,PORT:'0'}})
  try{
    const url=String((await once(server.stdout,'data'))[0]).trim().split(' ').at(-1)
    const rest=async(tool,args)=>await fetch(url+'/api/call',{
      method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({tool,args}),
    })
    const successful=async(tool,args)=>{
      const response=await rest(tool,args)
      const result=await response.json()
      assert.equal(response.status,200,result.error?.message)
      return result
    }
    const art=bitmap(8,8), wood=color('#794e32')
    for(let x=0;x<7;x++)set(art,x,1,wood)
    for(let y=2;y<=6;y++)set(art,2,y,wood)
    const {result:{asset:{id:assetId}}}=await sdk.call('image.import',{name:'Touching roof and support',png:png(art).toString('base64')})
    const selected=async(head)=>await sdk.call('render.preview',{assetId,selection:true,...(head?{head}:{})})
    const mask=async(head)=>pngMask((await selected(head)).result.data)
    const original=(await sdk.call('render.preview',{assetId})).result.data
    const noMask=(await sdk.call('workspace.inspect')).version
    await assert.rejects(sdk.call(selection,{assetId,...rect(0,0,2,2,'add')}),/create a selection first/i)
    const missing=await rest(selection,{assetId,...ellipse(0,0,2,2,'subtract')})
    assert.equal(missing.status,400)
    assert.match((await missing.json()).error.message,/create a selection first/i)
    assert.equal((await sdk.call('workspace.inspect')).version,noMask)
    await sdk.call(selection,{assetId,...rect(-2,1,5,2)})
    const head=(await sdk.call('history.list')).result.head
    const before=(await selected()).result.data
    assert.deepEqual(findSelected(await mask()),[[0,1],[1,1],[2,1],[0,2],[1,2],[2,2]])
    const added=await successful(selection,{assetId,...ellipse(1,1,5,3,'add')})
    assert.equal(added.version,noMask+2)
    const addedPng=(await selected()).result.data
    assert.deepEqual(findSelected(await mask()),[[0,1],[1,1],[2,1],[3,1],[4,1],[0,2],[1,2],[2,2],[3,2],[4,2],[5,2],[2,3],[3,3],[4,3]])
    const subtract={assetId,...rect(2,2,10,9,'subtract')}
    await sdk.call(selection,subtract)
    const trimmed=(await selected()).result.data
    assert.deepEqual(findSelected(await mask()),[[0,1],[1,1],[2,1],[3,1],[4,1],[0,2],[1,2]])
    assert.equal((await sdk.call('render.preview',{assetId})).result.data,original)
    assert.equal((await selected(head)).result.data,before)
    await successful('history.undo',{})
    assert.equal((await selected()).result.data,addedPng)
    await sdk.call('history.redo')
    assert.equal((await selected()).result.data,trimmed)
    await sdk.call('history.undo')
    await successful(selection,subtract)
    assert.equal((await selected()).result.data,trimmed)
    await successful(selection,{assetId,...ellipse(-20,-20,2,2,'add')})
    assert.equal((await selected()).result.data,trimmed)
    await sdk.call(selection,{assetId,...rect(0,0,8,8,'subtract')})
    assert.deepEqual(findSelected(await mask()),[])
    // An empty mask remains explicit: it accepts a new add, unlike a cleared selection.
    await successful(selection,{assetId,...ellipse(6,6,3,3,'add')})
    assert.deepEqual(findSelected(await mask()),[[6,6],[7,6],[6,7],[7,7]])
    const unsupported=await rest(selection,{assetId,mode:'clear',combine:'add'})
    assert.equal(unsupported.status,400)
    assert.match((await unsupported.json()).error.message,/only a rectangle or ellipse/i)
    assert.deepEqual(findSelected(await mask()),[[6,6],[7,6],[6,7],[7,7]])
    await sdk.call(selection,{assetId,mode:'clear'})
    assert.equal((await selected()).result.data,original)
    assert.equal((await sdk.call('render.preview',{assetId})).result.data,original)
  }finally{
    sdk.close()
    if(server.exitCode===null){const exit=once(server,'exit');server.kill();await exit}
  }
})
