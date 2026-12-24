// Replay one original appearance recipe on a native authored animation set.
// Direct store access below is read-only for exact per-layer validation;
// all mutations and exports go through public SpriteForge operations.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {Engine} from '../../../core/index.js'
import {bitmap,blit,decode,png,resize} from '../../../core/raster.js'
import {profiles,dirs} from '../../character-balanced-body-pro/native-design.mjs'
import {recipes,appearanceMappings,details} from './recipes.mjs'
const here=new URL('./',import.meta.url),read=n=>fs.readFileSync(new URL(n,here)),put=(n,b)=>fs.writeFileSync(new URL(n,here),b),sha=b=>createHash('sha256').update(b).digest('hex'),data=r=>Buffer.from(r.data,'base64')
const p=profiles.find(x=>x.id==='adult-1x2'),r=recipes.find(x=>x.id==='herbalist'),[w,h]=p.canvas,record=JSON.parse(read('../motion/proof.json')).records.find(x=>x.profileId===p.id),source='../motion/adult-1x2-motion.spriteforge',src=read(source),base=record.group.dressed.set,e=new Engine(':memory:'),out='herbalist-motion/'
fs.mkdirSync(new URL(out,here),{recursive:true})
const mapRaster=b=>{const m=new Map;for(let i=0;i<b.w*b.h;i++)if(b.data[i*4+3])m.set(i,'#'+Buffer.from(b.data.subarray(i*4,i*4+3)).toString('hex'));return m},same=(a,b)=>a.size===b.size&&[...a].every(([i,c])=>b.get(i)===c)
const moved=(m,dx,dy)=>{const x=new Map;for(const[i,c]of m){const xx=i%w+dx,yy=Math.floor(i/w)+dy;assert.ok(xx>=0&&xx<w&&yy>=0&&yy<h,'Out of native canvas');x.set(yy*w+xx,c)}return x}
function shift(neutral,posed){
 const a=[...neutral.keys()],b=[...posed.keys()]
 assert.ok(a.length&&b.length)
 const dx=Math.min(...b.map(i=>i%w))-Math.min(...a.map(i=>i%w)),dy=Math.min(...b.map(i=>Math.floor(i/w)))-Math.min(...a.map(i=>Math.floor(i/w)))
 assert.ok(same(moved(neutral,dx,dy),posed),'Role is not a pure translation; abstain from geometry replay')
 return [dx,dy]
}
const call=(tool,args)=>{const result=e.call(tool,args);assert.ok(result.ok,tool+': '+JSON.stringify(result.error));return result.result},projectId=call('project.import_file',{data:src.toString('base64')}).id,go=(tool,args={})=>call(tool,{projectId,...args}),asset=id=>e.store.load(projectId).p.assets[id],render=(a,index,role)=>e.store.render(a,index,role?a.layers.find(l=>l.name===role).id:undefined),mappingByRole=new Map(appearanceMappings(r).flatMap(({roles,mapping})=>roles.map(k=>[k,new Map(mapping.map(({from,to})=>[from,to]))])))
const proof={id:'herbalist-motion',source:'../motion/adult-1x2-motion.spriteforge',sourceHash:sha(src),nativeCanvas:p.canvas,anchor:p.anchor,recipe:r,views:{},sourceUnchanged:false,scope:'Idle/Walk; palette maps all cels; Head/Hair/Torso neutral artwork proven translated exactly in each frame'}
const sheet=bitmap(w*10,h*4),pair=bitmap(w*10,h*8)
try{
 const clone=go('character.duplicate_direction_set',{assetId:base.down,name:'Herbalist native animated variant'}).directionSet.members
 for(const [di,dir]of dirs.entries()){
   const sourceA=asset(base[dir]),id=clone[dir],target=asset(id),roles=Object.fromEntries(target.layers.map(l=>[l.name,l.id])),names=Object.keys(roles),originals=sourceA.frames.map((f,i)=>Object.fromEntries(names.map(n=>[n,mapRaster(render(sourceA,i,n))]))),srcHashes=sourceA.frames.map((f,i)=>sha(png(render(sourceA,i))))
   assert.equal(sourceA.frames.length,10)
   const patches=details(r,p,dir,originals[0]),posedFrames=originals.map((maps,i)=>Object.fromEntries(['Hair','Head','Torso'].map(role=>[role,shift(originals[0][role],maps[role])])))
   for(const {roles:keys,mapping}of appearanceMappings(r))go('palette.map_layers',{assetId:id,layerIds:keys.map(k=>roles[k]),mapping})
   const paletteResult=asset(id)
   function mapped(m,role){const mp=mappingByRole.get(role);return new Map([...m].map(([i,c])=>[i,mp?.get(c)??c]))}
   for(let i=0;i<10;i++)for(const role of names)assert.ok(same(mapRaster(render(paletteResult,i,role)),mapped(originals[i][role],role)),dir+' palette replay differs in '+role+' frame '+i)
   const steps=[]
   for(let i=0;i<10;i++)for(const [role,patch]of Object.entries(patches)){
      const [dx,dy]=posedFrames[i][role]
      for(const [j,color]of moved(patch,dx,dy))steps.push({tool:'draw.stroke',args:{assetId:id,layerId:roles[role],frame:i,kind:'pencil',points:[[j%w,Math.floor(j/w)]],color}})
   }
   for(let i=0;i<steps.length;i+=100)go('workflow.batch',{steps:steps.slice(i,i+100)})
   const final=asset(id)
   for(const attr of ['width','height','anchor','pivot','skeleton','clips','pixelScale','tileSize','worldScale','perspective'])assert.deepEqual(final[attr],sourceA[attr],attr)
   const frames=[]
   for(const [i,f]of sourceA.frames.entries()){
      const g=final.frames[i]
      for(const attr of ['tag','duration','events','pose','skeletonPose','bones'])assert.deepEqual(g[attr],f[attr],attr)
      // Verify every non-pixel property of every cel override, retaining all source pose data.
      for(const name of names){
        const old=sourceA.layers.find(l=>l.name===name).id,newId=roles[name],omit=o=>{const x=structuredClone(o??{});delete x.pixels;return x}
        assert.deepEqual(omit(g.overrides[newId]),omit(f.overrides[old]),'Cel placement '+name)
        const expected=mapped(originals[i][name],name),patch=patches[name]
        if(patch)for(const [j,c]of moved(patch,...posedFrames[i][name]))expected.set(j,c)
        assert.ok(same(mapRaster(render(final,i,name)),expected),dir+' frame '+i+' '+name)
        assert.ok(same(mapRaster(render(asset(base[dir]),i,name)),originals[i][name]))
      }
      const bytes=data(go('export.asset',{assetId:id,format:'png',frame:i})),im=decode(bytes)
      assert.deepEqual(im.data,render(final,i).data);assert.notEqual(sha(bytes),srcHashes[i])
      assert.equal(sha(png(render(asset(base[dir]),i))),srcHashes[i])
      blit(sheet,im,i*w,di*h);blit(pair,render(sourceA,i),i*w,di*h);blit(pair,im,i*w,(di+4)*h)
      frames.push({index:i,tag:f.tag,duration:f.duration,sourceHash:srcHashes[i],variantHash:sha(bytes),translatedRoles:posedFrames[i]})
   }
   put(out+dir+'-walk-1x.gif',data(go('export.asset',{assetId:id,format:'gif',tag:'Walk',scale:1})))
   put(out+dir+'-walk-4x.gif',data(go('export.asset',{assetId:id,format:'gif',tag:'Walk',scale:4})))
   put(out+dir+'-idle-4x.gif',data(go('export.asset',{assetId:id,format:'gif',tag:'Idle',scale:4})))
   proof.views[dir]={sourceId:base[dir],assetId:id,frames,geometryStrokes:steps.length,exactLayerProof:true}
   console.log(dir,'10 native cels × 16 layers exact, palette and translated Hair/Torso patches')
 }
 put(out+'directional.zip',data(go('character.export_direction_set',{assetId:clone.down,tags:['Idle','Walk'],columns:8})))
 const project=data(go('project.export_file'));put(out+'editable.spriteforge',project);proof.projectHash=sha(project)
 const reopened=call('project.import_file',{data:project.toString('base64')}).id
 for(const v of Object.values(proof.views))for(const f of v.frames){
   assert.equal(sha(data(call('render.preview',{projectId:reopened,assetId:v.assetId,frame:f.index}))),f.variantHash)
   assert.equal(sha(data(call('render.preview',{projectId:reopened,assetId:v.sourceId,frame:f.index}))),f.sourceHash)
 }
 proof.reopenExact=true;assert.equal(sha(read(source)),sha(src));proof.sourceUnchanged=true
 put(out+'proof.json',JSON.stringify(proof,null,2));put(out+'frames-1x.png',png(sheet));put(out+'frames-4x.png',png(resize(sheet,sheet.w*4,sheet.h*4)));put(out+'compare-1x.png',png(pair));put(out+'compare-3x.png',png(resize(pair,pair.w*3,pair.h*3)))
}finally{e.store.db.close()}
