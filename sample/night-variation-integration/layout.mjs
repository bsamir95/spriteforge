// Fixed editorial arrangement of a test village; asset IDs are read from each
// actual pilot manifest (random native IDs are not hardcoded in the scene plan).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
const [buildDir,treeDir,charDir,charRoots,output]=process.argv.slice(2);
if(!output)throw Error('Usage: layout.mjs BUILDING_DIR TREE_DIR CHARACTER_DIR CHAR_ROOTS_JSON OUT_LAYOUT_JSON');
const read=(file)=>JSON.parse(fs.readFileSync(file));const building=read(path.join(buildDir,'manifest.json')),tree=read(path.join(treeDir,'manifest.json'));
const chars=read(charRoots);assert.ok(chars.player&&chars.other&&chars.portable&&chars.assetIds.length>=8);
const baseAssetIds=['0ea42091-ebe'];
const yardIds=['c7b98649-c43','7dabaafc-886'];
const quiet=['1b1af42f-46b','90a9270d-c08','6f546216-80d','1caf7d56-759','a2ef46d8-def','8c6edc6b-dd9'];
const herb=['bef40d06-9d8','534858a7-047','ee6cf748-969','d3a92846-526'];
const sources=[{file:'sample/asset-production-pro/pilot12-undergrowth/woodland-undergrowth.spriteforge',assetIds:herb},
 {file:'sample/asset-production-pro/pilot14-grounding/mature-yard-grounding.spriteforge',assetIds:[...yardIds,...quiet]},
 {file:path.join(buildDir,'night-architecture.spriteforge'),assetIds:building.assets.map(a=>a.assetId)},
 {file:path.join(treeDir,'riverside-grove.spriteforge'),assetIds:[...tree.assets.map(a=>a.id),...Object.values(tree.sourceModules).map(a=>a.id)]},
 {file:path.join(charDir,chars.portable),assetIds:chars.assetIds}];
const terrain={foregroundAssetId:quiet[5],foregroundVariantAssetIds:quiet.slice(3,5),backgroundAssetId:quiet[1],backgroundVariantAssetIds:[quiet[0],quiet[2]]};
const p=(x,y,width)=>({x,y,width}),props=[],entrances={};
const house=(slug,x,y)=>{const a=building.assets.find(a=>a.slug===slug);assert.ok(a,slug);assert.ok(a.doorFoot,'Missing projected door foot '+slug);entrances[slug]=[x-a.groundAnchor[0]+a.doorFoot[0],y-a.groundAnchor[1]+a.doorFoot[1]];props.push({id:a.assetId,role:'building',x,y,anchor:a.groundAnchor,contactShadow:true,sourceLighting:'Upper left',sourcePerspective:'Three-quarter',allowPartialAlpha:false,physicalBoundsCells:{width:[2.5,6.5],height:[2,5.5]}})};
const arbor=(slug,x,y)=>{const a=tree.assets.find(a=>a.slug===slug);assert.ok(a,slug);props.push({id:a.id,role:'tree',x,y,anchor:a.anchor,sourceLighting:'Upper left',sourcePerspective:'Three-quarter',physicalBoundsCells:{width:[0.75,3.5],height:[1.5,4]},collisionFootprints:[{dx:Math.round(a.collision.x+a.collision.width/2-a.anchor[0]),dy:Math.round(a.collision.y+a.collision.height/2-a.anchor[1]),width:a.collision.width,height:a.collision.height}],footprintNote:'Native author width/height; center rounded to the nearest whole pixel for the existing ordinary prop contract (max 0.5px).'});};
const prop=(id,role,x,y,collision,allowPartialAlpha=false)=>props.push({id,role,x,y,...(collision?{collision}:{}),allowPartialAlpha});
// Tall trees frame the buildings from behind; near trees form irregular clusters.
arbor('lombardy-poplar',73,120);arbor('wind-shaped-poplar',267,113);arbor('weeping-willow',454,135);arbor('lombardy-poplar',692,145);
house('barn',148,203);house('chapel',384,184);house('workshop',604,385);
arbor('storm-snag',60,347);arbor('weeping-willow',699,341);arbor('wind-shaped-poplar',493,447);arbor('storm-snag',111,478);
prop(baseAssetIds[0],'rock',638,438,{width:16,height:9},true);prop(baseAssetIds[0],'rock',99,142,{width:15,height:8},true);
prop(yardIds[1],'woodpile',209,207,{width:26,height:6});prop(yardIds[1],'woodpile',653,386,{width:26,height:6});
prop(yardIds[0],'stone step',entrances.chapel[0],entrances.chapel[1]+6);
prop(yardIds[0],'stone step',entrances.workshop[0],entrances.workshop[1]+6);
prop(herb[0],'fern',57,319);prop(herb[0],'fern',702,321);prop(herb[2],'flower',425,290);prop(herb[1],'tuft',351,206);prop(herb[3],'bush',505,416);prop(herb[3],'bush',76,151);prop(herb[1],'tuft',604,453);prop(herb[2],'flower',164,466);prop(herb[0],'fern',210,182);prop(herb[2],'flower',675,409);
// The second body is shown at native scale as an idle prop for comparison,
// not as an NPC with simulated AI. Its full directional set is also audited.
props.push({id:chars.other,role:'character',x:500,y:280,staticPose:true,sourceLighting:'Upper left',sourcePerspective:'Three-quarter'});
const layout={columns:24,rows:17,spawn:[11,13],sources,entrances,baseAssetIds,terrain,props,player:{id:chars.player,walkSpeed:chars.walkSpeed,walkProjectionY:chars.walkProjectionY},additionalCharacterIds:[chars.other],paths:[
 [p(0,290,19),p(94,288,23),p(201,261,29),p(350,285,31),p(478,268,27),p(590,276,25),p(686,266,20),p(767,285,18)],
 [p(351,543,20),p(359,466,25),p(345,391,27),p(339,336,29),p(350,285,31)],
 [p(201,261,25),p(157,242,24),p(entrances.barn[0],entrances.barn[1]+3,21)],
 [p(350,285,27),p(364,248,22),p(378,211,20),p(entrances.chapel[0],entrances.chapel[1]+4,19)],
 [p(345,391,27),p(413,401,24),p(477,401,23),p(525,419,22),p(560,420,22),p(entrances.workshop[0],entrances.workshop[1]+4,20)]
]};
fs.writeFileSync(output,JSON.stringify(layout,null,2)+'\n');
