// Hand-authored native winter pixels: no external artwork, generator or resampling.
// Native body motion uses the original Natural Human 4-view body pose guides;
// new winter clothing pixels are explicit per-frame silhouettes, hats, collars and mittens.
import {palette as bodyColors,neutralPose,walkPose,dirs} from '../human-natural-anatomy-pro/art.mjs';
export const C={
 snow:'#d5e3e2', snowL:'#e6eeea', snowH:'#f0f1e6', snowM:'#c5d9da', snowD:'#b1cbd0', snowS:'#a6bdc3', snowDeep:'#829fa8', ice:'#88a8af', iceDark:'#65858f', 
 track:'#c1b7b1',trackL:'#d4cbc1',trackM:'#b8afab',trackD:'#a69f9e',trackIce:'#adbcc0',trackDeep:'#837a7b',
 pine:'#263f40',pineM:'#355757',pineL:'#52716a',
 stone:'#667d88',stoneD:'#445b65',stoneM:'#899fa6',
 branch:'#6c5350',branchL:'#92706a', ink:'#30394a',
 coatD:'#243e54',coat:'#35566c',coatM:'#477086',coatL:'#688a98',coatH:'#8ca4a8',
 burgD:'#6a393e',burg:'#a34e4c',burgM:'#bd6860',burgL:'#d99178',
 gloveD:'#3f3944',glove:'#6d5d5c',gloveL:'#9e897b',
 furD:'#b8b5aa',fur:'#e1ded0',furL:'#f0e6d2',
};
export function canvas(w,h){
 const p=Array(w*h).fill(null);
 const dot=(x,y,c)=>{if(x>=0&&x<w&&y>=0&&y<h){p[y*w+x]=C[c]??c}};
 const rect=(x,y,x1,y1,c)=>{for(let j=y;j<=y1;j++)for(let i=x;i<=x1;i++)dot(i,j,c)};
 const rows=(x,y,rr,d)=>{rr.forEach((r,j)=>[...r].forEach((v,i)=>{if(v!=='.')dot(x+i,y+j,d[v])}))};
 const line=(x,y,x1,y1,c)=>{const n=Math.max(Math.abs(x1-x),Math.abs(y1-y));for(let k=0;k<=n;k++)dot(Math.round(x+(x1-x)*k/(n||1)),Math.round(y+(y1-y)*k/(n||1)),c)};
 const runs=()=>{const r=[];for(let y=0;y<h;y++)for(let x=0;x<w;){const c=p[y*w+x];let end=x+1;while(end<w&&p[y*w+end]===c)end++;if(c)r.push({x,y,length:end-x,color:c});x=end;}return r};
 return{w,h,p,dot,rect,line,rows,runs};
}
const driftGlyphs={s:'snowM',d:'snowM',h:'snowL',l:'snowH',a:'snowS'};
const pathGlyphs={d:'trackD',l:'trackL',m:'trackM',i:'trackIce',s:'trackDeep'};
export function terrain(material,variant){
 const b=canvas(32,32),base=canvas(32,32);base.rect(0,0,31,31,material==='snow'?'snow':'track');
 // Matching borders, explicitly painted wind-scoured soft clusters, no repeated hard black noise.
 if(material==='snow'){
  const patches=[
   [[4,7,['..hhhh...','.hh....h.','hh.......','...sss..','..sddd...','....ss...']],[19,19,['..hh.','.hh..','..sss','..dd.']],[6,25,['..hh..','.h....','...sss']]],
   [[15,5,['..hhhh...','.hhh..h..','.........','..sssss..','...ddd...']],[4,18,['.hhhh...','hhh.....','..ssss..','...dd...']],[24,26,['.hh.','ss..']]],
   [[5,5,['...hhh..','..hh....','.....sss','...ssdd.']],[18,13,['..hhhhh.','.hhh....','hh......','...sssss','....ddd.']],[6,24,['..hhhh.','.hh....','..ssss.','...dd..']]],
   [[19,4,['..hhh.','.hh...','....ss','...dd.']],[6,15,['...hhh...','.hhh.....','..h......','...ssss..','....ddd..']],[19,25,['.hhhhh.','hh.....','...sss.']]]
  ];
  for(const [x,y,r] of patches[variant].slice(0,[1,0,2,1][variant]))b.rows(x,y,r,driftGlyphs)
  if(variant===0) b.dot(5,10,'snowM')
 }else{
  const patches=[
   [[5,6,['.llll..','...mmm.','...ddd.']],[18,8,['.lll.','.....','..dd.']],[8,20,['...lll..','.llmm...','..dddd..']],[22,25,['.ii.','iid.']]],
   [[17,5,['..llll..','.lll....','...mmm..','....ddd.']],[5,14,['..ii.','.iid.','..d..']],[18,22,['..lll...','.ll...m.','....dd..']],[6,27,['.ddd','...d']]],
   [[7,4,['..llll.','.ll....','...ddd.']],[22,15,['.iii.','...id']],[8,20,['..lll..','.lmmm..','....dd.']],[18,26,['.dddd.']]],
   [[20,6,['.lll..','....mm','...dd.']],[8,12,['..lll..','.lmmm..','..ddd..']],[18,20,['..ii..','.iiid.','..dd..']],[6,26,['.ll...','....dd']]]
  ];for(const [x,y,r] of patches[variant]) b.rows(x,y,r,pathGlyphs)
 }
 return {base,detail:b}
}
// A winter actor keeps the hand-authored 4-view bone/pose design's native world soles,
// but changes clothes and silhouette. Body layers stay separate; no RGB image import.
// Frame art has manually designed coat hems, cuffs, scarf, and beanie. Existing motion
// guides preserve the approved contact timing; these cels are not bound to a new rig.
const coatColors={g:C.coatD,m:C.coat,l:C.coatM,L:C.coatL,w:C.coatD,h:C.coatD,K:C.coatM,b:C.coatD};
const mittenColors={p:C.glove,P:C.gloveL,s:C.gloveD,q:C.gloveD,m:C.fur,g:C.furD,d:C.ink};
const woolPants={w:'#3c505b',e:'#495c69',f:'#62717c',B:'#2f4050',d:'#30394a'};
const bootColors={k:'#394553',K:'#536574',v:'#889897',h:'#30394a',d:'#30394a'};
const winterGlyphs={d:'ink',a:'coatD',m:'coat',l:'coatM',L:'coatL',h:'coatH',r:'burgD',b:'burg',B:'burgM',g:'burgL',f:'fur',F:'furL',s:'furD',p:'glove',P:'gloveL',D:'gloveD'};
function paintMap(b,points,palette={}){for(const [k,g] of points)b.dot(k%32,k>>5,palette[g]??bodyColors[g])}
export function winterPose(dir,i){
 const pose=i===null?neutralPose(dir):walkPose(dir,i),bob=pose.bob??0;
 const layers={legs:canvas(32,32),coat:canvas(32,32),head:canvas(32,32),scarf:canvas(32,32),hands:canvas(32,32)};
 // Preserve occlusion by rendering only top-most visible ownership to the semantic group.
 // For editable hidden body part pixels, use separate neutral anatomical project; these
 // are manually frame-authored winter cels, not an automatic rig transfer.
 const top=Array(1024).fill(null);
 for(const n of pose.order){
  if(n==='Hair')continue;
  let layer=n.includes('thigh')||n.includes('shin')||n.includes('boot')?'legs':n.includes('hand')?'hands':n==='Head'||n==='Neck'?'head':'coat';
  const colors=n.includes('boot')?bootColors:n.includes('thigh')||n.includes('shin')?woolPants:n.includes('hand')?mittenColors:layer==='coat'?coatColors:{};
  for(const [k,g] of pose.maps[n])top[k]={layer,color:colors[g]??bodyColors[g]}
 }
 for(let k=0;k<1024;k++){const a=top[k];if(a)layers[a.layer].dot(k%32,k>>5,a.color)}
 const {coat,head,scarf,hands}=layers;
 const side=dir==='left'||dir==='right',x=dir==='left'?11:12;
 // Parka hangs lower than the earlier shirt; contoured hem, double seam and shearling edge.
 if(side){
  coat.rows(x,19+bob,['.ammma.','allmma.','almmma.','dammmad','.asssad'],winterGlyphs);
  const xx=dir==='right'?19:10;
  coat.line(xx,15+bob,xx,20+bob,'coatL')
 }else{
  coat.rows(11,19+bob,['.lmmmmmla.','dlmmmmlmad','dlmmmmmmad','.amlmmma..','..sssssa..'],winterGlyphs);
  if(dir==='down'){coat.line(16,15+bob,16,21+bob,'coatD');coat.dot(14,18+bob,'furD');coat.dot(14,20+bob,'furD')}
  else coat.line(16,15+bob,16,19+bob,'coatM')
 }
 // Cranberry knit hat is a new shape: taller ribbed brim, pompom, larger coverage.
 const hatX=side?(dir==='left'?10:11):10;
 head.rows(hatX,2+bob,['....BB....','...gBB....','....rr....','..rrbBrr..','.rbBBbbbr.','rBgBBBbbbr','rBgBBbbbbr','rbbbbbbbbr','.sssssssr.','.fffffffr.'],winterGlyphs);
 // Side profiles have a directional scarf tail, rear shows only bundled collar at nape.
 if(dir==='down'){
  scarf.rows(12,11+bob,['.rbbbbbr.','rbBBBBbbr','.rbbbbb..','...bBbr..','...bBbr..','...rBbr..','...rrr...'],winterGlyphs)
 }else if(dir==='up'){
  scarf.rows(12,12+bob,['.rbbbbbr.','rbBBBBbbr','.rrbbbrr.','..bbrr...','..bBr....','..rBr....','..rrr....'],winterGlyphs)
 }else {
  const xx=dir==='right'?11:14;scarf.rows(xx,12+bob,['.rbbbr.','rbBBbbr','.rbBBbr','...bBr.','...bBr.','...rr..'],winterGlyphs)
 }
 // Add a pale cuff to visible mitten top, without changing wrist or world support.
 for(const sideName of ['Far hand','Near hand']){
  const original=pose.maps[sideName],pts=[...original.keys()],min=Math.min(...pts.map(k=>k>>5));
  for(const k of pts)if((k>>5)===min&&top[k]?.layer==='hands')hands.dot(k%32,k>>5,'fur')
 }
 return layers;
}
export {dirs};

