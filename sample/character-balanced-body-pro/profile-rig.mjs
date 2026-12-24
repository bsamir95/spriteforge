// A declarative native body contract that compiles to existing SpriteForge
// operations. It never scales raster pixels or reuses an unequal-size rig.
import assert from 'node:assert/strict'
export const humanDirections=['down','up','right','left']
const pairs=[['root',null],['hips','root'],['torso','hips'],['head','torso'],...['far','near'].flatMap(s=>[[s+'-thigh','hips'],[s+'-shin',s+'-thigh'],[s+'-foot',s+'-shin'],[s+'-upper-arm','torso'],[s+'-forearm',s+'-upper-arm'],[s+'-hand',s+'-forearm']])]
const roleBindings={Torso:'torso',Neck:'head',Head:'head',Hair:'head',...Object.fromEntries(['Far','Near'].flatMap(n=>[[' thigh','-thigh'],[' shin','-shin'],[' boot','-foot'],[' upper arm','-upper-arm'],[' forearm','-forearm'],[' hand','-hand']].map(([a,b])=>[n+a,n.toLowerCase()+b])))}
export function validateCanvas(profile,tileSize=16){assert.ok(Number.isInteger(tileSize)&&tileSize>=8);const {canvas,tileUnits,anchor}=profile;assert.equal(canvas.length,2);assert.equal(tileUnits.length,2);assert.equal(anchor.length,2);for(const [i,n]of canvas.entries()){assert.ok(Number.isInteger(n)&&n>=8&&n<=512);assert.ok(Number.isInteger(tileUnits[i])&&tileUnits[i]>=1);assert.equal(n,tileUnits[i]*tileSize);assert.ok(Number.isInteger(anchor[i])&&anchor[i]>=0&&anchor[i]<=n)}return canvas}
export function compileRig(asset,profile,view,{tileSize=16,kind='dressed'}={}){
 const [w,h]=validateCanvas(profile,tileSize);assert.deepEqual([asset.width,asset.height],[w,h]);assert.equal(asset.frames.length,1,'Native neutral source must have one frame');assert.ok(!asset.skeleton,'Source already has a skeleton');assert.ok(asset.layers.every(l=>!l.attachment&&!l.vector));assert.equal(new Set(asset.layers.map(l=>l.name)).size,asset.layers.length,'Layer roles must be unique');
 const j=view.joints,points={root:j.root,hips:j.hips,torso:j.torso,head:j.head};for(const s of ['far','near']){const v=j[s];for(const [bone,key]of [['thigh','hip'],['shin','knee'],['foot','ankle'],['upper-arm','shoulder'],['forearm','elbow'],['hand','hand']])points[s+'-'+bone]=v[key]}
 assert.deepEqual(points.root,profile.anchor,'Root and ground anchor must agree')
 for(const [name,p]of Object.entries(points)){assert.ok(Array.isArray(p)&&p.length===2&&p.every(Number.isFinite),name);assert.ok(p[0]>=0&&p[0]<=w&&p[1]>=0&&p[1]<=h,name+' outside native cell')}
 const steps=[{tool:'asset.update',args:{assetId:asset.id,patch:{anchor:[profile.anchor[0]/w,profile.anchor[1]/h],pivot:[.5,.5],tileSize,perspective:'3/4 top-down',pixelScale:1}}}]
 for(const [boneId,parentId]of pairs){const p=points[boneId],parent=parentId?points[parentId]:[0,0];steps.push({tool:'skeleton.add_bone',args:{assetId:asset.id,boneId,...(parentId?{parentId}:{}),offset:[p[0]-parent[0],p[1]-parent[1]]}})}
 for(const l of asset.layers){const boneId=roleBindings[l.name];assert.ok(boneId,'Unmapped body layer '+l.name);const pivot=points[boneId];steps.push({tool:'skeleton.bind_layer',args:{assetId:asset.id,layerId:l.id,boneId,pivot}})}
 return {kind,steps,points,roleBindings:asset.layers.map(l=>({layerName:l.name,layerId:l.id,boneId:roleBindings[l.name]})),nativeCanvas:[w,h],anchor:profile.anchor}
}
