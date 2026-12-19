import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import assert from 'node:assert/strict'
import { Engine } from '../core/index.js'
import { bounds, decode } from '../core/raster.js'
import { familyStyles } from '../core/style-family-schema.js'

const input=JSON.parse(readFileSync(new URL('../tests/fixtures/style-family-shapes.json',import.meta.url)))
const out=resolve(process.argv[2]??'output/linked-style-families')
mkdirSync(out,{recursive:true})
const e=new Engine(':memory:')
const call=(tool,args={})=>{
  const response=e.call(tool,args)
  assert.ok(response.ok,tool+': '+response.error?.message)
  return response.result
}
const projectId=call('project.create',{name:'Linked Styles / 8 original forms'}).id
const report=[]
for(let i=0;i<input.length;i++){
  const a=call('style_family.create',{projectId,...input[i]})
  const previews=familyStyles.map(({id,label})=>{
    const props={projectId,assetId:a.assetId,style:id}
    const preview=call('style_family.preview',props)
    const exported=call('style_family.export',{...props,format:'png'})
    assert.equal(preview.data,exported.data)
    const file=`${i+1}-${id}`
    const b=Buffer.from(preview.data,'base64')
    writeFileSync(resolve(out,file+'.png'),b)
    const svg=call('style_family.export',{...props,format:'svg'})
    writeFileSync(resolve(out,file+'.svg'),Buffer.from(svg.data,'base64'))
    const image=decode(b)
    return {id,label,file,bounds:bounds(image),pivot:preview.metadata.pivot}
  })
  const pack=call('style_family.pack',{projectId,assetId:a.assetId})
  writeFileSync(resolve(out,'family-'+(i+1)+'.zip'),Buffer.from(pack.data,'base64'))
  report.push({name:input[i].name,previews})
}
const project=call('project.export_file',{projectId})
writeFileSync(resolve(out,'spriteforge-8-linked-families.spriteforge'),Buffer.from(project.data,'base64'))
writeFileSync(resolve(out,'proof.json'),JSON.stringify(report,null,2))
console.log('40 PNG and 40 SVG exports, eight variant ZIPs, and an editable .spriteforge project.')