// Hand-keyed smoke at native pixel resolution.
export function smokePose(i){
 const b=canvas(36,55);
 // A connected, tapered jet at the actual mouth gently bends right. The
 // farther wisp stretches and fades while the base remains attached.
 const wind=[0,0,1,1,2,2,1,1,0,-1,-1,0][i];
 for(let y=53;y>=34;y--){
   const t=53-y,x=9+Math.round(t*t/62+wind*t/10);
   const width=t<6?2:t<13?3:2;
   b.rect(x-1,y,x+width-2,y,'#9db9c0');
   if(t<10)b.dot(x-1,y,'#78959f');
   b.dot(x,y,t<13?'#c5d7d8':'#b1cbd0');
 }
 // Tail ripples away from the nozzle and becomes too close to the snow
 // tone to dominate the background: no dark outlined circular bubbles.
 const phases=[
  [12,32,['.bc.','bbc.','.cc.']],
  [13,30,['.bbc.','bbcc.','.ccc.']],
  [14,28,['.bbc..','bbccc.','.bccc.']],
  [15,26,['..bbc.','.bbccc','bbcc..']],
  [16,24,['..bbc.','.bbccc','bbcc..']],
  [17,22,['..bcc.','.bbccc','bbcc..']],
  [18,20,['..bcc.','.bcc..','bcc...']],
  [19,18,['...bcc','..bcc.','.bcc..']],
  [20,16,['..ccc.','.bcc..','bcc...']],
  [22,14,['...cc.','.ccc..','cc....']],
  [23,12,['...cc.','.ccc..','c.....']],
  [25,10,['..cc.','.cc..','c....']]
 ];
 for(const age of [i,(i+6)%12].sort((a,b)=>b-a)){
   const [x,y,r]=phases[age];b.rows(x,y,r,{b:'#a7c2c8',c:'#c8dcdc'})
 }
 return b;
}
export function decoration(kind){
 if(kind==='windbank'){
  const base=canvas(44,17),top=canvas(44,17),d={a:'snowS',b:'snowD',c:'snowM',d:'snowL',e:'snowH'};
  base.rows(2,5,['...aa...aaa..............','..abbaaabbbbaa...........','.abbbbbbbbbbbbba.........','abbbbbbbbbbbbbbbbaa......','abbbbbbbbbbbbbbbbbbaaa...','.aabbbbbbbbbbbbbbbbbbbbaa','...aaaaaaaaaaaaaaaaaaaaaa'],d);
  top.rows(3,2,['...ee...eee..............','..eddeeedddeed...........','.eddddddddddddda.........','eddddddddddddddddaa......','dddddccccddddddddddca....','.ddddccccddddddddddddda..','...cccc...cccccccccccc...'],d);return {layers:{'Snowbank contact':base,'Windward cap':top},anchor:[12,12]};
 } if(kind==='rock'){
  const b=canvas(26,20),d={d:'stoneD',s:'stone',m:'stoneM',a:'snowS',c:'snowM',l:'snowL',h:'snowH'};
  b.rows(2,6,['....aaaaa...........','..aasssssa..........','.asssssssaaa........','asssssssssssaa......','asssssssssssssd.....','dssmsssssssssdd.....','.dssmmssssmssdd.....','..dddssssssddd......','....ddddddddd.......'],d);
  const t=canvas(26,20);t.rows(2,3,['......hhh..........','....hlllllh........','..hllllllllh.......','.hlllllllcllhd.....','hllllcllcccllhd....','hlllccc...ccllhd...','.lccc......cclld..'],d);return {layers:{'Stone clustered planes':b,'Snow mantle':t},anchor:[12,15]};
 } if(kind==='brush'){
  const b=canvas(24,27);const d={d:'branch',l:'branchL',s:'snowD',h:'snowL',w:'snowH',m:'pineL'};
  b.rows(5,3,['.......d......','......ld......','...d..ld......','..ld..ld..d...','..ld.lld.ld...','...dlld.ld....','....lldld.....','..d..ddd..d...','..ld.ddd.ld...','...lddddld....','....lddd......','.....ldd......','.....ldd......','.....ldd......'],d);
  const t=canvas(24,27);t.rows(2,14,['.....wwwww........','...hwwwlhhw.......','..hwhhllllhw......','.hwhlllllllhw.....','hllllsllllllhw....','hlllssllllssswh...','.sss.ssssss.sss...'],d);return {layers:{'Bare branch':b,'Accumulated powder':t},anchor:[11,22]};
 }
 throw new Error(kind)
}
