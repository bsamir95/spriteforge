// Compact counterpart for the existing 16px village. This is a separate 32x32
// hand-redraw of the adult design; no resampling or copying from the tall master.
import {palette,dirs} from './art.mjs'
export {palette,dirs}
export const W=32,H=32
const part=(x,y,...rows)=>({x,y,rows})
const front={
 Head:part(10,4,'..dddddd..','.dppppppd.','dpPPPPPPsd','dpPqPPqPsd','dpPdPPdPsd','dpPPppPPsd','.dPppPpsd.','..dppssd..','...dssd...'),
 Hair:part(10,2,'..dddddd..','.dhhccchd.','dhcCccchhd','dhcchhhchd','dhhh.chhhd','dhh..h..hd','.h......h.'),
 Neck:part(13,11,'dpssd','dpssd'),
 Torso:part(10,12,'..aaa.aa..','.aABpsBAa.','aABApABmmd','dmlAAmmlmd','dmllmlmmd.','dmlmKmmmd.','dmmmKmmmd.','.dmmggmd..','.ddggddd..'),
 'Far upper sleeve':part(7,13,'..na..','.aABa.','nABAn.','nBAAn.','.anna.'),
 'Far forearm':part(7,17,'.aAa.','.dPps','.dPps','.dpps'),
 'Far hand':part(7,21,'.dpps','dPPps','.dpsd','..dd.'),
 'Near upper sleeve':part(19,13,'.an...','aABa..','aABAn.','aBAAn.','annaa.'),
 'Near forearm':part(20,17,'aAa.','dPps','dPps','dpps'),
 'Near hand':part(19,21,'.dpps','dPpps','dpsd.','.dd..'),
 'Far thigh':part(10,20,'dFFed','dFFed','dFeed'),
 'Far shin':part(10,23,'deeed','deeed','.ddd.'),
 'Far boot':part(9,26,'.dKd.','dKKkd','dvvkd','.ddd.'),
 'Near thigh':part(16,20,'dFeed','dFeed','deeed'),
 'Near shin':part(16,23,'deeed','deeed','.ddd.'),
 'Near boot':part(16,26,'.dKd.','dKKkd','dvvkd','.ddd.'),
}
const rear={
 Head:part(10,4,'..dddddd..','.dhhhhhhd.','dhhhhhhhhd','dhhhhhhhhd','dhhhhhhhhd','dhhhhhhhhd','.dhhhhhhd.','..dhhsdd..','...dssd...'),
 Hair:part(10,2,'..dddddd..','.dhhccchd.','dhcCccchhd','dhccchhhhd','dhcchhhchd','dhhhchhhhd','.dhhhhhhd.','..dhhhhd..','...dhhd...'),
 Neck:part(13,11,'dsssd','dsssd'),
 Torso:part(10,12,'..aaa.aa..','.aABAAABa.','aABBBBAmmd','dmllLlmlmd','dmllmlmmd.','dmlmmlmmd.','dmdKKdmmd.','.dmmggmd..','.ddggddd..'),
}
for(const[k,v]of Object.entries(front))if(k.startsWith('Far')||k.startsWith('Near')){
 const swap=k.startsWith('Far')?k.replace('Far','Near'):k.replace('Near','Far')
 rear[swap]=v
}
rear['Far boot']=part(16,26,'.dKd.','dKkkd','dkkkd','.ddd.')
rear['Near boot']=part(9,26,'.dKd.','dKkkd','dkkkd','.ddd.')
const right={
 Head:part(11,4,'..dddddd..','.dpppppsd.','dhpPPpppsd','dhpPPqPpsd','dhpPPdPpsd','dhpppppppsq','.dppPppssd.','..dppssd..','...dssd...'),
 Hair:part(10,2,'..dddddd..','.dhhccchd.','dhcCccchhd','dhcchhhchd','dhhhchhhhd','dhhhhhh....','dhhh.......','.dhh.......'),
 Neck:part(14,11,'dpssd','dpssd'),
 Torso:part(12,12,'..aa.aa.','.aABpsBa','aABApAmmd','dmlAmmlmd','dmlmlmmgd','dmmmKmmgd','dmmmmmgd.','.dgggggd.','.ddddddd.'),
 'Far upper sleeve':part(16,13,'..na.','.aABa','aABAn','aBAAn','.anna'),
 'Far forearm':part(18,17,'.aAa.','.dpps','.dpps','.dpps'),
 'Far hand':part(18,21,'.dpps','dppsd','.dssd'),
 'Near upper sleeve':part(11,13,'.naa.','aABBa','nABAn','nBAAn','annaa'),
 'Near forearm':part(11,17,'aAa.','dPps','dPps','dpps'),
 'Near hand':part(11,21,'dpps.','dPPps','.dpsd','..dd.'),
 'Far thigh':part(15,20,'dFeed','deeed','deeed'),
 'Far shin':part(15,23,'deeed','deeed','.ddd.'),
 'Far boot':part(15,25,'.dKd..','dKKKkd','dkkKkd','.dddd.'),
 'Near thigh':part(12,20,'dFFed','dFFed','dFeed'),
 'Near shin':part(12,23,'deeed','deeed','.ddd.'),
 'Near boot':part(11,26,'.dKd..','dKKKkd','dvvKkd','.dddd.'),
}
function mirror(p){const w=Math.max(...p.rows.map(r=>r.length));return {x:32-p.x-w,y:p.y,rows:p.rows.map(r=>[...r.padEnd(w,'.')].reverse().join(''))}}
const left=Object.fromEntries(Object.entries(right).map(([k,v])=>[k,mirror(v)]))
const order={
 down:['Far thigh','Far shin','Far boot','Near thigh','Near shin','Near boot','Far upper sleeve','Far forearm','Far hand','Torso','Neck','Head','Hair','Near upper sleeve','Near forearm','Near hand'],
 up:['Far thigh','Far shin','Far boot','Near thigh','Near shin','Near boot','Far upper sleeve','Far forearm','Far hand','Near upper sleeve','Near forearm','Near hand','Torso','Neck','Head','Hair'],
 right:['Far thigh','Far shin','Far boot','Far upper sleeve','Far forearm','Far hand','Near thigh','Near shin','Near boot','Torso','Neck','Head','Hair','Near upper sleeve','Near forearm','Near hand']
}
order.left=order.right
export function poseMaps(d){const shapes={down:front,up:rear,right,left}[d],maps={}
 for(const[n,p]of Object.entries(shapes)){
  const m=new Map;for(const[j,row]of p.rows.entries())for(const[i,c]of [...row].entries()){if(c==='.')continue;const x=p.x+i,y=p.y+j;if(!palette[c]||x<0||x>=W||y<0||y>=H)throw Error('bad compact pixel');m.set(y*W+x,c)}
  maps[n]=m
 }return {maps,order:order[d]}
}
export function drawSteps(assetId,layerId,points){const steps=[]
 for(let y=0;y<H;y++)for(let x=0;x<W;){const c=points.get(y*W+x);if(!c){x++;continue}let end=x+1;while(end<W&&points.get(y*W+end)===c)end++
 steps.push({tool:'draw.stroke',args:{assetId,layerId,kind:'pencil',points:[[x,y],[end-1,y]],color:palette[c]}});x=end}return steps
}
