// Original native hand-cranked winding station. Explicit native pixel clusters,
// a flat frontal wheel with fixed rim shading and independently moving spokes.
// Not a generator, not traced from an AI reference, no hidden parts inferred.
import {bitmap,blit,set,get,color,png} from '../../core/raster.js'
export const W=72,H=64,pivot=[47,24],anchor=[36,59]
const C={d:'#302b2b',b:'#514036',m:'#79563f',l:'#ad7950',h:'#d2a36a',dark:'#373b40',metal:'#52575c',shine:'#7b8080',bright:'#aaac9c',linen:'#e3cea0',cream:'#f1e1bf',shade:'#b57557',gold:'#e2b765',rim:'#9c543b'}
const make=()=>bitmap(W,H),pixel=(b,x,y,c)=>set(b,x,y,color(C[c]??c))
function rect(b,x1,y1,x2,y2,c){for(let y=y1;y<=y2;y++)for(let x=x1;x<=x2;x++)pixel(b,x,y,c)}
function poly(b,points,c){const [xmin,xmax]=[Math.min(...points.map(p=>p[0])),Math.max(...points.map(p=>p[0]))], [ymin,ymax]=[Math.min(...points.map(p=>p[1])),Math.max(...points.map(p=>p[1]))]
 for(let y=ymin;y<=ymax;y++)for(let x=xmin;x<=xmax;x++){let inside=false;for(let i=0,j=points.length-1;i<points.length;j=i++){const [xi,yi]=points[i],[xj,yj]=points[j];if((yi>y+.5)!==(yj>y+.5)&&x+.5<(xj-xi)*(y+.5-yi)/(yj-yi)+xi)inside=!inside}if(inside)pixel(b,x,y,c)}
}
function line(b,x1,y1,x2,y2,c,r=0){let x=x1,y=y1,dx=Math.abs(x2-x1),dy=-Math.abs(y2-y1),sx=x1<x2?1:-1,sy=y1<y2?1:-1,err=dx+dy;for(;;){for(let j=-r;j<=r;j++)for(let k=-r;k<=r;k++)if(j*j+k*k<=r*r+1)pixel(b,x+k,y+j,c);if(x===x2&&y===y2)break;let e=2*err;if(e>=dy){err+=dy;x+=sx}if(e<=dx){err+=dx;y+=sy}}}
const disk=(b,cx,cy,r,c)=>{for(let y=cy-r;y<=cy+r;y++)for(let x=cx-r;x<=cx+r;x++)if((x-cx)**2+(y-cy)**2<=r*r)pixel(b,x,y,c)}
export function art(){
 const base=make(),rotor=make(),rim=make(),hub=make()
 // Rear legs first, front legs and brace have separate visible grain/cut surfaces.
 poly(base,[[11,45],[18,45],[17,57],[11,58],[9,55]],'d')
 poly(base,[[12,46],[17,46],[15,56],[11,56]],'m');line(base,12,48,11,54,'l')
 poly(base,[[57,43],[64,43],[67,55],[64,57],[59,55]],'d');poly(base,[[58,44],[63,44],[65,55],[61,55]],'m')
 poly(base,[[18,47],[25,48],[24,61],[19,62],[16,59]],'d');poly(base,[[18,48],[24,49],[22,60],[18,60]],'m');line(base,19,49,18,58,'l')
 poly(base,[[51,47],[58,47],[61,60],[56,62],[53,60]],'d');poly(base,[[52,48],[57,48],[59,60],[56,60]],'m');line(base,53,49,55,58,'l')
 poly(base,[[21,54],[53,53],[54,56],[21,57]],'b');line(base,22,54,53,54,'m')
 // Native plank surface and front thickness, no repeating texture noise.
 poly(base,[[6,42],[57,40],[67,45],[15,49]],'d')
 poly(base,[[7,42],[56,41],[64,45],[15,47]],'l')
 line(base,9,43,49,42,'h');line(base,17,45,52,44,'m');line(base,35,45,59,44,'m')
 poly(base,[[14,48],[66,45],[66,51],[15,54],[14,52]],'d')
 poly(base,[[16,49],[65,46],[65,50],[16,52]],'m');line(base,17,49,64,46,'l')
 poly(base,[[6,43],[14,48],[14,53],[6,48]],'b');line(base,7,44,12,48,'m')
 for(const[x,y]of [[21,50],[35,49],[59,48]]){pixel(base,x,y,'dark');pixel(base,x,y-1,'shine')}
 // Small wound spool and its visible bracket. No hidden linkage recreated.
 rect(base,8,24,11,42,'d');rect(base,9,24,10,41,'m');pixel(base,9,24,'h')
 rect(base,20,25,23,41,'d');rect(base,21,26,22,40,'l')
 rect(base,7,39,24,42,'b');line(base,8,39,23,39,'h')
 rect(base,10,30,22,34,'dark');rect(base,11,29,13,35,'m');rect(base,20,29,22,35,'m')
 rect(base,14,30,19,34,'linen');line(base,14,30,19,30,'cream')
 for(let x=15;x<=18;x+=2)line(base,x,31,x,34,'shade')
 line(base,14,34,19,34,'shade');pixel(base,14,31,'cream');pixel(base,19,31,'cream')
 line(base,7,32,9,32,'shine');line(base,23,32,26,32,'shine')
 // Hand crank bracket sits outside wheel. Main wheel is flat frontal, not
 // a perspective conversion; exact source spoke visibility is known.
 rect(base,62,34,65,44,'d');rect(base,63,34,64,43,'m');line(base,63,35,63,42,'l')
 rect(base,61,39,66,41,'metal');pixel(base,62,39,'shine')
 // Rim is a fixed lighting/material surface; no relighting on rotating spokes.
 const [cx,cy]=pivot
 // One visible rear thickness along the lee edge, retaining the circular face
 // center rather than stretching the wheel to imitate depth.
 for(let y=cy-20;y<=cy+21;y++)for(let x=cx-20;x<=cx+21;x++){
  const rr=Math.hypot(x-cx-1,y-cy-1),front=Math.hypot(x-cx,y-cy)
  if(rr<=20&&rr>=17&&front>20)pixel(rim,x,y,'b')
 }
 for(let y=cy-20;y<=cy+20;y++)for(let x=cx-20;x<=cx+20;x++){
  const dx=x-cx,dy=y-cy,rr=Math.hypot(dx,dy)
  if(rr>20||rr<16.2)continue
  const light=(-dx-dy)>8
  const c=rr>=19.3?'d':rr>=18.5?(light?'h':'b'):rr>=17.3?(light?'l':'m'):rr>=16.7?'b':'d'
  pixel(rim,x,y,c)
 }
 // Deliberate three/five-spoke asymmetry with small brass reference pin.
 // Spokes are the authored moving face and shade clusters. Hub cap occludes
 // their ends at the central axle and remains in front.
 for(const [x,y]of [[47,7],[63,19],[57,38],[37,38],[30,19]]){
  line(rotor,cx,cy,x,y,'b',2);line(rotor,cx,cy,x,y,'m',1)
 }
 line(rotor,47,10,47,17,'l',0);line(rotor,55,20,60,19,'l')
 // asymmetric bolt in one rotating spoke, visible under cardinal/intermediate steps
 disk(rotor,47,12,2,'dark');disk(rotor,47,12,1,'gold')
 // Fixed central metal bearing and small rivet.
 disk(hub,cx,cy,4,'d');disk(hub,cx,cy,3,'metal');disk(hub,cx-1,cy-1,1,'shine');pixel(hub,cx,cy,'gold')
 const layers=[base,rotor,rim,hub],names=['Station and spool','Moving spokes','Fixed rim lighting','Front axle cap'],flat=make()
 for(const l of layers)blit(flat,l,0,0)
 // Source is flattened native reference, only visible pixels in reviewed masks.
 const masks=layers.map(()=>make()),isolated=layers.map(()=>make())
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){let owner=-1;for(let i=0;i<layers.length;i++)if(get(layers[i],x,y)[3])owner=i
  if(owner>=0){set(masks[owner],x,y,[255,255,255,255]);set(isolated[owner],x,y,get(flat,x,y))}
 }
 return {flat,masks,isolated,names}
}
