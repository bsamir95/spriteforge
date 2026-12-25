import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {validateRecipe,isProtected,candidateReason,pilot} from '../scripts/critic-refinement/scene-grammar.js'

const context={width:96,height:96,tileSize:32,grid:['000','001','000'],allowedTerrain:['0'],quiet:new Set(['0,0']),protectedCells:new Set(['0,2']),pathPadding:8}
test('grammar protects quiet, interaction, path edges and bounds',()=>{
 assert.ok(isProtected(16,16,context));assert.ok(isProtected(16,80,context))
 assert.ok(isProtected(60,48,context));assert.ok(isProtected(66,48,context))
 assert.ok(isProtected(-1,16,context));assert.equal(isProtected(40,12,context),false)
})
test('candidate independently rejects visible overlap, zone bleed and collision',()=>{
 const zone={cells:[[1,0],[1,1]]},p={x:40,y:12,anchor:[1,1]},pixels=[[0,0],[1,1]]
 assert.equal(candidateReason(p,pixels,zone,context,new Set()),null)
 assert.equal(candidateReason(p,pixels,zone,context,new Set(['40,12'])),'artOverlap')
 assert.equal(candidateReason({...p,collision:{width:1,height:1}},pixels,zone,context,new Set()),'collision')
 assert.equal(candidateReason({...p,x:65,y:12},pixels,zone,context,new Set()),'zone')
 assert.equal(candidateReason({...p,x:31},pixels,zone,context,new Set()),'protected')
})
test('recipe validates coordinates and fails closed for unsupported continuous paths',async()=>{
 const r=JSON.parse(await readFile('sample/critic-refinement/scene-grammar/recipe.json','utf8')),grid=Array(10).fill('000000000000')
 assert.doesNotThrow(()=>validateRecipe(r,grid,{spawn:[3,4],props:[]}))
 assert.throws(()=>validateRecipe(r,grid,{spawn:[3,4],props:[],pathOverlay:{assetId:'path'}}))
 const bad=structuredClone(r);bad.quietCells.push(bad.quietCells[0])
 assert.throws(()=>validateRecipe(bad,grid,{spawn:[3,4],props:[]}))
})
test('native pilot: exact replay & safe archive/export roundtrip',{timeout:120000},async()=>{
 const r=JSON.parse(await readFile('sample/critic-refinement/scene-grammar/recipe.json','utf8'))
 const expected=JSON.parse(await readFile('sample/critic-refinement/scene-grammar/proof.json','utf8'))
 const report=await pilot(r)
 assert.deepEqual(report,expected)
 assert.ok(report.newProps>0&&report.newProps<20)
 assert.ok(report.zones.find(z=>z.name==='open-quiet-clearing').accepted.length===0)
})
