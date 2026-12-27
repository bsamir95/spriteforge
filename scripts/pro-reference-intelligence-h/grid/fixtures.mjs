// Original explicitly authored native test artwork. No external asset/model.
import {bitmap,blit,bounds,color,inPolygon,line,png,region,resize,set} from '../../../core/raster.js'
const inks={outline:'#302b2b',roofDark:'#744039',roof:'#a9634c',roofLight:'#d48d64',woodShadow:'#514036',wood:'#956a45',woodLight:'#d2a36a',wall:'#dec69a',wallShadow:'#ac956e',glass:'#3c7080',glint:'#b2d1c2',stone:'#52575c',stoneLight:'#aaac9c',leafDark:'#283f36',leaf:'#49633b',leafLight:'#90a35a',soil:'#79563f',clay:'#ac6550',clayLight:'#db9c73',clayDark:'#794441'}
export const palette=Object.values(inks)
const dot=(b,x,y,c)=>set(b,x,y,color(inks[c]))
const poly=(b,pts,c)=>{for(let y=0;y<b.h;y++)for(let x=0;x<b.w;x++)if(inPolygon(pts,x+.5,y+.5))dot(b,x,y,c)}
const rect=(b,x,y,w,h,c)=>poly(b,[[x,y],[x+w,y],[x+w,y+h],[x,y+h]],c)
const ln=(b,x,y,u,v,c)=>line(x,y,u,v,(a,d)=>dot(b,a,d,c))
const crop=b=>{const a=bounds(b);return region(b,a.x,a.y,a.w,a.h)}
function cottage(){
 const b=bitmap(43,38)
 // Stone footing, front and shaded return wall.
 poly(b,[[5,18],[28,18],[39,13],[39,29],[28,35],[5,35]],'outline')
 poly(b,[[6,20],[27,20],[27,31],[6,31]],'wall')
 poly(b,[[28,19],[38,14],[38,28],[28,31]],'wallShadow')
 rect(b,6,32,21,2,'stone');ln(b,28,32,38,28,'stone')
 for(const x of [9,17,23])rect(b,x,32,3,1,'stoneLight')
 // Deep roof eaves and asymmetric chimney.
 poly(b,[[1,18],[15,3],[31,3],[41,14],[29,21],[1,21]],'outline')
 poly(b,[[3,18],[15,5],[30,5],[39,14],[28,19]],'roofDark')
 poly(b,[[3,18],[15,5],[30,5],[28,18]],'roof')
 ln(b,15,5,29,5,'roofLight');ln(b,4,17,15,6,'roofLight')
 for(const [x,y,u,v] of [[10,12,29,12],[7,15,28,15],[24,8,32,8],[30,10,34,10]])ln(b,x,y,u,v,'roofDark')
 rect(b,25,2,5,8,'outline');rect(b,26,3,3,6,'stone');rect(b,24,1,7,2,'stoneLight');rect(b,26,3,1,5,'stoneLight')
 // Door with lintel and stud; two glazed windows.
 rect(b,14,23,8,11,'outline');rect(b,15,24,6,9,'wood');rect(b,15,24,6,1,'woodLight');rect(b,18,25,1,8,'woodShadow');dot(b,19,29,'woodLight')
 rect(b,7,23,5,6,'outline');rect(b,8,24,3,4,'glass');dot(b,8,24,'glint');rect(b,7,29,5,1,'woodLight')
 poly(b,[[31,21],[36,19],[36,25],[31,27]],'outline');poly(b,[[32,22],[35,21],[35,24],[32,25]],'glass');dot(b,32,22,'glint')
 rect(b,6,21,21,1,'woodShadow');rect(b,12,21,1,11,'woodShadow');rect(b,23,21,1,10,'woodShadow')
 return crop(b)
}
function plant(){
 const b=bitmap(25,29)
 // Isolated broad-leaf ornamental, stem forks and genuine gaps between leaves.
 ln(b,12,20,11,5,'leafDark');ln(b,12,17,19,8,'leafDark');ln(b,12,15,5,8,'leafDark')
 for(const [outer,inner,lit] of [
 [[[11,12],[3,11],[1,6],[7,6],[11,9]],[[10,10],[4,10],[2,7],[7,7]],[[3,7],[7,8]]],
 [[[12,11],[9,5],[12,1],[15,6],[14,10]],[[12,9],[10,5],[12,2],[14,6]],[[12,3],[13,6]]],
 [[[15,14],[15,8],[21,5],[23,8],[20,12]],[[16,12],[16,9],[21,6],[22,8]],[[21,7],[18,9]]],
 [[[11,17],[4,17],[2,12],[7,13],[11,15]],[[10,16],[5,16],[3,13],[7,14]],[[4,14],[7,15]]]
 ]){poly(b,outer,'leafDark');poly(b,inner,'leaf');ln(b,...lit[0],...lit[1],'leafLight')}
 poly(b,[[6,19],[19,19],[20,22],[17,28],[8,28],[5,22]],'outline')
 poly(b,[[7,21],[18,21],[16,27],[9,27]],'clay');poly(b,[[15,22],[18,22],[16,27],[14,27]],'clayDark')
 rect(b,6,19,13,2,'clayLight');rect(b,8,20,9,1,'soil');rect(b,7,21,12,1,'clayDark')
 ln(b,9,23,10,26,'clayLight')
 return crop(b)
}
export function stretched(native,x,y,pad=[1,3,2,1]){
 const [l,t,r,b]=pad,out=bitmap(native.w*x+l+r,native.h*y+t+b)
 return blit(out,resize(native,native.w*x,native.h*y),l,t)
}
export function fixtures(){
 const a=cottage(),b=plant(),wide=stretched(a,3,2),tall=stretched(b,2,5,[3,1,1,2])
 const mixed=bitmap(wide.w+tall.w+7,Math.max(wide.h,tall.h)+3)
 blit(mixed,wide,0,1);blit(mixed,tall,wide.w+7,0)
 return [{name:'cottage',native:a,source:wide,scale:[3,2]},{name:'plant',native:b,source:tall,scale:[2,5]},{name:'mixed-local-scales',source:mixed}]
}
