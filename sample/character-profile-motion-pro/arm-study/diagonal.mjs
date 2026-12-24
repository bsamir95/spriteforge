// Original diagonal native 32px studies. 45° is authored at native cell
// scale (not rotating the bitmap). Up-right has a back plane instead of eyes.
export function diagonal(dir){
 const back=dir.startsWith('up'),left=dir.endsWith('left'),layers={},order=[]
 const pal={o:'#40363a',h:'#634333',H:'#96603f',k:'#493238',s:'#e1ae7c',L:'#f5c78b',d:'#b87a63',e:'#44363a',G:'#87ac7d',g:'#56846b',q:'#345a58',v:'#6f9877',p:'#535e75',P:'#75829b',n:'#39445b',b:'#79553e',B:'#ae8154',z:'#4e3c39',w:'#865d50'}
 function part(name,x,y,rows){const m=new Map;order.push(name);layers[name]=m;for(let j=0;j<rows.length;j++)for(let i=0;i<rows[j].length;i++){const c=rows[j][i];if(c!=='.')m.set((y+j)*32+(left?31-x-i:x+i),pal[c])}}
 // Far limb is recessed a pixel vertically and behind the body.
 part('Far thigh',18,19,['nnnn','nppn','nppn','nppn'])
 part('Far shin',18,22,['nppn','nppn','npn.'])
 part('Far boot',18,24,['zzzz.','zbbzz','zBBbz','.zzzz'])
 part('Near thigh',12,20,['nnnnn','nPPpn','nPPpn','nPppn','npppn'])
 part('Near shin',12,24,['npppn','nPppn','.pppn'])
 part('Near boot',12,27,['zzzz.','zBbbz','.zzzz'])
 part('Far upper arm',21,12,['.qq.','qggq','qggq','.qqq'])
 part('Far forearm',22,16,['wdd','wdw','.dw'])
 part('Far hand',22,19,['.wd','wdd','ww.'])
 // Native angled box with a recessed side plane (left), lit broad front/back.
 part('Torso',9,11,back?['....qqqqq....','..qGgggggqq..','.qvggggggggq.','qgvggggvvggq','qgvggggvvggq','qgqggggggggq','qgqggggggggq','qgqgggggggq.','.qqgggggggq.','.qqggggggq..','..qqqqqqqq..']:['....qqqqq....','..qGggGggqq..','.qvggGGggggq.','qgqggvvvvggq','qgqggvvvvggq','qgqggggggggq','qgqggggggggq','qgqgggggggq.','.qqgggggggq.','.qqggggggq..','..qqqqqqqq..'])
 part('Near upper arm',7,13,['..qqg.','.qGggq','qGgggq','qgggq.','.qqq..'])
 part('Near forearm',7,17,['wwd.','wds.','.wds','.wds'])
 part('Near hand',8,20,['wds.','wdss','.wwd'])
 part('Neck',13,11,['dddd','dddd'])
 if(back){
  part('Head',10,3,['...ooooo....','..ohhhhho...','.ohhhhhhhho.','ohhhhhhhhho.','ohhhhhhhhhho','ohhhhhhhhhho','.ohhhhhhhho.','..okkkkkko..','...oooooo...'])
  part('Hair',10,3,['...ooooo....','..oHHhhho...','.oHHHhhhhho.','ohHhhhhhhho.','ohhhhhhhhhho','ohhhhhhhhhho','.ohkkhhhhho.','..okkkkkko..','...oooooo...'])
 }else{
  part('Head',10,3,['...ooooo....','..ohhhhho...','.ohhhhhhhho.','ohhLssssso..','ohhLssssso..','ohhsesseso..','.odsLssssso.','..odssdsdo..','...oooooo...'])
  // One-pixel nose toward right, eye clusters left/near and right/receded.
  layers.Head.set(9*32+(left?10:21),pal.d);layers.Head.set(9*32+(left?11:20),pal.s)
  part('Hair',10,3,['...ooooo....','..oHHhhho...','.oHHHhhhhho.','ohhh......o.','ohh........','oh..........','.o..........'])
 }
 const mir=([x,y])=>[left?31-x:x,y]
 const joints={root:[16,29],hips:mir([16,20]),torso:mir([16,14]),head:mir([16,7]),near:{hip:mir([14,20]),knee:mir([14,24]),ankle:mir([14,27]),shoulder:mir([11,14]),elbow:mir([8,17]),hand:mir([10,22])},far:{hip:mir([20,19]),knee:mir([20,22]),ankle:mir([20,25]),shoulder:mir([22,13]),elbow:mir([23,17]),hand:mir([23,20])}}
 return {layers,order,joints}
}
