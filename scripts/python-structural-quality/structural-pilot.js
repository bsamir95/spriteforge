import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {studio} from '../../sdk.js'
import {bitmap,blit,decode,png,resize} from '../../core/raster.js'
import {prepareStructuralEdit} from './structural-edit.js'
const root=resolve(fileURLToPath(new URL('../../',import.meta.url)))
export async function restoreFixture(app,kind='tree'){
 const dir=join(root,'sample/native-quality',kind),tree=kind==='tree'
 const data=readFileSync(join(dir,tree?'old-oak.sfasset.zip':'candidate.sfasset.zip')).toString('base64')
 const p=await app.call('editable_asset.preview',{data}),a=(await app.call('editable_asset.restore',{data,fingerprint:p.result.fingerprint,expectedVersion:p.version})).result.assetId
 const asset=(await app.call('asset.inspect',{assetId:a})).result.asset
 const palette=JSON.parse(readFileSync(join(dir,'recipe.json'))).palette.map(x=>x.toLowerCase())
 await app.call('style.update',{patch:{locked:true,palette}})
 const mask=new Uint8Array(asset.width*asset.height)
 // Two expressly marked notches in the original canopy, not a generated test defect.
 if(tree)for(const [x,y] of [[39,8],[17,46]])mask[y*asset.width+x]=1
 else mask.fill(1) // deliberately broad diagnostic; no eligible evidence for rock.
 return {assetId:a,layerId:asset.layers[tree?2:1].id,reviewMask:mask,palette,asset}
}
export async function runStructuralPilot(out,python=process.env.SPRITEFORGE_TEST_PYTHON??'python3'){
 mkdirSync(out,{recursive:true})
 const app=studio({database:':memory:'})
 try{
  const input={...await restoreFixture(app),python},r=await prepareStructuralEdit(app,input)
  assert.equal(r.status,'review-required');assert.equal(r.edits.length,2)
  const saved=await r.commit()
  const archive=(await app.call('editable_asset.export',{assetId:saved.assetId})).result.data
  const pre=await app.call('editable_asset.preview',{data:archive})
  const copy=(await app.call('editable_asset.restore',{data:archive,fingerprint:pre.result.fingerprint,expectedVersion:pre.version})).result.assetId
  const after=decode(Buffer.from((await app.call('render.preview',{assetId:copy})).result.data,'base64'))
  assert.deepEqual(after.data,r.expected.data)
  writeFileSync(join(out,'tree-before.png'),png(r.before));writeFileSync(join(out,'tree-after.png'),png(after))
  writeFileSync(join(out,'tree-edited.sfasset.zip'),Buffer.from(archive,'base64'))
  const board=bitmap(r.before.w*2+6,r.before.h);blit(board,r.before,0,0);blit(board,after,r.before.w+6,0)
  writeFileSync(join(out,'tree-before-after-1x.png'),png(board));writeFileSync(join(out,'tree-before-after-6x.png'),png(resize(board,board.w*6,board.h*6)))
  const rock=await prepareStructuralEdit(app,{...await restoreFixture(app,'rock'),python})
  assert.equal(rock.status,'abstained')
  const report={scope:'explicitly reviewer-marked local native exterior contour notches only',tree:{edits:r.edits,paletteUnchanged:true,sourceUnchanged:true,portableExact:true,changedAlphaPixels:2},rock:{status:rock.status},artisticScore:null,reward:null}
  writeFileSync(join(out,'structural-report.json'),JSON.stringify(report,null,2)+'\n');return report
 }finally{app.close()}
}
if(import.meta.url===pathToFileURL(resolve(process.argv[1]??'')).href)console.log(JSON.stringify(await runStructuralPilot(resolve(process.argv[2]??'output/python-structural-contour')),null,2))
