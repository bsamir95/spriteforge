// Compare every literal legacy generator configuration against the
// frozen pre-cultivation implementation. No old generator branch changes.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {execFileSync} from 'node:child_process'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
import {sceneGodotProjectFiles as next} from '../../core/scene-godot-project.js'
const output=process.argv[2];assert.ok(output,'usage: node check-godot-generator-parity.mjs REPORT.JSON')
const baseline='5d1d744',source=execFileSync('git',['show',baseline+':core/scene-godot-project.js'])
const dir=fs.mkdtempSync(join(tmpdir(),'sf-old-godot-'))
try{
 const f=join(dir,'old.mjs');fs.writeFileSync(f,source)
 const {sceneGodotProjectFiles:old}=await import(pathToFileURL(f))
 const names=['nativeTerrain','pathOverlay','animatedPlayer','explicitWalkSpeed','explicitWalkProjectionY','eightDirections','explicitRunSpeed','explicitPropAnchors','multiPropFootprints','extendedPropFootprints','nativeCarry','directionalCarry','nativeField','directionalField']
 let same=0,bad=0,legacyFieldAccepted=0,newAccepted=0,newRejected=0
 for(let bits=0;bits<2**names.length;bits++){
  const spec=Object.fromEntries(names.map((name,i)=>[name,!!(bits&(1<<i))]));let p,q,x,y
  try{p=old(spec)}catch(e){x=e.message}
  try{q=next(spec)}catch(e){y=e.message}
  assert.equal(x,y,'legacy rejection differs '+JSON.stringify(spec))
  if(x)bad++;else{assert.deepEqual(p,q,'legacy files differ '+JSON.stringify(spec));same++;if(spec.nativeField)legacyFieldAccepted++}
  let generated
  try{generated=next({...spec,cultivationField:true})}catch(e){
   newRejected++;assert.ok(x||!spec.directionalField);continue
  }
  newAccepted++
  assert.ok(!x&&spec.directionalField,'new mode escaped old prerequisite checks')
  assert.equal(generated['project.godot'],q['project.godot'])
  assert.equal(generated['scene-main.tscn'],q['scene-main.tscn'])
  const gd=generated['scene-main.gd']
  assert.ok(gd.includes('func set_cultivation(')&&gd.includes('field_local_roots')&&gd.includes('crop.hide()')&&gd.includes('spriteforge_field_mine'))
 }
 const report={baseline,baselineSourceSha256:createHash('sha256').update(source).digest('hex'),legacyConfigurations:same+bad,legacyAcceptedByteExact:same,legacyRejectsSame:bad,legacyFieldAcceptedByteExact:legacyFieldAccepted,newAccepted,newRejected}
 fs.writeFileSync(output,JSON.stringify(report,null,2)+'\n');console.log(report)
}finally{fs.rmSync(dir,{recursive:true,force:true})}
