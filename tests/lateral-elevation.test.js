import test from 'node:test'
import assert from 'node:assert/strict'
import {renderElevation,elevationGraph,elevationRecipe,organicElevationField,organicGrade,editElevationStroke} from '../core/elevation-pilot.js'
import {renderWorld} from '../core/terrain-world.js'
import {png,get} from '../core/raster.js'
const r={version:1,heights:['0000000000','0011111100','0011111100','0000000000','0000000000','0000000000'],seed:81,rise:24,relief:'organic',artRevision:2,ramps:[],lateralRamps:[{x:2,y:2,direction:'west'},{x:7,y:2,direction:'east'}]}
test('lateral connectors descend one level, approach behind and block sideways cliff crossings',()=>{
 const links=elevationGraph(r).links.map(JSON.stringify)
 for(const pair of [[[1,2],[2,2]],[[2,2],[3,2]],[[6,2],[7,2]],[[7,2],[8,2]]])assert.ok(links.includes(JSON.stringify(pair)))
 for(const pair of [[[2,1],[2,2]],[[2,2],[2,3]],[[7,1],[7,2]],[[7,2],[7,3]]])assert.ok(!links.includes(JSON.stringify(pair)))
 const field=organicElevationField(r),grade=organicGrade(r,field)
 assert.equal(grade(64,80),1);assert.equal(grade(95,80),24)
 assert.equal(grade(224,80),24);assert.equal(grade(255,80),1)
 const a=renderElevation(r),b=renderWorld({version:1,elevation:r})
 assert.deepEqual(png(a.image),png(b.image));assert.deepEqual(a.metadata.links,b.metadata.links)
 for(const anchor of a.metadata.anchors)assert.equal(get(a.image,...anchor.pixel)[3],255)
})
test('lateral brush atomic validation and no concealed or conflicting approaches',()=>{
 assert.throws(()=>elevationRecipe({...r,relief:undefined}),/organic/)
 assert.throws(()=>elevationRecipe({...r,lateralRamps:[{x:3,y:2,direction:'west'}]}),/lower/)
 assert.throws(()=>elevationRecipe({...r,heights:r.heights.map((s,i)=>i===3?'0010000000':s)}),/exposed/)
 const empty={...r,lateralRamps:[]}
 const a=editElevationStroke(empty,{kind:'ramp',direction:'east',points:[[7,2]]})
 assert.equal(a.changedCells,1);assert.deepEqual(a.recipe.lateralRamps,[r.lateralRamps[1]])
 assert.throws(()=>editElevationStroke(a.recipe,{kind:'height',height:1,points:[[8,2]]}),/lower/)
 assert.deepEqual(editElevationStroke(a.recipe,{kind:'remove-ramp',points:[[7,2]]}).recipe.lateralRamps,[])
})
