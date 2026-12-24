// Export training evidence from authored layers without editing source projects.
import assert from 'node:assert/strict'
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { Engine } from '../../core/index.js'
import { digest } from '../../core/store.js'
import { orderedLayers } from '../../core/layer-placement.js'
const out=resolve(process.argv[2]??'output/material-learning/dataset')
await mkdir(out,{recursive:true})
const manifest=JSON.parse(await readFile(process.argv[3]??new URL('./manifest.json',import.meta.url)))
const reports=[],groups=new Map(),hashes=new Set()
const code=new Map(manifest.classes.map((x,i)=>[x,i]))
for(const path of [...new Set(manifest.examples.map(x=>x.project))]){
 const engine=new Engine(':memory:')
 try{
  const data=await readFile(path), encoded=data.toString('base64'), reusable=path.endsWith('.sfasset.zip')
  let importedId,projectId
  if(reusable){
   projectId='woodland';const pre=await engine.execute('editable_asset.preview',{data:encoded,projectId});assert.ok(pre.ok,`${path}: ${pre.error?.message}`)
   const restored=await engine.execute('editable_asset.restore',{data:encoded,projectId,fingerprint:pre.result.fingerprint,expectedVersion:pre.version});assert.ok(restored.ok,`${path}: ${restored.error?.message}`);importedId=restored.result.assetId
  }else{const imported=await engine.execute('project.import_file',{data:encoded});assert.ok(imported.ok,`${path}: ${imported.error?.message}`);projectId=imported.result.id}
  const before=engine.store.row(projectId).version,p=engine.store.load(projectId).p
  for(const spec of manifest.examples.filter(x=>x.project===path)){
   assert.ok(!groups.has(spec.group)||groups.get(spec.group)===spec.split,'Family split leakage');groups.set(spec.group,spec.split)
   const a=p.assets[importedId??spec.assetId];assert.ok(a&&a.frames.length===1&&!a.skeleton&&!a.rigs?.length&&a.width<=512&&a.height<=512)
   assert.ok(Object.keys(spec.layers).every(name=>a.layers.some(l=>l.name===name)))
   const image=engine.store.render(a,0),count=image.w*image.h,labelmap=Buffer.alloc(count,255)
   for(const l of orderedLayers(a.layers,a.frames[0].layerOrder)){
    const opacity=l.opacity*(a.frames[0].overrides?.[l.id]?.opacity??1)
    if(!l.visible||opacity===0)continue
    assert.equal(l.blend,'normal')
    const layer=engine.store.render(a,0,l.id),label=code.get(spec.layers[l.name])
    for(let i=0;i<count;i++){
     const at=i*4,alpha=layer.data[at+3];if(!alpha)continue
     labelmap[i]=(label!==undefined&&opacity===1&&alpha===255&&image.data.subarray(at,at+4).equals(layer.data.subarray(at,at+4)))?label:255
    }
   }
   const sha=digest(image.data);assert.ok(!hashes.has(sha),'Duplicate source image across training examples');hashes.add(sha)
   const file=spec.assetId+'.json',counts=Object.fromEntries(manifest.classes.map((x,i)=>[x,labelmap.reduce((n,v)=>n+(v===i),0)]))
   assert.ok(Object.values(counts).some(Boolean),'No labels '+a.name)
   await writeFile(join(out,file),JSON.stringify({width:image.w,height:image.h,rgba:image.data.toString('base64'),labels:labelmap.toString('base64')}))
   reports.push({...spec,name:a.name,file,sourceProjectSha256:digest(data),rgbaSha256:sha,labelSha256:digest(labelmap),counts,unlabelled:labelmap.reduce((n,v)=>n+(v===255),0)})
  }
  assert.equal(engine.store.row(projectId).version,before)
 }finally{engine.store.db.close()}
}
await writeFile(join(out,'dataset.json'),JSON.stringify({version:manifest.version,classes:manifest.classes,examples:reports},null,2)+'\n')
for(const split of ['train','validation','test']){const rows=reports.filter(x=>x.split===split);console.log(split,rows.length,'images',new Set(rows.map(x=>x.group)).size,'families',Object.fromEntries(manifest.classes.map(c=>[c,rows.reduce((n,r)=>n+r.counts[c],0)])))}
