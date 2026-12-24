// One bounded 90°/45° form pass over frozen V7. This modifies only native
// right/left profile and angled geometry/lighting. Front/back exactly V7.
// No generated images, no texture noise, no pixel scaling.
import {art as base,palette} from '../design.mjs'
function rows(x,y,rr){const m=new Map;for(const [j,row]of rr.entries())for(const [i,c]of [...row].entries()){if(c==='.')continue;if(!palette[c])throw new Error(c);m.set((y+j)*32+x+i,palette[c])}return m}
const side={
 Head:rows(11,4,['..oooooo...','.ohrrrrro..','orssssssro.','orLssssssro','orLsrssosro','orLsrrsssLso','orsrssssro.','.orrrssro..','..orrrro...']),
 Torso:rows(12,11,['..gggg...','.gGvCCg..','gGvvmCmg.','ogvmmvvgo','ogvmmvmgo','ogmmmvmgo','ogmmmvmmgo','ogmmmvmmgo','.gmbhhbbgo','.gbhybbhgo','..nggggn..']),
 'Near upper arm':rows(11,12,['..ggg.','.gGGvo','ogGvmo','ogvvmo','.ogmgo','..ogg.']),
 'Near forearm':rows(12,17,['.gg.','oLso','oLso','.sro','.or.']),
 'Near hand':rows(13,20,['.ss.','oLsr','osro','.oo.']),
 'Far upper arm':rows(19,12,['.gg..','.gmgo','.gmgo','..gg.']),
 'Far forearm':rows(20,16,['gg.','rsr','rsr','.r.']),
 'Far hand':rows(21,19,['.rs.','orsr','.oo.']),
 'Far thigh':rows(16,19,['.nnnnn','npppnn','nPppnn','.npppn','.npppn']),
 'Far shin':rows(17,23,['nppn.','nPpn.','nppn.']),
 'Far boot':rows(17,25,['zzzn..','zbhbzo','zBbbzo','.ozzz.'])
}
const diagonalFront={
 Head:rows(10,4,['...oooooo...','..ohrrrrro..','.orLsssssro.','orLsssssssro','orLssosssoro','orLssssrssro','orsssssrrsLo','.orrrrsssro.','..orrrrroo..']),
 'Far boot':rows(18,25,['zzzn..','zbhbz.','zBbbzo','.ozzz.']),
 'Near boot':rows(11,27,['zBbhzz.','zBbbbzo','.ozzzzo'])
}
const diagonalBack={
 'Far boot':rows(18,25,['.zzzz.','zBbbzo','zbhzzo','.ozz..']),
 'Near boot':rows(11,27,['zBbbzzz','zbhhzoo','.ozzoo.'])
}
function mirror(art){const layers=Object.fromEntries(Object.entries(art.layers).map(([n,m])=>[n,new Map([...m].map(([i,c])=>[(Math.floor(i/32)*32+31-(i%32)),c]))])),point=([x,y])=>[31-x,y],parts=s=>Object.fromEntries(Object.entries(s).map(([k,v])=>[k,point(v)])),j=art.joints
 return {order:art.order,layers,joints:{root:[16,29],head:point(j.head),torso:point(j.torso),hips:point(j.hips),near:parts(j.near),far:parts(j.far)}}
}
export function art(d){
 if(d.endsWith('left'))return mirror(art(d.replace('left','right')))
 const a=base(d)
 if(d==='right'){
  Object.assign(a.layers,side)
  // Explicit narrower 90° projection, with near/far ankle depth and
  // shoulders placed on the newly authored native surfaces.
  a.joints={...a.joints,head:[16,7],torso:[17,13],hips:[16,20],
    near:{hip:[14,20],knee:[14,24],ankle:[14,27],shoulder:[13,14],elbow:[14,18],hand:[15,22]},
    far:{hip:[17,20],knee:[18,23],ankle:[19,26],shoulder:[21,14],elbow:[21,17],hand:[22,20]}}
 }else if(d==='down-right')Object.assign(a.layers,diagonalFront)
 else if(d==='up-right')Object.assign(a.layers,diagonalBack)
 return a
}
export{palette}
