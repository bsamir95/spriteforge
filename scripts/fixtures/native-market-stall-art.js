// Original native pixel-art recipe. All strokes execute via SpriteForge SDK.
import {palette} from './native-architecture-art.js'
export {palette}
const poly=(color,...points)=>({kind:'polygon',color,points,filled:true})
const rect=(color,x,y,x1,y1)=>({kind:'rectangle',color,points:[[x,y],[x1,y1]],filled:true})
const line=(color,x,y,x1,y1)=>({kind:'line',color,points:[[x,y],[x1,y1]]})
const point=(color,x,y)=>line(color,x,y,x,y)
const ellipse=(color,x,y,x1,y1)=>({kind:'ellipse',color,points:[[x,y],[x1,y1]],filled:true})
const layer=(name,strokes)=>({name,strokes})
const fruit=(x,y,color='R2',light='R3')=>[
 poly('R0',[x,y+1],[x+1,y],[x+3,y],[x+4,y+1],[x+4,y+3],[x+3,y+4],[x+1,y+4],[x,y+3]),
 rect(color,x+1,y+1,x+3,y+3),point(light,x+1,y+1),point('W0',x+2,y-1)]
const cabbage=(x,y)=>[
 poly('G0',[x+1,y],[x+4,y],[x+5,y+2],[x+5,y+4],[x+3,y+5],[x+1,y+5],[x,y+3],[x,y+1]),
 poly('G2',[x+1,y+1],[x+4,y+1],[x+4,y+3],[x+2,y+4],[x+1,y+3]),
 line('G3',x+1,y+1,x+2,y+2),line('G1',x+3,y+2,x+4,y+3),point('G4',x+1,y+1)]
