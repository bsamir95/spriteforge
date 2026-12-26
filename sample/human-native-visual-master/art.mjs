// A separately authored, native 32x48 human study. These are fixed hand-drawn
// integer pixel clusters, not resized AI artwork or a procedural character maker.
export const W=32,H=48,dirs=['down','left','right','up']
export const palette={
 d:'#302a30',D:'#493538',H:'#5b4036',h:'#7d5140',c:'#a77350',C:'#c48b59',
 s:'#a7654d',p:'#d79768',P:'#edb681',i:'#f7d19b',q:'#80473e',
 k:'#58443a',K:'#846044',v:'#b88c60',V:'#d7a56d',
 w:'#3c5050',g:'#405f58',m:'#59786b',l:'#789381',L:'#a6b49a',
 f:'#3b4656',e:'#526070',F:'#728190',b:'#2d3542',
 a:'#ab987f',A:'#d1c0a6',B:'#e7d7b6',n:'#826f62',
}
const part=(x,y,...rows)=>({x,y,rows})
// Projection: hair/forehead face shows top plane, chest visible, arms start below
// shoulders, pants/boots foreshortened. Distinct rolled linen cuffs/hands.
const down={
 Head:part(9,7,'...dddd...','..dppppd..','.dppppppd.','dppPPPPpsd','dpPPPPPPsd','dpPqPPqPsd','dpPdPPdPsd','dpPPppPPsd','.dpPPppsd.','.dpPsppsd.','..dpppsd..','...dssd...'),
 Hair:part(9,5,'...dddddd..','..dhhhccdh.','.dhhCCcchhd','dhcCcccchhd','dhcchhchhhd','dhhh.hhh.hd','dhh..hh..hd','dh.......hd','.h.......h.'),
 Neck:part(13,16,'dppsd','dppsd','dsssd'),
 Torso:part(9,17,'....a.a....','..aaa.aa...','aABppsBAAAa','aBAApsABAd.','dmmABAmmd..','dmllAmlmmd.','dmllmlmmd..','dmllmlmmd..','dmllklmmd..','dmmmKmmmd..','dmmmKmmmd..','.dmmmmmd...','.dgggggd...','.ddggddd...'),
 'Far upper sleeve':part(7,19,'.naa.','aABBa','nABAn','nBAAn','nAAnn','nAnnd','annaa'),
 'Far forearm':part(7,25,'aAaa.','dpPs.','dpPs.','dpPs.','dpps.','dpps.'),
 'Far hand':part(7,30,'dpPs.','dPPps','dPpqd','.dpsd','..dd.'),
 'Near upper sleeve':part(19,19,'.aan.','aABBa','aABAn','aBAAn','aAAnn','aAnnd','annaa'),
 'Near forearm':part(20,25,'aAaa.','dPps.','dPps.','dPps.','dpps.','dpps.'),
 'Near hand':part(19,30,'.dPps','dPpps','dPpqd','dpsd.','.dd..'),
 'Far thigh':part(10,30,'dFFFFe','dFFFFe','dFFFed','dFFeed','deeeed'),
 'Far shin':part(10,34,'deeeed','deeeed','deeed.','deeed.','.deed.','.dddd.'),
 'Far boot':part(9,39,'..dKd.','.dKKKd','.dvvkd','dvvvkd','dKKKKd','.dddd.'),
 'Near thigh':part(16,30,'dFFeed','dFFeed','dFeeed','deeeed','deeeed'),
 'Near shin':part(16,34,'deeeed','deeeed','.deeed','.deeed','.deeed','.dddd.'),
 'Near boot':part(16,39,'.dKdd.','dKKKkd','dKvvkd','dvvvkd','dKKKKd','.dddd.'),
}
const up={
 Head:part(9,7,'...dddd...','..dhhhhd..','.dhhhhhhd.','dhhhhhhhhd','dhhhhhhhhd','dhhhhhhhhd','dhhhhhhhhd','dhhhhhhhhd','.dhhhhhhd.','.dhhhsd...','..dhhsd...','...dssd...'),
 Hair:part(9,5,'...dddddd..','..dhhcccd..','.dhcCcccchd','dhcCccchhhd','dhccchhhchd','dhcchhhchhd','dhhhchhhchd','dhhchhhhchd','.dhhhhhhhd.','.dhhhhhhd..','..dhhhhd...','...dhhd....'),
 Neck:part(13,16,'dsssd','dsssd','dsssd'),
 Torso:part(9,17,'....aaa....','..aaa.aa...','aABAAAABAAa','aABBBBABAd.','dmlLLLlmmd.','dmllLllmmd.','dmllmlmmmd.','dmllmlmmmd.','dmllmlmmmd.','dmmmmlmmmd.','dmmdKKdmmd.','.dmmggmmd..','.dggggggd..','.ddgggddd..'),
 'Far upper sleeve':part(19,19,'.aan.','aABBa','aABAn','aBAAn','aAAnn','aAnnd','annaa'),
 'Far forearm':part(21,25,'aAa..','dpps.','dpps.','dpps.','dpps.','dpps.'),
 'Far hand':part(19,30,'.dPps','dPpps','dPpqd','dpsd.','.dd..'),
 'Near upper sleeve':part(7,19,'.naa.','aABBa','nABAn','nBAAn','nAAnn','nAnnd','annaa'),
 'Near forearm':part(7,25,'aAaa.','dpPs.','dpPs.','dpPs.','dpps.','dpps.'),
 'Near hand':part(7,30,'dpPs.','dPPps','dPpqd','.dpsd','..dd.'),
 'Far thigh':part(16,30,'dFFeed','dFFeed','dFeeed','deeeed','deeeed'),
 'Far shin':part(16,34,'deeeed','deeeed','.deeed','.deeed','.deeed','.dddd.'),
 'Far boot':part(16,39,'.dKdd.','dKKKkd','dkKkkd','dhhhhd','dkkkkd','.dddd.'),
 'Near thigh':part(10,30,'dFFFFe','dFFFFe','dFFFed','dFFeed','deeeed'),
 'Near shin':part(10,34,'deeeed','deeeed','deeed.','deeed.','.deed.','.dddd.'),
 'Near boot':part(9,39,'..dKd.','.dKKKd','.dKKkd','dhhhhd','dKKKKd','.dddd.'),
}
const right={
 Head:part(10,7,'...dddd...','..dpppsd..','.dpppppsd.','dhppPPppsd','dhpPPPPpsd','dhpPPqPpsd','dhpPPdPpsd','dhpppppppsq','.dppPppssd.','.dpppspsd..','..dppssd...','...dssd....'),
 Hair:part(9,5,'...dddddd..','..dhccchdd.','.dhcCCcchhd','dhcCcccchhd','dhcchhhchhd','dhhhchhhhd.','dhhhhhhsd..','dhhhh......','.dhhh......','..dhhh.....'),
 Neck:part(13,16,'dppsd','dppsd','dsssd'),
 Torso:part(11,17,'..aAA....','..aaa.aa.','.aABpsBAa','aBAApsABd','dmlABmmd.','dmllAmmgd','dmllmmmgd','dmllmmmgd','dmllkmmgd','dmmmKmmgd','dmmmmmgd.','.dmmmmgd.','.dgggggd.','.ddddddd.'),
 'Far upper sleeve':part(16,19,'..aa.','.aAAn','aAAAn','aAAnn','aAnnd','annad','.and.'),
 'Far forearm':part(18,25,'.aad.','.dps.','.dps.','.dps.','.dps.','.dps.'),
 'Far hand':part(18,30,'.dps.','dppsd','dpsdd','.dssd'),
 'Near upper sleeve':part(11,19,'.naa.','aABBa','nABAn','nBAAn','nAAnn','nAnnd','annaa'),
 'Near forearm':part(11,25,'aAaa.','dpPs.','dpPs.','dpPs.','dpps.','dpps.'),
 'Near hand':part(11,30,'dpPs.','dPPps','dPpqd','.dpsd','..dd.'),
 'Far thigh':part(15,30,'dFeedd','dFeeed','deeeed','deeedd','deeedd'),
 'Far shin':part(15,34,'deeedd','deeed.','deeed.','.deed.','.deed.','.dddd.'),
 'Far boot':part(15,38,'.dKdd.','dKKKkd','dkkKkd','dkkhkd','dhhhhd','.dddd.'),
 'Near thigh':part(11,30,'dFFFFe','dFFFFe','dFFFed','dFFeed','deeeed'),
 'Near shin':part(11,34,'deeeed','deeeed','deeed.','deeed.','.deed.','.dddd.'),
 'Near boot':part(10,39,'..dKdd.','.dKKKkd','.dvvvkd','dvvvKkd','dKKKKKd','.ddddd.'),
}
function flipShape(p){
 const w=Math.max(...p.rows.map(r=>r.length));return {x:W-p.x-w,y:p.y,rows:p.rows.map(r=>[...r.padEnd(w,'.')].reverse().join(''))}
}
const left=Object.fromEntries(Object.entries(right).map(([k,v])=>[k,flipShape(v)]))
export const shapes={down,left,right,up}
const orders={
 down:['Far thigh','Far shin','Far boot','Near thigh','Near shin','Near boot','Far upper sleeve','Far forearm','Far hand','Torso','Neck','Head','Hair','Near upper sleeve','Near forearm','Near hand'],
 up:['Far thigh','Far shin','Far boot','Near thigh','Near shin','Near boot','Far upper sleeve','Far forearm','Far hand','Near upper sleeve','Near forearm','Near hand','Torso','Neck','Head','Hair'],
 right:['Far thigh','Far shin','Far boot','Far upper sleeve','Far forearm','Far hand','Near thigh','Near shin','Near boot','Torso','Neck','Head','Hair','Near upper sleeve','Near forearm','Near hand']
}
orders.left=orders.right
export function shapePixels(p){
 const cells=new Map
 for(const[j,row]of p.rows.entries())for(const[i,c]of [...row].entries()){
  if(c==='.')continue;const x=p.x+i,y=p.y+j
  if(!palette[c]||x<0||y<0||x>=W||y>=H)throw Error('invalid glyph '+c+' '+x+','+y)
  cells.set(y*W+x,c)
 }
 return cells
}
export function poseMaps(direction){
 return {order:orders[direction],maps:Object.fromEntries(Object.entries(shapes[direction]).map(([k,p])=>[k,shapePixels(p)]))}
}
export function drawSteps(assetId,layerId,points,frame){
 const steps=[]
 for(let y=0;y<H;y++)for(let x=0;x<W;){const c=points.get(y*W+x);if(!c){x++;continue}let end=x+1;while(end<W&&points.get(y*W+end)===c)end++
 steps.push({tool:'draw.stroke',args:{assetId,layerId,...(frame===undefined?{}:{frame}),kind:'pencil',points:[[x,y],[end-1,y]],color:palette[c]}});x=end}
 return steps
}
// Original hand signal poses, frontal view. The body and planted feet remain
// neutral. The near upper arm, forearm and palm have separate drawn clusters.
const signalShapes=[
 null,
 {
 'Near upper sleeve':part(19,19,'.aan.','aABBa','aABBAa','.aABAn','..aAAnn','...aAnnd','...annaa'),
 'Near forearm':part(23,25,'aAaa.','dPps.','dPps.','dPps.','.dpps'),
 'Near hand':part(24,28,'.dPps','dPpps','dPpqd','.dpsd','..dd.'),
 },
 {
 'Near upper sleeve':part(19,19,'.aan....','aABBa...','aABBAa..','.aABAn..','..aAAnn.','...aAAnd','....anna'),
 'Near forearm':part(24,19,'.dpPs.','.dpPs.','.dpPs.','.dpPs.','.dpps.','aAaa..','anna..'),
 'Near hand':part(24,15,'.dpP..','.dPPs.','dPpps.','.dPps.','.dssd.'),
 },
 {
 'Near upper sleeve':part(19,19,'.aan....','aABBa...','aABBAa..','.aABAn..','..aAAnn.','...aAAnd','....anna'),
 'Near forearm':part(24,19,'..dpPs','..dpPs','.dpPs.','.dpPs.','.dpps.','aAaa..','anna..'),
 'Near hand':part(25,15,'..dpp.','.dPPps','dPpps.','.dPps.','.dssd.'),
 }
]
export const signalFrames=[
 {key:0,duration:180,phase:'neutral'},
 {key:1,duration:110,phase:'prepare'},
 {key:2,duration:145,phase:'raised palm'},
 {key:3,duration:110,phase:'wave'},
 {key:2,duration:170,phase:'return palm'},
 {key:1,duration:120,phase:'lower'},
 {key:0,duration:180,phase:'settled'}
]
export function signalPose(key){
 const p=poseMaps('down')
 if(key)for(const[name,shape]of Object.entries(signalShapes[key]))p.maps[name]=shapePixels(shape)
 return p
}
