// Actual engine pack and native editable motion pixel parity.
// Proof is per profile, not a claim of visual approval.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {Engine} from '../../../core/index.js'
import {decode,region,png} from '../../../core/raster.js'
import {unzipSync} from 'fflate'
import {createHash} from 'node:crypto'
const dir=new URL('./',import.meta.url),base=new URL('../motion/',dir),read=n=>readFileSync(new URL(n,base)),study=JSON.parse(read('proof.json')),out=resolve(process.argv[2]||'/tmp/sf-profile-engine'),sha=b=>createHash('sha256').update(b).digest('hex'),records=[];
for(const r of study.records.filter(r=>!process.argv[3]||r.profileId===process.argv[3])){const source=read(r.portableProject.file),e=new Engine(':memory:'),call=(t,args)=>{const x=e.call(t,args);assert.ok(x.ok,t+': '+x.error?.message);return x.result};try{
 const pid=call('project.import_file',{data:source.toString('base64')}).id,ids=Object.values(r.group.dressed.set),go=(t,args)=>call(t,{projectId:pid,...args}),native=e.store.load(pid).p,z={}
 for(const target of ['godot','phaser']) z[target]=unzipSync(Buffer.from(go('export.engine',{ids,engine:target}).data,'base64'))
 assert.deepEqual(z.godot['atlas.png'],z.phaser['atlas.png']);assert.deepEqual(z.godot['animations.json'],z.phaser['animations.json']);const clips=JSON.parse(Buffer.from(z.godot['animations.json'])),atlas=decode(Buffer.from(z.godot['atlas.png'])),plan=[]
 for(const d of ['down','up','right','left']){const aid=r.group.dressed.set[d],a=native.assets[aid];for(const tag of ['Idle','Walk']){const c=clips.find(x=>x.assetId===aid&&x.tag===tag),expected=r.directions[d].clips[tag].frames;assert.ok(c);assert.equal(c.frames.length,expected.length);const frames=[];for(const [i,f]of c.frames.entries()){const ref=expected[i],im=e.store.render(a,ref.index);assert.deepEqual(region(atlas,...f.rect),im);assert.equal(sha(png(im)),ref.hash);assert.equal(f.ms,ref.duration);frames.push({ms:f.ms,event:f.event??null,rgba:im.data.toString('hex')})}plan.push({name:c.name,direction:d,tag:c.tag,loop:c.loop,frames})}}
 const sub=join(out,r.profileId);mkdirSync(join(sub,'pack'),{recursive:true});for(const [name,content]of Object.entries(z.godot)){mkdirSync(resolve(join(sub,'pack',name,'..')),{recursive:true});writeFileSync(join(sub,'pack',name),content)}writeFileSync(join(sub,'generic-proof.json'),JSON.stringify(plan));writeFileSync(join(sub,'project.godot'),'config_version=5\n[application]\nconfig/name="Native character pose profiles"\n[rendering]\nrenderer/rendering_method="gl_compatibility"\n');assert.deepEqual(read(r.portableProject.file),source);records.push({id:r.profileId,clips:plan.length,frames:plan.reduce((sum,v)=>sum+v.frames.length,0),canvas:r.canvas,atlasPNGAndMetadataGodotPhaserExact:true,sourceUnchanged:true})
 }finally{e.store.db.close()}}
writeFileSync(join(out,'engine-preparation-proof.json'),JSON.stringify(records,null,2)+'\n');console.log(JSON.stringify(records,null,2))
