import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,readFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {spawnSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
import {Engine,list,tools} from '../core/index.js'
import {studio} from '../sdk.js'
import {testServer} from '../scripts/test-server.js'
const frozen=JSON.parse(readFileSync(new URL('./fixtures/workflow-tool-contracts-e9f24c2.json',import.meta.url)))
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex')
// Explicit, reviewed additive input-only revisions since e9f24c2: 6bc1c9c
// added optional scene player settings; anatomy review adds one optional field.
// Preserve the original frozen oracle and still assert all original properties,
// required fields, IDs, output, annotations and order exactly.
const additions={
 'quality.audit_animation':'3973de18020c6b4e13066168633f64e8a22af69daa4d77fef3c43f5ac07b6130',
 'scene.stage.preview':'c6677c69fc41ac7c241b9a97c57aa77547ad4ff9cba8b5b74a268b89287da9f3',
 'scene.stage.compare_styles':'52b56bc7354b0d0761de9b36480cf0dee8c982ad06ec8a301a96345d506079b1',
 'scene.stage.save':'a9fbf0a727277dac9f81d29dd5eea2f09beb5e3d8c7e7fbbd7f342dbbe9bf686',
 'scene.stage.export':'9c8784d2bff9da7be6d9ad422f2f42a0ff8e88ab13880b90ee632a91ffcaf641',
 'scene.prop_variants.preview':'d56e9dfad1a6b0a8824f5e8d1552dc8d1208f2a5ae9af4cb7285a0480e0dd980',
 'scene.prop_brush.preview':'955371fab6ee5f564e58423ef57795987fd7bb55dfac14504114ef4b2ba231cf',
 'scene.prop_brush_preset.preview':'831ca662168f522e747ac728393e2e81996591d4187d3c09a2cc9d320e1d2156',
}
// Current projection addition is one optional property on seven existing
// scene tools. Prove both this reviewed schema and the previous reviewed
// schema before comparing back to the untouched historical registry fixture.
const projectionAdditions={
 'scene.stage.preview':'689b4723faacd6ab6451946c2ea9cbd86d474aac143465fc4b5e51411602caff',
 'scene.stage.compare_styles':'64b7e83b4ac5aafe343ea72d559c385930637cf1a8876a2b389b7c0ca8f3b9d1',
 'scene.stage.save':'6c24782b3fe0f3cba62ff48c7c75e6057e5163e123c722f601fd164c88d06ca1',
 'scene.stage.export':'6a34b9a11ee19676f32296931ff25c0b9d311f2d854e643affacf58ec61265bd',
 'scene.prop_variants.preview':'b5ca1f7c7a07c7946e0a8cac405daf0aba115e5254ff3d081a2a6ecec83e9b96',
 'scene.prop_brush.preview':'754bf210ec38225fa9eb4fbe8036bcfb788384cc5f304a9b1ba6f87803b8e7c5',
 'scene.prop_brush_preset.preview':'dbf403b787904b713f6546447ec6a77727cb0e9e797f50e84dfc4ff69fe25aac',
}
// Explicit eight-direction playback adds one optional literal only.
const directionAdditions={
 'scene.stage.preview':'65625eacb0abe300612d5f0041faaaf8d880c84d1af150f8700fc724dd2e5f8c',
 'scene.stage.compare_styles':'367365565b45267270f5944507213c937f02beb8ee79a343e3c565a85f7d7a58',
 'scene.stage.save':'13ffcb632ebb02a14c061f4fb008d8f68916ce7db0cbb2e86c49b1f71b5b583b',
 'scene.stage.export':'61482d96f22465e67d20a06942adfd3b712e71ca888baa3cbde98514cce4073f',
 'scene.prop_variants.preview':'8fa871a2fe11be7c1e0c9d49be8ebec01c4c9c22d6e3d0e73a5a712d2873122d',
 'scene.prop_brush.preview':'c5cbd90fb68a8701b9b3f92534d3fe78990ac3434cbdc41014bf0dce65beb251',
 'scene.prop_brush_preset.preview':'17a9b4f9f2fdabaa307e150283d809ca500662f97af3c734b9cb282059f73f83',
}
// Optional source edge preservation keeps both reviewed variant recipe
// contracts otherwise exact, including the historical default strict schema.
const variantEdgeAdditions={
 'character.preview_variants':'32668d85e2b730db5c4b70394eb88cc45a44446b0917b554f55dfede4d19bad4',
 'character.create_variants':'d9eb150b55f64553bc159afba7925376a0858cb023517f90883b009b43ab83aa',
}
// One explicit optional run speed, only the seven scene-embedded schemas.
const runAdditions={
 'scene.stage.preview':'afd5b063a0db80e45a88dc59e145085cd01d4f3e3a4c29ef046a2b208f0975fc',
 'scene.stage.compare_styles':'45e20042de9326661e47a2e0ed062e0625cfb37564c7e41530e6b84b41f2bc02',
 'scene.stage.save':'9812b4f806d5108dc970338eee5e46ee9164f456d8f395a629073ba37a53774c',
 'scene.stage.export':'225fd88021961013346a5aca4e431d1c29e4f92163049e0e69bbd51a69e91e03',
 'scene.prop_variants.preview':'93e113343a0115b8eee75831487f353e1d826fe99cc3f95fccb8b0093e414b2e',
 'scene.prop_brush.preview':'044cfad3d37e6b6078d47d07cc2d42ec4b90512e7568156ec32338635b59ad0c',
 'scene.prop_brush_preset.preview':'99b6985e73a512bc7e9d35934570e30d7f46379714235d3b34fce27d743e9ec6',
}
// Optional reviewed carry configuration; the previous Run contract remains exact.
const carryAdditions={
 'scene.stage.preview':'b04a1a37f12b1625e6ddef4e9b6084ffab14a7c60bb9f307d73931c05211e8d4',
 'scene.stage.compare_styles':'30b26a9a818ad34db7f0bd0722bf1944f992f3d0fd17411c2af15c194640ac0c',
 'scene.stage.save':'b0cea61755179005d78133ed4d878ec301a38d984d1e2c7a179d0989a0197b1c',
 'scene.stage.export':'626515fd28980c12eaf42d9f67422f23b20bce7fd04855287632dc1060c004b7',
 'scene.prop_variants.preview':'9015afe162d2c5fa9914a5978a51c3e717bf4883bf6ac8a976cfe89b8e229a2c',
 'scene.prop_brush.preview':'877184956cabcae08d1d975c281853d4257581ea98c8d7adb9f1cf05af1aefb5',
 'scene.prop_brush_preset.preview':'d151b72c01192a80d629d330f0c60b318f8a307fb68c1aacad9f056a415493dd',
}
// Explicit three-direction mode is one optional literal on the existing carry object.
const directionalCarryAdditions={
 'scene.stage.preview':'b935802d1c4b0be235009af284e65d0a1cbe31b9414b07f38b8055e6b69b8b23',
 'scene.stage.compare_styles':'1d34244d3a7a8ae7f67c712e1d8ff258deb85398dc08f17820b304daee03b4b8',
 'scene.stage.save':'5ac6fab6e85a483d0d8111704c0d32af7193d47473e179c39ef39ca2879a4d92',
 'scene.stage.export':'427f143623be639854eb7ed3581056608f4a83bec0607d4bd720a9317c19168a',
 'scene.prop_variants.preview':'126800429dd459fc7d1b2c15e121bcbd634bee070cdde23c87c10bac1ff47ff3',
 'scene.prop_brush.preview':'0e474b1d362ee4d86cda8982ae32ab83617127c4751f71c08aaa00fb2bfe111f',
 'scene.prop_brush_preset.preview':'fad3f20e58680870c2804b144ad55182917d78a1d0fc89a00624c87c6960411e',
}
// Field scene opt-in is one schema addition, preserving every previous tool.
const fieldAdditions={
 'scene.stage.preview':'35077112fae0f7833156382dd15f44bbd88b9de0050f626126acf65b6efe23ea',
 'scene.stage.compare_styles':'ba1ec00285ce7f96b7e777821097ba28c94fa83bf0b83772c97fa5c1fd4806c0',
 'scene.stage.save':'87cee6c263126fefb40559304cc18d16f49daa42ffa2db57fafe872ee055395e',
 'scene.stage.export':'9f740fc64f0371944baf982f7c23c00f6478885eb20f9717aa9adaf58896edb2',
 'scene.prop_variants.preview':'591a2c06cb70a97ac915c223d9eaf2f74ad63d962ae9fceea19416039540b098',
 'scene.prop_brush.preview':'81b3d55eede5ebaa189f127e331be113b177ca9f3077eecdd165e796fddcb726',
 'scene.prop_brush_preset.preview':'b4a3d0e9e3b1593b2af613cd356e1dcc8c65df66f1c881c16afcc0ef2a7df7c4',
}
// Add one explicit third field facing without changing the legacy literal
// contract or any of the seven existing schema shapes.
const threeFieldAdditions={
 'scene.stage.preview':'a903bb8769581ca919ff18b4c6556ad7d2d72f89348adc0170f6bda6e6438b59',
 'scene.stage.compare_styles':'dee134b44c221b0576a2dedc1a35f2fcb2f0bd9b635c372bb542f3e5ed219701',
 'scene.stage.save':'7874c3510a7e732db8ae4773241671a68a7312765173b0a8a08d6eee10caea9f',
 'scene.stage.export':'cd93563b5605c825ba6325b6f5f6c6c65e01febb7437dd4f2eed573314706537',
 'scene.prop_variants.preview':'5bccb40d3f32d696ab55e13689d5d0788eec70d4cafb63db6aff3029d20b32b5',
 'scene.prop_brush.preview':'0303861a43ef0bb8b40982f178d77c9a01c03bd8d4bdb2136a4b1f031c5dd258',
 'scene.prop_brush_preset.preview':'f032f63c017d04ce5a2913b1ea3800902744f50452fd37e4147f638f2d36a75d',
}
// Optional native cultivation child object only. Normalize it away and
// continue checking the complete historical three-facing descriptor.
const cultivationAdditions={
 'scene.stage.preview':'c98337f8007e6c33addb9d2d696db60b8fb7284bc337b2da1739a928a30a49a9',
 'scene.stage.compare_styles':'b9f6fef3b8591e699b79c022db24ea1a85e344c1485505634fccdb610c8f3ea8',
 'scene.stage.save':'09b91248e227d99e64d5b20e451d5fb1b7636b0cddf5648ac9988a6ed715ea7f',
 'scene.stage.export':'0aa8d5a4730c02345867e3a563bf155fb3adfcb9471e0cb94e10f0dcd0ec5b73',
 'scene.prop_variants.preview':'d51a99629f0a9ebb4cb67a27a413f7e6d044b7f2a6aed8d8d010dc5b7e3aa573',
 'scene.prop_brush.preview':'01f8787e8118ecd587a8fd8e6d099080da1c22c9b6883f63c4a23132260cb20e',
 'scene.prop_brush_preset.preview':'e72a19a49ebc546089630400cfced777a11b5b8800f5fd632dcbd0b1aea05bde',
}
// Reviewed optional native region, plane-label, and animated decor inputs.
// Strip only these exact properties before applying the prior immutable oracle.
const nativeRegionAdditions={
 'material_relief.preview':['851c28cf5a992069811b72acf3326add131ae15d8ffd44f28127808464d8c26f','guidePlaneLayerId'],
 'material_relief.apply':['536b1d7faa39be623648d128d1f72eed4579791ad0d4feca7db038f45f2242a6','guidePlaneLayerId'],
 'material_masks.preview':['7608ff032b0885c59d9433fb0018022780c431af0a4701c302f3d4d259111e4d','ownership'],
 'material_masks.save':['9fddc235a6bef776167cebe127cd4a209ef3bee29c3af093eefb35d9c7296412','ownership'],
 'scene.stage.preview':['26debc2cb70b5c85b848026f6cc22fc33a675accfe6bbef2cd602b0e1b688fe2','animation'],
 'scene.stage.compare_styles':['c0f53f7ae10f28c8fbaf28ce5f729bafe96d6767b268a921215d016809b3a685','animation'],
 'scene.stage.save':['f0c109045f6898647510bc491a86ecc50cb970e69281e3ba44a706b41e959f35','animation'],
 'scene.stage.export':['55da7d74771d510ad9c2901a93ab4dec837f1c44a6c64c7a150225d0dddc7311','animation'],
 'scene.prop_variants.preview':['48d2299208a75c04abf18be26e0da082fce93667db5c74b3d2282651dfd3da45','animation'],
 'scene.prop_brush.preview':['eca83f198b5bca3804ede1534e0a68035f608c56277364c430ec4765605d84d7','animation'],
 'scene.prop_brush_preset.preview':['3802959f34de7d88a8fbcdc00bdd64b356cd33a22581e5b752295e117aae8a99','animation'],
}
// Reviewed 0.6 opt-in inputs. Strip only these properties, then continue
// checking the prior native-region contract and untouched frozen oracle.
const referenceReadinessAdditions={
 'pixel_refinement.approx_grid_inspect':['c91a77c2f6867465ab323ab4ed6edaaaa98dc62e322524f3aef8ed39d08729fc','includeExactAlternatives'],
 'pixel_refinement.approx_grid_preview':['eb08e09b52e3fc01fab57cf2e8a79e1f5a1382f3e160b3f3c5100e99a3673f45','includeExactAlternatives'],
 'pixel_refinement.approx_grid_create_copy':['657c2a492a8546fce8f15dbe1d34ec4d0189f9015635dc25fd6670dc21c42479','includeExactAlternatives'],
 'material_relief.preview':['baf925294c408287b4b1576e294ab94a20fe39392dd66c972883d9f829b6192d','guidePlaneMaskIds'],
 'material_relief.apply':['26b9e0d3dd36a5127bff12c34a22981b4402ed59078ba701d380a1d1793ea30b','guidePlaneMaskIds'],
 'reference_segmentation.preview':['32a27ac025d98f572cb0a5c243f61291f89c9fccceb2bc83779b009aadfc006c','sharedColorPolicy'],
 'reference_segmentation.apply':['301255f0cc9f04c4994c45751e07644fd930e0a6552bf8f11206d4397b36c7cd','sharedColorPolicy'],
}
// Disconnected candidates are read-only until individually reviewed, with
// hash-bound selection. Remove only this additive field before validating
// the previous strict-color and frozen historical contracts.
const disconnectedReviewAdditions={
 'reference_segmentation.preview':'508dd9381b12a63892db93e0679c9598f1dc9d473c2c2f44664f1889bed6b4b1',
 'reference_segmentation.apply':'39544d34ef7ff12afe75d603cfcaf9c5dc94dd8d2ffa75dc316e45d34ecb9445',
}
// Reviewed additive terrain collision rule; verify this exact contract,
 // then reconstruct the older schema before each immutable oracle check.
const terrainCollisionAdditions={
 'scene.stage.preview':'c3bb4e7ab24b7ae8ef361ebef913affa3cce2c03de5ead3a0145605ee6cac2d4',
 'scene.stage.compare_styles':'af0e0964cb7f8019cc76f3fff3aa566393f676470dd9368d61741d179cb3c6f3',
 'scene.stage.save':'76977e83ef366955db4f79e12acc804ea72255b5098943a9daded3beb589d608',
 'scene.stage.export':'558144e77262a91ff7d7cb0ddeac0e12be4a9a6af197ff1614a607971a0027cc',
 'scene.prop_variants.preview':'b41707a1d8898c3a8bf6424bf3478a64519fa64767b6befd74cc688aa6d40107',
 'scene.prop_brush.preview':'f0510463407bfbb51836b5e8be51f8cc0055091f0ce314cffd8e78d716f414c2',
 'scene.prop_brush_preset.preview':'273ccf9c6444864e6f1e357acbe97cf826343cf9ab7c36c849516d00281d4652',
}
// Reviewed optional projected graph input; no new registered tools.
const worldGraphAdditions={
 'scene.stage.preview':'874d10173448dfba0a78559152e639b5c6f55aac246070a8abe474bc74fc9fad',
 'scene.stage.compare_styles':'806c6d135de81eda7c42922c9743b90287d25e6c12e24480912f0b3fed8c5336',
 'scene.stage.save':'23a8c57daf6262768abf5a8e189a1e648f99ef6ec501a028db244b2e37e4cb3e',
 'scene.stage.export':'2272b2b4c1c9d4eafe35535929c0d3ddcda0b4996b4b47ad8d4a4679f82a2913',
}
// Reviewed constructor additions: four roof literals, optional room
// materials, and optional architecture appearance fields. Both complete
// revised descriptors and every original field remain pinned. No discovery
// wording or ranking changes are needed for the new opt-ins.
const buildingArchitectureAdditions={
 'building_constructor.preview':'63968fbd7d4e53f523d8c6d6165ba0b400cf6bc2834ddb02d08b9969ac4eec46',
 'building_constructor.apply':'597d78ab6806bdf2dc8c61693bdcb2c14bceb849fde74fd8734505bbaf262a0d',
}
const buildingSchemaGrowth=2*1104
// One explicit optional mixed pond/creek motion profile extends only the
// 16 shared waterway/world recipe descriptors. Prove the exact revised
// inputs AND reconstruct the immutable historical inputs below. No new
// tool, effect, output schema or compact startup descriptor is allowed.
const mixedFlowAdditions={
 'terrain.waterway.preview':'9538c8fed0edfe9e8b1be8ff3cc023cb3df5e94c9a811f529cda4f7168c3cea6',
 'terrain.waterway.export':'9538c8fed0edfe9e8b1be8ff3cc023cb3df5e94c9a811f529cda4f7168c3cea6',
 'terrain.waterway.motion_preview':'864ede44a043e72919baf35eaa74e68ed45e0cfb470e9e85c1e97c99977263f4',
 'terrain.waterway.motion_export':'9538c8fed0edfe9e8b1be8ff3cc023cb3df5e94c9a811f529cda4f7168c3cea6',
 'terrain.world.preview':'4a625079c12b6446c1da4f92f1603fac4e48f73c5fb92470f4f26ae831b84d1e',
 'terrain.world.stroke':'ca49355e30d35ef4a1450689001af69c1672ce6accac9e68a7f49dbc2e565903',
 'terrain.world.material_stroke':'fe6e9e4e0d55d9bdc0c1f0440d4c35d355c43f3969446730143b9adb7eb5d9be',
 'terrain.world.save':'7111b9e322006b7f964696a99ec29353bef76fb67a22f67b6663e8d601bdbd95',
 'terrain.world.export':'4a625079c12b6446c1da4f92f1603fac4e48f73c5fb92470f4f26ae831b84d1e',
 'terrain.world.motion_preview':'ef1389861568fc22494ea85c99479fa92b5f567f8051b3d026b52f2acdd9ccd3',
 'terrain.world.motion_atlas_preview':'4a625079c12b6446c1da4f92f1603fac4e48f73c5fb92470f4f26ae831b84d1e',
 'terrain.world.motion_export':'4a625079c12b6446c1da4f92f1603fac4e48f73c5fb92470f4f26ae831b84d1e',
 'terrain.world.motion_godot_export':'4a625079c12b6446c1da4f92f1603fac4e48f73c5fb92470f4f26ae831b84d1e',
 'terrain.elevation.waterfall_preview':'75d51a3b1cb24965b0a627588e299fd4f3bb3cf58c5709b1634626e8d7a7c822',
 'terrain.elevation.waterfall_export':'1160e1e5205d7cf3e41c96d7e3e3d86eeb25f8c3ff9de9086a8f06f3befa17a9',
 'terrain.world.engine_export':'f98c78d031d7942b7d0346635b709fdadec4b76642be33782058b8f345b73d88',
}
const mixedFlowSchemaGrowth=16*58
// Group palette review extends only the existing read preview. The copy
// command and frozen historical default contract are still exact.
const groupPaletteSchemaGrowth=325
const terrainMotifSchemaGrowth=199,terrainMotifDescriptionGrowth=113
// Optional mask scope only on the existing swatch and adaptation tools.
// Strip exactly the revised property before comparing the immutable oracle.
const materialMaskScopeAdditions={
 'reference_style.swatches':'6e925dc15dcdc06993ce13a9b0693dff6104ebfc7ac288b5f16f45abd36cc3dd',
 'reference_style.adapt_preview':'2a7658c216286c0d12274f97e76011d08de2c2438e2344876fea2954928b8c49',
 'reference_style.adapt_apply':'58baf7f78032841576e7ebfc19135dad31d61a071cd9add528509b7852881920',
}
const materialMaskScopeGrowth=3*157
function normalizeMaterialMaskScope(name,schema){
 if(!materialMaskScopeAdditions[name])return
 assert.equal(hash(schema),materialMaskScopeAdditions[name])
 const scope=name==='reference_style.swatches'?schema:schema.properties.parts.items
 assert.deepEqual(scope.properties.materialMaskId,{description:'Optional named material mask ID; only the reviewed canvas scope is used',type:'string',pattern:'^[a-zA-Z0-9_-]{1,64}$'})
 assert.ok(!scope.required.includes('materialMaskId'))
 const before=Buffer.byteLength(JSON.stringify(schema))
 delete scope.properties.materialMaskId
 assert.equal(before-Buffer.byteLength(JSON.stringify(schema)),157)
}
// Fixed root is one explicit optional literal on the existing scene animation.
const rootedAnimationAdditions={
 'scene.stage.preview':'93fcc8a7c249dfac85e5cbc8ed0a49aa5fe36a6cc486a7735877054bc1a38872',
 'scene.stage.compare_styles':'654925dc19329af0b7d64e6dfb85e5b57baf06238f83d31c3039e2a27eaf498f',
 'scene.stage.save':'0cf1d6fc3ef0dee7a1cba0cc5625e8a411943a57c4ae458e5cdd07eefa070311',
 'scene.stage.export':'169d1bb885eb061181011f1c7fc2fb3e4381d3aaedc5ccf8160a353c39ccf5c4',
 'scene.prop_variants.preview':'77c82d0d5ab9048dd15e9f6dbb5f8b6f286cf362818cc229e1319e0d9843990d',
 'scene.prop_brush.preview':'c94255f587e1ca2eb779d1c9091da3c063b3d40dedf1e7e77d0d80746cff035f',
 'scene.prop_brush_preset.preview':'4a042991a1bb5e64f5df94482fdf0ca2bfcfc7c8a9d9ec8f19e3b68b11d7b44f',
}
const rootedAnimationGrowth=7*55
const sharedIslandGrowth=2*257+134
const silhouetteGrowth=2*53+252
const rectangularGridAdditions={
 'pixel_refinement.grid_inspect':'8557270c00f491ca6ca9772a4908b9925e99070c5d9a132b218ecc5038dd62e7',
 'pixel_refinement.grid_preview':'ddae3c2fa32a4b1ef1da0c9c6a9daeac00e58fad82820e0657d166d736847ef4',
 'pixel_refinement.grid_create_copy':'1688886e042ebe317582861e1a921066e2f0f60863a1f463101ed432131ff557',
}
const rectangularGridGrowth=40+2*53
const partSilhouetteGrowth=2*54+227
// Reviewed swatch partition adds one literal and one optional input per
// existing material proposal descriptor; original frozen hashes stay exact.
const reviewedSwatchGrowth=2*620+138+98
const reviewedSwatchSchema={
 'reference_material.preview':'83bf5fb43f489598da0f85336fb5ef81f881d2e10edd504a610e735595b3a551',
 'reference_material.apply':'f530cd2febf7d690d8b9fcc3044d53a5f2c2b921e4057ce7e7bef1a471c8829c'
}
const entry=x=>{
 const schema=structuredClone(x.inputSchema)
 if(Object.hasOwn(reviewedSwatchSchema,x.name)){
  const bytes=Buffer.byteLength(JSON.stringify(schema))
  assert.equal(hash(schema),reviewedSwatchSchema[x.name])
  assert.ok(!schema.required.includes('swatches'))
  assert.deepEqual(schema.properties.method.enum,['appearance-v2','local-prototypes','reviewed-swatches'])
  delete schema.properties.swatches;schema.properties.method.enum.pop()
  assert.equal(bytes-Buffer.byteLength(JSON.stringify(schema)),620)
 }
 // Explicit ground-shadow effect union addition; legacy union entries, output
 // and annotations still compared against the frozen baseline.
 const groundShadowAdditions={'pixel_effect.preview':'d7c72482152d01cb03ac44e9b1e7f77f3a9e027c43d63f0ce9e39181a77705ae','pixel_effect.apply':'ec78d5567f174eaeefc3f4f4f442b32f69e4e3eabf114ef30a688783ab3632a6'}
 if(Object.hasOwn(groundShadowAdditions,x.name)){
  assert.equal(hash(schema),groundShadowAdditions[x.name])
  const bytes=Buffer.byteLength(JSON.stringify(schema)),variants=schema.properties.effect.anyOf
  assert.equal(variants[3].properties.type.const,'ground-shadow')
  assert.deepEqual(variants[3].required,['type','color','light','profile','sourceAnchor','height'])
  variants.splice(3,1)
  assert.equal(bytes-Buffer.byteLength(JSON.stringify(schema)),719)
 }

 if(Object.hasOwn(rectangularGridAdditions,x.name)){
  assert.equal(hash(schema),rectangularGridAdditions[x.name]);const bytes=Buffer.byteLength(JSON.stringify(schema))
  if(x.name.endsWith('inspect')){assert.deepEqual(schema.properties.includeRectangular,{type:'boolean'});assert.ok(!schema.required?.includes('includeRectangular'));delete schema.properties.includeRectangular;assert.equal(bytes-Buffer.byteLength(JSON.stringify(schema)),40)}
  else {const c=schema.properties.candidate;assert.deepEqual(c.properties.scaleY,{type:'integer',minimum:2,maximum:16});assert.ok(!c.required.includes('scaleY'));delete c.properties.scaleY;assert.equal(bytes-Buffer.byteLength(JSON.stringify(schema)),53)}
 }
 if(Object.hasOwn(rootedAnimationAdditions,x.name)){
  assert.equal(hash(schema),rootedAnimationAdditions[x.name])
  const anim=schema.properties.scene.properties.props.items.properties.animation
  assert.deepEqual(anim.properties.collisionMode,{type:'string',const:'fixed-root'})
  assert.ok(!anim.required.includes('collisionMode'))
  const bytes=Buffer.byteLength(JSON.stringify(schema))
  delete anim.properties.collisionMode
  assert.equal(bytes-Buffer.byteLength(JSON.stringify(schema)),55)
 }
 normalizeMaterialMaskScope(x.name,schema)
 if(x.name==='tilemap.paint'){
  const legacyDescription='Paint cells in a scene or linked tilemap and retile their immediate neighbors. Optional diamond radius 0–2 or four-connected fill of one seed.'
  assert.ok(x.description.startsWith(legacyDescription))
  assert.equal(Buffer.byteLength(x.description)-Buffer.byteLength(legacyDescription),terrainMotifDescriptionGrowth)
  assert.equal(hash(schema),'dbc7e913802f45071b24b62247e0b910c4b1288c71b601e854afc67206001922','reviewed terrain motif union')
  const legacyTerrain={type:'integer',minimum:0,maximum:1}
  assert.deepEqual(schema.properties.terrain,{anyOf:[legacyTerrain,{type:'object',properties:{motif:{minItems:1,maxItems:16,type:'array',items:{type:'string',pattern:'^[01.]{1,16}$'}}},required:['motif'],additionalProperties:false}]})
  assert.ok(schema.required.includes('terrain'))
  schema.properties.terrain=legacyTerrain
  assert.equal(Buffer.byteLength(JSON.stringify(x.inputSchema))-Buffer.byteLength(JSON.stringify(schema)),terrainMotifSchemaGrowth)
 }
 if(x.name==='pixel_refinement.palette_preview'){
  assert.equal(hash(schema),'db66f3aba24c65ee318274dc5081c4e9cba68b0bbfb323b2c0bcb64e7ed8e86c','reviewed group palette preview input')
  assert.deepEqual(schema.properties.companionAssetIds,{description:'Read-only group review with 1–7 distinct extra static standalone raster assets. Only the active asset before/after images and per-asset metrics are returned; cannot save a group copy.',minItems:1,maxItems:7,type:'array',items:{type:'string',pattern:'^[a-zA-Z0-9_-]{1,64}$'}})
  assert.ok(!schema.required.includes('companionAssetIds'))
  delete schema.properties.companionAssetIds
  assert.equal(Buffer.byteLength(JSON.stringify(x.inputSchema))-Buffer.byteLength(JSON.stringify(schema)),groupPaletteSchemaGrowth)
 }
 if(Object.hasOwn(mixedFlowAdditions,x.name)){
  assert.equal(hash(schema),mixedFlowAdditions[x.name],x.name+' reviewed optional mixed-flow input')
  const recipe=schema.properties.recipe
  const parent=x.name.startsWith('terrain.waterway.')?recipe:recipe.properties.water
  assert.deepEqual(parent.properties.motionProfile,{type:'string',const:'mixed-flow-v1'})
  assert.ok(!parent.required?.includes('motionProfile'))
  delete parent.properties.motionProfile
  assert.equal(Buffer.byteLength(JSON.stringify(x.inputSchema))-Buffer.byteLength(JSON.stringify(schema)),58,'Water profile schema growth is exact')
 }
 if(Object.hasOwn(buildingArchitectureAdditions,x.name)){
  assert.equal(hash(schema),buildingArchitectureAdditions[x.name],x.name+' reviewed architecture and character-clearance opt-ins')
  const recipe=schema.properties.recipe.properties,room=recipe.plan.properties.rooms.items,appearance=recipe.appearance
  const enumType=(...values)=>({type:'string',enum:values}),roofCover=enumType('clay-tiles','slate','thatch','wood-shake')
  const oldRoof=['gable-x','gable-y','hip','shed','flat']
  assert.deepEqual(room.properties.roof,enumType(...oldRoof,'gambrel-x','gambrel-y','barrel-x','barrel-y'))
  room.properties.roof.enum=oldRoof
  const remove=(parent,fields)=>{
   for(const [key,expected] of Object.entries(fields)){
    assert.deepEqual(parent.properties[key],expected,key)
    assert.ok(!parent.required?.includes(key),key+' must remain optional')
    delete parent.properties[key]
   }
  }
  remove(room,{roofCover,facade:enumType('timber','plaster','stone')})
  const coord={type:'integer',minimum:0,maximum:7},dimension={type:'integer',minimum:3,maximum:64}
  remove(appearance,{roofCover,windowStyle:enumType('pointed','oval','shutters','slot','none'),doorStyle:enumType('double','pointed','round'),
   ornament:enumType('stone-band','timber-brace'),gableDetail:enumType('louver','oculus'),chimney:{type:'string',const:'none'},
   entrance:{type:'object',properties:{x:coord,y:coord,side:enumType('s','e')},required:['x','y','side'],additionalProperties:false},
   doorClearance:{type:'object',properties:{width:dimension,height:dimension,margin:{default:1,type:'integer',minimum:0,maximum:4}},required:['width','height'],additionalProperties:false}})
  assert.equal(Buffer.byteLength(JSON.stringify(x.inputSchema))-Buffer.byteLength(JSON.stringify(schema)),1104,'Constructor schema growth is exact')
 }
 // The two stale discovery examples are corrected without changing any
 // accepted inputs. Check the exact reviewed descriptors, then reconstruct
 // their historical examples before comparing to the untouched oracle.
 if(x.name==='material_samples.classify'){
  assert.equal(hash(schema),'87880fa731802a720df7000ca1644fcf9aab7da9c88bd83a36ebc3d0fde02700')
  assert.deepEqual(schema.examples,[{assetId:'drawing',layerId:'ink',descriptor:'appearance-v2'}])
  schema.examples=[{assetId:'drawing',layerId:'ink',material:'wood',confirmed:true,descriptor:'appearance-v2'}]
 }
 if(x.name==='material_masks.list'){
  assert.equal(hash(schema),'a6f09b4ba00f441b5ef01b1540a1318d07ad6b635e55fa15844e1ef8b5201f7b')
  assert.deepEqual(schema.examples,[{assetId:'drawing'}])
  schema.examples=[{assetId:'drawing',layerIds:['ink'],colors:['#664432','#aa7755'],seeds:[[10,10]]}]
 }
 // Optional explicit humanoid roles; identity/default inputs remain intact.
 const bodyRoleHashes={'skeleton.retarget_dimensions':'9783024089a4f4124c85f9514351c35e743895dad893751798876de1fc156e1c',
   'character.retarget_dimensions_set':'e9b29a8be3a0986e31c2776b43c4d0b5709fc3e82fa708111843e76db533ea93'}
 if(bodyRoleHashes[x.name]){
  assert.equal(hash(schema),bodyRoleHashes[x.name],x.name+' reviewed optional body role declaration')
  const ids=['head','hips','nearFoot','farFoot','nearHand','farHand']
  assert.deepEqual(schema.properties.roles,{type:'object',properties:Object.fromEntries(ids.map(key=>[key,{type:'string',pattern:'^[a-zA-Z0-9_-]{1,64}$'}])),required:ids,additionalProperties:false,description:'Declare actual bone IDs for head and hips, and IK chain IDs (not endpoint bones) for the four independent humanoid limbs. Omit only when canonical endpoint bone IDs exist; arbitrary chain IDs are then resolved by endpoint.'})
  assert.ok(!schema.required?.includes('roles'));delete schema.properties.roles
 }
 if(x.name==='skeleton.reuse'){
  assert.equal(hash(schema),'a99534feab33319f541d7fab5be18eb3628e111757dc6a9a5954a8c62e36c137','reviewed explicit rig-only preparation input')
  assert.deepEqual(schema.properties.rigOnly,{type:'boolean'})
  assert.ok(!schema.required?.includes('rigOnly'));delete schema.properties.rigOnly
 }
 if(Object.hasOwn(worldGraphAdditions,x.name)){
  assert.equal(hash(schema),worldGraphAdditions[x.name],x.name+' reviewed graph scene opt-in')
  const scene=schema.properties.scene
  const h={type:'string',pattern:'^[a-f0-9]{64}$'}
  assert.deepEqual(scene.properties.worldGraph,{type:'object',properties:{waterMotion:{type:'boolean'},binding:{type:'object',properties:{terrain:h,recipe:h,graph:h,routing:h},required:['terrain','recipe','graph','routing'],additionalProperties:false}},additionalProperties:false})
  assert.ok(!scene.required.includes('worldGraph'));delete scene.properties.worldGraph
 }
 if(Object.hasOwn(terrainCollisionAdditions,x.name)){
  assert.equal(hash(schema),terrainCollisionAdditions[x.name],x.name+' reviewed terrain collision opt-in')
  const scene=schema.properties.scene,coord={type:'integer',minimum:0,maximum:31}
  assert.deepEqual(scene.properties.terrainCollision,{type:'object',properties:{blockedClass:{type:'string',enum:['0','1']},passable:{maxItems:1024,type:'array',items:{type:'array',items:[coord,coord],additionalItems:false,minItems:2,maxItems:2}}},required:['blockedClass','passable'],additionalProperties:false})
  assert.ok(!scene.required.includes('terrainCollision'))
  delete scene.properties.terrainCollision
 }
 // Reviewed selective pose copy/reset and frame-local attachment edits:
 // exactly one new literal and explicitly optional fields in each existing tool.
 if(x.name==='timeline.selection'){
  assert.equal(hash(schema),'1a8a14b59e434f6cf9adb2049ffbc5be571e20339f6bb9355e298a8c6e3d9a48','reviewed pose selection input')
  const ids=max=>({minItems:1,maxItems:max,type:'array',items:{type:'string',pattern:'^[a-zA-Z0-9_-]{1,64}$'}})
  assert.deepEqual(schema.properties.poseScope,{type:'object',properties:{boneIds:ids(128),channels:{minItems:1,maxItems:3,type:'array',items:{type:'string',enum:['x','y','degrees']}},chainIds:ids(64),rigIds:ids(128)},additionalProperties:false})
  assert.deepEqual(schema.properties.operation.enum,['update','duplicate','delete','apply-pose','reset-pose'])
  assert.ok(!schema.required?.includes('poseScope'))
  delete schema.properties.poseScope
  schema.properties.operation.enum.pop()
 }
 if(x.name==='character.swap_attachment'){
  assert.equal(hash(schema),'b3b913c1b4aeb2130219aba076f9f8f87ae74343e1d6faa94db7e490926edadf','reviewed frame-local attachment input')
  const index={type:'integer',minimum:0,maximum:239},id={type:'string',pattern:'^[a-zA-Z0-9_-]{1,64}$'}
  assert.deepEqual(schema.properties.indices,{minItems:1,maxItems:240,type:'array',items:index})
  assert.deepEqual(schema.properties.sourceFrame,index)
  assert.deepEqual(schema.properties.layerPairs,{minItems:1,maxItems:32,type:'array',items:{type:'object',properties:{targetLayerId:id,sourceLayerId:id},required:['targetLayerId','sourceLayerId'],additionalProperties:false}})
  assert.equal(schema.properties.slot.enum.at(-1),'custom')
  for(const key of ['indices','sourceFrame','layerPairs']){
   assert.ok(!schema.required?.includes(key))
   delete schema.properties[key]
  }
  schema.properties.slot.enum.pop()
 }
 // Retarget is a reviewed opt-in on the existing motion pack commands only.
 // Strip only the new property before matching the original motion-pack hashes.
 const retargetInputs={
  'timeline.preview_motion_pack':'42ced7cdf9745db93987b933dc122b8514ac8f29f20dafb8fc5a1fd17258c264',
  'timeline.apply_motion_pack':'9d59f8de25c09b6bad154114e81375112eb3b03619468c760361a4916f2a8a6d',
 }
 if(Object.hasOwn(retargetInputs,x.name)){
  // Link-basis FK is explicitly opt-in. Normalize only that nested property
  // before applying every previously frozen contract assertion below.
  const linkBasisInputs={
    'timeline.preview_motion_pack':'2fb7cc141d47f383f4eea29ed2e4dfe1eb00e2eb3aa8a73893bb4bccb053d008',
    'timeline.apply_motion_pack':'af83ade3675c80212525ae05c7431be16554910015a08733640a35428c3f50aa',
  }
  assert.equal(hash(schema),linkBasisInputs[x.name],x.name+' reviewed local FK link-basis input')
  assert.deepEqual(schema.properties.retarget.properties.restBasis,{type:'string',const:'link'})
  assert.ok(!schema.properties.retarget.required.includes('restBasis'));delete schema.properties.retarget.properties.restBasis
  // Optional reviewed event omission policy; old inputs remain byte-identical after removing it.
  const eventInputs={
    'timeline.preview_motion_pack':'42b5380f48d57c14447328155c2de5fafe67944971d9607aaee2f6714286fa31',
    'timeline.apply_motion_pack':'deebda620bd6471156b95ed3d11fc45a64800eb1f77abe5ade59d1d69fa464ba',
  }
  assert.equal(hash(schema),eventInputs[x.name],x.name+' reviewed event omission policy')
  assert.deepEqual(schema.properties.eventPolicy,{default:'block',type:'string',enum:['block','strip-affected']})
  assert.ok(!schema.required?.includes('eventPolicy'));delete schema.properties.eventPolicy
  // Additive, reviewed authored raster transfer on the same exact rig.
  const artworkInputs={
    'timeline.preview_motion_pack':'6584bf3e17057de921218c46e0030b859412174af728f38ee1a13d78f0c02910',
    'timeline.apply_motion_pack':'ad4e426b9c28d6e207e904b05c39f1e3da0b89c24b7703efd90d12c5ebfdd9e3',
  }
  assert.equal(hash(schema),artworkInputs[x.name],x.name+' reviewed optional artwork input')
  const layerId={type:'string',pattern:'^[a-zA-Z0-9_-]{1,64}$'}
  assert.deepEqual(schema.properties.artwork,{type:'object',properties:{
    layerPairs:{minItems:1,maxItems:256,type:'array',items:{type:'object',properties:{sourceLayerId:layerId,targetLayerId:layerId},required:['sourceLayerId','targetLayerId'],additionalProperties:false}},
    copyLayerOrder:{default:false,type:'boolean'}},required:['layerPairs'],additionalProperties:false})
  assert.ok(!schema.required?.includes('artwork'))
  delete schema.properties.artwork
  assert.equal(hash(schema),retargetInputs[x.name],x.name+' reviewed optional retarget input')
  const id={type:'string',pattern:'^[a-zA-Z0-9_-]{1,64}$'}
  const pair=(from,to)=>({type:'object',properties:{[from]:id,[to]:id},required:[from,to],additionalProperties:false})
  assert.deepEqual(schema.properties.retarget,{type:'object',properties:{
    boneMap:{minItems:1,maxItems:128,type:'array',items:pair('sourceBoneId','targetBoneId')},
    chainMap:{default:[],maxItems:64,type:'array',items:pair('sourceChainId','targetChainId')},
    rootScale:{default:1,type:'number',minimum:.125,maximum:8}},required:['boneMap'],additionalProperties:false})
  assert.ok(!schema.required?.includes('retarget'))
  delete schema.properties.retarget
 }
 if(x.name==='reference_part.preview'||x.name==='reference_part.select'){
  const shapeInputs={'reference_part.preview':'3b0d193035c31d48451b6eca304a9a5928da70eec48fb31435b2dfa9e550b867','reference_part.select':'e8aaa73a0ce3d7131c626ac7b203236bfd6aac0615036ffce4991ca2e70ac6b6'}
  assert.equal(hash(schema),shapeInputs[x.name],x.name+' reviewed ROI silhouette input')
  assert.deepEqual(schema.properties.connectivity,{type:'string',const:'silhouette'})
  assert.ok(!schema.required?.includes('connectivity'))
  const bytes=Buffer.byteLength(JSON.stringify(schema))
  delete schema.properties.connectivity
  assert.equal(bytes-Buffer.byteLength(JSON.stringify(schema)),54)
 }
 if(x.name==='reference_plane.preview'||x.name==='reference_plane.apply'){
  const silhouetteInputs={'reference_plane.preview':'c5316a8173f842dab8b0eb59cbbbe04a07c60d21559e85a4cf8eb40b61de8aa0','reference_plane.apply':'432b38b9d210c0ae474c3ae1a08cc107f13084701d96b14ea497ca03697840ab'}
  assert.equal(hash(schema),silhouetteInputs[x.name],x.name+' reviewed opt-in silhouette input')
  assert.deepEqual(schema.properties.preserveSilhouette,{type:'boolean',const:true})
  assert.ok(!schema.required?.includes('preserveSilhouette'))
  const bytes=Buffer.byteLength(JSON.stringify(schema))
  delete schema.properties.preserveSilhouette
  assert.equal(bytes-Buffer.byteLength(JSON.stringify(schema)),53)
  if(x.name==='reference_plane.apply')assert.equal(hash(schema),'705ee3fef77d7bfe3d7b232f0619646ebcf1d742ae54368785ba656161626717')
 }
 if(x.name==='reference_plane.preview'){
  assert.equal(hash(schema),'86ff34560280f4d15016f667bdb5c00b20162b728560d80eb7f3503d57786df0','reviewed lost-source diagnostic input')
  assert.deepEqual(schema.properties.includeLostMask,{type:'boolean'})
  assert.ok(!schema.required?.includes('includeLostMask'))
  delete schema.properties.includeLostMask
 }
 if(Object.hasOwn(disconnectedReviewAdditions,x.name)){
  const sharedReviewed={'reference_segmentation.preview':'3ba47db719411a0a4edb03cb2f2329d320b9dbf0282bfec6ed86d80559adfee3','reference_segmentation.apply':'fc1f4007054c68139f0cd16f5d3f19db40e360f8c7a0e52dad305731cb51c45b'}
  assert.equal(hash(schema),sharedReviewed[x.name],x.name+' reviewed shared RGB island input')
  assert.deepEqual(schema.properties.disconnectedReview.properties.sharedAssignments,{maxItems:128,type:'array',items:{type:'object',properties:{id:{type:'string',pattern:'^[a-f0-9]{64}$'},partIndex:{type:'integer',minimum:0,maximum:5}},required:['id','partIndex'],additionalProperties:false}})
  assert.ok(!schema.properties.disconnectedReview.required?.includes('sharedAssignments'))
  delete schema.properties.disconnectedReview.properties.sharedAssignments
  assert.equal(hash(schema),disconnectedReviewAdditions[x.name],x.name+' reviewed disconnected region input')
  assert.deepEqual(schema.properties.disconnectedReview,{type:'object',properties:{selectedIds:{maxItems:128,type:'array',items:{type:'string',pattern:'^[a-f0-9]{64}$'}}},additionalProperties:false})
  assert.ok(!schema.required?.includes('disconnectedReview'))
  delete schema.properties.disconnectedReview
 }
 if(x.name==='modular_assembly.preview'||x.name==='modular_assembly.apply'){
  const reviewed={'modular_assembly.preview':'1cc603a3189f3083d70c740dcadddaa0b916fc0390b7e0182b49af169ea982e0','modular_assembly.apply':'1b63278d048f8e13b10aca369259500fb04a92182c3f70cd1b757c2904bbadcd'}
  assert.equal(hash(schema),reviewed[x.name],x.name+' reviewed socket raster contact opt-in')
  const r=schema.properties.recipe
  assert.deepEqual(r.properties.contactGuard,{type:'object',properties:{radius:{type:'integer',minimum:1,maximum:8},minPixels:{type:'integer',minimum:1,maximum:64}},required:['radius','minPixels'],additionalProperties:false})
  assert.ok(!r.required?.includes('contactGuard'))
  delete r.properties.contactGuard
 }
 if(Object.hasOwn(referenceReadinessAdditions,x.name)){
  const [digest,field]=referenceReadinessAdditions[x.name]
  assert.equal(hash(schema),digest,x.name+' reviewed reference readiness opt-in')
  const expected=field==='guidePlaneMaskIds'?{minItems:2,maxItems:8,type:'array',items:{type:'string',pattern:'^[a-zA-Z0-9_-]{1,64}$'}}:field==='sharedColorPolicy'?{default:'local',type:'string',enum:['local','residual']}:{type:'boolean'}
  assert.deepEqual(schema.properties[field],expected)
  assert.ok(!schema.required?.includes(field))
  delete schema.properties[field]
  if(field==='includeExactAlternatives'&&schema.properties.candidate){
   const c=schema.properties.candidate
   assert.deepEqual(c.properties.exactAlternativeScales,{maxItems:14,type:'array',items:{type:'integer',minimum:2,maximum:16}})
   assert.ok(!c.required?.includes('exactAlternativeScales'))
   delete c.properties.exactAlternativeScales
  }
 }
 if(Object.hasOwn(nativeRegionAdditions,x.name)){
  const [digest,field]=nativeRegionAdditions[x.name]
  assert.equal(hash(schema),digest,x.name+' reviewed optional native region/animation')
  const parent=field==='animation'?schema.properties.scene.properties.props.items:schema
  const exact=field==='animation'?{type:'object',properties:{tag:{type:'string',minLength:1,maxLength:96},phaseMs:{type:'integer',minimum:0,maximum:1920000}},required:['tag'],additionalProperties:false}:field==='ownership'?{default:'contribution',type:'string',enum:['contribution','topmost']}:{type:'string',pattern:'^[a-zA-Z0-9_-]{1,64}$'}
  assert.deepEqual(parent.properties[field],exact)
  assert.ok(!parent.required?.includes(field))
  delete parent.properties[field]
 }
 if(x.name==='project.import_file'){
  assert.equal(hash(schema),'274466e93ce0f00d969060f760186d8327f72b3241528691a56489f2b3c584a6','reviewed bounded portable v2 request')
  assert.deepEqual(schema.properties.data,{type:'string',maxLength:33554432})
  schema.properties.data.maxLength=24000000
 }
 // Security-reviewed metadata bounds intentionally tighten only these
 // fields. Check full current descriptor then normalize the exact old fields
 // back to the frozen oracle; every other contract remains unchanged.
 if(x.name==='style.update'){
  assert.equal(hash(schema),'d76a16c550d30f97d51de860b4238b8c419fce5129a5c5be0f565f8a26b80875')
  const properties=schema.properties.patch.properties
  for(const [name,maxLength] of [['secondary',512],['notes',8192]]){
   assert.deepEqual(properties[name],{type:'string',maxLength});delete properties[name].maxLength
  }
  assert.deepEqual(properties.rules,{type:'object',additionalProperties:true})
  properties.rules={type:'object',propertyNames:{type:'string'},additionalProperties:{}}
 }
 if(x.name==='asset.update'){
  assert.equal(hash(schema),'04186397eb3bf5924fdd1eed669ffd605493b0fe4a9697214146d8c04f95cf66')
  for(const [name,maxLength] of [['description',8192],['license',256]]){
   const property=schema.properties.patch.properties[name]
   assert.deepEqual(property,{type:'string',maxLength});delete property.maxLength
  }
 }
 if(x.name==='image.import'){
  assert.equal(hash(schema),'8b0e735c1c1828d45f2c5c68277493181303107190249e461f5d1a0737961b58')
  for(const [name,maxLength,def] of [['provenance',16384,'Local PNG'],['license',256,'Unspecified']]){
   const property=schema.properties[name]
   assert.deepEqual(property,{default:def,type:'string',maxLength});delete property.maxLength
  }
 }
 if(x.name==='project.export_file'){
  assert.equal(hash(schema),'bc71438c88b66381ded4214add3bc0da9249b29cc4321432098b1d01cb0513f8','reviewed optional dependency-closed export roots')
  assert.deepEqual(schema.properties.assetIds,{minItems:1,maxItems:64,type:'array',items:{type:'string',pattern:'^[a-zA-Z0-9_-]{1,64}$'}})
  assert.ok(!schema.required?.includes('assetIds'))
  delete schema.properties.assetIds
 }
 if(Object.hasOwn(cultivationAdditions,x.name)){
  assert.equal(hash(schema),cultivationAdditions[x.name],x.name+' reviewed native cultivation opt-in')
  const field=schema.properties.scene.properties.player.properties.field,coord={type:'integer',minimum:0,maximum:31},assetId={type:'string',pattern:'^[a-zA-Z0-9_-]{1,64}$'}
  assert.deepEqual(field.properties.cultivation,{type:'object',properties:{seedAssetId:assetId,cropAssetId:assetId,ripeCells:{maxItems:64,type:'array',items:{type:'array',items:[coord,coord],additionalItems:false,minItems:2,maxItems:2}}},required:['seedAssetId','cropAssetId','ripeCells'],additionalProperties:false})
  assert.ok(!field.required?.includes('cultivation'))
  delete field.properties.cultivation
 }
 if(Object.hasOwn(threeFieldAdditions,x.name)){
  assert.equal(hash(schema),threeFieldAdditions[x.name],x.name+' reviewed three-facing opt-in')
  const field=schema.properties.scene.properties.player.properties.field
  assert.deepEqual(field.properties.mode,{type:'string',enum:['down-right','down-left-right']})
  field.properties.mode={type:'string',const:'down-right'}
 }
 if(Object.hasOwn(fieldAdditions,x.name)){
  assert.equal(hash(schema),fieldAdditions[x.name],x.name+' reviewed optional field pilot')
  const player=schema.properties.scene.properties.player,coord={type:'integer',minimum:0,maximum:31},assetId={type:'string',pattern:'^[a-zA-Z0-9_-]{1,64}$'}
  assert.deepEqual(player.properties.field,{type:'object',properties:{mode:{type:'string',const:'down-right'},cells:{minItems:1,maxItems:64,type:'array',items:{type:'array',items:[coord,coord],additionalItems:false,minItems:2,maxItems:2}},dugAssetId:assetId,wetAssetId:assetId},required:['mode','cells','dugAssetId','wetAssetId'],additionalProperties:false})
  assert.ok(!player.required?.includes('field'))
  delete player.properties.field
 }
 if(Object.hasOwn(directionalCarryAdditions,x.name)){
  assert.equal(hash(schema),directionalCarryAdditions[x.name],x.name+' reviewed optional three-way mode')
  const carry=schema.properties.scene.properties.player.properties.carry
  assert.deepEqual(carry.properties.mode,{type:'string',const:'three'})
  assert.ok(!carry.required?.includes('mode'))
  delete carry.properties.mode
 }
 if(Object.hasOwn(carryAdditions,x.name)){
  assert.equal(hash(schema),carryAdditions[x.name],x.name+' reviewed optional carry pilot')
  const player=schema.properties.scene.properties.player
  assert.deepEqual(player.properties.carry,{type:'object',properties:{propIndex:{type:'integer',minimum:0,maximum:31},carrySpeed:{type:'number',minimum:1,maximum:512}},required:['propIndex','carrySpeed'],additionalProperties:false})
  assert.ok(!player.required?.includes('carry'))
  delete player.properties.carry
 }
 if(Object.hasOwn(runAdditions,x.name)){
  assert.equal(hash(schema),runAdditions[x.name],x.name+' reviewed optional run speed')
  const player=schema.properties.scene.properties.player
  assert.deepEqual(player.properties.runSpeed,{type:'number',minimum:1,maximum:512})
  assert.ok(!player.required?.includes('runSpeed'))
  delete player.properties.runSpeed
 }

 if(Object.hasOwn(variantEdgeAdditions,x.name)){
  assert.equal(hash(schema),variantEdgeAdditions[x.name],x.name+' reviewed optional source edge preservation')
  assert.deepEqual(schema.properties.preserveExistingEdgeContact,{type:'boolean'})
  assert.ok(!schema.required?.includes('preserveExistingEdgeContact'))
  delete schema.properties.preserveExistingEdgeContact
 }
 if(Object.hasOwn(directionAdditions,x.name)){
  assert.equal(hash(schema),directionAdditions[x.name],x.name+' reviewed optional direction mode')
  const player=schema.properties.scene.properties.player
  assert.deepEqual(player.properties.directionMode,{type:'string',const:'eight'})
  assert.ok(!player.required?.includes('directionMode'))
  delete player.properties.directionMode
 }
 if(Object.hasOwn(projectionAdditions,x.name)){
  assert.equal(hash(schema),projectionAdditions[x.name],x.name+' reviewed optional projection')
  const player=schema.properties.scene.properties.player
  assert.deepEqual(player.properties.walkProjectionY,{type:'number',minimum:0.25,maximum:1})
  assert.ok(!player.required?.includes('walkProjectionY'))
  delete player.properties.walkProjectionY
 }
 const routeAssertionHashes={'asset.create_from_description':'9ed8896ee9eeb13725d127471eff0a500007963aae8a353867e9604667778270','workflow.generate_asset_pack':'1cfd8c1bfd1adffe2b85a7c625954a2e0790219d1fee09bfbf9f60a00c7213bb'}
 if(Object.hasOwn(routeAssertionHashes,x.name)){
  assert.equal(hash(schema),routeAssertionHashes[x.name],x.name+' optional expected route assertion')
  const parent=x.name==='asset.create_from_description'?schema:schema.properties.items.items
  assert.deepEqual(parent.properties.expectedKind,{type:'string',pattern:'^[a-z][a-z0-9-]{0,63}$'})
  assert.ok(!parent.required?.includes('expectedKind'))
  delete parent.properties.expectedKind
 }
 if(x.name==='quality.audit_animation'){
  assert.equal(hash(schema),'98ef47fbbe467beed1552ea15aa9d9156d0a6cb6cd1880595c168fb6d5690950','reviewed optional visible sole diagnostic')
  const contact=schema.properties.contacts.items
  assert.deepEqual(contact.properties.sole,{type:'object',properties:{layerId:{type:'string',pattern:'^[a-zA-Z0-9_-]{1,64}$'},tolerance:{default:1,type:'number',minimum:0,maximum:64}},required:['layerId'],additionalProperties:false})
  assert.ok(!contact.required.includes('sole'))
  delete contact.properties.sole
 }
 if(Object.hasOwn(additions,x.name)){
  assert.equal(hash(schema),additions[x.name],x.name+' reviewed additive input')
  const parent=x.name==='quality.audit_animation'?schema:schema.properties.scene.properties.player
  for(const name of x.name==='quality.audit_animation'?['anatomy']:['walkSpeed','anchorMode']){
   assert.ok(Object.hasOwn(parent.properties,name));assert.ok(!parent.required?.includes(name))
   delete parent.properties[name]
  }
 }
 return {name:x.name,input:hash(schema),output:hash(x.outputSchema),effect:tools.get(x.name).effect,annotations:hash(x.annotations)}
}
// Explicit two new topology-safe custom-rig commands. The historical oracle
// remains immutable; only these new descriptors and exact search totals differ.
const rigTopologyAdditions=[
 {name:'skeleton.rename_bone',input:'540cb5d91247d33f3ebc2179bc87f4a98be14b2e955c6417d80459c255620390',output:'0fa86dd1da985526afd6cb6327f7cdef56acd1f4cdcadbd55305ca8dae32dee3',effect:'write',annotations:'5947feb082ab1b2f594e76e29cb52d6cf668a6608c6f782e3ad9d71849f76853'},
 {name:'skeleton.rename_chain',input:'f67ae4aa2e9c3a71e4a2bee68790493954d5822a1c9010cdf0968640c4e60e45',output:'0fa86dd1da985526afd6cb6327f7cdef56acd1f4cdcadbd55305ca8dae32dee3',effect:'write',annotations:'5947feb082ab1b2f594e76e29cb52d6cf668a6608c6f782e3ad9d71849f76853'},
]
// One reviewed read-only direct pack audit, not in compact startup.
const stylePackAddition={name:'quality.review_style_pack',input:'0ea493b23533113e0d75e6af539e1a1aee4df8d2637e26e97655265128e43b9e',output:'0fa86dd1da985526afd6cb6327f7cdef56acd1f4cdcadbd55305ca8dae32dee3',effect:'read',annotations:'eec6c1312a45135f2386e1db198a871a2188c31cd326bb86a4997a85cca52737'}
// Reviewed additive authored motion-pack operations; append without modifying
// either historical descriptors or compact startup.
const motionPackAdditions=[
 {name:'timeline.preview_motion_pack',input:'ff1bc1456e525bda396af9aa32df4b5544a078e082e9868b4304fce2ad137a50',output:'0fa86dd1da985526afd6cb6327f7cdef56acd1f4cdcadbd55305ca8dae32dee3',effect:'read',annotations:'eec6c1312a45135f2386e1db198a871a2188c31cd326bb86a4997a85cca52737'},
 {name:'timeline.apply_motion_pack',input:'ba45ba1b44d75867360ca61b5b808977256ace6d14ca64120022af5af2544b8f',output:'0fa86dd1da985526afd6cb6327f7cdef56acd1f4cdcadbd55305ca8dae32dee3',effect:'write',annotations:'5947feb082ab1b2f594e76e29cb52d6cf668a6608c6f782e3ad9d71849f76853'},
]
const overlayAdditions=[
 {name:'workflow.variant_overlay_preview',input:'34bd7f9dee5044ec2bddc34d81f068819c9cd3ca54da2dbfa4d0e154bbd0f915',output:'0fa86dd1da985526afd6cb6327f7cdef56acd1f4cdcadbd55305ca8dae32dee3',effect:'read',annotations:'eec6c1312a45135f2386e1db198a871a2188c31cd326bb86a4997a85cca52737'},
 {name:'workflow.variant_overlay_commit',input:'006194d496b203e57f3d956e80065c22a1a48a0ca8d7ddd9afea6de50fc3b335',output:'0fa86dd1da985526afd6cb6327f7cdef56acd1f4cdcadbd55305ca8dae32dee3',effect:'write',annotations:'5947feb082ab1b2f594e76e29cb52d6cf668a6608c6f782e3ad9d71849f76853'},
]
const fullExpected=[...frozen.full.flatMap(x=>x.name==='skeleton.add_chain'?[x,...rigTopologyAdditions]:[x]),stylePackAddition,...motionPackAdditions,...overlayAdditions]
const size=x=>Buffer.byteLength(JSON.stringify(x))
async function conn(flags,env){
 const c=new Client({name:'workflow-contract-qa',version:'1'})
 await c.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js',...flags],env}))
 return c
}
test('e9f24c2 baseline plus reviewed optional fields: every prior registered ID, schema, annotation, effect and full/compact startup retained',async()=>{
 assert.equal(frozen.base,'e9f24c2');assert.equal(frozen.full.length,369);assert.equal(frozen.compact.length,19)
 assert.deepEqual(list().map(entry),fullExpected)
 // Optional whole-project scope preserves every former explicit item field,
 // nested constraint and example. Only selector availability is relaxed.
 const oldStyle=structuredClone(list().find(x=>x.name==='quality.review_style_pack').inputSchema)
 assert.ok(oldStyle.properties.scope);assert.equal(oldStyle.required?.includes('items')??false,false)
 delete oldStyle.properties.scope
 const {additionalProperties,examples,...styleBase}=oldStyle
 assert.equal(hash({...styleBase,required:['items'],additionalProperties,examples}),'21023ec1cc1201f290060128e582f97c2c2173ade8b839892aa6b0dbda71e8a5')
 const env={...process.env,SPRITEFORGE_DB:':memory:'}
 for(const flags of [[],['--compact'],['--compact','--lean']]){
  const c=await conn(flags,env)
  try{
   const rows=(await c.listTools()).tools,expected=flags.length?frozen.compact.map(n=>frozen.full.find(r=>r.name===n)):fullExpected
   assert.deepEqual(rows.map(entry),expected)
   assert.ok(size(rows)<=(flags.length?frozen.compactBytes:frozen.fullBytes+2030+441+350+203+3343+385+1547+287+3675+115+(7*19)+(7*477)+68+3001+600+4000+4000+1600+1800+300+1092+2709+1600+1987+600+buildingSchemaGrowth+mixedFlowSchemaGrowth+groupPaletteSchemaGrowth+terrainMotifSchemaGrowth+terrainMotifDescriptionGrowth+materialMaskScopeGrowth+rootedAnimationGrowth+sharedIslandGrowth+silhouetteGrowth+rectangularGridGrowth+partSilhouetteGrowth+reviewedSwatchGrowth+2*719+133+5000+1300),'startup contract payload grew')
  }finally{await c.close()}
 }
})
test('legacy exact, filter, keyword, pagination and no-match responses stay unchanged',()=>{
 const e=new Engine(':memory:')
 try{
  for(const {args,result} of frozen.legacySearch){
   const out=e.call('system.search',args)
   assert.ok(out.ok,JSON.stringify(out.error))
   const expected=structuredClone(result)
   if(args.query==='')expected.total+=7
   else if(args.query==='character'&&args.effect==='write')expected.total+=2
   assert.deepEqual(out.result,expected,JSON.stringify(args))
  }
  for(const x of ['reference_style.adapt_preview','render.preview']){
   const r=e.call('system.describe',{tool:x});assert.ok(r.ok);assert.equal(r.result.name,x)
   const schema=structuredClone(r.result.inputSchema);normalizeMaterialMaskScope(x,schema);assert.equal(hash(schema),frozen.full.find(t=>t.name===x).input)
  }
 }finally{e.store.db.close()}
})
const intents=[
 ['layered variant transfer',['workflow.variant_overlay_preview','workflow.variant_overlay_commit']],
 ['qar layını köçür',['workflow.variant_overlay_preview','workflow.variant_overlay_commit']],
 ['style pack audit',['quality.review_style_pack','reference_style.fit','quality.review_prop_kit']],
 ['animation pack',['timeline.preview_motion_pack','timeline.apply_motion_pack','skeleton.reuse']],
 ['animasiya paketi',['timeline.preview_motion_pack','timeline.apply_motion_pack','skeleton.reuse']],
 ['animation walk',['timeline.preview_clip_motion','character.preview_direction_set','quality.audit_animation']],
 ['repair shape',['reference_repair.preview','reference_repair.apply','component_reshape.preview']],
 ['material match',['reference_style.adapt_preview','reference_style.fit','reference_style.adapt_apply']],
 ['tile seam',['autotile.validate_tileset','tileset.preview']],
 ['export Godot',['export.engine','scene.stage.export','tileset.export']],
 ['materialı uyğunlaşdır',['reference_style.adapt_preview','reference_style.fit','reference_style.adapt_apply']],
 ['formanı bərpa et',['reference_repair.preview','reference_repair.apply','component_reshape.preview']],
 ['yerimə animasiyası',['timeline.preview_clip_motion','character.preview_direction_set','quality.audit_animation']],
 ['material maskası yarat',['material_masks.preview','material_masks.save','material_regions.preview']],
 ['görünən səthi düzləşdir',['reference_rectify.preview','reference_rectify.apply']],

]
const search=(e,args)=>{const r=e.call('system.search',args);assert.ok(r.ok,JSON.stringify(r.error));return r.result}
test('curated workflow intent returns actual exact tools, filters and pages without unrelated fallback',()=>{
 const e=new Engine(':memory:')
 try{
  for(const [query,names] of intents){
   const r=search(e,{query,limit:3})
   assert.deepEqual(r.tools.map(x=>x.name),names,query)
   for(const tool of r.tools){
    const actual=tools.get(tool.name)
    assert.ok(actual);assert.equal(tool.effect,actual.effect);assert.equal(tool.description,actual.info.description)
   }
   for(const q of [query.toUpperCase(),query.replace(' ',' - ')]){
    assert.deepEqual(search(e,{query:q,limit:3}),r,query)
   }
   const all=search(e,{query,limit:120}),page=search(e,{query,limit:1,offset:1})
   assert.deepEqual(page.tools,all.tools.slice(1,2));assert.equal(page.total,all.total);assert.equal(page.next,all.total>2?2:null)
   const filter=all.tools[0],ns=filter.name.split('.')[0],effect=filter.effect
   const filtered=search(e,{query,namespace:ns,effect,limit:1})
   assert.deepEqual(filtered.tools,all.tools.filter(x=>x.name.startsWith(ns+'.')&&x.effect===effect).slice(0,1))
   assert.equal(filtered.total,all.tools.filter(x=>x.name.startsWith(ns+'.')&&x.effect===effect).length)
   assert.deepEqual(search(e,{query,namespace:'unsupported_namespace'}).tools,[])
  }
  for(const q of ['impossible_blargzz','infer hidden geometry','generate original music','network training','gizli səthləri avtomatik yarat','neyron modeli öyrət'])assert.deepEqual(search(e,{query:q}).tools,[],q)
 }finally{e.store.db.close()}
})
test('agent intent discovery parity: actual SDK, CLI, REST, compact lean MCP; read-only project state',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'sf-discover-independent-')),database=join(dir,'qa.sqlite'),e=new Engine(database),sdk=studio({database}),env={...process.env,SPRITEFORGE_DB:database}
 let server,client
 try{
  const old=structuredClone(e.store.load('woodland').p),before=e.call('workspace.inspect').version
  server=await testServer(database);client=await conn(['--compact','--lean'],env)
  for(const args of [{query:'repair shape',limit:3},{query:'animation walk',limit:1,offset:1},{query:'material match',effect:'read',limit:3},{query:'network training'}]){
   const expected=search(e,args)
   assert.deepEqual((await sdk.call('system.search',args)).result,expected)
   const cli=spawnSync(process.execPath,['cli.js','system.search',JSON.stringify(args)],{env,encoding:'utf8',maxBuffer:8_000_000});assert.equal(cli.status,0,cli.stderr||cli.stdout);assert.deepEqual(JSON.parse(cli.stdout).result,expected)
   const http=await fetch(server.url+'/api/call',{method:'POST',headers:{'content-type':'application/json',connection:'close'},body:JSON.stringify({tool:'system.search',args})})
   assert.equal(http.status,200);assert.deepEqual((await http.json()).result,expected)
   const m=await client.callTool({name:'system.search',arguments:args})
   assert.equal(m.structuredContent.ok,true,JSON.stringify(m.structuredContent.error));assert.deepEqual(m.structuredContent.result,expected)
  }
  assert.equal(e.call('workspace.inspect').version,before);assert.deepEqual(e.store.load('woodland').p,old)
 }finally{await client?.close();await server?.stop();await sdk.close();e.store.db.close();rmSync(dir,{recursive:true,force:true,maxRetries:5,retryDelay:50})}
})
