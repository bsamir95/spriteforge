// Original hand-authored geometry using only SpriteForge draw.stroke primitives.
// Native 112x104, shared pilot7 palette, no imported bitmap or external raster.
export const palette = {
 O:'#382A32', S:'#5C3E3D', W0:'#845748', W1:'#A87558', W2:'#D09B6B', W3:'#ECD0A0', W4:'#F9E5BD',
 C0:'#864940', C1:'#AE6250', C2:'#D38966', C3:'#E6AA78',
 K0:'#6B5B52', K1:'#9B826A', K2:'#C3A17B', K3:'#E0C293',
 T0:'#28494B', T1:'#3D6664', T2:'#658A79', T3:'#9DB49A',
 G0:'#4E6146', G1:'#747C49', G2:'#A3A05E', G3:'#C4BA7D',
 M0:'#695B68', M1:'#9D8A8A', M2:'#CDB99C'
}
const poly=(color,...points)=>({kind:'polygon',color,points,filled:true})
const rect=(color,x,y,x1,y1)=>({kind:'rectangle',color,points:[[x,y],[x1,y1]],filled:true})
const line=(color,x,y,x1,y1)=>({kind:'line',color,points:[[x,y],[x1,y1]]})
const dot=(color,x,y)=>line(color,x,y,x,y)
const layer=(name,strokes)=>({name,strokes})
// A front-facing arch with a taller stone opening and a recessed teal door.
const arch = (color,x,y,w,h)=>poly(color,[x,y+h],[x,y+7],[x+2,y+3],[x+5,y+1],[x+w-5,y+1],[x+w-2,y+3],[x+w,y+7],[x+w,y+h])
const pier=(x,y,o=0)=>[
 rect('W1',x,y,x+5,y+27),rect('W3',x,y,x+2,y+25),line('W4',x,y+1,x,y+22),
 rect('K2',x-1,y+25,x+6,y+28),line('W3',x-1,y+25,x+5,y+25),
 rect('K2',x-1,y-1,x+6,y+2),line('W4',x-1,y-1,x+5,y-1)
]
const window=(x,y)=>[
 arch('W1',x-2,y-3,15,20),arch('W3',x-1,y-4,13,18),arch('S',x+1,y-1,9,15),
 arch('T0',x+2,y+1,7,13),poly('T1',[x+3,y+5],[x+5,y+2],[x+8,y+2],[x+8,y+12],[x+3,y+12]),
 line('T2',x+3,y+6,x+3,y+11),line('W0',x+6,y+2,x+6,y+13),
 line('W1',x+2,y+9,x+8,y+9),rect('K1',x-2,y+14,x+12,y+17),line('W4',x-1,y+14,x+12,y+14)
]
export const lodge = {
 key:'adobe-lodge',name:'Saffron Gate caravan lodge',width:112,height:104,pivot:[51,90],
 collision:{x:15,y:72,width:74,height:18},
 layers:[
  layer('Contact shadow',[
   poly('S',[12,81],[29,74],[94,70],[105,76],[108,83],[106,90],[95,93],[77,97],[26,97],[11,94],[6,90],[9,85])
  ]),
  layer('Sandstone plinth and earthen volume',[
   // Primary silhouette and projecting sandstone base.
   poly('S',[12,31],[28,16],[99,16],[100,73],[97,79],[86,91],[12,91],[10,86],[10,38]),
   poly('W1',[85,35],[98,22],[98,73],[84,87]),
   poly('W2',[85,35],[92,29],[92,77],[84,87]),
   poly('W2',[13,35],[84,35],[84,88],[12,88]),
   poly('W3',[14,38],[54,38],[57,48],[67,48],[70,55],[70,77],[14,78]),
   poly('W3',[70,40],[83,39],[83,63],[76,67],[70,55]),
   // mottled grouping: patches stay connected and restrained.
   poly('K3',[14,64],[17,64],[17,70],[23,72],[23,76],[14,76]),
   poly('K3',[59,74],[67,74],[67,78],[76,79],[76,83],[59,83]),
   poly('C3',[85,60],[89,58],[89,70],[85,75]),
   poly('W1',[94,54],[98,50],[98,71],[93,76],[93,65]),
   poly('K2',[12,79],[84,79],[84,89],[12,89]),
   poly('K1',[84,79],[98,66],[98,74],[85,89]),
   line('W3',12,79,83,79),line('K0',85,88,98,75),line('W1',13,89,84,89),
   // discontinuous masonry on base: closer joints, worn highlights not grid fill
   line('K1',13,84,38,84),line('K1',62,84,83,84),line('K1',24,80,24,84),line('K1',35,85,35,88),
   line('K1',72,80,72,84),line('K1',78,85,78,88),line('W3',14,85,22,85),line('W3',63,80,70,80),
   line('K0',86,84,98,72),line('K0',92,73,92,77),line('K2',86,82,92,76),
   // small exposed adobe textural clusters at edges
   line('W2',15,43,20,43),line('K3',16,44,18,44),line('W2',32,69,34,69),dot('K3',33,70),
   line('W2',64,43,68,43),line('W2',64,44,65,44),line('W3',79,69,81,69),
   poly('W1',[95,39],[98,36],[98,39],[95,42]),
   line('W2',90,66,93,63),line('W2',91,67,93,65),
   // few worn mortar seams, clustered at structural corners and beneath arch.
   line('K3',14,70,18,70),line('K3',14,71,17,71),line('W2',18,70,20,70),
   line('K3',30,44,34,44),line('K3',32,45,34,45),
   line('W2',67,70,72,70),line('K3',69,71,73,71),line('W2',77,74,82,74),
   line('W2',80,73,80,74),line('W3',77,75,81,75),line('K2',66,77,70,77),
   line('W2',86,44,90,40),line('W0',95,66,98,63),line('K3',87,69,89,67),
   // exposed clay chips at left of central pilaster
   poly('C3',[34,73],[36,72],[36,75],[34,76]),dot('W3',34,73),
   poly('C3',[78,44],[81,44],[81,45],[79,46]),line('W3',78,44,80,44),

   // broad left-lit rim and right corner separation.
   line('W4',13,39,13,66),line('W3',13,68,13,78),line('W0',84,39,84,78),
  ]),
  layer('Terrace roof and raised parapets',[
   // upper roof slab slope follows same 3/4 projection as the side.
   poly('S',[10,31],[27,11],[100,11],[102,25],[87,41],[10,41]),
   poly('K1',[13,32],[30,15],[97,15],[99,24],[85,36],[13,36]),
   poly('K2',[19,30],[32,17],[94,17],[83,30]),poly('K3',[21,30],[32,18],[55,18],[44,30]),
   // terrace casting shadows from rear and side wall; separate tone blocks
   poly('W1',[33,17],[96,17],[91,22],[58,22],[51,23],[29,23]),
   poly('K0',[87,23],[94,17],[96,19],[96,24],[83,35],[76,35]),
   line('W3',32,24,48,24),line('K1',52,28,63,28),line('K3',20,33,36,33),
   // rear side parapet, visible exterior and rim
   poly('W0',[27,12],[31,8],[98,8],[102,13],[102,24],[97,27],[97,16],[31,16],[16,31],[11,31]),
   poly('W3',[27,12],[31,8],[98,8],[101,11],[31,11],[16,28],[12,28]),
   line('W4',31,8,54,8),line('W4',56,8,72,8),line('W1',32,14,73,14),
   // left parapet diagonal catching sunlight.
   poly('W2',[10,30],[28,11],[31,14],[15,31],[15,36],[10,36]),
   line('W4',12,30,29,12),line('W3',11,33,15,29),
   // visible right parapet and front cap shadow, restrained uneven contour.
   poly('W0',[84,30],[99,14],[102,14],[102,27],[87,42],[84,39]),
   poly('K2',[85,29],[99,14],[101,14],[101,18],[86,34]),
   line('W3',86,29,99,15),line('S',88,40,101,27),
   rect('W1',12,34,83,41),line('W0',12,41,83,41),
   // stepped crenellations on front parapet, no repeated checker pattern
   poly('W3',[11,29],[17,29],[17,26],[24,26],[24,29],[34,29],[34,27],[42,27],[42,29],[56,29],
     [56,26],[63,26],[63,29],[75,29],[75,26],[83,26],[83,30],[87,30],[87,37],[11,37]),
   line('W4',12,29,16,29),line('W4',18,26,23,26),line('W4',25,29,33,29),line('W4',35,27,41,27),
   line('W4',43,29,55,29),line('W4',57,26,62,26),line('W4',65,29,74,29),line('W4',76,26,82,26),
   line('K2',12,36,86,36),line('W0',12,39,83,39),
   // parapet thickness and sparse broken courses, not random speckling.
   line('K3',13,34,33,34),line('K3',48,34,69,34),line('W2',71,35,83,35),
   line('K2',21,33,21,34),line('K3',39,34,45,34),line('K2',61,33,61,34),
   line('W4',13,31,16,31),line('W3',29,31,36,31),line('W3',65,31,73,31),

   // roof drain protrudes just beyond face
   rect('S',72,35,77,40),rect('W1',73,35,76,38),line('W3',73,35,75,35),dot('O',74,40),
  ]),
  layer('Roof stairhouse and raised vent',[
   // asymmetric stairhouse on terrace. Small tower rises from roof.
   poly('S',[65,20],[66,9],[73,3],[88,3],[95,9],[95,22],[88,27],[66,27]),
   poly('W2',[67,10],[86,10],[86,26],[67,26]),poly('W1',[86,10],[94,8],[94,21],[86,26]),
   poly('W3',[67,10],[73,4],[88,4],[94,8],[87,13],[67,13]),
   poly('W4',[68,10],[73,4],[83,4],[78,10]),line('W4',68,10,85,10),
   poly('W0',[66,8],[72,2],[89,2],[96,8],[95,11],[87,16],[66,13]),
   poly('W3',[67,8],[73,3],[88,3],[94,7],[87,12],[67,12]),
   line('W4',68,8,73,3),line('W4',74,3,87,3),line('K2',68,12,85,12),
   poly('K3',[80,5],[85,5],[90,8],[86,10],[78,10]),line('W4',68,8,75,8),
   line('W3',68,13,72,13),line('W1',80,21,85,21),line('W0',91,18,94,15),

   rect('S',72,16,79,24),rect('T0',73,17,78,23),line('T2',74,17,75,17),line('T1',76,18,76,22),
   line('W3',70,14,70,23),line('W1',80,24,85,24),line('W0',89,15,93,12),
   // thin vent behind the roof on left, square top and shaded shaft
   poly('W0',[40,16],[40,10],[44,7],[49,7],[52,10],[52,16],[48,20],[40,20]),
   rect('W2',41,12,47,19),poly('K1',[48,12],[51,10],[51,15],[48,18]),
   poly('W3',[40,10],[44,7],[49,7],[51,10],[47,13],[40,13]),line('W4',41,10,44,7),rect('S',44,8,47,9),
  ]),
  layer('Carved entrance and windows',[
   // large asymmetric main arch and stone surround; front-left light.
   arch('W1',38,48,26,39),arch('W3',39,47,24,39),arch('W4',40,48,20,38),
   arch('W0',42,51,18,35),arch('S',43,52,16,34),arch('T0',46,55,11,30),
   poly('T1',[47,62],[50,57],[54,57],[55,61],[55,84],[47,84]),
   line('T2',47,64,47,81),line('T2',48,61,49,59),line('T0',51,58,51,84),
   line('T0',54,62,54,83),rect('T0',47,73,55,75),line('T2',48,73,51,73),
   dot('W3',53,70),dot('W2',53,71),line('S',59,60,59,85),
   // stone voussoirs and pilaster blocks.
   line('K2',40,57,42,57),line('K2',41,52,43,54),line('K2',45,49,46,52),
   line('K2',52,48,52,51),line('K2',58,50,57,53),line('K2',61,54,59,57),
   line('K2',61,61,63,61),line('K2',39,68,42,68),line('K2',39,77,42,77),
   line('K2',60,70,63,70),line('K2',60,79,63,79),
   rect('K1',37,86,65,90),line('W4',38,86,64,86),line('K0',39,90,64,90),
   // front windows with independently dark teal glazing and stone sills.
   ...window(20,50),...window(69,52),
   // right side recessed slit window projected in native pixels.
   poly('W0',[89,45],[95,39],[95,54],[89,60]),
   poly('W1',[90,46],[94,42],[94,53],[90,57]),poly('T0',[91,46],[93,44],[93,52],[91,55]),
   line('T2',91,46,92,45),line('K2',89,59,94,54),
   // carved blue inlay band high over doorway; warm shield-like motif
   rect('W1',47,43,56,45),line('T0',47,43,56,43),line('T1',48,44,55,44),dot('T3',51,44)
  ]),
  layer('Awning and courtyard stoop',[
   // canopy over left window, wide drape, staggered lower edge.
   poly('S',[15,48],[32,48],[38,55],[37,61],[9,61],[9,55]),
   poly('T1',[15,49],[31,49],[36,55],[10,55]),
   poly('T2',[15,49],[20,49],[15,55],[10,55]),
   poly('W3',[20,49],[24,49],[23,55],[15,55]),
   poly('T2',[24,49],[27,49],[30,55],[23,55]),
   poly('W3',[27,49],[31,49],[36,55],[30,55]),
   poly('T0',[10,56],[15,56],[15,58],[20,58],[20,56],[25,56],[25,58],[31,58],[31,56],[36,56],[36,60],[10,60]),
   line('T3',11,55,14,55),line('W4',16,55,21,55),line('T3',25,55,29,55),line('W4',31,55,35,55),
   line('T1',12,57,14,57),line('W2',17,58,19,58),line('T1',21,57,24,57),
   line('W2',27,58,30,58),line('T1',33,57,35,57),dot('T3',10,56),

   line('W0',12,60,12,78),line('W1',13,61,13,75),line('W0',35,60,35,78),line('W1',36,61,36,75),
   // low, worn wooden resting bench under canopy, contact at foot.
   poly('W0',[16,76],[31,76],[33,79],[32,84],[29,84],[29,81],[20,81],[20,84],[17,84]),
   poly('W2',[16,76],[30,76],[32,78],[18,78]),line('W3',18,76,28,76),line('W1',19,79,31,79),
   // small lamp beside arch, copper mount and hanging glass.
   line('W0',65,60,67,60),line('W0',66,61,66,64),rect('S',64,64,69,70),rect('W2',65,65,68,68),dot('W4',65,65),line('W1',65,70,68,70),
   // side foundation touch and stone doorstep.
   poly('K1',[36,90],[66,90],[67,93],[36,93]),line('W3',37,90,65,90),line('K0',37,93,65,93),
  ])
 ]
}