const jar=(x,y,teal=true)=>{
 const d=teal?'T0':'R0',m=teal?'T1':'W2',h=teal?'T2':'W3',l=teal?'T3':'W4'
 return [
  poly('O',[x+2,y],[x+6,y],[x+6,y+2],[x+8,y+5],[x+8,y+10],[x+6,y+12],[x+2,y+12],[x,y+10],[x,y+5],[x+2,y+2]),
  poly(d,[x+2,y+2],[x+6,y+2],[x+7,y+5],[x+7,y+10],[x+6,y+11],[x+2,y+11],[x+1,y+9],[x+1,y+5]),
  poly(m,[x+2,y+3],[x+5,y+3],[x+6,y+5],[x+6,y+9],[x+5,y+10],[x+2,y+10],[x+1,y+8],[x+1,y+5]),
  line(h,x+2,y+4,x+2,y+9),point(l,x+2,y+4),line(d,x+5,y+6,x+5,y+10),
  rect('W0',x+2,y,x+6,y+2),rect('K0',x+3,y+1,x+5,y+1),line(h,x+2,y,x+6,y)]
}
const canopy=[]
for(let i=0;i<6;i++){
 const x=9+i*9,b=x+14,teal=i%2===0
 canopy.push(poly(teal?'T1':'W3',[x,27],[b,9],[b+9,9],[x+9,27]))
 canopy.push(poly(teal?'T2':'Y2',[x+1,25],[b+1,10],[b+5,10],[x+4,25]))
 // Sparse directional fold clusters, not repeating high-frequency texture.
 if(i%2===0){canopy.push(line('T1',x+4,24,x+6,21),line('T2',x+3,24,x+4,22))}
 else{canopy.push(line('W2',x+6,23,x+8,20),point('W4',x+5,23))}
 canopy.push(line(teal?'T0':'Y0',x+8,26,b+8,10))
 // Wide eave folds, scalloped edge; alternating color and coherent direction.
 canopy.push(poly('O',[x,26],[x+9,26],[x+9,32],[x+7,34],[x+2,34],[x,32]))
 canopy.push(poly(teal?'T1':'W3',[x+1,27],[x+8,27],[x+8,31],[x+6,33],[x+3,33],[x+1,31]))
 canopy.push(line(teal?'T2':'Y2',x+2,27,x+2,31))
 canopy.push(line(teal?'T0':'Y0',x+5,32,x+7,32))
}
export const market={
 name:'Morning Harvest Market Stall',key:'market',width:88,height:80,
 pivot:[39,70],collision:{x:12,y:56,width:61,height:15},
 layers:[
  layer('Ground shadow',[
   poly('S',[12,63],[63,56],[77,59],[79,65],[75,72],[64,75],[24,75],[9,72],[7,68])
  ]),
  layer('Open timber posts and shelf',[
   // far support and projected shelf; distinct rear plane
   poly('O',[24,16],[29,14],[29,53],[24,57]),poly('W0',[25,17],[28,16],[28,53],[25,55]),line('W2',25,18,25,44),
   poly('O',[70,14],[75,12],[75,60],[70,64]),poly('W0',[71,15],[74,13],[74,59],[71,62]),line('W2',71,16,71,48),
   poly('O',[14,23],[20,23],[20,70],[16,73],[13,70],[13,27]),
   rect('W0',14,25,18,69),rect('W1',14,26,16,67),line('W3',14,27,14,42),line('W2',15,44,15,64),
   poly('O',[57,23],[63,22],[63,68],[59,72],[57,69]),rect('W0',58,24,61,68),line('W2',58,25,58,64),
   // exposed diagonal timber bracing and shallow rear display shelf
   poly('O',[18,33],[28,25],[31,25],[20,38],[18,37]),line('W2',19,34,28,26),
   poly('O',[60,32],[70,23],[72,24],[62,36]),line('W1',61,33,70,25),
   poly('O',[22,42],[35,34],[70,34],[70,39],[57,47],[22,47]),
   poly('W1',[24,42],[36,35],[69,35],[57,43]),line('W3',26,41,57,41),poly('W0',[57,44],[69,36],[69,39],[57,46]),
  ]),
  layer('Wooden counter and side panel',[
   poly('O',[12,47],[24,39],[72,39],[74,43],[73,64],[61,72],[13,72],[12,69]),
   poly('W0',[61,49],[72,41],[72,63],[61,70]),
   poly('W1',[62,51],[71,44],[71,61],[62,67]),line('W2',63,52,69,47),line('O',68,48,68,63),
   rect('W1',14,49,59,68),rect('W0',14,65,59,69),
   // plank faces and staggered knots
   rect('W2',15,50,23,63),rect('W1',25,50,33,63),rect('W2',35,50,43,63),rect('W1',45,50,51,63),rect('W2',53,50,58,63),
   ...[24,34,44,52].map(x=>line('W0',x,49,x,65)),
   line('W0',15,52,58,52),line('W3',15,53,23,53),line('W2',26,53,32,53),line('W3',35,53,43,53),line('W2',46,53,51,53),line('W3',54,53,58,53),
   line('W0',15,63,23,63),line('W0',35,63,43,63),line('W0',54,63,58,63),
   line('W3',16,52,16,59),line('W3',36,53,36,59),line('W3',54,52,54,57),
   line('W0',20,57,20,60),point('W1',19,57),line('W0',48,56,48,58),point('W2',47,56),
   rect('O',13,64,60,67),rect('W0',14,65,59,66),line('W2',15,65,58,65),
   rect('O',13,70,60,72),line('W1',14,70,59,70),line('O',61,71,72,64),
   poly('O',[11,47],[23,38],[72,38],[75,40],[63,49],[11,49]),
   poly('W3',[13,46],[24,39],[72,39],[62,47]),line('W4',14,46,60,46),line('W2',25,39,71,39),
   poly('W0',[12,48],[62,48],[74,40],[74,42],[62,51],[12,51]),
   line('W2',13,48,61,48),line('W1',63,48,73,41),
  ]),
  layer('Produce trays and fruit',[
   // three irregular fruit positions atop shallow woven slatted bin
   poly('O',[15,44],[20,37],[33,37],[35,41],[31,48],[16,48]),
   poly('W1',[16,44],[21,38],[32,38],[33,41],[30,46],[17,46]),
   rect('W0',17,43,30,46),
   ...fruit(20,38),...fruit(25,37,'R2','R3'),...fruit(29,40,'Y1','Y2'),...fruit(18,41,'Y1','Y2'),
   poly('O',[15,43],[31,44],[32,47],[30,50],[16,49]),
   poly('W2',[17,44],[30,45],[30,48],[17,47]),line('W3',17,45,29,46),
   line('W0',19,46,19,48),line('W0',23,46,23,48),line('W0',27,46,27,48),
   // center leafy vegetables in shallow contrasting green tray
   poly('O',[33,44],[37,38],[48,38],[50,41],[46,48],[34,48]),
   poly('W0',[34,44],[38,39],[47,39],[48,41],[45,46],[35,46]),
   ...cabbage(36,37),...cabbage(42,39),
   poly('O',[33,44],[46,44],[48,46],[46,49],[34,49]),rect('W1',35,45,45,47),line('W3',35,45,45,45),
   line('W0',38,46,38,47),line('W0',42,46,42,47),
  ]),
  layer('Ceramic jars and utensils',[
   ...jar(57,34,true),...jar(49,36,false),
   poly('O',[65,40],[70,37],[72,39],[71,43],[66,46]),poly('W0',[66,40],[70,38],[71,39],[70,43],[66,45]),
   line('W3',66,40,70,38),line('W2',67,41,70,40),line('O',67,42,67,44),
   line('W0',70,34,67,40),line('W3',70,34,70,36),
  ]),
  layer('Striped cloth canopy',[
   poly('O',[7,27],[21,7],[76,7],[78,9],[63,29],[63,34],[8,34],[7,32]),
   poly('T0',[62,26],[76,8],[77,10],[75,18],[64,34],[62,34]),
   ...canopy,
   // dark side skirt, folds from fabric framing and upper seam
   poly('O',[63,26],[76,9],[77,11],[76,17],[64,34],[62,34]),
   poly('T0',[64,26],[75,12],[75,17],[64,32]),
   line('T1',65,26,74,15),line('T2',65,25,68,21),line('O',67,25,75,14),
   line('W4',22,8,75,8),line('W0',22,7,75,7),line('O',8,26,62,26),
  ]),
  layer('Hanging price sign and market sack',[
   // simple painted shop mark, no illegible typography
   line('O',49,51,49,55),line('O',56,51,56,55),line('Y0',49,52,49,54),line('Y0',56,52,56,54),
   rect('O',47,54,58,63),rect('W0',48,55,57,62),rect('T0',49,56,56,61),
   line('W3',48,55,56,55),poly('Y1',[51,59],[53,57],[55,59],[53,60]),point('Y2',53,58),point('Y0',50,60),
   // squat tied burlap bag at right ground under counter side
   poly('O',[64,58],[69,58],[69,60],[73,63],[75,69],[73,72],[64,73],[60,70],[61,64],[64,60]),
   poly('W1',[65,59],[68,59],[68,61],[72,64],[74,69],[72,71],[64,71],[62,69],[62,64]),
   poly('W3',[64,63],[67,62],[70,64],[71,68],[69,70],[64,70],[63,68]),
   line('W4',64,63,65,62),line('W4',64,64,64,68),line('W2',65,64,68,66),line('W2',66,70,69,70),line('W0',63,61,69,61),
   line('Y2',64,60,68,60),point('W3',69,58),
  ]),
 ]
}
