import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {Engine} from '../core/index.js'
import {decode,bitmap,set} from '../core/raster.js'
import {measureInternalStrongCollapse} from '../core/material-detail-mapping.js'
const file=n=>fs.readFileSync(new URL('../sample/reference-visible-surface/'+n,import.meta.url))
const colors=['#694936','#896047','#b18b52','#d9a36a','#e0b969','#eac58a','#f1d79a']
const safe=['#342a32',...colors]
function fixture(t){
 const e=new Engine(':memory:');t.after(()=>e.store.db.close())
 const call=(tool,args={})=>{const r=e.call(tool,args);assert.ok(r.ok,r.error?.message);return r}
 const projectId=call('project.import_file',{data:fs.readFileSync(new URL('../sample/asset-production-pro/pilot2/willow-market.spriteforge',import.meta.url)).toString('base64')}).result.id
 const run=(tool,args={})=>call(tool,{projectId,...args}),raw=(tool,args={})=>e.call(tool,{projectId,...args}),ver=()=>run('workspace.inspect').version
 const a=run('image.import',{name:'Sarcophagus',png:file('sarcophagus-sealed.png').toString('base64')}).result.asset
 const p={assetId:a.id,layerIds:[a.layers[0].id],colors:JSON.parse(file('sarcophagus-proof.json')).colors}
 const preview=run('material_masks.preview',p)
 const mask=run('material_masks.save',{...p,name:'Ocher',fingerprint:preview.result.fingerprint,expectedVersion:preview.version}).result.maskId
 run('material_masks.activate',{assetId:a.id,maskId:mask})
 const req={assetId:a.id,layerId:a.layers[0].id,name:'Detail',expectedVersion:ver()},split=run('reference_component.preview',req)
 const s=run('reference_component.apply',{...req,fingerprint:split.result.fingerprint}).result
 const style=run('style_profile.export').result.profile.style
 run('style.update',{patch:{materials:{...style.materials,metal:[colors[0],colors[2],colors[4],colors[6]]}}})
 const args={assetId:s.assetId,parts:[{layerId:s.layerId,projectMaterial:'metal',mode:'relative-lightness',detailPalette:colors}],expectedVersion:ver()}
 return {e,run,raw,ver,args,projectId,source:a.id}
}
test('actual 7-tone sarcophagus default remains byte exact; impossible contact request refuses without mutation',t=>{
 const {e,run,raw,args,projectId}=fixture(t),old=e.store.load(projectId).p
 const legacy=run('reference_style.adapt_preview',args).result
 assert.deepEqual(decode(Buffer.from(legacy.after,'base64')),decode(file('style/sarcophagus-style-after.png')))
 assert.equal(legacy.reversedEdges.count,3)
 const request={...args,parts:[{...args.parts[0],preserveContacts:true}]}
 assert.match(raw('reference_style.adapt_preview',request).error.message,/No ordered detail palette assignment/)
 assert.deepEqual(e.store.load(projectId).p,old)
 assert.match(raw('reference_style.adapt_preview',{...request,parts:[{...request.parts[0],detailPalette:undefined}]}).error.message,/one explicit isolated material/)
})
test('same 8 approved candidate colors and unchanged project ramp: fixed contacts preserved or no unsafe draft; source, mask and Undo verified',t=>{
 const {e,run,raw,args,projectId}=fixture(t),old=e.store.load(projectId).p
 const legacyArgs={...args,parts:[{...args.parts[0],detailPalette:safe}]},legacy=run('reference_style.adapt_preview',legacyArgs).result
 const req={...legacyArgs,parts:[{...legacyArgs.parts[0],preserveContacts:true}]}
 assert.equal(legacy.reversedEdges.count,3)
 const p=run('reference_style.adapt_preview',req).result,part=p.parts[0]
 assert.equal(part.contactContrast.baseline.strongEdges,122)
 assert.equal(part.contactContrast.proposed.reversedStrongEdges,0);assert.equal(part.contactContrast.proposed.collapsedStrongEdges,0)
 assert.ok(part.detailContrast.proposed.collapsedStrongEdges<=legacy.parts[0].detailContrast.proposed.collapsedStrongEdges)
 assert.equal(p.reversedEdges.count,0)
 assert.equal(p.changedPixels,292)
 assert.ok(part.usedRampColors.includes('#342a32'))
 assert.equal(run('reference_style.adapt_preview',req).result.fingerprint,p.fingerprint)
 assert.deepEqual(e.store.load(projectId).p,old)
 const s=run('reference_style.adapt_apply',{...req,approved:true,fingerprint:p.fingerprint})
 assert.equal(s.version,req.expectedVersion+1)
 assert.equal(run('render.preview',{assetId:s.result.assetId}).result.data,p.after)
 assert.deepEqual(e.store.load(projectId).p.assets[args.assetId],old.assets[args.assetId])
 run('history.undo');assert.deepEqual(e.store.load(projectId).p,old)
})

test('guard metric distinguishes near-collapsed internal contrast from legacy distinct RGB',()=>{
 const im=bitmap(2,1);set(im,0,0,[32,32,32,255]);set(im,1,0,[128,128,128,255])
 const mask=new Uint8Array([1,1])
 assert.equal(measureInternalStrongCollapse(im,mask,new Map([[0x202020,0x808080],[0x808080,0x818181]])),1)
 assert.equal(measureInternalStrongCollapse(im,mask,new Map([[0x202020,0x808080],[0x808080,0xa0a0a0]])),0)
})
