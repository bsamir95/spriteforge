// Scoped final C limb-readability study. Frozen B torso, head, rig dimensions,
// frontal/rear art and all source layers stay unchanged. Explicit native
// 2x2 palm clusters, wrist narrowing, close/far ink distinction and toe tips.
import {art as base,palette} from '../design.mjs'
function rows(x,y,rr){const m=new Map;for(const [j,row]of rr.entries())for(const [i,c]of [...row].entries()){if(c==='.')continue;if(!palette[c])throw new Error(c);m.set((y+j)*32+x+i,palette[c])}return m}
const side={
 // Sleeve ends as a cuff, forearm bends forward one native pixel, then
 // wrist narrows into palm. Near hand explicitly visible over torso.
 'Near forearm':rows(12,17,['.gg..','oLs..','.oLso','..ors']),
 'Near hand':rows(14,20,['.sr.','oLsr','osro','.oo.']),
 // Far arm partly occluded behind breast; narrower, duller edge visible.
 'Far forearm':rows(20,16,['.g.','.rs','.rr','.or']),
 'Far hand':rows(21,19,['.rr.','osro','.oo.']),
 // Near toe leads; far dark heel stays behind it. Shared sole height unchanged.
 'Near boot':rows(12,26,['.zzzn..','zBbhzz.','zBbbbzo','.ozzzzo']),
 'Far boot':rows(17,25,['zzzn..','zbhbzo','zBbbzo','.ozzz.'])
}
const diagonal={
 // Less rectangular forearm; keep wrist articulation and two-pixel palm.
 'Near forearm':rows(7,17,['.or.','oLso','oLso','.sro','.or.']),
 'Near hand':rows(7,20,['.sr.','oLsr','osro','.oo.']),
 // Receding limb uses shadowed palm and a dark bottom instead of bright hook.
 'Far forearm':rows(22,16,['ggro','or ro'.replace(' ',''),'orro','.or.']),
 'Far hand':rows(22,19,['.rr.','osro','.oo.'])
}
const frontToe={
 'Far boot':rows(18,25,['zzzn..','zbhbz.','zBbBzo','.ozzz.']),
 'Near boot':rows(11,27,['zBbhzz.','zBbbBzo','.ozzzzo'])
}
const backToe={
 // Heel on near side, facing upper-right shoe-tip cap reduced by one pixel.
 'Far boot':rows(18,25,['.zzzz.','zBbbzo','zbhzzo','.ozz..']),
 'Near boot':rows(11,27,['zBbbzz.','zbhhzoo','.ozzoo.'])
}
function mirrorMap(m){return new Map([...m].map(([i,c])=>[Math.floor(i/32)*32+31-i%32,c]))}
export function art(d){
 const a=base(d)
 if(d==='down'||d==='up')return a
 const rightName=d.replace('left','right'),patch=rightName==='right'?side:{...diagonal,...(rightName==='down-right'?frontToe:backToe)}
 for(const [name,m]of Object.entries(patch))a.layers[name]=d.endsWith('left')?mirrorMap(m):m
 return a
}
export{palette}
