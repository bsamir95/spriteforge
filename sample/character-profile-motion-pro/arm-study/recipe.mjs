// Hand-authored native 32px arm studies. Only six editable arm layers are
// replaced. Body and bone lengths are unchanged. Left mirrors geometry.
// A = restrained natural relaxed bend; B = slightly stronger negative space.
const green=['#40363a','#345a58','#56846b','#87ac7d'],skin=['#40363a','#b87a63','#e1ae7c','#f5c78b']
const mirror=(rows)=>rows.map(([y,a,b])=>[y,31-b,31-a])
const western={
 A:{upper:[[13,7,9],[14,6,9],[15,5,8],[16,5,7],[17,5,7]],forearm:[[17,5,7],[18,5,6],[19,5,6],[20,5,6]],hand:[[20,5,6],[21,5,7],[22,5,6]]},
 B:{upper:[[13,7,10],[14,6,9],[15,5,8],[16,4,7],[17,4,6]],forearm:[[17,4,6],[18,4,6],[19,4,6],[20,5,6]],hand:[[20,5,6],[21,5,7],[22,5,7]]}
}
const right={
 A:{near:{upper:[[14,12,15],[15,11,14],[16,11,14],[17,11,13]],forearm:[[17,11,13],[18,10,12],[19,10,12],[20,10,12]],hand:[[20,10,12],[21,10,12],[22,11,12]]},far:{upper:[[13,17,19],[14,18,20],[15,19,21],[16,19,21],[17,20,22]],forearm:[[17,20,22],[18,21,22],[19,21,22]],hand:[[19,21,22],[20,21,23],[21,21,22]]}},
 B:{near:{upper:[[14,12,16],[15,11,15],[16,10,14],[17,10,13]],forearm:[[17,10,12],[18,9,12],[19,9,11],[20,9,11]],hand:[[20,9,11],[21,9,12],[22,10,12]]},far:{upper:[[13,17,19],[14,18,20],[15,19,21],[16,20,22],[17,20,23]],forearm:[[17,21,23],[18,21,23],[19,22,23]],hand:[[19,22,23],[20,21,24],[21,22,23]]}}
}
const roles={upper:'upper arm',forearm:'forearm',hand:'hand'}
function colors(part,rows,side,mode){
 const r=new Map(),pal=part==='upper'?green:skin
 for(const [j,[y,a,b]]of rows.entries())for(let x=a;x<=b;x++){
  const width=b-a+1,left=x===a,right=x===b,last=j===rows.length-1
  let c=pal[2]
  if(part==='upper'){
   // A small shoulder plane, one shade below the sleeve, no all-black seam.
   if(j===0||j===1&&left)c=pal[3]
   else if(left||right)c=left&&side==='west'?pal[1]:right&&side==='east'?pal[1]:pal[0]
   if(last)c=pal[1]
  }else if(part==='forearm'){
   if(width===2)c=left&&side==='west'||right&&side==='east'?pal[1]:pal[2]
   else c=left?pal[3]:right?pal[1]:pal[2]
   if(j===0)c=pal[1]
  }else{
   // Defined palm and thumb, not a vertical skin-coloured stick.
   c=left?pal[1]:right?pal[3]:pal[2]
   if(last)c=left||right?pal[1]:pal[2]
   if(width===2)c=left?pal[1]:pal[2]
  }
  r.set(y*32+x,c)
 }
 return r
}
export function arms(dir,variant){
 const m={}
 for(const limb of ['near','far']){
  const label=limb==='near'?'Near ':'Far '
  const front=dir==='down'||dir==='up',west=dir==='down'?limb==='far':limb==='near'
  const recipe=front?(variant==='C'?{upper:western.A.upper,forearm:[[17,4,7],[18,4,6],[19,4,6],[20,4,6]],hand:[[20,4,6],[21,4,7],[22,5,7]]}:western[variant]):right[variant==='C'?'A':variant][limb]
  for(const [part,rows] of Object.entries(recipe)){
   const reflect=front?!west:dir==='left'
   m[label+roles[part]]=colors(part,reflect?mirror(rows):rows,front?(west?'west':'east'):(limb==='near'?(dir==='right'?'west':'east'):(dir==='right'?'east':'west')),variant)
  }
 }
 return m
}
// C retains A's relaxed limb silhouette; selective native head/torso material
// clusters, kept strictly inside existing alpha. No rigid leg changes.
export function volume(dir,armMap,source){
 const side=dir==='right'||dir==='left',back=dir==='up',left=dir==='left'
 const patch={}
 for(const role of ['Hair','Head','Torso','Neck']){
  const src=source[role],m=new Map
  for(const [i,old] of src){
   const y=Math.floor(i/32),x=i%32,q=left?31-x:x
   if(old==='#40363a'||old==='#44363a')continue
   let c
   if(role==='Hair'){
    if(y===4&&q>=13&&q<=16||y===5&&q>=12&&q<=14)c='#a8754c'
    else if(y===5&&q>=15&&q<=17||y===6&&q>=12&&q<=13)c='#96603f'
    else if(y===5&&q>=18||y===6&&q>=17)c='#80593e'
    else if(back&&y>=8)c='#493238'
    else if(side&&y>=6&&q<=13)c='#80593e'
   }else if(role==='Head'&&!back){
    if(y===6&&q>=13&&q<=15)c='#f5c78b'
    if(y===7&&q===13)c='#f5c78b'
    if(y>=8&&q>=19)c='#b87a63'
    if(y===10&&q>=15&&q<=17)c='#b87a63'
    if(y===9&&q===16&&!side)c='#b87a63'
    if(side&&y>=7&&q<=13)c=y===8?'#865d50':'#b87a63'
    if(side&&y===7&&q===19)c='#44363a'
    if(side&&y===8&&q===19)c='#e1ae7c'
    if(side&&y===10&&q>=16&&q<=18)c='#865d50'
   }else if(role==='Torso'){
    if(y===13||y===14&&q<=16)c='#87ac7d'
    if(side){
     if(q<=12&&y>=15)c='#345a58'
     if(q>=18&&y>=15&&y<=18)c='#6f9877'
     if(y>=20)c='#345a58'
    }else{
     if(y>=15&&y<=17&&q>=11&&q<=14)c='#6f9877'
     if(y>=16&&y<=20&&q>=20)c='#345a58'
     if(back&&y>=14&&y<=17&&q>=17&&q<=19)c='#6f9877'
     if(y===19&&q>=16&&q<=18)c='#345a58'
     if(y===20&&q>=12&&q<=14)c='#6f9877'
    }
   }
   if(c)m.set(i,c)
  }
  if(m.size)patch[role]=m
 }
 // Skin material ramps; contrast on sleeve edges and wrist/palm silhouette.
 for(const [label,m] of Object.entries(armMap))for(const [i,c]of m){
  const x=i%32,y=Math.floor(i/32),outer=!(source.Torso.has(i-1)||source.Torso.has(i+1))
  if(label.endsWith('upper arm')){if(outer&&c==='#345a58')m.set(i,'#40363a');if(side&&label.startsWith('Near')&&c==='#56846b'&&y===17)m.set(i,'#345a58')}
  else if(label.endsWith('forearm')){
   if(c==='#f5c78b'&&outer)m.set(i,'#e1ae7c')
   if(c==='#b87a63'&&outer&&y>=18)m.set(i,'#865d50')
   if(outer&&y>=17&&((!m.has(i-1)&&m.has(i+1))||(!m.has(i+1)&&m.has(i-1)))){if(c==='#b87a63')m.set(i,'#6d4942');else if(c==='#f5c78b')m.set(i,'#b87a63')}
  }else if(label.endsWith('hand')){
   if(y>=21&&c==='#b87a63')m.set(i,'#6d4942')
   if(side&&label.startsWith('Far')&&c==='#e1ae7c')m.set(i,'#b87a63')
   if(c==='#f5c78b')m.set(i,'#e1ae7c')
  }
 }
 return patch
}
