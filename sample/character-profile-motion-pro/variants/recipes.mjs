// Original SpriteForge appearance recipes over already accepted native anatomy.
// A palette operation is animation-safe (maps base plus painted cels).
// Geometry details are authored in neutral bind-space; painted animation cels
// must explicitly replay/verify the details per pose, not silently inherit.
export const recipes=[
 {id:'compact-gardener',profile:'compact-1x1',hairStyle:'cap',outfit:'jacket',hair:['#535758','#353e44','#78827a'],shirt:['#75895c','#a3ae78','#4a6454','#dad5a4'],skin:['#d8a374','#efca97','#9e6d54'],detail:['#c3a975','#f0d69b','#918060']},
 {id:'compact-vendor',profile:'compact-1x1',hairStyle:'fringe',outfit:'apron',hair:['#553947','#392d43','#865752'],shirt:['#976a57','#c09270','#654752','#f0c39c'],skin:['#b97950','#d5a475','#855543'],detail:['#c9bd99','#f0dfb5','#a3937b']},
 {id:'road-traveler',profile:'adult-1x2',hairStyle:'swept',outfit:'jacket',hair:['#453b45','#2f303b','#695666'],shirt:['#526e80','#7796a0','#364957','#d5c9a1'],skin:['#be845f','#e2b38a','#875c55'],detail:['#b88e65','#dec398','#876849']},
 {id:'herbalist',profile:'adult-1x2',hairStyle:'long',outfit:'apron',hair:['#874d36','#593843','#b77a4d'],shirt:['#6b7652','#9ba26b','#4c5949','#d7d09b'],skin:['#deb084','#f5d29f','#aa7564'],detail:['#a48e75','#d4bb92','#7f705e']},
 {id:'carpenter',profile:'adult-2x2',hairStyle:'cap',outfit:'vest',hair:['#647b86','#3f5662','#9cb0b1'],shirt:['#886852','#b6936c','#5d4d4a','#d7bc93'],skin:['#c48962','#e5b183','#8e6052'],detail:['#5d7880','#8fa4a5','#475663']},
 {id:'ceramic-artisan',profile:'lean-2x2',hairStyle:'tied',outfit:'apron',hair:['#4d394a','#332b3b','#79556c'],shirt:['#967055','#c99b74','#6a4e4e','#efe1b3'],skin:['#a96c4f','#d29a70','#714e45'],detail:['#758b8c','#abc0bc','#4c646c']}
]
const names=(...roles)=>roles.flatMap(role=>role==='Torso'?['Torso']:role==='Hair'?['Hair']:role==='Head'?['Head']:role==='Neck'?['Neck']:['Far '+role,'Near '+role])
const mapping=(from,to)=>from.map((value,i)=>({from:value,to:to[i]}))
export const appearanceMappings=r=>[
 {roles:names('Hair'),mapping:mapping(['#634333','#493238','#96603f'],r.hair)},
 {roles:names('Torso','upper arm'),mapping:mapping(['#56846b','#87ac7d','#345a58','#c0ce9a'],r.shirt)},
 {roles:names('Head','Neck','forearm','hand'),mapping:mapping(['#e1ae7c','#f5c78b','#b87a63'],r.skin)}
]
const key=(x,y,w)=>y*w+x
// Each geometry patch is explicitly attached to a semantic role rather than
// global sprite erosion, blanket scaling or hardcoded per-asset replacement.
export function details(r,p,dir,maps){
 const [w,h]=p.canvas,S=p.canvas[1]===16, side=dir==='right'||dir==='left',back=dir==='up',sign=dir==='left'?-1:1
 const head=maps.Head,torso=maps.Torso,hair=maps.Hair,patches={Hair:new Map,Torso:new Map}
 const [H,D,L]=r.hair,[T,TL,TD,C]=r.shirt,[A,AL,AD]=r.detail,ht=p.head.top,hb=p.head.bottom
 const clip=(m,x,y)=>x>=0&&x<w&&y>=0&&y<h&&m.has(key(x,y,w))
 const pix=(role,x,y,c,mask)=>{if(clip(mask,x,y))patches[role].set(key(x,y,w),c)}
 const rowX=(m,y)=>[...m.keys()].filter(i=>Math.floor(i/w)===y).map(i=>i%w).sort((a,b)=>a-b)
 const eyes=(x,y)=>head.get(key(x,y,w))==='#44363a'
 const hairPixel=(x,y,c)=>{if(!eyes(x,y))pix('Hair',x,y,c,head)}
 const hairRow=ht+(S?1:2)
 if(r.hairStyle==='cap'){
   // Short brim on front/side; cap crown remains within accepted head size.
   for(const x of rowX(hair,hairRow))hairPixel(x,hairRow,x<Math.floor(w/2)?L:H)
   for(const x of rowX(head,hairRow+1))if(!back||x%2===0)hairPixel(x,hairRow+1,D)
   if(!back&&side){const xs=rowX(head,hairRow+1),x=sign===1?xs.at(-1):xs[0],p= x+sign
     if(p>=0&&p<w&& !eyes(p,hairRow+1))patches.Hair.set(key(p,hairRow+1,w),D)}
 }else if(r.hairStyle==='long'||r.hairStyle==='tied'){
   const start=ht+(S?2:3)
   for(let y=start;y<=hb;y++){
      const xs=rowX(head,y),n=xs.length;if(!n)continue
      const a=xs[0],b=xs.at(-1)
      if(back){
        if(y===hb-1&&r.hairStyle==='tied'){for(const x of xs.slice(Math.floor(n/2)-1,Math.floor(n/2)+1))hairPixel(x,y,C)}
        else if(y!==hb&&n>=5){hairPixel(a+1,y,L);hairPixel(b-1,y,D)}
      }else if(side){let x=sign===1?a:b;hairPixel(x,y,D);if(y<hb&&n>=5)hairPixel(x+sign,y,H)}
      else if(y<hb){hairPixel(a,y,D);hairPixel(b,y,H);if(y<hb-1&&n>=7)hairPixel(a+1,y,H)}
   }
   if(r.hairStyle==='tied'&&back){const x=Math.floor(w/2);for(let y=hb-1;y<=hb+1;y++)if(x>=0&&x<w&&y<h)patches.Hair.set(key(x,y,w),y===hb-1?C:D)}
 }else if(r.hairStyle==='swept'||r.hairStyle==='fringe'){
    const y=hairRow+1,xs=rowX(head,y),n=xs.length
    if(n){const a=xs[0],b=xs.at(-1)
      if(back){if(n>=4)for(let i=1;i<=Math.min(3,n-2);i++)hairPixel(a+i,y,(i===1?L:H))}
      else if(side){const start=sign===1?a:b;for(let i=0;i<Math.ceil(n/2);i++)hairPixel(start+sign*i,y,i===0?D:H)}
      else for(let i=0;i<Math.ceil(n*.55);i++)hairPixel(a+i,y,i===0?D:H)
      if(!S&&!back&&!side)hairPixel(a+1,y+1,D)
    }
 }
 // Work inside the existing torso mask and preserve its dark outside line.
 const y0=p.torso.top,y1=p.torso.bottom
 for(let y=y0+1;y<y1;y++){
   const xs=rowX(torso,y),n=xs.length;if(n<3)continue
   const middle=xs[Math.floor(n/2)],a=xs[0],b=xs.at(-1)
   const color=(x,c)=>{if(torso.get(key(x,y,w))!=='#40363a')pix('Torso',x,y,c,torso)}
   if(r.outfit==='apron'){
      if(back){if(y===y1-2)for(const x of xs.slice(1,-1))color(x,AD);else if(!S&&y<=y0+3){color(a+1,A);color(b-1,A)}}
      else if(y>=y0+(S?2:3)){const aw=Math.max(1,Math.floor((n-(S?2:3))/2))
        const start=side?sign===1?middle:Math.max(a+1,middle-aw):middle-aw
        const end=side?sign===1?Math.min(b-1,middle+aw):middle:middle+aw
        for(let x=start;x<=end;x++)color(x,y===y1-1?AD:x===start?AL:A)
      }else if(!S&&!side&&n>=7){color(a+2,AD);color(b-2,A)}
   }else if(r.outfit==='jacket'){
      if(!back){if(side){color(sign===1?b-1:a+1,AD)}else{color(middle,AD);if(!S&&y===y0+3)color(middle,AL)}}
      else if(y===y0+2&&n>=4)for(const x of xs.slice(1,-1))color(x,TL)
      if(!S&&y===y1-2){if(!side){color(a+1,AD);color(b-1,AL)}}
   }else if(r.outfit==='vest'){
      if(!side){for(let x=a+1;x<=b-1;x++){if(back||Math.abs(x-middle)>1)color(x,x===a+1?AL:x===b-1?AD:A)}
      if(!back&&y%3===0)color(middle+1,AL)}
      else for(let x=a+1;x<=b-1;x++)color(x,x===a+1?AL:x===b-1?AD:A)
   }
 }
 return patches
}
