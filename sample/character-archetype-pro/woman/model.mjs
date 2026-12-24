// Original native woman archetype: tapered shoulders / flared tunic,
// different head/long hair clusters, optional independent hat and satchel.
// Reuses reviewed pose-aware limb maps and physical skeleton, not B head art.
import {art as baseArt,palette as basePalette} from '../../character-stylized-walk-pro/art/artist-model.mjs'
import {canonical,projectRig,directionYaw} from '../../character-dimensional-rig-pro/canonical-rig.mjs'
export const hairPalettes={chestnut:{d:'#493238',h:'#764938',b:'#ad7853'},copper:{d:'#593238',h:'#a4593a',b:'#d18a56'},ash:{d:'#463d46',h:'#796c72',b:'#b2a29d'}}
export const p={o:'#342a32',d:'#493238',h:'#764938',b:'#ad7853',s:'#e1ae7c',r:'#b87a63',L:'#f5c78b',g:'#573d54',m:'#996b80',v:'#b18492',G:'#ca9da0',C:'#e5d5bd',n:'#4b4058',p:'#69607b',P:'#9187a0',z:'#59433e',B:'#b08760',y:'#e0b969',eye:'#392a3d',nose:'#a87567',q:'#694b43',t:'#b18456',T:'#d4a66b',w:'#efcc86'}
const colorMap=new Map(Object.keys(basePalette).filter(k=>p[k]).map(k=>[basePalette[k],p[k]]))
const rows={
 // x,y are native positions at canonical [16,29] reference center.
 faceFront:[11,3,['..ooooooo..','.orrrrrrro.','orrrrrrrrro','orLssssssro','orLssssssro','orLssssssro','orLssssssro','.orLssssro.','..orr rro..'.replace(' ','s'),'...ooooo...']],
 faceSide:[11,3,['..ooooooo..','.orrrrrrro.','orrrrrrrrro','orLssssssro','orLssssssro','orLssssssrro','orLssssssro','.orLssssro.','..orrsro...','...oooo....']],
 faceDiag:[11,3,['..ooooooo..','.orrrrrrro.','orrrrrrrrro','orLssssssro','orLssssssro','orLssssssro','orLssssssrro','.orLssssro.','..orrsro...','...ooooo...']],
 hairFront:[10,1,['....ooooo....','..oodhhhdoo..','.odhbbhhhddo.','odhbbhhhhhhdo','odhbhddddhhdo','odhdo....ohdo','odho......odo','odho......odo','odho......oddo','.od........ohdo','.o.........ohdo','...........ohdo','...........odo.','............oo.']],
 hairSide:[10,1,['....ooooo....','..oodhhhdoo..','.odhbbhhhddo.','odhbbhhhhhddo','odhbhdhhhhdo.','odhbhdo..od..','odhddo.......','odhdo........','odhdho.......','odhdho.......','.odhho.......','.odhdo.......','..odo........','...oo........']],
 hairDiag:[10,1,['....ooooo....','..oodhhhdoo..','.odhbbhhhddo.','odhbbhhhhhhdo','odhbhddhhhdo.','odhdo...ohdo.','odho.....odo.','odho......odo','odho......oddo','.odh.......ohdo','.odo.......ohdo','...........odo.','............oo.']],
 hairBack:[10,1,['....ooooo....','..oodhhhdoo..','.odhbbhhhddo.','odhbbhhhhhhdo','odhbhhhhhhhdo','odhbhhhhhhddo','odhbhhhhhhhdo','odhbhhhhhhddo','.odhbhhhhddo.','.odhbhhhhddo.','..odhbhhddo..','..odhbhhddo..','...odhddo....','....odo......']],
 hairBackDiag:[10,1,['....ooooo....','...odhhhdo...','.odhbbhhhdo..','odhbbhhhhhdo.','odhbhhhhhhhdo','odhbhhhhhhddo','odhbhhhhddo..','odhbhhhddo...','.odhbhhddo...','.odhbhhddo...','..odhbhddo...','..odhbhdo....','...odddo.....','....odo......']],
 torsoFront:[10,12,['....gggg....','..gGCCvggo..','.gGvCCmvvggo','.gGvvmmmvggo','.gGvmmmmvggo','..gvmmmmggo.','..gbtybbggo.','.gGvvmmmvggo','ogGvvmmmvvgo','ogGvmmmvvmgo','ogvmmmmmmvgo','.oggggggggo.']],
 torsoBack:[10,12,['....gggg....','..gGvvvggo..','.gGvvmmvvggo','.gGvvmmmvggo','.gGvmmmmvggo','..gvmmmmggo.','..gbbbbhggo.','.gGvvmmmvggo','ogGvvmmmvvgo','ogGvmmmvvmgo','ogvmmmmmmvgo','.oggggggggo.']],
 torsoSide:[12,12,['..gggg...','.gGCCvgo.','ogGCCvmgo','ogGvmmmgo','ogvmmmmgo','.gvmvmggo','.gbtybggo','ogGvvmmgo','ogGvmmmgo','ogvmmvmgo','ogvmmmmgo','.ogggggo.']],
 torsoDiag:[10,12,['....gggg....','..gGCCvggo..','.gGvCCmvvggo','.gGvvmmmvggo','.gGvmmmmvggo','..gvmmmmggo.','..gbtybbggo.','.gGvvmmmvggo','ogGvvmmmvvgo','ogGvmmmvvmgo','ogvmmmmmmvgo','.oggggggggo.']],
 // Separate authored modules; bag includes cross-body strap and soft pouch.
 bagFront:[13,14,['q.......','qq......','.qq.....','..qq....','...qq...','....qq..','....qtt.','...qtTtq','...qtTtq','...qtttq','....qqq.']],
 bagBack:[13,14,['q.......','qq......','.qq.....','..qq....','...qq...','....qq..','....qtt.','...qtTtq','...qtTtq','...qtttq','....qqq.']],
 bagSide:[13,16,['q....','qq...','.qq..','qttq.','qtTtq','qtttq','.qqq.']],
 hat:[8,1,['.....ooooo.....','...otTTTTtoq...','..otTwwTTTtqo..','..otTTTTTTtqo..','.oqtttttttttqo.','oqTTTTTTTTTTtqo','.oqqqqqqqqqqqo.']]
}
function mapRows(spec,d,dx,dy,colors=p,outside=[],role=''){
 const [x,y,rs]=spec,m=new Map
 for(let j=0;j<rs.length;j++)for(let i=0;i<rs[j].length;i++){const k=rs[j][i];if(k==='.')continue;const X=(d.endsWith('left')?32-(x+i):x+i)+dx,Y=y+j+dy
  if(X<0||X>=32||Y<0||Y>=32){outside.push({role,x:X,y:Y});continue}
  const c=colors[k];if(!c)throw Error('missing palette '+k);m.set(Y*32+X,c)}
 return m
}
const torsoTemplate=d=>d==='down'?rows.torsoFront:d==='up'?rows.torsoBack:d==='left'||d==='right'?rows.torsoSide:d.startsWith('up-')?rows.torsoBack:rows.torsoDiag
const faceTemplate=d=>d==='down'||d==='up'?rows.faceFront:d==='left'||d==='right'?rows.faceSide:rows.faceDiag
const hairTemplate=d=>d==='down'?rows.hairFront:d==='up'?rows.hairBack:d.startsWith('up-')?rows.hairBackDiag:d==='left'||d==='right'?rows.hairSide:rows.hairDiag
const board=(layers,order)=>{const owner=new Map,composite=new Map;for(const name of order)for(const [i,c]of layers[name]){owner.set(i,name);composite.set(i,{name,c})}
 const visited=new Set,parts=[];for(const i of owner.keys()){if(visited.has(i))continue;const q=[i];visited.add(i);for(let n=0;n<q.length;n++){const cell=q[n],x=cell%32,y=Math.floor(cell/32);for(const [dx,dy]of [[1,0],[-1,0],[0,1],[0,-1]]){const k=cell+dx+32*dy;if(x+dx<0||x+dx>=32||y+dy<0||y+dy>=32||!owner.has(k)||visited.has(k))continue;visited.add(k);q.push(k)}}parts.push(q.length)}
 return {owner,composite,connected:parts.sort((a,b)=>b-a)}}
