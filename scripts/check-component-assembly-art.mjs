import {Engine} from '../core/index.js'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
import {bitmap,decode,png,resize} from '../core/raster.js'

// Real native editable artist projects, passed as files; no new art and no
// image import. The proof is of editable shape composition, not art approval.
const [treeProject,rockProject,outArg]=process.argv.slice(2)
if(!treeProject||!rockProject||!outArg)throw Error('Usage: node scripts/check-component-assembly-art.mjs tree.spriteforge rock.spriteforge output-dir')
const out=resolve(outArg);mkdirSync(out,{recursive:true})
const e=new Engine(':memory:')
let projectId
const run=(tool,args={})=>{const r=e.call(tool,{...(projectId?{projectId}:{}),...args});assert.ok(r.ok,r.error?.message);return r}
function proof(path,sourceName,targetName,names,dx,dy,insertIndex,slug){
 projectId=run('project.import_file',{data:readFileSync(path).toString('base64')}).result.id
 const {p}=e.store.load(projectId)
 const source=Object.values(p.assets).find(a=>a.name.includes(sourceName)),target=Object.values(p.assets).find(a=>a.name.includes(targetName))
 assert.ok(source&&target)
 const layers=source.layers.filter(l=>names.includes(l.name));assert.equal(layers.length,names.length)
 const inspect=id=>run('asset.inspect',{assetId:id}).result.asset
 const originalSource=inspect(source.id),originalTarget=inspect(target.id),version=run('workspace.inspect').version
 const args={assetId:target.id,sourceAssetId:source.id,layerIds:layers.map(l=>l.id),dx,dy,insertIndex,expectedVersion:version,name:slug+' assembled draft'}
 const view=run('component_assembly.preview',args)
 assert.equal(view.version,version)
 const save=run('component_assembly.apply',{...args,fingerprint:view.result.fingerprint})
 assert.equal(save.version,version+1)
 const variant=save.result.asset,render=run('render.preview',{assetId:variant.id}).result
 assert.equal(render.data,view.result.after)
 assert.deepEqual(inspect(source.id),originalSource);assert.deepEqual(inspect(target.id),originalTarget)
 assert.deepEqual(variant.pivot,target.pivot);assert.deepEqual(variant.collision,target.collision)
 const stored=e.store.load(projectId).p.assets[variant.id]
 for(const [i,moved] of save.result.placements.entries())assert.equal(stored.layers.find(l=>l.id===moved.layerId).pixels,layers[i].pixels)
 const archive=run('editable_asset.export',{assetId:variant.id}).result,archiveView=run('editable_asset.preview',{data:archive.data}).result
 assert.equal(archiveView.data,render.data)
 for(const [label,data] of [['before',view.result.before],['after',view.result.after]])writeFileSync(out+'/'+slug+'-'+label+'.png',Buffer.from(data,'base64'))
 writeFileSync(out+'/'+slug+'-editable.zip',Buffer.from(archive.data,'base64'))
 const a=decode(Buffer.from(view.result.before,'base64')),b=decode(Buffer.from(view.result.after,'base64')),sheet=bitmap(a.w*2+4,a.h)
 for(const [x,img] of [[0,a],[a.w+4,b]])for(let y=0;y<a.h;y++)img.data.copy(sheet.data,(y*sheet.w+x)*4,y*a.w*4,(y+1)*a.w*4)
 writeFileSync(out+'/'+slug+'-ab-3x.png',png(resize(sheet,sheet.w*3,sheet.h*3)))
 run('history.undo');assert.deepEqual(inspect(source.id),originalSource);assert.deepEqual(inspect(target.id),originalTarget)
 assert.equal(e.call('asset.inspect',{projectId,assetId:variant.id}).ok,false)
 const report={source:source.name,target:target.name,canvas:[source.width,source.height],...view.result.metrics,placements:view.result.placements,sourceAndTargetUnchanged:true,exactEditableArchive:true,undo:true}
 writeFileSync(out+'/'+slug+'-proof.json',JSON.stringify(report,null,2));console.log(slug,report)
}
try{
 proof(treeProject,'Twin-stem alder','Wind-swept alder',['Twin canopy base','Canopy planes','Leaf clusters'],2,2,2,'alder-group')
 proof(rockProject,'Leaning Slate Fault Ridge','Leaning Slate Fault Ridge',['Front thin fracture chip'],13,1,4,'slate-chip')
}finally{e.store.db.close()}
