// Original native 32px herbalist. Deliberately authored independent pixel
// clusters per view; no reference bitmap, scaling, mask recoloring or noise.
// Palette carries the previous V4 warm ink/leather and V6 green/navy cloth.
export const palette={
 o:'#342a32',d:'#493238',h:'#694936',b:'#896047',k:'#b47b52',a:'#d9a36a',s:'#e1ae7c',L:'#f5c78b',r:'#b87a63',
 g:'#345a58',m:'#56846b',v:'#6f9877',G:'#87ac7d',C:'#c0ce9a',
 n:'#39445b',p:'#535e75',P:'#75829b',e:'#51505b',z:'#4e3c39',B:'#ae8154',
 t:'#94534d',T:'#bd7459',y:'#e0b969'
}
const front={
 'Far thigh':[10,19,['.nnnnn','nPPppn','nPpppn','npppnn','npppn.','npppn.']],
 'Far shin':[10,23,['.pppn.','nPPpn.','nPppn.','npppn.']],
 'Far boot':[10,26,['.zzzn.','zBbhz.','zBbbz.','ozzzoo']],
 'Near thigh':[17,19,['nnnnn.','nPpppn','nPpppn','nPpppn','.npppn','.npppn']],
 'Near shin':[17,23,['.nppp.','.nPppn','.nPppn','.npppn']],
 'Near boot':[17,26,['.nzzz.','.zBbhz','.zBbbz','oozzzo']],
 'Far upper arm':[6,12,['....ggm.','..gGvmmg','.gGvvmmg','ogvvmmgg','ogmmggg.','.ogg....']],
 'Far forearm':[6,16,['.gg.','osro','oLso','oLso','osro','.or.']],
 'Far hand':[6,20,['.ss.','oLsr','osro','.oo.']],
 'Torso':[9,11,['....gggg......','..gGvCVvgg....'.replace('V','v'),'.gGGvCCmvvg...','ogGvmmmvmmmg..','ogGvmmmvvmmmg.','ogvvmmmvvmmmg.','ogvvmmmmmmmmgo','.gmmmmmggmgggo','.gmmbbbbbmgggo','.gbbhhyhbgggo.','..nggggggggn..']],
 'Neck':[14,10,['.rr.','rssr','rLsr']],
 'Head':[10,4,['...oooooo...','..orrrrrro..','.ossssssso..','oLssssssssro','oLssLsLsssro','rssossorssro','rLssssssrrso','.osLssrrsro.','..orrrrroo..']],
 'Hair':[10,3,['...odddoo...','..ohkhhhdo..','.ohkbbhhhbdo','ohkkbhbhhhdo','obhbbhhbhd..','ohh...hd....','.o.....o....']],
 'Near upper arm':[21,12,['ggg....','.mGgo..','.mvvgo.','.mvvvgo','..mmvgo','...oggo']],
 'Near forearm':[24,16,['.gg.','orso','orLo','osLo','orso','.or.']],
 'Near hand':[24,20,['.ss.','orsL','orso','.oo.']]
}
const right={
 'Far thigh':[17,18,['.nnnn.','npppnn','nPppnn','.npppn','.npppn']],
 'Far shin':[18,22,['nppn.','nPpn.','nppn.','nppn.']],
 'Far boot':[18,25,['zzzn..','zbhbzo','zBbbzo','.ozzz.']],
 'Near thigh':[12,20,['.nnnn.','nPPppn','nPpppn','npppnn','.nppn.']],
 'Near shin':[12,23,['.nppn.','nPPpn.','nPppn.','npppn.']],
 'Near boot':[12,26,['.zzzn..','zBbhzzo','zBbbbzo','.ozzzzo']],
 'Far upper arm':[19,12,['ggg...','mvvgo.','mmvgo.','.mmggo','..ggg.']],
 'Far forearm':[21,16,['ggr.','ors.','ors.','ors.','.or.']],
 'Far hand':[21,19,['.rs.','orsr','.oo.']],
 'Torso':[11,11,['...gggg....','..gGvCCg...','.gGvvCvmg..','ogvvmvvmmgo','ogvmvvmmmgo','ogmmvmmmmgo','ogmmmvmmggo','.gmmmmmmggo','.gmbbhhbggo','.gbhybbhggo','..ngggggnn.']],
 'Neck':[15,10,['.rr.','rssr','rLsr']],
 'Head':[11,4,['..oooooo...','.ohrrrrro..','orssssssro.','orLssssssro','orLssssosro','orLssssssso','orsrsssrrs.','.orrrssro..','..orrrro...']],
 'Hair':[11,3,['..oodddo...','.ohkkbbhdo.','ohkkbbhhhdo','ohbbhhbhdd.','ohhhhhh....','ohhh.r.....','.od........']],
 'Near upper arm':[10,12,['..ggg..','.gGvvgo','ogGvvmo','ogmvvmo','.ogmmgo','..ogg..']],
 'Near forearm':[10,17,['.or.','oLso','oLso','.sro','.or.']],
 'Near hand':[10,20,['.ss.','oLsr','osro','.oo.']]
}
const diag={
 'Far thigh':[17,19,['.nnnnn','npppnn','nPppnn','npppnn','.nppn.']],
 'Far shin':[18,23,['nppn.','nPpn.','nppn.']],
 'Far boot':[18,25,['zzzn..','zbhbzo','zBbbzo','.ozzz.']],
 'Near thigh':[11,20,['.nnnnn','nPPppn','nPpppn','npppnn','npppn.']],
 'Near shin':[11,24,['nPPpn.','nPppn.','npppn.']],
 'Near boot':[11,27,['zBbhzzo','zBbbbzo','.ozzzzo']],
 'Far upper arm':[20,12,['ggg...','mvvgo.','mmvgo.','.mmggo','..ggg.']],
 'Far forearm':[22,16,['ggro','orso','orso','.or.']],
 'Far hand':[22,19,['.rs.','orsr','.oo.']],
 'Torso':[9,11,['....ggggg....','..gGGCCvgg...','.gGGvCmvvmg..','ogGvmmmvvmmgo','ogGvmmmvvmmgo','ogvvmmmmvmmgo','ogmmmvmmmmmgo','.gmmmmmmmggo.','.gmbbhhbbggo.','.gbbhyhbbggo.','..ngggggggoo.']],
 'Neck':[14,10,['.rr.','rssr','rLsr']],
 'Head':[10,4,['...oooooo...','..ohrrrrro..','.orLsssssro.','orLsssssssro','orLssLsos ro'.replace(' ',''),'orLssosss sro'.replace(' ',''),'orsssssrrsso','.orrrrsssro.','..orrrrroo..']],
 'Hair':[10,3,['...odddoo...','..ohkkbhhdo.','.ohkkbbhhhdo','ohbbhhbhhd..','ohhhhhh.....','ohh.r.......','.od.........']],
 'Near upper arm':[7,12,['...ggg..','..gGGvgo','.gGGvvmo','ogGvvvmo','ogmvvmo.','.oggmgo.']],
 'Near forearm':[7,17,['.or.','oLso','oLso','osro','.or.']],
 'Near hand':[7,20,['.ss.','oLsr','osro','.oo.']]
}
// Side nose extends by one pixel at the front plane only.
right.Head[2][5]='orLsssssssro'
right.Head[2][6]='orsrsssrrso'
diag.Head[2][6]='orssssssrrsLo'
const mirror=spec=>Object.fromEntries(Object.entries(spec).map(([n,[x,y,rows]])=>[n,[32-x-Math.max(...rows.map(r=>r.length)),y,rows.map(r=>r.padEnd(Math.max(...rows.map(x=>x.length)),'.').split('').reverse().join(''))]]))
// Rear cardinal: broad shoulder blade/clothing folds and hair's occipital
// silhouette are native rear planes, not a blank/recolored front face.
const back={
 'Far thigh':[17,19,['nnnnn.','nppppn','nPpppn','nPpppn','.npppn','.npppn']],
 'Far shin':[17,23,['.nppp.','.npppn','.npppn','.npppn']],
 'Far boot':[17,26,['.nzzz.','.zbhhz','.zbbhz','oozzzo']],
 'Near thigh':[10,19,['.nnnnn','nPPppn','nPpppn','npppnn','npppn.','npppn.']],
 'Near shin':[10,23,['.pppn.','nPppn.','nPppn.','npppn.']],
 'Near boot':[10,26,['.zzzn.','zbhhz.','zbbhz.','ozzzoo']],
 'Near upper arm':front['Far upper arm'],'Near forearm':front['Far forearm'],'Near hand':front['Far hand'],
 'Far upper arm':front['Near upper arm'],'Far forearm':front['Near forearm'],'Far hand':front['Near hand'],
 'Torso':[9,11,['....gggg......','..gGvvvmgg....','.gGGvvmmvvg...','ogGvmmgmmmmg..','ogGvmmgmmvmmg.','ogvmmmvmmvmmg.','ogvmmmvmmmmngo','.gmmmvvmmggggo','.gmmmbbbbbgggo','.gbbbhhbhgggo.','..nggggggggn..']],
 'Neck':[14,10,['.rr.','rssr','rrrr']],
 'Head':[10,4,['...oooooo...','..ohhhhhoo..','.ohhhhhhhho.','ohhhhhhhhhh o'.replace(' ',''),'ohhhhhhhhhh o'.replace(' ',''),'rLhhhhhhhhrs','rsrhhhhhhrrs','.orrrrrrrro.','..orrrrroo..']],
 'Hair':[10,3,['...odddoo...','..ohkkbhhdo.','.ohkkbbhhhdo','ohkb bhbhhhdo'.replace(' ',''),'ohbbhhbhhddo','ohbhhbhhhddo','.ohhhhhhddo.','.ohhddd.hdo.','..oddddoo...']]
}
// Northeast rear: the nearer shoulder/foot stays low; receding far foot
// ends 2px higher and shows heel, not the same toe as down-right.
const backDiag={
 'Far thigh':[17,19,['.nnnnn','npppnn','nPppnn','npppnn','.nppn.']],
 'Far shin':[18,23,['nppn.','nPpn.','nppn.']],
 'Far boot':[18,25,['.zzzz.','zBbbzo','zbhzzo','.ozz..']],
 'Near thigh':[11,20,['.nnnnn','nPPppn','nPpppn','npppnn','npppn.']],
 'Near shin':[11,24,['nPPpn.','nPppn.','npppn.']],
 'Near boot':[11,27,['zBbbzzo','zbhhzoo','.ozzoo.']],
 'Far upper arm':[20,12,['ggg...','mvvgo.','mmvgo.','.mmggo','..ggg.']],
 'Far forearm':[22,16,['ggro','orso','orso','.or.']],
 'Far hand':[22,19,['.rs.','orsr','.oo.']],
 'Torso':[9,11,['....ggggg....','..gGGvvvgg...','.gGGvvmmvmg..','ogGvmmgmmmmgo','ogGvmmgmmvmgo','ogvvmmmmvmmgo','ogmmmvmmmmmgo','.gmmmmmmmggo.','.gmbbhhbbggo.','.gbbbhhbbggo.','..ngggggggoo.']],
 'Neck':[14,10,['.rr.','rssr','rrrr']],
 'Head':[10,4,['...oooooo...','..ohhhhhoo..','.ohhhhhhhho.','ohhhhhhhhhro','ohhhhhhhhhr o'.replace(' ',''),'ohhhhhhhhrLs','ohhhhhhhhhrr','.orrrrsssro.','..orrrrroo..']],
 'Hair':[10,3,['...odddoo...','..ohkkbhhdo.','.ohkkbbhhhdo','ohkb bhbhhhdo'.replace(' ',''),'ohbbhhbhhddo','ohbhhbhhhdd.','ohhhhhhhdd..','.ohhhhhdd.r.','..oddddoo...']],
 'Near upper arm':[7,12,['...ggg..','..gGGvgo','.gGGvvmo','ogGvvvmo','ogmvvmo.','.oggmgo.']],
 'Near forearm':[7,17,['.or.','oLso','oLso','osro','.or.']],
 'Near hand':[7,20,['.ss.','oLsr','osro','.oo.']]
}
export const baseDirections={down:front,right,'down-right':diag,up:back,'up-right':backDiag,left:mirror(right),'down-left':mirror(diag),'up-left':mirror(backDiag)}
const joints={
 down:{root:[16,29],head:[16,7],torso:[16,13],hips:[16,20],far:{hip:[13,20],knee:[13,24],ankle:[13,27],shoulder:[10,14],elbow:[8,17],hand:[8,22]},near:{hip:[19,20],knee:[20,24],ankle:[20,27],shoulder:[22,14],elbow:[25,17],hand:[25,22]}},
 right:{root:[16,29],head:[16,7],torso:[16,13],hips:[16,20],far:{hip:[19,20],knee:[20,23],ankle:[20,26],shoulder:[20,14],elbow:[22,17],hand:[22,20]},near:{hip:[14,20],knee:[14,24],ankle:[14,27],shoulder:[13,14],elbow:[12,18],hand:[12,22]}},
 'down-right':{root:[16,29],head:[16,7],torso:[16,13],hips:[16,20],far:{hip:[19,20],knee:[20,23],ankle:[20,26],shoulder:[21,14],elbow:[23,17],hand:[23,20]},near:{hip:[13,20],knee:[13,24],ankle:[13,27],shoulder:[11,14],elbow:[9,18],hand:[9,22]}}
}
export function art(direction){
 const pair=direction==='up'?joints.down:direction==='up-right'?joints['down-right']:joints[direction]
 const source=pair??joints[direction.replace('left','right')]??(direction==='up-left'?joints['down-right']:null)
 const mirrorPoint=p=>[31-p[0],p[1]]
 const mirrorParts=s=>Object.fromEntries(Object.entries(s).map(([k,v])=>[k,mirrorPoint(v)]))
 const J=direction==='up'?{...source,near:source.far,far:source.near}:direction.endsWith('left')?{root:[16,29],head:mirrorPoint(source.head),torso:mirrorPoint(source.torso),hips:mirrorPoint(source.hips),near:mirrorParts(source.near),far:mirrorParts(source.far)}:source
 const spec=baseDirections[direction]
 if(!spec||!J)throw new Error('Unsupported pilot '+direction)
 const order=['Far thigh','Far shin','Far boot','Near thigh','Near shin','Near boot','Far upper arm','Far forearm','Far hand','Torso','Neck','Head','Hair','Near upper arm','Near forearm','Near hand']
 if(direction==='down'||direction==='up'){order.splice(order.indexOf('Near upper arm'),3);order.splice(9,0,'Near upper arm','Near forearm','Near hand')}
 const layers={}
 for(const name of order){
  const [x,y,rows]=spec[name],m=new Map
  for(const [j,row]of rows.entries())for(const [i,c]of [...row].entries()){
   if(c==='.')continue
   const col=palette[c];if(!col)throw new Error(direction+' '+name+' illegal '+c)
   if(x+i>=32||y+j>=32||x+i<0||y+j<0)throw new Error('clipped')
   m.set((y+j)*32+x+i,col)
  }
  layers[name]=m
 }
 return {layers,order,joints:J}
}
