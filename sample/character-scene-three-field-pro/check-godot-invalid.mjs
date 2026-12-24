// Tamper only private temporary test copies of the actual exported Godot ZIP.
// The real reviewed pack stays unchanged. Every malformed manifest must be
// rejected by the actual generated Godot script, not by a parallel mock.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {join,resolve} from 'node:path'
import {tmpdir} from 'node:os'
import {spawnSync} from 'node:child_process'
import {unzipSync} from 'fflate'
import {createHash} from 'node:crypto'
const [zipPath,outPath]=process.argv.slice(2)
assert.ok(zipPath&&outPath,'usage: node check-godot-invalid.mjs GODOT.ZIP REPORT.JSON')
const source=fs.readFileSync(zipPath),sha=x=>createHash('sha256').update(x).digest('hex'),zip=unzipSync(source)
const dir=fs.mkdtempSync(join(tmpdir(),'sf-three-field-invalid-')),godot=process.env.GODOT??'/opt/godot/4.8/Godot_v4.8-stable_linux.x86_64'
const env={...process.env}
for(const [key,folder] of [['XDG_CACHE_HOME','cache'],['XDG_DATA_HOME','share'],['XDG_CONFIG_HOME','config']]){
 env[key]=join(dir,'env',folder);fs.mkdirSync(env[key],{recursive:true})
}
for(const [name,b]of Object.entries(zip)){
 assert.ok(!name.startsWith('/')&&!name.split('/').includes('..'))
 const path=join(dir,name);fs.mkdirSync(resolve(path,'..'),{recursive:true});fs.writeFileSync(path,b)
}
const original=JSON.parse(Buffer.from(zip['scene.json'])),p=original.player,f=p.field
assert.equal(f.mode,'down-left-right');assert.ok(f.views.left.dig.length>1)
const cases=[
 ['old-mode-wrong-runtime',m=>m.player.field.mode='down-right'],
 ['missing-left-profile',m=>delete m.player.field.views.left],
 ['extra-up-profile',m=>m.player.field.views.up=structuredClone(m.player.field.views.left)],
 ['left-offset-positive',m=>m.player.field.views.left.dig[0][0]=1],
 ['left-offset-zero',m=>m.player.field.views.left.water[0][0]=0],
 ['left-offset-outside-canvas',m=>m.player.field.views.left.dig[0][0]=-m.player.anchor[0]-1],
 ['left-offset-upward',m=>m.player.field.views.left.dig[0][1]=-1],
 ['left-offset-duplicate',m=>m.player.field.views.left.dig[1]=structuredClone(m.player.field.views.left.dig[0])],
 ['missing-left-action',m=>delete m.player.views.left['field-water']],
 ['unsupported-up-action',m=>m.player.views.up['field-dig']=structuredClone(m.player.views.left['field-dig'])],
 ['wrong-left-event',m=>m.player.views.left['field-dig'].find(x=>x.event).event='wrong'],
 ['early-left-event',m=>{let c=m.player.views.left['field-dig'];delete c.find(x=>x.event).event;c[0].event='dig_ground'}],
 ['duplicate-left-event',m=>m.player.views.left['field-water'][1].event='pour'],
 ['late-left-pour-without-third-flow',m=>{let c=m.player.views.left['field-water'];delete c.find(x=>x.event).event;c[c.length-2].event='pour'}],
 ['conflicting-carry',m=>m.player.carry={mode:'three'}],
]
const run=args=>spawnSync(godot,['--headless','--path',dir,...args],{env,encoding:'utf8',timeout:30000,maxBuffer:4*1024*1024})
try{
 const imported=run(['--editor','--import']);assert.equal(imported.status,0,imported.stderr)
 const base=run(['--audio-driver','Dummy','--fixed-fps','60','--quit-after','2']);assert.equal(base.status,0,base.stderr)
 const results=[]
 for(const [name,mutate]of cases){
  const copy=structuredClone(original);mutate(copy);fs.writeFileSync(join(dir,'scene.json'),JSON.stringify(copy))
  const r=run(['--audio-driver','Dummy','--fixed-fps','60','--quit-after','2'])
  const output=(r.stderr??'')+'\n'+(r.stdout??'')
  assert.equal(r.status,1,name+' did not reject cleanly: '+output)
  assert.ok(output.includes('Invalid native field pilot.')||output.includes('Invalid library player frames.'),name+' unrelated failure: '+output)
  results.push({name,exit:r.status,rejected:true,message:output.split('\n').find(s=>s.includes('Spriteforge scene:'))??null})
 }
 assert.deepEqual(fs.readFileSync(zipPath),source)
 const report={exactZipSha256:sha(source),validBaselineExit:base.status,actualGodot:true,temporaryCopiesOnly:true,rejectedCount:results.length,results,originalUntouched:true}
 fs.writeFileSync(outPath,JSON.stringify(report,null,2)+'\n');console.log('PASS actual Godot rejected '+results.length+' malformed directional field manifests')
}finally{fs.rmSync(dir,{recursive:true,force:true})}
