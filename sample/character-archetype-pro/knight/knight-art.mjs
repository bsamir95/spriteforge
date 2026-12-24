// Native, hand-planned steel plate designs fitted to existing 32px poses.
// All components are separate overlay layers, never baked into prior artwork.
export const colors={o:'#292b37',d:'#444b61',s:'#65788c',m:'#8a9ba8',L:'#b6c8cb',H:'#d7e0d6',b:'#57413a',g:'#b89452',G:'#ddc17a',r:'#824b4c',R:'#b96d60',v:'#553842',q:'#35465c',e:'#172c3c'}
const W=32
export function rows(x,y,rr,flip=false){const p=new Map;for(const [j,row]of rr.entries())for(const [i,k]of [...(flip?[...row].reverse().join(''):row)].entries()){if(k==='.')continue;const a=x+i,b=y+j;if(!colors[k])throw Error('Unknown tone '+k);if(a<0||b<0||a>=W||b>=W)throw Error('clipping '+a+','+b);p.set(b*W+a,colors[k])}return p}
const helmets={
 down:[9,2,['...oooooo....','..oLLLmmmdo..','.oLHLLmmsddo.','.oLHLLmmsddo.','oLLLLmmmsdddo','oLmoeeeeeoddo','oLmeeeeeeoddo','.oLmLLmmsddo.','.oLmmmsdsddo.','..oddssdddo..','...oddddo....']],
 right:[10,2,['..oooooo....','.oLLLmmmdo..','oLHLLmmsddo.','oLHLLmmmsddo','oLmmmssmdddo','oLmsddeeoodo','oLmsdddeeeoo','.oLmmsddssdo','.oddmsdddo..','..oddddo....']],
 'down-right':[9,2,['...oooooo....','..oLLLmmmdo..','.oLHLLmmsddo.','.oLHLLmmmsddo','oLLmmmsmsdddo','oLmsdmeeeeodo','oLmsdeeeeeedo','.oLmLLmmsddo.','.oLmmmsdsddo.','..oddssdddo..','...oddddo....']],
 up:[9,2,['...oooooo....','..oLLLmmmdo..','.oLHLLmmsddo.','.oLHLLmmssdo.','oLLLmmmsmdddo','oLLmmmsmsdddo','oLmmmsdsodddo','.oLmsmsdsddo.','.oLmsdsmsddo.','..oddssdddo..','...oddddo....']],
 'up-right':[9,2,['...oooooo....','..oLLLmmmdo..','.oLHLLmmsddo.','.oLHLLmmssddo','oLLmmmsmsdddo','oLmmmsdsddddo','oLmsmssdsdddo','.oLmsmsdsddo.','.oLmsdsmsddo.','..oddssdddo..','...oddddo....']]
}
const torso={
 down:[9,11,['....odd......','..oLmmLmmdo..','.oLLmmmmmsddo','oLHLLmmsmsddo','oLmmLrRrmssdo','oLmmmrGrmssdo','oLmmLrrrmssdo','.oLmLmmmsddo.','.oLdmmmmdddo.','.obbgGgbbdoo.','..ovrRrRvdo..']],
 up:[9,11,['....odd......','..oLmmLmmdo..','.oLLmmmmmsddo','oLHLLmsmsdddo','oLmmLmsmsdddo','oLmmLmsmsdddo','oLmmLmsmsdddo','.oLmLmsmsddo.','.oLdmmmdddoo.','.obbbbgbbdoo.','..ovrRrRvdo..']],
 right:[11,11,['...odd.....','..oLmmdo...','.oLLmmsddo.','oLHLLmmsddo','oLmmLmsdddo','oLmmLmsdddo','oLmLmmssddo','.oLmmmsddo.','.oLdmmmddo.','.obgGbbdoo.','..ovrRvdo..']],
 'down-right':[9,11,['....odd......','..oLmmLmmdo..','.oLLmmmmmsddo','oLHLLmmsmsddo','oLmmLmrRrssdo','oLmmLmrGrssdo','oLmmLmmrrssdo','.oLmLmmmsddo.','.oLdmmmmdddo.','.obbgGgbbdoo.','..ovrRrRvdo..']],
 'up-right':[9,11,['....odd......','..oLmmLmmdo..','.oLLmmmmmsddo','oLHLLmmsmsddo','oLmmLmsmsdddo','oLmmLmsmsdddo','oLmmLmsmsdddo','.oLmLmsmsddo.','.oLdmmmdddoo.','.obbbbgbbdoo.','..ovrRrRvdo..']]
}
export function helmet(d){let [x,y,r]=helmets[d.replace('left','right')];return rows(d.endsWith('left')?32-x-Math.max(...r.map(x=>x.length)):x,y,r,d.endsWith('left'))}
export function cuirass(d){let [x,y,r]=torso[d.replace('left','right')];return rows(d.endsWith('left')?32-x-Math.max(...r.map(x=>x.length)):x,y,r,d.endsWith('left'))}
// Coverage for original under-cloth remains editable. Material plate edges
// come from explicit additional surfaces, not from swapping palette only.
export function underMetal(im,kind){const p=new Map;for(let y=0;y<W;y++)for(let x=0;x<W;x++){let i=y*W+x;if(!im.data[4*i+3])continue;let edge=!im.data[4*(i+1)+3]||!im.data[4*(i+W)+3],left=x===0||!im.data[4*(i-1)+3]
 let c=kind==='undercloth'?(edge?'v':left?'R':'r'):(edge?'d':left?'L':'s')
 if(kind==='boot')c=edge?'o':left?'m':'d'
 p.set(i,colors[c])}return p}
export function shoulder([x,y],near){const rr=near?['.oddo.','oLLLdo','oLmmdo','.oddd.']:['.oddo.','ommsdo','omssdo','.oddd.'];return rows(x-2,y-1,rr)}
export function shield([x,y],d){const side=d==='left'||d==='right',f=d.endsWith('left')
 const front=['.ooooo.','oLmmmmdo','oLggGmdo','oLggGmdo','oLggGmdo','.oLmmdo.','..oddo..','...oo...']
 const profile=['.ooo.','oLmd o'.replace(' ',''),'oLmd o'.replace(' ',''),'oLmd o'.replace(' ',''),'oLmd o'.replace(' ',''),'.odo.','..o..']
 // Same native silhouette and hand pivot. Rear faces expose the darker
 // interior, leather grip and rivets rather than repeating the front heraldry.
 const rear=['.ooooo.','oLqsssdo','oLqbgddo','oLqbbddo','oLqbgddo','.oLqddo.','..oddo..','...oo...']
 const rr=side?profile:d.startsWith('up')?rear:front,off=d==='down'?2:d==='up'?-2:d==='right'?1:d==='left'?-1:0
 return rows(x-Math.floor(Math.max(...rr.map(r=>r.length))/2)+off,y-5,rr,f)
}
