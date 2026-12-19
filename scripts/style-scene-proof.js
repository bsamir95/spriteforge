import { Engine } from '../core/index.js'
import { decode, png, bitmap, blit } from '../core/raster.js'
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'
const output=process.argv[2]??'output/style-on-map'
const e=new Engine(':memory:')
const call=(tool,args={})=>{const r=e.call(tool,args);if(!r.ok)throw Error(tool+': '+r.error.message);return r.result}
const fixtures=JSON.parse(readFileSync(new URL('../tests/fixtures/style-family-shapes.json',import.meta.url),'utf8'))
const {assetId:mapId}=call('tileset.save',{system:'blob47',materialPair:'grass-soil',
  grid:['00000000000','00001100000','00111110000','01111111100','01111111000','00111111000','00001100000','00000000000']})
const assets=[0,2,5].map((i)=>call('style_family.create',fixtures[i]).assetId)
const scene={mapId,spawn:[1,6],blocked:[],props:assets.map((assetId,i)=>({assetId,x:82+90*i,y:157+(i===1?9:0)}))}
const {assetId}=call('scene.stage.save',{scene,name:'Five looks · same scene'})
mkdirSync(output,{recursive:true})
const before=call('scene.stage.compare_styles',{assetId})
const recipe={schema:'spriteforge.linked-style-recipe.v1',name:'Quay Paper Wash',style:'wash',
  colors:{base:'#b87e65',shade:'#795d72',ink:'#443246'},finish:{outline:.9,shadow:.16,texture:.27}}
call('style_family.recipe_apply',{recipe})
call('style_family.finish_set',{assetId:assets[2],style:'ink',finish:{outline:.55}})
const compare=call('scene.stage.compare_styles',{assetId})
const board=bitmap(compare.viewport.width*2+12,compare.viewport.height*3+24)
for(const [i,item] of compare.items.entries()) {
  const data=Buffer.from(item.data,'base64')
  writeFileSync(output+'/'+item.id+'.png',data)
  blit(board,decode(data),i%2*(compare.viewport.width+12),Math.floor(i/2)*(compare.viewport.height+12))
}
writeFileSync(output+'/comparison.png',png(board))
const alt=bitmap(compare.viewport.width*2+12,compare.viewport.height)
blit(alt,decode(Buffer.from(before.items.find(v=>v.id==='wash').data,'base64')))
blit(alt,decode(Buffer.from(compare.items.find(v=>v.id==='wash').data,'base64')),compare.viewport.width+12)
writeFileSync(output+'/wash-before-after.png',png(alt))
writeFileSync(output+'/quay-paper-wash.json',JSON.stringify(recipe,null,2)+'\n')
writeFileSync(output+'/style-map.spriteforge',Buffer.from(call('project.export_file').data,'base64'))
for(const id of ['cartoon','wash','ink']){
  for(const assetId of assets)call('style_family.activate',{assetId,style:id})
  writeFileSync(output+'/godot-'+id+'.zip',Buffer.from(call('scene.stage.export',{assetId}).data,'base64'))
}
console.log('Five same-scale views: flat, cartoon, wash, ink, neon. Scene with three authored linked props.')
