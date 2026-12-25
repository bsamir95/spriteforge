// Existing generator capability probe in fresh disposable projects. Does not create new runtime agents/tools.
import {Engine,list} from '../../core/index.js'
import {decode} from '../../core/raster.js'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {performance} from 'node:perf_hooks'
const profile=JSON.parse(readFileSync(new URL('./profile.json',import.meta.url),'utf8'))
const sha=b=>createHash('sha256').update(b).digest('hex')
const targets=[
 ['anvil','blacksmith anvil','dəmirçi zindanı'],['castle','stone castle','daş qəsr'],
 ['greenhouse','glass greenhouse','şüşəli istixana'],['willow','weeping willow tree','söyüd ağacı'],
 ['birch','silver birch tree','ağcaqayın'],['dead-tree','dead crooked tree','qurumuş əyri ağac'],
 ['lily','water lily and lily pad','su zanbağı'],['chicken','four direction chicken','dörd istiqamətli toyuq'],
 ['gazelle','gazelle animal','ceyran'],['swamp','swamp wetland mud and shallow water','bataqlıq və dayaz su'],
 ['fence','wooden fence','taxta hasar'],['butterfly','butterfly','kəpənək'],['wave','shoreline breaking wave','sahilə vuran dalğa']
]
const e=new Engine(':memory:'),out=[]
const checked=(name,args)=>{const r=e.call(name,args);assert.ok(r.ok,JSON.stringify(r.error));return r}
try{
 for(const [target,en,az] of targets){
  for(const [language,prompt] of [['EN',en],['AZ',az]]){
   const projectId=checked('project.create',{name:'Probe '+target+' '+language}).result.id
   checked('style.update',{projectId,patch:profile})
   const before=checked('workspace.inspect',{projectId})
   assert.equal(before.result.assets.length,0)
   const t=performance.now(),r=e.call('asset.create_from_description',{projectId,prompt,width:64,height:64,style:'pixel',seed:752})
   const ms=Math.round(performance.now()-t)
   if(!r.ok){out.push({target,language,prompt,status:'unsupported-or-rejected',error:r.error,ms,assetsAfter:checked('workspace.inspect',{projectId}).result.assets.length});continue}
   const a=checked('workspace.inspect',{projectId}).result.assets[0]
   const info=checked('asset.inspect',{projectId,assetId:a.id}).result.asset
   const img=Buffer.from(checked('render.preview',{projectId,assetId:a.id,frame:0}).result.data,'base64')
   const raster=decode(img)
   const dir='sample/blank-asset-benchmark/router'
   mkdirSync(dir,{recursive:true});writeFileSync(dir+'/'+target+'-'+language+'.png',img)
   out.push({target,language,prompt,status:'rendered-needs-semantic-review',ms,assetId:a.id,name:info.name,source:info.source,provenance:info.provenance??null,generator:info.generator??null,renderer:info.renderer??null,assetWidth:info.width,assetHeight:info.height,shape:[raster.w,raster.h],rgbaSha256:sha(raster.data),png:dir+'/'+target+'-'+language+'.png'})
  }
 }
 const tools=list(),byName=n=>tools.find(t=>t.name===n)?.inputSchema
 const schemaEvidence={illustrationSubjects:byName('generator.preview').properties.kind.enum,treeSpecies:byName('generator.create_tree').properties.species.enum,characterTypes:byName('generator.create_character').properties.character.enum,particleKinds:byName('particle.create_loop').properties.kind.enum}
 const summary={scope:'disposable blank project, existing local keyword router, no old samples loaded, successful render is not semantic pass',schemaEvidence,targets:out}
 mkdirSync('sample/blank-asset-benchmark/router',{recursive:true})
 writeFileSync('sample/blank-asset-benchmark/router/proof.json',JSON.stringify(summary,null,2)+'\n')
 console.table(out.map(r=>({target:r.target,language:r.language,status:r.status,name:r.name??'',source:r.source??'',kind:r.generator?.kind??'',error:r.error?.code??''})))
}finally{e.store.db.close()}
