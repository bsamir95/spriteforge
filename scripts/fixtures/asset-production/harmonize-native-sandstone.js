import {studio} from '../../../sdk.js'
import {decode} from '../../../core/raster.js'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {join,resolve} from 'node:path'
import assert from 'node:assert/strict'
const sourceFile=process.argv[2],out=resolve(process.argv[3]??'output/pilot21-sandstone');mkdirSync(out,{recursive:true})
const app=studio({database:':memory:'}),projectId=(await app.call('project.create',{name:'Native muted sandstone shelf'})).result.id
const call=(tool,args={})=>app.call(tool,{projectId,...args}),go=(tool,args={})=>call(tool,args).then(r=>r.result)
const data=readFileSync(sourceFile).toString('base64'),p=await call('editable_asset.preview',{data}),restored=await call('editable_asset.restore',{data,fingerprint:p.result.fingerprint,expectedVersion:p.version})
const originalId=restored.result.assetId,source=(await go('asset.inspect',{assetId:originalId})).asset
const before=(await go('render.preview',{assetId:originalId})).data,im=decode(Buffer.from(before,'base64'))
const {asset:copy}=await go('asset.duplicate',{assetId:originalId,name:source.name+' · quiet warm stone'}),assetId=copy.id
// Hand-picked material-role ramps. No global nearest quantization.
const stone={'342a32':'514e45','503c42':'625a50','51505b':'605e55','6b6870':'77746a','8a8580':'8d897a','ada49a':'aaa18c','d1c5b0':'c2b59d','e0b969':'bca476','b18b52':'a38e68','f1d79a':'d7c49d','d9a36a':'bc9d75','eac58a':'d3bb92'}
const moss={'28483d':'355343','3e6548':'456748','58804d':'60824f','79a15a':'7d9b5a','a9bc72':'a5b56f'}
const moves=[]
for(const l of copy.layers){
 if(/shadow/i.test(l.name))continue
 const b=decode(Buffer.from((await go('render.preview',{assetId,layerId:l.id})).data,'base64')),runs=[]
 const ink=(x,y)=>{const i=(y*b.w+x)*4;if(b.data[i+3]!==255)return null;const c=b.data.subarray(i,i+3).toString('hex');return stone[c]||moss[c]?'#'+(stone[c]||moss[c]):null}
 for(let y=0;y<b.h;y++)for(let x=0;x<b.w;){const c=ink(x,y);if(!c){x++;continue}const begin=x;while(x<b.w&&ink(x,y)===c)x++;runs.push({x:begin,y,length:x-begin,color:c})}
 if(runs.length){const r=await go('draw.pixel_runs',{assetId,layerId:l.id,runs});moves.push({layer:l.name,count:r.changedPixels,runs:r.runs})}
}
const after=(await go('render.preview',{assetId})).data,b=decode(Buffer.from(after,'base64'));let changed=0
for(let i=0;i<im.data.length;i+=4){assert.equal(im.data[i+3],b.data[i+3]);if(!im.data.subarray(i,i+4).equals(b.data.subarray(i,i+4)))changed++}
assert.equal((await go('render.preview',{assetId:originalId})).data,before)
const final=(await go('asset.inspect',{assetId})).asset
for(const k of ['width','height','pivot','anchor','collision'])assert.deepEqual(final[k],source[k])
writeFileSync(join(out,'sandstone-before.png'),Buffer.from(before,'base64'));writeFileSync(join(out,'sandstone-after.png'),Buffer.from(after,'base64'))
const zip=(await go('editable_asset.export',{assetId})).data;writeFileSync(join(out,'sandstone-quiet.sfasset.zip'),Buffer.from(zip,'base64'))
const vp=await call('editable_asset.preview',{data:zip}),rr=await call('editable_asset.restore',{data:zip,fingerprint:vp.result.fingerprint,expectedVersion:vp.version})
assert.equal((await go('render.preview',{assetId:rr.result.assetId})).data,after)
writeFileSync(join(out,'proof.json'),JSON.stringify({sourceName:source.name,width:source.width,height:source.height,pivot:source.pivot,anchor:source.anchor,collision:source.collision,stone,moss,moves,changed,alphaExact:true,sourceExact:true,archiveExact:true},null,2));console.log('quiet sandstone changed',changed);app.close()
