// Deliberate, independently specified native mixed-alpha shrub diagnostic.
// These are known author roles only for this fixture, not a learned matte rule.
import {bitmap,set} from '../core/raster.js'
export const coords={matte:[[7,7],[7,8],[8,5],[23,5],[24,8],[25,15],[6,18],[25,19]],
 highlight:[[9,6],[14,5],[21,7]],ambiguous:[[10,22],[24,20]],hole:[15,11],temporary:[25,19]}
export function fixture(){
 const art=bitmap(32,32),colors={bark:[121,86,63,255],dark:[40,72,61,255],leaves:[64,93,59,255],trail:[99,128,68,255],light:[144,163,90,255]}
 for(let y=3;y<24;y++)for(let x=4;x<28;x++){
  const a=(x-16)**2/9.2**2+(y-13)**2/9.8**2,b=(x-11)**2/6**2+(y-17)**2/5.8**2,c=(x-21)**2/5.6**2+(y-17)**2/5.8**2
  if(Math.min(a,b,c)<1)set(art,x,y,Math.min(a,b,c)>.8?colors.dark:y<10?colors.light:y<16?colors.trail:colors.leaves)
 }
 for(let y=22;y<=28;y++)for(let x=14;x<=17;x++)set(art,x,y,x===14?colors.dark:colors.bark)
 for(let y=11;y<=13;y++)for(let x=15;x<=16;x++)set(art,x,y,[0,0,0,0])
 // Grey fringe and true light same low alpha: opacity threshold alone cannot tell.
 for(const [i,[x,y]]of coords.matte.entries())set(art,x,y,[170,174,172,64+i%3*20])
 for(const [i,[x,y]]of coords.highlight.entries())set(art,x,y,[198,211,150,64+i%3*20])
 for(const [x,y]of coords.ambiguous)set(art,x,y,[170,176,155,104])
 return art
}
