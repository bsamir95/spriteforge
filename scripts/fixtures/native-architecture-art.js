// Original authored pixel recipes. Every primitive is executed by SpriteForge
// draw.stroke, with no imported source bitmap or vector renderer.
export const palette={
 O:'#342A32',S:'#503C42',W0:'#694936',W1:'#896047',W2:'#B47B52',W3:'#D9A36A',W4:'#EAC58A',
 K0:'#51505B',K1:'#6B6870',K2:'#8A8580',K3:'#ADA49A',K4:'#D1C5B0',
 G0:'#28483D',G1:'#3E6548',G2:'#58804D',G3:'#79A15A',G4:'#A9BC72',
 R0:'#633E49',R1:'#94534D',R2:'#BD7459',R3:'#DE9B70',
 T0:'#31535A',T1:'#47777C',T2:'#70A2A0',T3:'#A4C7B8',Y0:'#B18B52',Y1:'#E0B969',Y2:'#F1D79A'
}
const poly=(color,...points)=>({kind:'polygon',color,points,filled:true})
const rect=(color,x,y,x1,y1)=>({kind:'rectangle',color,points:[[x,y],[x1,y1]],filled:true})
const line=(color,x,y,x1,y1)=>({kind:'line',color,points:[[x,y],[x1,y1]]})
const ellipse=(color,x,y,x1,y1)=>({kind:'ellipse',color,points:[[x,y],[x1,y1]],filled:true})
const dot=(color,x,y)=>line(color,x,y,x,y)
const layer=(name,strokes)=>({name,strokes})
const roofTiles=({start,back,frontEnd,backEnd,rows,cols})=>{
 const lerp=(a,b,t)=>a+(b-a)*t
 const point=(u,v)=>[Math.round(lerp(lerp(start[0],back[0],u),lerp(frontEnd[0],backEnd[0],u),v)),
  Math.round(lerp(lerp(start[1],back[1],u),lerp(frontEnd[1],backEnd[1],u),v))]
 const strokes=[]
 for(let r=0;r<rows;r++){
  const v=(r+.12)/rows,v1=(r+.86)/rows
  const cuts=r%2?[.03,...Array.from({length:cols},(_,i)=>(i+.5)/cols),.98]:Array.from({length:cols+1},(_,i)=>.03+i*.95/cols)
  for(let i=0;i<cuts.length-1;i++){
   const u=cuts[i]+.018,u1=cuts[i+1]-.018
   if(u1<=u)continue
   const c=(i===cols-1&&r>=rows/2)||r===rows-1?'R1':'R2'
   strokes.push(poly(c,point(u,v),point(u1,v),point(u1,v1),point(u,v1)))
   const [x,y]=point(u+.01,v+.05),[x1,y1]=point(Math.min(u1,u+.11),v+.05)
   if(r<rows/2&&(i+r)%3===0)strokes.push(line('R3',x,y,x1,y1))
  }
 }
 // Native projected course joints and staggered short butt joints.
 for(let r=1;r<rows;r++){
  const v=r/rows,[a,b]=point(.03,v),[c,d]=point(.97,v)
  strokes.push(line('R1',a,b,c,d))
  for(let k=1;k<cols;k++){
   const u=(k+(r%2?.35:0))/cols
   if(u>=.92)continue
   const [x,y]=point(u,v),[x1,y1]=point(u,v+.38/rows)
   strokes.push(line('R1',x,y,x1,y1))
  }
 }
 return strokes
}
export const house={
 name:'Hearthstone workshop',key:'house',width:96,height:96,pivot:[42,84],collision:{x:15,y:66,width:66,height:18},
 layers:[
  layer('Ground shadow',[poly('S',[16,80],[72,75],[83,76],[89,81],[87,85],[77,88],[28,89],[13,86],[11,83])]),
  layer('Stone and plaster walls',[
   poly('O',[14,43],[65,43],[82,35],[83,75],[68,85],[15,85]),
   poly('K2',[66,46],[81,39],[81,74],[66,83]),
   poly('K4',[16,44],[64,44],[64,82],[16,82]),
   // frontal gable plaster under ridge
   poly('K4',[17,44],[40,19],[63,44]),poly('K3',[43,22],[63,44],[61,46],[44,46]),
   rect('K3',17,67,63,81),poly('K1',[66,66],[81,58],[81,74],[66,83]),
   rect('K2',17,68,63,69),rect('K2',17,74,63,75),rect('K2',17,80,63,81),
   ...[21,34,45,57].map(x=>line('K2',x,70,x,73)),...[25,39,51].map(x=>line('K2',x,76,x,79)),
   ...[18,31,48,58].map(x=>line('K4',x,70,x+3,70)),...[19,36,52].map(x=>line('K4',x,76,x+5,76)),
   line('K0',67,68,80,61),line('K0',67,75,80,68),line('K2',68,70,74,67),line('K2',74,77,80,74),
   line('K0',72,66,72,70),line('K0',76,70,76,74),
   // low-key plaster chips, not random noise
   line('K3',18,49,18,58),line('K3',28,46,30,46),line('K3',58,52,61,52),line('K3',58,53,59,54),
   line('K3',46,37,49,37),dot('K3',48,39),line('K3',19,63,22,63),dot('K3',23,64),
   line('K1',72,44,74,43),line('K1',78,56,80,55),
  ]),
  layer('Timber beams and eaves',[
   rect('O',14,44,17,83),rect('W1',15,46,16,80),line('W3',15,47,15,65),
   rect('O',63,44,67,84),rect('W0',64,46,66,81),line('W2',64,48,64,72),
   poly('O',[66,44],[82,35],[82,39],[66,48]),line('W1',67,45,81,37),
   rect('O',15,44,64,48),rect('W1',16,45,63,46),line('W3',19,45,35,45),
   poly('O',[17,43],[39,19],[42,19],[64,43],[62,45],[40,22],[19,45]),
   line('W2',19,43,39,22),line('W0',41,22,61,43),
   rect('O',38,25,42,42),rect('W1',39,27,41,41),line('W3',39,27,39,37),
   rect('O',29,40,51,43),line('W2',30,41,50,41),
  ]),
  layer('Warm shingled roof',[
   poly('O',[8,43],[38,13],[62,4],[88,35],[86,40],[67,49],[62,45],[40,20],[15,49]),
   poly('R0',[39,15],[62,6],[86,35],[67,46]),poly('R1',[41,16],[61,7],[84,35],[66,44]),
   ...roofTiles({start:[41,16],back:[61,8],frontEnd:[65,43],backEnd:[83,35],rows:5,cols:4}),
   // broad front-left fascia and matching left plane
   poly('R1',[10,43],[38,14],[40,16],[14,46]),line('R3',12,42,38,16),
   line('R2',16,41,28,29),line('R3',30,27,35,22),
   poly('R0',[39,13],[61,4],[65,7],[43,17]),line('R2',40,13,61,5),line('R3',43,12,55,7),
   poly('R0',[63,43],[84,34],[86,37],[67,47]),line('R2',67,44,84,36),
   poly('W0',[10,44],[14,46],[40,20],[40,17]),line('W3',13,44,39,18),
   poly('W0',[40,17],[43,19],[67,45],[65,47]),line('W2',43,20,65,43),
   line('O',13,48,17,45),line('O',66,48,84,40),
  ]),
  layer('Door and glazing',[
   // stepped arch door and deep jamb
   poly('O',[33,83],[33,61],[35,56],[39,53],[46,53],[50,56],[52,61],[52,83]),
   poly('W0',[35,82],[35,61],[37,57],[40,55],[45,55],[48,57],[50,61],[50,82]),
   poly('W1',[38,81],[38,61],[40,58],[45,58],[47,61],[47,81]),
   line('W2',38,61,38,80),line('W0',42,58,42,80),line('W0',45,59,45,80),line('W2',44,60,44,75),
   line('W3',35,61,35,73),line('W3',37,57,40,55),line('O',49,62,49,82),
   rect('Y0',45,70,47,72),dot('Y2',45,70),rect('K1',31,82,53,85),line('K4',32,82,52,82),line('K0',33,85,51,85),
   // front window: lintel, inset teal, double panes, sill
   rect('O',20,51,31,65),rect('W0',21,52,30,64),rect('T0',22,53,29,62),
   rect('T1',23,54,25,60),rect('T2',23,54,24,57),dot('T3',23,54),
   rect('T1',27,54,28,60),line('T2',27,54,27,57),line('O',26,53,26,62),
   line('W2',21,52,30,52),line('W3',21,53,21,59),rect('K1',19,64,32,66),line('K4',19,64,31,64),
   // small gable loft
   rect('O',36,32,44,38),rect('T0',37,33,43,37),line('T2',37,33,39,33),line('W0',40,33,40,37),
   // projected side window
   poly('O',[70,49],[79,45],[79,58],[70,63]),poly('W0',[71,50],[78,47],[78,57],[71,61]),
   poly('T0',[72,50],[77,48],[77,56],[72,59]),line('T2',72,51,75,49),line('O',74,50,74,58),
   line('W2',71,50,78,47),line('K3',70,62,79,58),
  ]),
  layer('Chimney and workshop details',[
   poly('O',[65,9],[73,6],[78,9],[78,24],[72,28],[65,24]),
   poly('K3',[66,10],[72,12],[72,25],[66,23]),poly('K1',[73,12],[77,10],[77,23],[73,26]),
   line('K4',66,11,66,21),line('K2',66,17,72,19),line('K2',67,21,72,23),line('K0',73,18,77,16),
   poly('O',[64,8],[73,4],[79,7],[79,10],[73,14],[64,11]),poly('K3',[65,8],[73,5],[78,7],[73,11]),
   line('K4',65,8,73,5),line('K1',65,10,73,13),line('K0',73,13,79,9),
   // hanging shop sign under right eave, distinctive silhouette
   rect('O',55,48,58,53),line('W3',56,49,56,52),
   poly('O',[53,53],[60,53],[62,56],[62,61],[53,61]),rect('W1',54,54,60,60),
   line('W3',55,54,59,54),line('Y2',56,57,59,57),dot('Y1',57,58),dot('Y1',58,56),
   // planter at left door, layered foliage restrained
   poly('O',[18,77],[29,77],[28,84],[20,85]),poly('W1',[19,78],[28,78],[27,83],[21,83]),line('W3',20,78,27,78),
   poly('G0',[20,77],[17,73],[18,69],[21,71],[23,67],[26,70],[29,68],[30,73],[27,77]),
   poly('G2',[18,73],[19,70],[22,73],[23,69],[25,71],[27,70],[28,73],[25,76],[21,76]),
   line('G3',19,71,21,73),line('G4',23,69,24,70),line('G3',27,71,26,74),
   // narrow threshold moss at right corner
   line('G1',58,82,62,82),dot('G2',59,81),dot('G2',61,80),dot('G3',60,81),
  ])
 ]
}
export const well={
 name:'Brookside draw well',key:'well',width:52,height:56,pivot:[26,50],collision:{x:9,y:32,width:34,height:17},
 layers:[
  layer('Ground shadow',[poly('S',[9,43],[36,40],[46,44],[48,49],[43,52],[16,53],[7,50],[6,47])]),
  layer('Curved stone foundation',[
   ellipse('O',7,31,44,51),rect('O',7,31,44,44),ellipse('K0',8,33,43,49),
   rect('K2',8,31,42,42),ellipse('K2',8,34,42,48),
   // front-lit curved courses, shaded right edge
   poly('K1',[35,32],[42,32],[42,45],[37,48],[31,49],[35,44]),
   poly('K3',[10,35],[16,35],[17,43],[28,46],[32,46],[29,48],[17,47],[11,44]),
   poly('K0',[8,38],[13,42],[23,44],[35,44],[42,40],[42,42],[35,46],[22,46],[12,43]),
   line('K0',17,35,17,42),line('K0',28,38,28,44),line('K0',37,35,37,42),
   line('K0',13,44,13,46),line('K0',22,46,22,49),line('K0',33,46,33,48),
   line('K4',11,39,14,41),line('K4',18,43,22,44),line('K3',29,45,32,45),
   line('K4',15,45,18,46),line('K3',25,47,29,47),
   dot('K1',18,39),dot('K1',26,42),dot('K0',38,44),
  ]),
  layer('Recessed circular rim and water',[
   ellipse('O',7,24,44,40),ellipse('K2',8,25,43,39),ellipse('K4',9,25,41,37),
   ellipse('K1',12,27,40,38),ellipse('O',13,28,39,37),ellipse('T0',14,29,38,36),
   ellipse('T1',16,31,35,35),line('T2',18,31,24,31),line('T2',19,34,24,34),
   dot('T3',19,31),dot('T2',23,35),line('K1',36,30,39,33),
   // rim joints around stone ellipse and light on upper-left
   line('K1',12,27,15,29),line('K2',18,25,19,28),line('K2',27,25,27,28),
   line('K1',35,26,34,29),line('K1',40,28,37,31),line('K1',40,35,37,34),
   line('K1',35,37,34,35),line('K1',26,38,26,36),line('K1',16,36,18,34),line('K1',10,32,14,32),
   line('K4',10,29,12,27),line('K4',16,26,18,25),line('K4',21,37,24,37),
  ]),
  layer('Timber posts and crank',[
   poly('O',[8,15],[13,15],[13,36],[10,38],[8,36]),rect('W0',9,17,12,35),
   line('W2',9,17,9,33),line('W3',10,17,10,25),line('W1',11,27,11,34),
   poly('O',[38,13],[43,13],[43,33],[40,36],[38,34]),rect('W0',39,15,42,32),line('W1',39,15,39,32),line('W3',40,16,40,22),
   poly('O',[11,23],[39,22],[41,25],[11,27]),poly('W0',[12,24],[39,23],[39,25],[12,26]),line('W2',13,24,34,23),
   rect('O',29,22,34,26),rect('W1',30,23,33,25),line('W3',30,23,33,23),
   poly('O',[42,23],[47,24],[47,28],[44,28],[44,26],[42,26]),line('K3',43,24,46,25),dot('W3',46,27),
  ]),
  layer('Shingled canopy',[
   poly('O',[3,17],[21,4],[33,1],[49,16],[47,21],[37,25],[22,11],[8,24]),
   poly('R1',[4,17],[21,5],[22,8],[7,21]),line('R3',5,17,20,6),
   poly('R0',[22,6],[33,3],[47,16],[37,23]),
   ...roofTiles({start:[23,7],back:[33,4],frontEnd:[36,21],backEnd:[46,16],rows:4,cols:2}),
   poly('R0',[21,4],[33,1],[35,3],[23,7]),line('R3',23,4,32,2),
   poly('W0',[4,18],[7,21],[22,9],[22,7]),line('W3',7,19,21,8),
   poly('W0',[22,7],[24,8],[38,22],[36,24]),line('W2',24,10,36,22),line('R2',38,22,47,17),
   line('O',10,21,21,10),line('O',21,10,34,22),line('W1',12,21,21,13),line('W0',22,13,32,22),
   line('W2',13,21,21,14),line('W0',12,23,33,23),line('W2',14,22,30,22),
  ]),
  layer('Rope and bucket',[
   line('O',31,26,31,32),line('Y0',32,26,32,32),
   poly('O',[27,32],[36,32],[37,34],[35,40],[29,40],[26,34]),
   poly('W1',[27,34],[36,34],[34,39],[30,39]),line('W3',28,35,28,36),line('W2',30,35,30,38),
   line('W0',33,35,33,39),rect('O',27,32,36,33),line('K3',28,32,35,32),line('K1',28,37,35,37),
   line('O',29,31,31,29),line('O',31,29,34,31),dot('K3',30,30),
  ]),
  layer('Moss and wear',[
   poly('G0',[8,43],[11,41],[14,43],[15,46],[13,48],[10,47]),
   line('G2',9,43,12,44),dot('G3',10,42),dot('G3',12,44),dot('G2',13,46),
   poly('G1',[33,47],[36,45],[39,46],[37,48],[34,49]),line('G2',35,47,38,46),dot('G3',35,46),
   dot('K4',19,45),dot('K3',30,47),
  ])
 ]
}
