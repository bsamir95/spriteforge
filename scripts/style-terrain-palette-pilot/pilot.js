// Source-only seed-independent recipe palette experiment. No project mutation.
// The 4 soil swatches are the original rev7 fallback ramp, not the active project's
// soil ramp. Additional colors follow the existing rev9 material interpolation.
import assert from 'node:assert/strict'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {createHash} from 'node:crypto'
import {unzipSync,strFromU8} from 'fflate'
import {studio} from '../../sdk.js'
import {bitmap,blit,decode,png,color,hex} from '../../core/raster.js'
import {rgbNumber,oklab} from '../../core/adaptive-palette.js'
import {measureReferencePalette} from '../../core/reference-style-fit.js'
const sha=b=>createHash('sha256').update(b).digest('hex'),bytes=b=>Buffer.from(b,'base64')
const source=JSON.parse(await readFile('scripts/style-dna-pack/pilot-recipe.json','utf8'))
const output=resolve(process.argv[2]??'sample/style-terrain-palette-pilot')
const mutedSoil=['#63503f','#81694e','#947956','#a88a61']
const mix=(from,to,t)=>hex(color(from).map((v,i)=>i===3?255:Math.round(v+(color(to)[i]-v)*t)))
function additions(grass,soil){
 const swatches=[]
 for(let i=0;i<soil.length;i++)swatches.push({color:soil[i],role:['soil shadow','soil base','soil lit','soil highlight'][i],basis:'rev7 fallback'})
 for(const [m,r] of [['soil',soil],['grass',grass]]){
  swatches.push({color:mix(r[0],r[1],.80),role:m+' dark field',basis:'existing rev9 field lerp dark-to-base 80%'})
  swatches.push({color:mix(r[1],r[2],.38),role:m+' lit field',basis:'existing rev9 field lerp base-to-lit 38%'})
 }
 for(const t of [.20,.35,.64,.88])
  swatches.push({color:mix(soil[1],grass[1],t),role:'grass-soil boundary bridge '+t,basis:'seed-independent base-to-base blend for transition snap'})
 return swatches.map(s=>{const [L,a,b]=oklab(rgbNumber(s.color));return {...s,OKLab:{L:+L.toFixed(5),chroma:+Math.hypot(a,b).toFixed(5)}}})
}
const image=r=>decode(bytes(r.data))
const metric=(data,canonical,approved)=>{const b=decode(bytes(data))
 const histogram=new Map();let visible=0
 for(let i=0;i<b.data.length;i+=4)if(b.data[i+3]){
   const c=hex(b.data.subarray(i,i+4));histogram.set(c,(histogram.get(c)??0)+1);visible++
 }
 const counts=[...histogram].sort((a,b)=>b[1]-a[1])
 return {size:[b.w,b.h],sha256:sha(bytes(data)),visiblePixels:visible,distinctColors:counts.length,mostUsed:counts.slice(0,12),
  effectiveColorsAtLeastOnePercent:counts.filter(x=>x[1]>=visible*.01).length,
  canonicalMembership:measureReferencePalette(b,canonical).palette,
  experimentMembership:measureReferencePalette(b,approved).palette}
}
function pixelDistance(a,b){
 assert.equal(a.w,b.w);assert.equal(a.h,b.h)
 const table=new Map(),labs=new Map()
 const get=c=>{if(!labs.has(c))labs.set(c,oklab(rgbNumber(c)));return labs.get(c)}
 let changed=0,sum=0,max=0,n=0
 for(let i=0;i<a.data.length;i+=4){
  assert.equal(a.data[i+3],b.data[i+3],'alpha unchanged');if(!a.data[i+3])continue
  const c=hex(a.data.subarray(i,i+4)),d=hex(b.data.subarray(i,i+4));n++
  if(c===d)continue
  changed++;const key=c+'/'+d
  if(!table.has(key)){const p=get(c),q=get(d);table.set(key,100*Math.hypot(...p.map((v,j)=>v-q[j])))}
  const distance=table.get(key);sum+=distance;max=Math.max(max,distance)
 }
 return {changedPixels:changed,visiblePixels:n,meanOKLab100:+(sum/n).toFixed(5),maxOKLab100:+max.toFixed(5)}
}
function verify(r,base,requiredStatus){
 assert.equal(r.validation.status,requiredStatus)
 assert.equal(r.validation.combinations,256);assert.equal(r.validation.unique,47);assert.equal(r.validation.seams,0)
 assert.equal(r.validation.pairsChecked,338);assert.equal(r.validation.variants.pairsChecked,412);assert.equal(r.validation.variants.seams,0)
 assert.equal(r.validation.variants.distinctGrass,5);assert.equal(r.validation.variants.distinctSoil,5)
 assert.deepEqual(Object.values(r.validation.variants.distinctTransitions),[3,3,3,3])
 assert.deepEqual(r.validation.empty,[])
 assert.deepEqual(r.tileset.lookup,base.tileset.lookup);assert.deepEqual(r.map.cells,base.map.cells)
}
const app=studio({database:':memory:'})
try{
 await mkdir(output,{recursive:true})
 const sourceBytes=await readFile(source.source);assert.equal(sha(sourceBytes),source.sourceSha256)
 const projectId=(await app.call('project.import_file',{data:sourceBytes.toString('base64')})).result.id
 const run=(tool,args={})=>app.call(tool,{projectId,...args}),go=async(tool,args={})=>(await run(tool,args)).result
 const before=await run('workspace.inspect'),style=(await go('style.get')).style
 const stage=await go('scene.stage.preview',{assetId:source.sceneId});assert.equal(sha(bytes(stage.data)),source.sceneSha256)
 const map=(await go('asset.inspect',{assetId:stage.scene.mapId})).asset
 const stored=await go('tileset.preview',{assetId:map.id})
 assert.equal(stored.tileset.recipe.seed,73)
 assert.equal(sha(bytes(stored.data)),'115e2a502575a70a80b26e57face6d3ee06b4efa8bdb55584946a10783063fcb')
 const canonical=style.palette.map(c=>c.toLowerCase()),grass=style.materials.grass.map(c=>c.toLowerCase())
 assert.equal(canonical.length,28)
 const swatches=additions(grass,mutedSoil)
 assert.equal(swatches.length,12);assert.ok(swatches.every(s=>s.OKLab.chroma<=.14))
 const approved=[...new Set([...canonical,...swatches.map(s=>s.color)])]
 assert.ok(approved.length<=40&&canonical.every(c=>approved.includes(c)))
 const uniqueNew=swatches.filter(s=>!canonical.includes(s.color))
 const results=[]
 for(const seed of [73,509]){
  const grid=map.grid
  const rev7=seed===73?stored:await go('tileset.preview',{recipe:{...stored.tileset.recipe,seed},grid})
  const rev9=await go('tileset.preview',{materialPair:'grass-soil-organic',preset:'project',system:'blob47',edgeStyle:'rounded',seed,grid})
  const strictRecipe=structuredClone(rev9.tileset.recipe);strictRecipe.profile.locked=true
  const strict=await go('tileset.preview',{recipe:strictRecipe,grid})
  const expanded=structuredClone(strictRecipe)
  expanded.profile.palette=approved
  expanded.profile.materials.soil=mutedSoil
  const candidate=await go('tileset.preview',{recipe:expanded,grid}),repeat=await go('tileset.preview',{recipe:expanded,grid})
  assert.deepEqual(repeat,candidate)
  for(const r of [rev7,strict,candidate])verify(r,rev7,'Passed')
  verify(rev9,rev7,'Failed');assert.ok(rev9.validation.errors.includes('Atlas exceeds the pilot palette'))
  const variants={rev7,rev9,strict,candidate}
  const row=bitmap(image(rev7).w*4+24,image(rev7).h)
  const report={}
  for(const [i,[name,r]] of Object.entries(variants).entries()){
    const raster=image(r);blit(row,raster,i*(raster.w+8),0)
    await writeFile(join(output,seed+'-'+name+'-map.png'),bytes(r.data))
    report[name]={validation:r.validation,map:metric(r.data,canonical,approved),atlas:metric(r.atlasData,canonical,approved)}
  }
  assert.equal(report.candidate.map.experimentMembership.membershipRatio,1)
  assert.equal(report.candidate.atlas.experimentMembership.membershipRatio,1)
  assert.ok(report.candidate.atlas.distinctColors<=64)
  const exp=await go('tileset.export',{recipe:expanded,grid}),expRepeat=await go('tileset.export',{recipe:expanded,grid})
  assert.deepEqual(exp,expRepeat)
  const file=bytes(exp.data),parts=unzipSync(file)
  assert.deepEqual(Buffer.from(parts['atlas.png']),bytes(candidate.atlasData));assert.deepEqual(Buffer.from(parts['preview.png']),bytes(candidate.data))
  assert.deepEqual(JSON.parse(strFromU8(parts['map.json'])),candidate.map);assert.deepEqual(JSON.parse(strFromU8(parts['tileset.json'])),candidate.tileset)
  await Promise.all([
    writeFile(join(output,seed+'-comparison-1x.png'),png(row)),
    writeFile(join(output,seed+'-candidate-atlas.png'),bytes(candidate.atlasData)),
    writeFile(join(output,seed+'-candidate-export.zip'),file),
  ])
  results.push({seed,grid,recipe:expanded,...report,distancesFromRev7:{strict:pixelDistance(image(rev7),image(strict)),candidate:pixelDistance(image(rev7),image(candidate))},export:{sha256:sha(file),entries:Object.keys(parts).sort(),previewAtlasAndMapExact:true,replayExact:true},sameLookupAndCells:true})
 }
 const after=await run('workspace.inspect')
 assert.equal(before.version,after.version);assert.deepEqual(before.result,after.result)
 assert.deepEqual((await go('style.get')).style,style)
 assert.equal(sha(bytes((await go('tileset.preview',{assetId:map.id})).data)),sha(bytes(stored.data)))
 assert.equal(sha(bytes((await go('scene.stage.preview',{assetId:source.sceneId})).data)),source.sceneSha256)
 const report={sourceSha256:source.sourceSha256,sceneSha256:source.sceneSha256,originalStyleLock:style.locked,
  originalSoilRamp:style.materials.soil,experimentSoilRamp:mutedSoil,canonical,approved,swatches:uniqueNew,baselineSeed:73,independentSeed:509,
  sourceProjectAndExistingMapUnchanged:true,automaticArtScore:false,rewardUnits:0,productionChanged:false,results}
 await writeFile(join(output,'proof.json'),JSON.stringify(report,null,2)+'\n')
 console.log(JSON.stringify(results.map(r=>({seed:r.seed,variants:Object.fromEntries(['rev7','rev9','strict','candidate'].map(k=>[k,{effective:r[k].map.effectiveColorsAtLeastOnePercent,atlasColors:r[k].atlas.distinctColors,top:r[k].map.mostUsed.slice(0,4)}])),distancesFromRev7:r.distancesFromRev7,exportSha256:r.export.sha256})),null,2))
}finally {app.close()}
