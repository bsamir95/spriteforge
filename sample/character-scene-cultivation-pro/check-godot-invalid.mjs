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
import {decode,png} from '../../core/raster.js'
const [zipPath,outPath]=process.argv.slice(2)
assert.ok(zipPath&&outPath,'usage: node check-godot-invalid.mjs GODOT.ZIP REPORT.JSON')
const source=fs.readFileSync(zipPath),sha=x=>createHash('sha256').update(x).digest('hex'),zip=unzipSync(source)
const dir=fs.mkdtempSync(join(tmpdir(),'sf-cultivation-invalid-')),godot=process.env.GODOT??'/opt/godot/4.8/Godot_v4.8-stable_linux.x86_64'
const env={...process.env}
for(const [key,folder] of [['XDG_CACHE_HOME','cache'],['XDG_DATA_HOME','share'],['XDG_CONFIG_HOME','config']]){
 env[key]=join(dir,'env',folder);fs.mkdirSync(env[key],{recursive:true})
}
for(const [name,b]of Object.entries(zip)){
 assert.ok(!name.startsWith('/')&&!name.split('/').includes('..'))
 const path=join(dir,name);fs.mkdirSync(resolve(path,'..'),{recursive:true});fs.writeFileSync(path,b)
}
const original=JSON.parse(Buffer.from(zip['scene.json'])),p=original.player,f=p.field
assert.equal(f.mode,'down-left-right');assert.ok(f.cultivation)
const cases=[
 ['old-mode-wrong-runtime',m=>m.player.field.mode='down-right'],
 ['no-cultivation',m=>delete m.player.field.cultivation],
 ['extra-cultivation-key',m=>m.player.field.cultivation.other=true],
 ['wrong-seed-file',m=>m.player.field.cultivation.seedImage='field-crop.png'],
 ['wrong-crop-file',m=>m.player.field.cultivation.cropImage='field-seed.png'],
 ['ripe-outside-cells',m=>m.player.field.cultivation.ripeCells=[[0,0]]],
 ['ripe-duplicates',m=>m.player.field.cultivation.ripeCells=[[3,4],[3,4]]],
 ['missing-harvest-profile',m=>delete m.player.field.cultivation.actions.harvest],
 ['extra-profile-key',m=>m.player.field.cultivation.actions.plant.extra=true],
 ['noninteger-root',m=>m.player.field.cultivation.actions.plant.root[0]=8.5],
 ['outside-root',m=>m.player.field.cultivation.actions.plant.root[0]=-1],
 ['shift-root',m=>m.player.field.cultivation.actions.plant.root[0]++],
 ['offset-not-on-art',m=>m.player.field.cultivation.actions.plant.offsets[0][0]++],
 ['missing-crop-support',m=>m.player.field.cultivation.actions.harvest.offsets.pop()],
 ['wrong-event-profile',m=>m.player.field.cultivation.actions.harvest.event='plant_seed'],
 ['early-plant-event',m=>{let c=m.player.views.down['field-plant'];delete c.find(x=>x.event).event;c[1].event='plant_seed'}],
 ['late-plant-event',m=>{let c=m.player.views.down['field-plant'];delete c.find(x=>x.event).event;c[c.length-2].event='plant_seed'}],
 ['duplicate-harvest-event',m=>m.player.views.down['field-harvest'][1].event='harvest_grasp'],
 ['missing-harvest-clip',m=>delete m.player.views.down['field-harvest']],
 ['unsupported-left-plant',m=>m.player.views.left['field-plant']=structuredClone(m.player.views.down['field-plant'])],
 ['missing-seed-image',()=>fs.unlinkSync(join(dir,'field-seed.png'))],
 ['seed-partial-alpha',()=>{let art=decode(Buffer.from(zip['field-seed.png']));let i=art.data.findIndex((v,i)=>i%4===3&&v===255);art.data[i]=128;fs.writeFileSync(join(dir,'field-seed.png'),png(art))}],
 ['crop-added-fringe-pixel',()=>{let art=decode(Buffer.from(zip['field-crop.png']));art.data.writeUInt32BE(0x876543ff,0);fs.writeFileSync(join(dir,'field-crop.png'),png(art))}],
]
const run=args=>spawnSync(godot,['--headless','--path',dir,...args],{env,encoding:'utf8',timeout:30000,maxBuffer:4*1024*1024})
try{
 const imported=run(['--editor','--import']);assert.equal(imported.status,0,imported.stderr)
 const base=run(['--audio-driver','Dummy','--fixed-fps','60','--quit-after','2']);assert.equal(base.status,0,base.stderr)
 const results=[]
 for(const [name,mutate]of cases){
  fs.writeFileSync(join(dir,'field-seed.png'),zip['field-seed.png']);fs.writeFileSync(join(dir,'field-crop.png'),zip['field-crop.png']);const copy=structuredClone(original);mutate(copy);fs.writeFileSync(join(dir,'scene.json'),JSON.stringify(copy))
  const r=run(['--audio-driver','Dummy','--fixed-fps','60','--quit-after','2'])
  const output=(r.stderr??'')+'\n'+(r.stdout??'')
  assert.equal(r.status,1,name+' did not reject cleanly: '+output)
  assert.ok(output.includes('Invalid native field pilot.')||output.includes('Invalid library player frames.'),name+' unrelated failure: '+output)
  results.push({name,exit:r.status,rejected:true,message:output.split('\n').find(s=>s.includes('Spriteforge scene:'))??null})
 }
 assert.deepEqual(fs.readFileSync(zipPath),source)
 const report={exactZipSha256:sha(source),validBaselineExit:base.status,actualGodot:true,temporaryCopiesOnly:true,rejectedCount:results.length,results,originalUntouched:true}
 fs.writeFileSync(outPath,JSON.stringify(report,null,2)+'\n');console.log('PASS actual Godot rejected '+results.length+' malformed cultivation manifests')
}finally{fs.rmSync(dir,{recursive:true,force:true})}
