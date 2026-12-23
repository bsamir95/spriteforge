import test from 'node:test'
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {mkdtempSync,readFileSync,writeFileSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {unzipSync} from 'fflate'
import {decode} from '../core/raster.js'

test('generic native art scene imports any role, repeats placements, restores layers and exports explicit anchors',t=>{
 const out=mkdtempSync(join(tmpdir(),'sf-generic-art-scene-'));t.after(()=>rmSync(out,{recursive:true,force:true}))
 const fixture='tests/fixtures/native-art-qa/final/'
 const inputs={} // roles below are arbitrary, not category-specific
 inputs['grove-a']={archive:fixture+'tree.sfasset.zip',png:fixture+'tree.png'}
 inputs['stone-b']={archive:fixture+'rock.sfasset.zip',png:fixture+'rock.png'}
 const config={slug:'generic-test',name:'Generic native pack',spawn:[1,5],grid:[
 '000000000000','000000000000','000000000000','000000000000',
 '111100000000','111111111111','000111111111','000000110000',
 '000000110000','000000000000'],placements:[
 {role:'grove-a',x:101,y:116,collision:{width:11,height:10}},
 {role:'stone-b',x:250,y:220,collision:{width:29,height:12}},
 {role:'grove-a',x:326,y:130,collision:{width:11,height:10}}]}
 const inputPath=join(out,'inputs.json'),configPath=join(out,'config.json')
 writeFileSync(inputPath,JSON.stringify(inputs));writeFileSync(configPath,JSON.stringify(config))
 const run=()=>spawnSync(process.execPath,['scripts/fixtures/asset-production/assemble-pilot.js',inputPath,out,'--natural-backdrop','--scene-config',configPath],{encoding:'utf8',timeout:30000})
 const success=run()
 assert.equal(success.status,0,success.stderr)
 const manifest=JSON.parse(readFileSync(join(out,'manifest.json')))
 assert.equal(manifest.records.length,2);assert.equal(manifest.scene.props.length,3)
 assert.equal(manifest.scene.props[0].assetId,manifest.scene.props[2].assetId)
 assert.deepEqual(manifest.scene.props[0].anchor,manifest.records[0].anchor)
 const im=decode(readFileSync(join(out,'generic-test-native.png')))
 assert.deepEqual([im.w,im.h],[384,320])
 const ents=unzipSync(readFileSync(join(out,'generic-test-phaser.zip')))
 const scene=JSON.parse(Buffer.from(ents['assets/scene.json']).toString())
 assert.equal(scene.props.length,3)
 assert.deepEqual(scene.props[0].anchor,manifest.records[0].anchor)
 const bad={...config,placements:[...config.placements,{role:'not-imported',x:10,y:10}]}
 writeFileSync(configPath,JSON.stringify(bad));const failure=run()
 assert.notEqual(failure.status,0);assert.match(failure.stderr,/Unknown role: not-imported/)
})