export function art(d,physical=canonical,{hairColor='chestnut',hairStyle='braid',hat=false,bag=true}={}){
 const q=baseArt(d,physical),layers=Object.fromEntries(Object.entries(q.layers).map(([k,m])=>[k,new Map([...m].map(([i,c])=>[i,colorMap.get(c)??c]))])),outside=[...q.outside]
 const headDX=q.joints.head[0]-16,headDY=q.joints.head[1]-7,torsoDX=q.joints.torso[0]-16,torsoDY=q.joints.torso[1]-13
 const hp={...p,...hairPalettes[hairColor]}
 layers.Head=mapRows(faceTemplate(d),d,headDX,headDY,p,outside,'Head')
 let hair=hairTemplate(d)
 if(hairStyle==='bob'){hair=[hair[0],hair[1],hair[2].slice(0,d.startsWith('up')?10:9)]}
 // Visibility variants require native padding: shorten one top cap row,
 // never move the head/eye or change rig coordinates.
 hair=[hair[0],hair[1]+1,hair[2].slice(1)]
 layers.Hair=mapRows(hair,d,headDX,headDY,hp,outside,'Hair')
 const headMarkers={},faceLandmarks=projectRig(directionYaw[d],canonical).landmarks
 // One bounded face-window correction: retain the silhouette, but clear
 // interior hair shading immediately around each forward-facing eye so
 // both authored eye pixels remain legible at native scale.
 if(d==='down'||d.startsWith('down-'))for(const [name,l]of Object.entries(faceLandmarks)){
  if(!name.endsWith('eye')||!l.visible)continue
  const [x,y]=l.screen.map(Math.round).map((n,i)=>n+(i?headDY:headDX))
  for(let dy=-1;dy<=0;dy++)for(let dx=-1;dx<=1;dx++){
   const k=(y+dy)*32+x+dx,inside=layers.Head.get(k)
   if(inside&&inside!==p.o){layers.Hair.delete(k);layers.Head.set(k,dy===-1?p.L:p.s)}
  }
 }
 // Use one neutral face-marker set and rigid translation of entire head.
 for(const [name,l]of Object.entries(faceLandmarks)){
  if(!l.visible||l.normalDot===null)continue
  const [x,y]=l.screen.map(Math.round).map((n,i)=>n+(i?headDY:headDX)),k=y*32+x
  if(!layers.Head.has(k)&&name!=='nose')throw Error('eye outside woman head '+d+' '+name+' '+x+','+y)
  layers.Head.set(k,name==='nose'?p.nose:p.eye);layers.Hair.delete(k)
  headMarkers[name]={native:[x,y],physical:name,color:layers.Head.get(k)}
 }
 // Rear face is fully hair-covered: omit unseen skin rather than leak face.
 if(d==='up'||d.startsWith('up-')){const rearHair=hairTemplate(d),common=mapRows([rearHair[0],rearHair[1],rearHair[2].slice(0,10)],d,headDX,headDY,hp,outside,'Head rear coverage');for(const i of layers.Head.keys())if(!common.has(i))layers.Head.delete(i)}
 layers.Torso=mapRows(torsoTemplate(d),d,torsoDX,torsoDY,p,outside,'Torso')
 layers.Bag=bag?mapRows(d==='right'||d==='left'?rows.bagSide:d.startsWith('up')?rows.bagBack:rows.bagFront,d,torsoDX,torsoDY,p,outside,'Bag'):new Map()
 layers.Hat=hat?mapRows([rows.hat[0],rows.hat[1]+1,rows.hat[2].slice(1)],d,headDX,headDY,p,outside,'Hat'):new Map()
 // Place satchel above tunic but behind near limb; hat follows head.
 const order=[...q.order];order.splice(order.indexOf('Torso')+1,0,'Bag');order.push('Hat')
 for(const name of ['Hair','Hat','Bag'])for(const i of layers[name].keys()){const x=i%32,y=Math.floor(i/32);if(x<1||x>30||y<1||y>30)throw Error('module must keep one native padding pixel '+d+' '+name+' '+x+','+y)}
 const b=board(layers,order)
 const eyes=[...b.composite].filter(([,v])=>v.c===p.eye).map(([i])=>i).sort((a,b)=>a-b)
 const expected=Object.entries(headMarkers).filter(([k])=>k.endsWith('eye')).map(([,m])=>m.native[1]*32+m.native[0]).sort((a,b)=>a-b)
 if(eyes.join(',')!==expected.join(','))throw Error('face marker occlusion '+d+' '+eyes+' vs '+expected)
 return {...q,...b,layers,order,outside,headMarkers,options:{hairColor,hairStyle,hat,bag}}
}
