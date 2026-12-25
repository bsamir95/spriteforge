import assert from 'node:assert/strict'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {createHash} from 'node:crypto'
import {studio} from '../../sdk.js'
import {auditStylePackBatches} from './audit.js'
const recipe=JSON.parse(await readFile('scripts/style-dna-pack/pilot-recipe.json','utf8')),src=await readFile(recipe.source)
const hash=b=>createHash('sha256').update(b).digest('hex')
assert.equal(hash(src),recipe.sourceSha256)
const out=resolve(process.argv[2]??'sample/style-dna-pack')
const app=studio({database:':memory:'})
try {
 const projectId=(await app.call('project.import_file',{data:src.toString('base64')})).result.id
 const bound={call:(tool,args={})=>app.call(tool,{projectId,...args})}
 const initial=await bound.call('workspace.inspect')
 const hero=recipe.entries.find(e=>e.role==='character')
 const actor=(await bound.call('asset.inspect',{assetId:hero.assetId})).result.asset
 assert.equal(actor.frames.length,74)
 const entries=recipe.entries.filter(e=>e!==hero).concat(actor.frames.map((_,frame)=>({...hero,frame}))).map(e=>({...e,expectedGridStep:1}))
 assert.equal(entries.length,87)
 const audit=await auditStylePackBatches(bound,{entries,requireLockedPalette:true})
 const final=await bound.call('workspace.inspect')
 assert.equal(final.version,initial.version);assert.deepEqual(final.result,initial.result)
 const scene=(await bound.call('scene.stage.preview',{assetId:recipe.sceneId})).result
 assert.equal(hash(Buffer.from(scene.data,'base64')),recipe.sceneSha256)
 const actorRows=audit.entries.filter(r=>r.assetId===actor.id)
 assert.equal(actorRows.length,74)
 const stats={minMembership:Math.min(...actorRows.map(r=>r.palette.membershipRatio)),maxMembership:Math.max(...actorRows.map(r=>r.palette.membershipRatio)),
  allFramesOutsidePalette:actorRows.every(r=>r.palette.outsidePixels>0),tileSizeMismatchFrames:actorRows.filter(r=>r.checks.tileSize==='mismatch').length,
  visibleBoundsMismatchFrames:actorRows.filter(r=>r.checks.physicalBounds==='mismatch').length}
 const report={sourceSha256:recipe.sourceSha256,sceneSha256:recipe.sceneSha256,realAssets:14,realAssetFrameEntries:87,actorFrames:74,sourceUnchanged:true,stats,audit}
 await mkdir(out,{recursive:true});await writeFile(join(out,'actor-coverage.json'),JSON.stringify(report,null,2)+'\n')
 console.log(JSON.stringify(stats))
}finally{app.close()}
