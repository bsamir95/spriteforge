import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { Engine } from '../core/index.js';
import { composeVariationScene, verifiedUnion } from '../sample/night-variation-integration/compose.mjs';
const base='sample/asset-production-pro/pilot2/willow-market.spriteforge';
const oak='sample/native-quality/tree/old-oak.spriteforge';
const baseIds=['14f1c689-202','aedd59ca-c6b'];
const treeId='1a944802-c91';
const scope=f=>{const dir=fs.mkdtempSync(path.join(os.tmpdir(),'sf-variation-'));try{return f(dir)}finally{fs.rmSync(dir,{recursive:true,force:true})}};

test('native cross-project variation scene preserves each selected editable frame and layer, palette baseline, and both engine manifests',()=>scope(dir=>{
 const config=JSON.parse(fs.readFileSync('sample/night-variation-integration/baseline-layout.json'));
 const proof=composeVariationScene(config,dir);
 assert.equal(proof.sourceProjectCount,4);assert.equal(proof.sourceCompositeFramesExact,10);assert.equal(proof.sourceLayerFramesExact,44);assert.equal(proof.reopenedFramesExact,14);
 assert.equal(proof.engineManifestExact,true);assert.equal(proof.sourceRastersUnchanged,true);
 assert.equal(proof.validation.combinations,256);assert.equal(proof.validation.unique,47);assert.equal(proof.validation.seams,0);
 assert.equal(proof.entries.length,2);assert.equal(proof.styleAuditFrames,2);
 assert.ok(proof.styleAudit.every(r=>r.profile.locked===false&&r.profile.paletteColors===28));
 assert.ok(proof.styleAudit.flatMap(r=>r.entries).every(row=>row.artReview==='required'));
 for(const name of ['scene-native.png','scene-2x.png','scene-godot.zip','scene-phaser.zip','variation-garden.spriteforge'])assert.ok(fs.statSync(path.join(dir,name)).size>0);
}));

test('pilot union rejects conflicting identities, and identical duplicate archives retain one asset without source rewrites',()=>scope(dir=>{
 const e=new Engine(':memory:');try{
 const root=[{file:base,assetIds:baseIds},{file:oak,assetIds:[treeId]}];
 const exact=verifiedUnion(e,[...root,root[1]]);assert.equal(exact.origin.size,3);assert.equal(exact.composites,3);
 const other=JSON.parse(fs.readFileSync(oak));other.project.assets[treeId].name='Conflicting title';const different=path.join(dir,'conflict.spriteforge');fs.writeFileSync(different,JSON.stringify(other));
 assert.throws(()=>verifiedUnion(e,[...root,{file:different,assetIds:[treeId]}]),/Conflicting source asset identity/);
 assert.throws(()=>verifiedUnion(e,[root[0],{file:oak,assetIds:['missing-id']}]),/Missing selected asset dependency/);
 }finally{e.store.db.close()}
}));
