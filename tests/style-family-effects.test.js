import test from 'node:test'
import assert from 'node:assert/strict'
import { Engine } from '../core/index.js'
import { decode,get } from '../core/raster.js'
import { unzipSync } from 'fflate'

const engine=new Engine(':memory:')
const run=(op,args={})=>{
  const r=engine.call(op,{projectId:'woodland',...args})
  assert.ok(r.ok,JSON.stringify(r.error))
  return r.result
}
const box=(x,y,r,b)=>`M ${x} ${y} H ${r} V ${b} H ${x} Z`
function base(){
  return {name:'Effects',style:'flat',layers:[
    {name:'Global clip',effects:{clip:{units:'userSpaceOnUse',paths:[{d:box(12,5,52,59)}]}},paths:[
      {id:'wall',d:box(5,8,58,52),role:'base',effects:{
        mask:{units:'userSpaceOnUse',mode:'luminance',paths:[
          {d:box(3,7,58,52),color:'#ffffff'},{d:box(23,15,34,28),color:'#000000'},{d:box(37,15,49,28),color:'#808080'}
        ]},
      }},
    ]},
    {name:'Rounded glow',paths:[{id:'glow',d:box(20,54,28,60),role:'light',effects:{blur:1.5}}]},
    {name:'Sign outline',paths:[{id:'sign',d:box(35,54,47,60),role:'shade',lettering:true}]},
  ]}
}

test('clip and luminance-mask affect actual pixels, retain SVG structure, and survive edit, Undo, and project reopen',()=>{
  const {assetId}=run('style_family.create',base())
  const bytes=()=>run('style_family.preview',{assetId,style:'flat'}).data
  const original=bytes(), image=decode(Buffer.from(original,'base64'))
  assert.equal(get(image,10,30)[3],0)
  assert.equal(get(image,16,30)[3],255)
  assert.equal(get(image,29,19)[3],0)
  assert.ok(get(image,42,19)[3]>=124&&get(image,42,19)[3]<=132)
  assert.ok(get(image,20,55)[3]>10&&get(image,20,55)[3]<240)
  assert.equal(get(image,39,55)[3],255)
  const exports=unzipSync(Buffer.from(run('style_family.pack',{assetId}).data,'base64'))
  for(const style of ['flat','cartoon','wash','ink','neon']){
    const svg=Buffer.from(exports['svg/'+style+'.svg']).toString()
    assert.match(svg,/<clipPath .*clipPathUnits="userSpaceOnUse"/)
    assert.match(svg,/<mask .*mask-type="luminance"/)
    assert.match(svg,/<feGaussianBlur stdDeviation="1.5"/)
  }
  run('style_family.edit',{assetId,pathId:'sign',d:box(35,54,45,60)})
  assert.notEqual(bytes(),original)
  run('history.undo')
  assert.equal(bytes(),original)
  const data=run('project.export_file').data
  const projectId=run('project.import_file',{data}).id
  const restored=engine.call('style_family.preview',{projectId,assetId,style:'flat'})
  assert.equal(restored.result?.data,original)
})

test('unsupported effect fields and excessive geometry are rejected before writes',()=>{
  const before=run('project.export_file').data
  const options=base()
  options.layers[0].effects.clip.paths[0].d+=' <image/>'
  assert.equal(engine.call('style_family.create',{projectId:'woodland',...options}).error.code,'VALIDATION')
  const huge=base()
  const row=huge.layers[0].paths[0]
  huge.layers[0].paths=Array.from({length:24},(_,i)=>({...row,id:'p-'+i,effects:{clip:{units:'userSpaceOnUse',paths:Array.from({length:8},()=>({d:box(12,5,52,59)}))}}}))
  assert.equal(engine.call('style_family.create',{projectId:'woodland',...huge}).error.code,'VALIDATION')
  assert.equal(run('project.export_file').data,before)
})
