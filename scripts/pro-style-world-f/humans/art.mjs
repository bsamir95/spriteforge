// Native hand-authored shape study. Existing compact locomotion provides only
// phase/joint coordinates and limb pose masks; new heads, facial hair, torsos,
// apron, hood, cape and hand/boot details are explicit integer pixel designs.
import {poseMaps as idle} from '../../../sample/human-native-visual-master/compact-art.mjs'
import {gaitPose,restJoints,dirs,timing} from '../../../sample/compact-native-locomotion/art.mjs'
export {dirs,timing,restJoints}
export const W=32,H=32
export const palette={
 o:'#232932',d:'#302b2b',b:'#514036',B:'#79563f',l:'#ad7950',t:'#d2a36a',
 s:'#b57557',p:'#db9c73',P:'#f1cba0',L:'#f1e1bf',
 c:'#373b40',g:'#52575c',G:'#7b8080',q:'#aaac9c',
 n:'#33374b',a:'#4d556c',A:'#6c8390',v:'#adc3c1',
 r:'#4e3336',R:'#794441',e:'#ac6550',E:'#d18a65',
 h:'#283f36',j:'#405d3b',J:'#638044',k:'#90a35a',
 y:'#e3cea0',z:'#e2b765'
}
const part=(x,y,...rows)=>new Map(rows.flatMap((r,i)=>[...r].flatMap((c,j)=>c==='.'?[]:[[(y+i)*W+x+j,c]])))
const shift=(m,dx,dy)=>new Map([...m].map(([k,c])=>[(k/W|0)*W+k%W+dx+dy*W,c]))
const mirror=m=>new Map([...m].map(([k,c])=>[(k/W|0)*W+31-k%W,c]))
const remap=(m,roles)=>new Map([...m].map(([k,c])=>[k,roles[c]??'d']))
const box=m=>{let x=32,y=32;for(const[k]of m){x=Math.min(x,k%W);y=Math.min(y,k/W|0)}return[x,y]}
const skin={d:'b',p:'p',P:'P',s:'s',n:'s',a:'s',A:'p',B:'P',q:'b'}
const trousers={d:'n',F:'A',e:'a'}
const boots={d:'d',K:'B',k:'b',v:'l',V:'t'}
const shirt={d:'n',n:'n',a:'a',A:'A',B:'v'}
const smith={
 down:{
 Head:part(10,2,'...bbbb...','..bpsPpb..','.bpPPPPpsb','bpPPPPPPsb','bpPPPPPPsb','spPobPoPss','spPPpPPpss','.bpPppPsb.','.bpppssb..','..bsssb...'),
 Hair:part(10,7,'b........b','b........b','.bb.ppsbb.','.Bbbppbbb.','..Bbbdbb..','...bbb....'),
 Neck:part(13,11,'bpssb','bpssb'),
 Torso:part(9,12,'..aaaa.aa...','.aAAApsAAAa.','aAABPpBAAAan','nABbBBbAAaan','nABBllBBanan','nABlllBBanan','nABllzBBanan','.nBlBlBban..','.nbBBBBbnn..','..nBBBBnn...'),
 },
 up:{
 Head:part(10,2,'...bbbb...','..bpsPpb..','.bpPPPPpsb','bpPPPPPPsb','bpPPPPPPsb','spPPPPPPss','spPPPPppss','.bpppppsb.','..bppssb..','...bssb...'),
 Hair:part(10,7,'b........b','bb......bb','.bb....bb.','.bbbbbdb..','..bbdbb...','...bbb....'),
 Neck:part(13,11,'bsssb','bsssb'),
 Torso:part(9,12,'..aaaa.aa...','.aAAAAAAAaa.','aAAbAAAAbaaa','nABbAAAAbaan','nAABbAAbanan','nAAAbAabanan','nAAABbBaanan','.nBBBBBban..','.nbAAAAann..','..naaaann...'),
 },
 right:{
 Head:part(11,2,'...bbbb...','..bpsPpb..','.bpPPPPpsb','bpPPPPPpsb','bpPPPPPPpB','bpPPPoPPps','spPPPPPPpL','spPPppPPPp','.bpppssssb','..bppsssb.'),
 Hair:part(11,7,'b.........','bb........','bb....Bbbb','.bb..BBbbb','..bBbbdb..','....bbb...'),
 Neck:part(14,11,'bpssb','bpssb'),
 Torso:part(11,12,'..aa.aa...','.aAApsAaa.','aAAABpBAan','nAABbBBBan','nABBllBBan','nABlllBBan','nABllzBBan','.nBllllban','.nbBBBBbn.','..nBBBbn..'),
 }
}
const traveler={
 down:{
 Head:part(11,4,'.bppppsb.','bpPPPPpsb','bpPobPops','bpPPpPPps','.bPPppsb.','..bpssb..','...bsb...'),
 Hair:part(10,2,'...nnnn...','..naAAan..','.naAAAAan.','naAAAAAan.','naAaaaaaan','naA......n','na.......n','.n.......n','.nn.....nn'),
 Neck:part(13,11,'nAaAn','nAaAn'),
 Torso:part(11,12,'..aa.aa..','.nAAAAAan.','nAAjJAAan','nAAjJAAan','nAAjJAAan','nAAjJAAan','nAAjJAAan','nAaJJAaan','nnajJaan.','.nnaann..'),
 },
 up:{
 Head:part(11,4,'.bppppsb.','bpPPPPpsb','bpPPPPpsb','bpPPpPPps','.bPPppsb.','..bpssb..','...bsb...'),
 Hair:part(10,2,'...nnnn...','..naAAan..','.naAAAAan.','naAAAAAan.','naAAaaaaan','naAAaaaaan','naAaaaaaan','.naAaaaan.','.nn.....nn','...nnnn...'),
 Neck:part(13,11,'nAaAn','nAaAn'),
 Torso:part(11,12,'..aaaaa..','.nAAAAAan.','nAAAbaaan','nAAAblaan','nAAAblaan','nAAAblaan','nAABllAnn','nAABllAnn','nnABbbann','.nnaann..'),
 },
 right:{
 Head:part(12,4,'.bppppsb.','bpPPPPpsb','bpPPPoPps','bpPPppPPp','.bppppssb','..bpsssb.','...bsb...'),
 Hair:part(10,2,'...nnnn...','..naAAan..','.naAAAAan.','naAAAAAan.','naAaAAann.','naAaAAan..','naAaaaan..','.naaaaan..','..naann...','...nnn....'),
 Neck:part(14,11,'nAaAn','nAaAn'),
 Torso:part(12,12,'..aaaaa.','.nAAAAan','nAAAbjan','nAAbbjan','nAAbbjan','nAAbbjan','nAAbJjan','nAAbJjan','nnabJjan','.nnaann.'),
 }
}
export function pose(kind,d,index=null){
 const left=d==='left',dir=left?'right':d,base=index===null?{...idle(dir),joints:restJoints(dir),bob:0,contacts:[]}:gaitPose(dir,'walk',index)
 const shape={smith,traveler}[kind][dir],maps=Object.fromEntries(Object.entries(base.maps).map(([n,p])=>{
 const role=n.endsWith('boot')?boots:n.endsWith('thigh')||n.endsWith('shin')?trousers:n.endsWith('sleeve')?shirt:skin
 return[n,remap(p,role)]
 }))
 for(const[n,m]of Object.entries(shape))maps[n]=shift(m,0,base.bob)
 // Existing motion phase geometry is retained for the legs and shoulders;
 // redraw material/hand outline in the new form. Smith exposed forearms are
 // larger than the former long cream cuff, traveler uses a covered sleeve.
 for(const s of ['Far','Near']){
  const p=base.maps[s+' forearm'];maps[s+' forearm']=remap(p,kind==='smith'?{d:'b',a:'s',A:'P',P:'P',p:'p',s:'s'}:{d:'n',a:'a',A:'A',P:'A',p:'a',s:'n'})
  const [x,y]=box(base.maps[s+' hand']),near=s==='Near'
  maps[s+' hand']=part(x,y,'.bps.','bPPps','.bpsb','..bb.')
  if(kind==='traveler'&&dir!=='right'){
   const arm=s.toLowerCase(),inward=base.joints[arm+'-upper-arm'][0]<16?1:-1
   for(const n of [s+' upper sleeve',s+' forearm',s+' hand'])maps[n]=shift(maps[n],inward,0)
   for(const n of ['upper-arm','forearm','hand'])base.joints[arm+'-'+n][0]+=inward
  }
  if(kind==='smith'){ // short rolled cuff, not old long off-white sleeve
   const m=maps[s+' upper sleeve'];const yy=Math.max(...[...m.keys()].map(k=>k/W|0))
   for(const[k,c]of m)if((k/W|0)===yy&&c!=='n')m.set(k,near?'G':'g')
  }
 }
 if(left){
   for(const n in maps)maps[n]=mirror(maps[n])
   base.joints=Object.fromEntries(Object.entries(base.joints).map(([k,[x,y]])=>[k,[k==='root'?16:31-x,y]]))
   base.contacts=base.contacts.map(c=>({...c,sole:[31-c.sole[0],c.sole[1]]}))
 }
 return {...base,maps,order:base.order,joints:base.joints}
}
