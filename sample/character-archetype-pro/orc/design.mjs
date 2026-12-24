// Native original orc skin for the existing coherent 8-way physical pose.
// Head/ears/tusks and broad leather torso are drawn as distinct native pixel
// clusters, not enlarged or recolored human silhouettes. Limbs retain the
// canonical joints and boot contacts but broaden and change their materials.
import {art as human,palette as P} from '../../character-stylized-walk-pro/art/artist-model.mjs'
export const palette={o:'#342a32',z:'#4e3c39',D:'#493238',k:'#a57b4d',b:'#805636',B:'#c08b5e',r:'#634039',R:'#98614c',f:'#bc8561',
 h:'#475442',H:'#61754b',G:'#81a35f',g:'#6c8a54',d:'#3e593f',s:'#aec17b',y:'#d8bd72',t:'#e7d6b2',u:'#a99b77',eye:'#392a3d',n:'#39445b',p:'#535e75',q:'#75829b'}
const front=[8,3,['.....ooooo.....','...oHHHHHHo....','..oGGGGggHHo...','ooGGGGGgggHooo.','oHGddggddHHgHo','oHdgEggEgHHgHo','.oGGggsGGHHo..','..ogggDDggdo...','..ogtgggtgdo...','...oddddddo....']]
const back=[8,3,['.....ooooo.....','...oHHHHhho....','..oGGGHHHhHo...','ooGGHHHHHHhooo.','oHgGHHHHhhhHHo','oHdgHHHhhhHgHo','.oGgHHHHHhHo..','..ogHHHHhhHo...','..ogggHHHgdo...','...oddddddo....']]
const side=[10,3,['....ooooo....','..oHHHHHHo...','.oGGGHHgHHo..','ogGHHGGGgHoo.','oHggHHddgHHoo','oHdgGGgEggHoo','.oGGGggsGGHH.','..oggggDgtgdo','...odggtgddo.','....odddo....']]
const diag=[9,3,['....oooooo....','...oHHHHHHo...','..oGGGGggHHo..','ooGGGGGgggHoo.','oHgGddgddgHHoo','oHggEgsEgggHoo','.oGGGggsGGHHo.','..ogggDDggdo..','..odgtggtgdo..','...oddddddo...']]
const backDiag=[9,3,['....oooooo....','...oHHHHHHo...','..oGGHHHHhHo..','ooGGHHHHHHHoo.','oHGHHHHhhhHHoo','oHggHHHhhhHHoo','.oGGHHHHHgHHo.','..ogHHHgggdo..','..odggggggdo..','...oddddddo...']]
// Shoulder caps, broad chest, asymmetric crossed leather-strap, belt,
// muted cloth. Side/back templates are independent native material planes.
const torsoFront=[7,11,['.....ooooo.....','.oookBBBBkooo..','.okBBBBkBBkkko.','okBBrrrRBBkkbko','okBRfrRkrrkkbko','okBRfrkrrRkkbko','.oRRkkkRRRkkbo.','.oRkkkRRRrkkbo.','..obbbbbbbbbbo.','..okBByBBbkbbo.','...oddddddo....']]
const torsoBack=[7,11,['.....ooooo.....','.oookBBBBkooo..','.okBBBBkBBkkko.','okBBRRRRBBkkbko','okBRRkRRRRkkbko','okBRRkRRRRkkbko','.oRRRkkRRRkkbo.','.oRRRRkkRrkkbo.','..obbbbbbbbbbo.','..okBBkBBbkbbo.','...oddddddo....']]
const torsoDiag=[8,11,['....oooooo.....','.oookBBBBkooo..','.okBBRBBkkbko..','okBBRfrRBBkkbo.','okBRfRkkRRkkbo.','okBRkkkRRRkkbo.','.oRkkRRRRrkkbo.','.oRRRRRRRrkkbo.','..obbbbbbbbbo..','..okBByBBbbo...','...oddddddo....']]
const torsoBackDiag=[8,11,['....oooooo.....','.oookBBBBkooo..','.okBBBBBkkbko..','okBBRRRRBBkkbo.','okBRRkkRRRkkbo.','okBRRRkRRRkkbo.','.oRRRRkkRrkkbo.','.oRRRRRRrkbbbo.','..obbbbbbbbbo..','..okBBkBBbbo...','...oddddddo....']]
const torsoSide=[10,11,['....oooo....','..ookBkkoo..','.okBBBRkbko.','okBRfRkkbboo','okBRfRkrkbbo','okBRRkrrkbbo','.oRRRkrrkbbo','.oRRRrrrkbbo','..obbbbbbbbo','..okBBbkbbo.','...odddddo..']]
const mirrors=d=>d.endsWith('left')
const cap=s=>s[0].toUpperCase()+s.slice(1)
function shape(spec,d,dx,dy,role,outside){const [x,y,rows]=spec,m=new Map;for(let j=0;j<rows.length;j++)for(let i=0;i<rows[j].length;i++){const k=rows[j][i];if(k==='.')continue;const X=(mirrors(d)?32-(x+i):x+i)+dx,Y=y+j+dy;if(X<0||X>=32||Y<0||Y>=32){outside.push({role,X,Y});continue}const c=k==='E'?palette.eye:palette[k];if(!c)throw Error(k);m.set(Y*32+X,c)}return m}
function owners(layers,order){const o=new Map,c=new Map;for(const role of order)for(const[i,col]of layers[role]){o.set(i,role);c.set(i,col)}
 const cells=new Set(o.keys()),components=[]
 while(cells.size){let n=0;const i=cells.values().next().value,q=[i];cells.delete(i);while(q.length){const p=q.pop(),x=p%32,y=Math.floor(p/32);n++;for(const [a,b] of [[x-1,y],[x+1,y],[x,y-1],[x,y+1]])if(a>=0&&a<32&&b>=0&&b<32&&cells.delete(b*32+a))q.push(b*32+a)}components.push(n)}
 return {owner:o,composite:c,components:components.sort((a,b)=>b-a)}
}
export function art(d,physical){
 const base=human(d,physical),layers={},outside=[...base.outside],j=base.joints,head=[d==='down'?front:d==='up'?back:d==='right'||d==='left'?side:d.startsWith('down-')?diag:backDiag],torso=d==='down'?torsoFront:d==='up'?torsoBack:d==='right'||d==='left'?torsoSide:d.startsWith('down-')?torsoDiag:torsoBackDiag
 const H=shape(head[0],d,j.head[0]-16,j.head[1]-7,'Head',outside),T=shape(torso,d,j.torso[0]-16,j.torso[1]-13,'Torso',outside)
 layers.Head=H;layers.Hair=new Map;layers.Torso=T
 // Small black bristle hair crest, independently editable hair role, kept
 // within original orc head silhouette, no new detached top pixels.
 for(const [i,c] of H){const y=Math.floor(i/32)-(j.head[1]-7),x=i%32-(j.head[0]-16);if(y<=5&&c===palette.H&&((x>=13&&x<=14)||(x===15&&y===4)))layers.Hair.set(i,palette.h)}
 const armRemap=new Map([[P.o,palette.o],[P.g,palette.D],[P.m,palette.r],[P.v,palette.R],[P.G,palette.B],[P.s,palette.g],[P.L,palette.G],[P.r,palette.d]])
 for(const [role,map]of Object.entries(base.layers)){
  if(layers[role])continue
  const m=new Map
  if(role==='Neck'){for(const [i,c]of map)m.set(i,c===P.L?palette.G:c===P.s?palette.g:palette.d)}
  else if(/arm|hand/.test(role)){
   const upper=role.endsWith('upper arm'),fore=role.endsWith('forearm'),side=role.startsWith('Near')?'near':'far'
   for(const [i,c]of map)m.set(i,upper?(armRemap.get(c)??palette.R):(c===P.o?palette.o:c===P.L?palette.G:c===P.s?palette.g:palette.d))
   // Broader forearm/upper arm contours: one native expansion pixel at
   // exterior row, based on that row rather than raster scaling.
   if(upper||fore){const rows={}
    for(const i of map.keys()){const x=i%32,y=Math.floor(i/32);(rows[y]??=[]).push(x)}
    for(const [ys,xs]of Object.entries(rows)){const y=Number(ys),min=Math.min(...xs),max=Math.max(...xs),cx=(min+max)/2,sign=cx<16?-1:1,X=sign<0?min-1:max+1
     if(X<1||X>=31){outside.push({role,X,y});continue}
     if(xs.length>=2){const edge=sign<0?min:max;m.set(y*32+X,palette.o);m.set(y*32+edge,upper?(side==='near'?palette.R:palette.r):palette.d)}
    }
   }else{
    // Hands have palms and knuckle shade, not extra detached fingers.
    const xs=[...m.keys()].filter(i=>m.get(i)===palette.g||m.get(i)===palette.G);for(const i of xs)if(i%32<16&&m.has(i+1))m.set(i,palette.G)
   }
  }else{
   // Preserve physical boot masks and sole markers. Leather boots remain
   // native shapes, cloth trousers change material ramp only.
   for(const [i,c]of map)m.set(i,role.endsWith('boot')?(c===P.B?palette.B:c===P.b?palette.b:c===P.h?palette.r:c===P.o?palette.o:c===P.z?palette.z:palette.b):(c===P.o?palette.o:c===P.P?palette.q:c===P.p?palette.p:palette.n))
  }
  layers[role]=m
 }
 const order=base.order,material=owners(layers,order)
 return {...base,layers,order,...material,outside}
}
