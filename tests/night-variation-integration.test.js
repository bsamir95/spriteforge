import test from 'node:test';
import {createHash} from "node:crypto";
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

test('actual new native architecture, vegetation and two body families stage together with exact doorway approach and frozen scene pixels',()=>scope(dir=>{
 const config=JSON.parse(fs.readFileSync('sample/night-variation-integration/final-layout.json'));
 const proof=composeVariationScene(config,dir);
 assert.equal(proof.sourceProjectCount,6);assert.equal(proof.sourceCompositeFramesExact,210);assert.equal(proof.sourceLayerFramesExact,3092);assert.equal(proof.reopenedFramesExact,218);
 assert.equal(proof.styleAuditFrames,119);assert.equal(proof.manifest.props.length,31);assert.equal(proof.sourceRastersUnchanged,true);assert.equal(proof.engineManifestExact,true);
 assert.equal(proof.entries.filter(p=>p.role==='building').length,3);assert.equal(proof.entries.filter(p=>p.role==='contact-shadow').length,3);assert.ok(proof.entries.find(p=>p.staticPoseOf));
 assert.equal(new Set(proof.entries.filter(p=>p.role==='tree').map(p=>p.id)).size,4);
 const manifest=JSON.parse(fs.readFileSync('sample/night-building-clearance/manifest.json'));
 for(const a of manifest.assets){const opening=a.openings.find(o=>o.kind==='door');const entry=proof.entries.find(p=>p.id===a.assetId);assert.ok(opening?.clearance&&entry);
  assert.equal(opening.clearance.nativeWidth,20);assert.equal(opening.clearance.nativeHeight,30);assert.equal(opening.clearance.requiredPixels,600);assert.equal(opening.clearance.visiblePixels,600);
  const world=[entry.worldAnchor[0]-entry.nativeAnchor[0]+opening.foot[0],entry.worldAnchor[1]-entry.nativeAnchor[1]+opening.foot[1]];
  assert.deepEqual(config.entrances[a.slug],world);assert.ok(config.paths.some(p=>{const n=p.at(-1);return n.x===world[0]&&n.y>=world[1]+1&&n.y<=world[1]+4;}));
 }
 assert.equal(proof.manifest.player.walkSpeed,20);assert.equal(proof.manifest.player.walkProjectionY,.5);assert.deepEqual(Object.keys(proof.manifest.player.views),['down','left','right','up']);
 const checks=proof.styleAudit.flatMap(p=>p.entries);assert.ok(checks.every(r=>r.artReview==='required'));assert.equal(checks.filter(r=>r.checks.worldScale==='mismatch').length,6); // legacy context metadata, never silently rewritten
 const bytes=fs.readFileSync(path.join(dir,'scene-native.png'));
 assert.equal(createHash('sha256').update(bytes).digest('hex'),'c879edc2476808dfb0be2b5a42627af71cab9b5a986b979836c544fb45148a48');
}));
