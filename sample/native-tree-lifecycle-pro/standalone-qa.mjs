// Actual native editable ZIP restore of the five states into a fresh project.
import {Engine} from '../../core/index.js'
import {decode} from '../../core/raster.js'
import {readFileSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const out=resolve(process.argv[2]??'output/native-tree-lifecycle'),expected=JSON.parse(readFileSync(join(out,'proof.json'))),e=new Engine(':memory:')
const sha=b=>createHash('sha256').update(b).digest('hex')
const run=(tool,args={})=>{const r=e.call(tool,args);assert.ok(r.ok,tool+': '+r.error?.message);return r}
try{
 const projectId=run('project.create',{name:'Independent tree state archive restore'}).result.id,go=(tool,args={})=>run(tool,{projectId,...args})
 const before=structuredClone(e.store.load(projectId).p.style),results={}
 for(const [state,proof] of Object.entries(expected.states)){
   const data=readFileSync(join(out,state+'.sfasset.zip')).toString('base64'),p=go('editable_asset.preview',{data})
   const id=go('editable_asset.restore',{data,fingerprint:p.result.fingerprint,expectedVersion:p.version}).result.assetId
   const a=e.store.load(projectId).p.assets[id]
   assert.equal(sha(e.store.render(a).data),proof.rasterSha256)
   assert.deepEqual(a.anchor,proof.anchor);assert.deepEqual(a.collision,proof.localCollision)
   for(const l of a.layers)assert.equal(sha(e.store.render(a,0,l.id).data),proof.layerHashes[l.name])
   assert.deepEqual(a.layers.filter(l=>!l.visible).map(l=>l.name),proof.hidden)
   assert.deepEqual(e.store.load(projectId).p.style,before)
   results[state]={layers:a.layers.length,anchor:a.anchor,collision:a.collision,allLayerRGBAExact:true,hiddenLayerVisibilityExact:true,compositeExact:true}
 }
 writeFileSync(join(out,'standalone-qa.json'),JSON.stringify(results,null,2)+'\n');console.log(JSON.stringify(results))
}finally{e.store.db.close()}
