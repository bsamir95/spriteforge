import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {studio} from '../../sdk.js';
const dir=resolve(process.argv[2]??'sample/release-06-winter-props');
const m=JSON.parse(readFileSync(join(dir,'manifest.json'),'utf8'));
const hash=b=>createHash('sha256').update(b).digest('hex');
const studio1=studio({database:':memory:'});
let assetCount=0,layerCount=0;
try {
 for(const a of m.assets){
  const bytes=readFileSync(join(dir,a.archive));assert.equal(hash(bytes),a.archiveSha256);
  const fresh=(await studio1.call('project.create',{name:'Editable verification: '+a.slug})).result.id;
  const go=(tool,args={})=>studio1.call(tool,{projectId:fresh,...args});
  const data=bytes.toString('base64');
  const preview=await go('editable_asset.preview',{data});
  const assetId=(await go('editable_asset.restore',{data,fingerprint:preview.result.fingerprint,expectedVersion:preview.version})).result.assetId;
  const opened=(await go('asset.inspect',{assetId})).result.asset;
  assert.deepEqual(opened.anchor,a.normalizedAnchor);assert.deepEqual(opened.collision,a.collision);
  assert.equal(opened.layers.length,a.layerCount);assert.equal(opened.frames.length,1);
  assert.equal(hash(Buffer.from((await go('render.preview',{assetId})).result.data,'base64')),a.nativeSha256);
  for(const [i,layer] of opened.layers.entries()){
   assert.equal(layer.name,a.layers[i].name);
   assert.equal(hash(Buffer.from((await go('render.preview',{assetId,layerId:layer.id})).result.data,'base64')),a.layers[i].sha256);
   layerCount++;
  }
  assetCount++;
 }
 const report={nativeEditableArchiveRoundTrips:assetCount,isolatedLayerPixelsExact:layerCount,anchorCollisionExact:assetCount};
 writeFileSync(join(dir,'editable-roundtrip.json'),JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify(report));
}finally{studio1.close()}
