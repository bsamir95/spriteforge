// Original native 1× artwork. Deliberate planes, not extracted references,
// random textures or an asset generator. All paint operations use existing
// SpriteForge strokes; authored grayscale guides are data, not artwork.
const C={
 ink:'#342a32',edge:'#503c42',
 wood0:'#694936',wood1:'#896047',wood2:'#b47b52',wood3:'#d9a36a',wood4:'#eac58a',
 stone0:'#51505b',stone1:'#6b6870',stone2:'#8a8580',stone3:'#ada49a',stone4:'#d1c5b0',
 green0:'#28483d',green1:'#3e6548',green2:'#58804d',green3:'#79a15a',green4:'#a9bc72',
 red0:'#633e49',red1:'#94534d',red2:'#bd7459',red3:'#de9b70',
 blue0:'#31535a',blue1:'#47777c',blue2:'#70a2a0',blue3:'#a4c7b8',
 iron0:'#342a32',iron1:'#51505b',iron2:'#8a8580',iron3:'#d1c5b0',
 ochre0:'#b18b52',ochre1:'#e0b969',ochre2:'#f1d79a',
}
export const palette=[...new Set(Object.values(C))]
export const ramps={
 stone:[C.stone0,C.stone1,C.stone2,C.stone3],
 wood:[C.wood0,C.wood1,C.wood2,C.wood3],
 glass:[C.blue0,C.blue1,C.blue2,C.blue3],
 water:[C.blue0,C.blue1,C.blue2,C.blue3],
 metal:[C.iron0,C.iron1,C.iron2,C.iron3],
 soil:[C.wood0,C.wood1,C.wood2,C.wood3],
 grass:[C.green0,C.green1,C.green2,C.green3],
 leaves:[C.green0,C.green1,C.green2,C.green3],
}
const P=(c,points)=>({kind:'polygon',filled:true,color:C[c],points})
const L=(c,points,size=1)=>({kind:'pencil',color:C[c],size,points})
const R=(c,x0,y0,x1,y1)=>P(c,[[x0,y0],[x1,y0],[x1,y1],[x0,y1]])
const layer=(key,name,strokes,opacity=1)=>({key,name,strokes,opacity})
export const recipes=[
 {
  slug:'stone-water-trough',name:'Willow · carved livestock drinking trough',width:62,height:42,
  anchor:[31,32],collision:{x:10,y:24,width:42,height:8},
  layers:[
   layer('cast','Cast shadow · short southeast ground projection',[
    P('green0',[[8,27],[43,27],[49,26],[54,28],[59,32],[60,35],[56,37],[21,38],[9,35],[5,32]]),
   ],.27),
   layer('contact','Footprint contact · under stone feet',[
    P('green0',[[9,28],[13,26],[49,26],[53,29],[51,32],[44,34],[12,34],[8,32]]),
   ],.44),
   layer('body','Stone body · front face, plinth and side wall',[
    // Broad lower stone body. Upper-left light, dark receding east face.
    P('ink',[[7,14],[15,7],[51,7],[55,13],[55,23],[47,30],[44,33],[12,33],[7,29]]),
    P('stone0',[[45,15],[54,11],[54,22],[46,29],[43,30],[43,19]]),
    P('stone1',[[8,15],[44,15],[44,29],[41,31],[12,31],[8,28]]),
    P('stone2',[[10,16],[43,16],[43,27],[40,29],[12,29],[10,27]]),
    P('stone3',[[10,16],[43,16],[42,18],[11,18]]),
    P('stone1',[[10,27],[43,27],[40,30],[12,30]]),
    P('stone0',[[9,30],[13,30],[13,32],[11,32]]),P('stone0',[[39,29],[45,28],[45,31],[42,32],[39,32]]),
    L('stone3',[[10,19],[10,24],[12,27]]),
    L('stone2',[[47,17],[53,12]]),L('stone1',[[47,21],[53,17]]),
    // Monolithic worn stone: a short crack, not a modular vertical joint.
    L('stone1',[[27,18],[27,20],[26,21],[26,22]]),
    L('stone3',[[28,18],[28,19]]),
    L('stone0',[[47,23],[50,21],[50,19]]),
    L('stone3',[[13,23],[14,23],[14,22],[17,22]]),
    L('stone3',[[35,18],[38,18],[39,19]]),
    L('stone0',[[16,28],[20,28]]),L('stone2',[[13,30],[18,30]]),
   ]),
   layer('rim','Cut stone crown · top bevel and inner basin walls',[
    // Outer rim top, hollow inset and lower lip, aligned to body.
    P('ink',[[6,14],[14,5],[51,5],[56,12],[47,18],[6,18]]),
    P('stone2',[[7,14],[15,6],[50,6],[54,12],[46,16],[7,16]]),
    P('stone3',[[8,13],[16,6],[49,6],[50,7],[17,7],[11,14]]),
    P('stone0',[[12,13],[19,8],[48,8],[50,11],[43,14]]),
    P('stone1',[[14,12],[20,8],[47,8],[44,10],[17,11]]),
    L('stone4',[[9,13],[14,8],[17,7],[24,7]]),
    L('stone3',[[32,7],[43,7],[47,8]]),
    L('stone3',[[9,15],[20,15],[21,14],[42,14],[44,15]]),
    L('stone1',[[9,16],[20,16],[21,17],[45,17],[49,15],[54,12]]),
    L('stone0',[[6,17],[12,17],[16,18],[44,18],[47,17]]),
   ]),
   layer('water','Recessed water plane · muted depth and reflected light',[
    P('blue0',[[14,12],[20,10],[46,9],[48,11],[43,14],[15,14]]),
    P('blue1',[[16,12],[22,10],[45,10],[46,11],[42,13],[17,13]]),
    // Reflection clusters, not uniform stripes along every pixel.
    L('blue2',[[19,11],[25,11]]),L('blue1',[[35,12],[42,12]]),
    L('blue2',[[28,12],[31,12]]),L('blue3',[[21,11],[22,11]]),
   ]),
   layer('wear','Sparse moss and worn chips · localized on stone foot',[
    P('green0',[[9,28],[13,28],[14,29],[18,29],[18,31],[11,31]]),
    P('green1',[[10,28],[13,28],[13,29],[16,29],[16,30],[11,30]]),
    L('green2',[[10,28],[11,28]]),L('green1',[[44,28],[45,28],[46,27]]),
    L('stone3',[[41,17],[44,17]]),L('stone2',[[47,25],[49,23]]),
   ])
  ],
  relief:{
   layer:'body',material:'stone',baseColors:[C.stone2,C.stone3],
   // Artist-authored irregular upper and lower bevel surfaces. The
   // center face remains flat; neither plane is a rectangular color patch.
   planes:[
    {name:'Worn upper lip bevel',polygon:[[10,17],[20,17],[24,18],[34,18],[40,17],[43,18],[42,21],[36,22],[18,21],[12,22],[10,21]],origin:[10,17],base:48,dx:1,dy:24},
    {name:'Rounded lower return bevel',polygon:[[11,23],[17,24],[24,25],[31,24],[38,25],[42,23],[43,26],[40,29],[13,29],[10,26]],origin:[10,23],base:204,dx:-1,dy:-24},
   ],
   protect:{name:'Preserve carved stone chip',x:15,y:19,width:2,height:1},
  },
  masks:[
   {name:'Stone masonry and crown',keys:['body','rim'],colors:[C.stone0,C.stone1,C.stone2,C.stone3,C.stone4]},
   {name:'Basin water',keys:['water'],colors:ramps.water},
   {name:'Localized moss',keys:['wear'],colors:ramps.leaves},
  ]
 },
 {
  slug:'seedling-coldframe',name:'Willow · glazed seedling cold-frame',width:64,height:50,
  anchor:[31,40],collision:{x:9,y:32,width:44,height:8},
  layers:[
   layer('cast','Cast shadow · pitched lid southeast ground projection',[
    P('green0',[[8,34],[44,32],[53,33],[61,39],[62,43],[58,45],[18,46],[8,43],[5,40]]),
   ],.27),
   layer('contact','Footprint contact · timber base and feet',[
    P('green0',[[10,35],[46,33],[54,35],[53,39],[47,42],[13,42],[8,39]]),
   ],.45),
   layer('wood','Timber box · warm front, end grain and recessed east wall',[
    // The front is lower than the hinged rear of the glazed sloping lid.
    P('ink',[[7,19],[15,9],[54,9],[57,14],[57,32],[49,40],[12,42],[7,37]]),
    P('wood0',[[47,22],[56,16],[56,31],[48,38],[45,37]]),
    P('wood1',[[9,23],[47,23],[47,36],[44,39],[12,39],[9,36]]),
    P('wood2',[[11,24],[45,24],[45,35],[42,37],[12,37],[11,35]]),
    P('wood1',[[12,31],[45,31],[44,34],[12,34]]),
    L('wood3',[[12,25],[23,25],[24,24],[35,24],[40,25],[44,25]]),
    L('wood0',[[12,31],[26,31],[27,30],[43,30],[45,31]]),
    // Recessed east-side end grain and readable lower plinth.
    P('wood1',[[49,24],[55,18],[55,25],[50,29],[48,29]]),
    L('wood2',[[50,25],[54,21]]),L('wood1',[[50,32],[55,28]]),
    L('wood0',[[48,34],[54,29]]),
    P('wood0',[[10,37],[45,37],[45,39],[42,40],[13,41],[10,39]]),
    R('edge',11,38,15,41),R('edge',41,37,45,40),
    // Distinct planks with just two purposeful grain accents.
    L('wood1',[[14,27],[20,27],[22,28],[25,28]]),
    L('wood1',[[34,35],[38,35],[39,34],[42,34]]),
    L('wood0',[[31,27],[32,27],[32,28]]),
    L('wood3',[[14,33],[17,33]]),
   ]),
   layer('lid','Hinged glazing · wooden perimeter and receding frame',[
    P('ink',[[4,19],[15,7],[54,7],[59,13],[49,26],[7,26]]),
    P('wood1',[[6,19],[16,8],[53,8],[57,13],[48,24],[7,24]]),
    P('wood3',[[7,18],[17,8],[51,8],[52,9],[18,10],[10,19]]),
    P('wood2',[[8,21],[48,21],[55,12],[56,14],[48,24],[8,24]]),
    L('wood0',[[8,24],[47,24],[56,14]]),
   ]),
   layer('glass','Glass planes · tinted panes, soil and seedling silhouettes',[
    // Tilted glazing: reflected sky and muted interior hints are authored
    // as opaque native pixels. No simulated transmission or blur.
    P('blue0',[[10,19],[18,11],[32,11],[27,21],[10,21]]),
    P('blue1',[[12,18],[19,12],[31,12],[26,20],[12,20]]),
    P('blue0',[[30,21],[35,11],[51,10],[54,13],[47,21]]),
    P('blue1',[[32,20],[36,12],[50,11],[52,13],[46,20]]),
    // Several deliberate tiny seedlings on a shadowed soil bed,
    // different heights and leaf positions; not solid green mounds.
    L('green0',[[14,20],[23,20],[25,19]]),
    L('green1',[[18,20],[18,16],[16,15],[16,16],[18,17],[20,15],[20,16]]),
    L('green2',[[17,15],[18,16],[20,15]]),
    L('green1',[[23,20],[23,17],[21,17],[23,18],[24,16]]),
    L('green2',[[24,16],[25,16]]),
    L('green0',[[34,20],[44,20],[46,19]]),
    L('green1',[[39,20],[39,15],[37,15],[39,17],[41,14],[42,14]]),
    L('green2',[[38,15],[41,14]]),
    L('green1',[[44,20],[44,17],[42,17],[44,18],[46,16]]),
    L('green2',[[45,17],[46,16]]),
    // Distinct blue-green reflections; short staggered highlights.
    L('blue2',[[18,12],[26,12],[27,13]]),
    L('blue3',[[19,12],[22,12]]),L('blue2',[[24,14],[23,15],[21,17]]),
    L('blue2',[[37,12],[45,12],[46,13]]),L('blue3',[[38,12],[42,12]]),
    L('blue2',[[46,14],[44,16],[43,16]]),
   ]),
   layer('frame','Mullion and iron fittings · separate editable joinery',[
    P('wood0',[[31,10],[35,10],[29,22],[26,22]]),
    L('wood3',[[32,10],[31,12],[28,18],[27,20]]),
    L('wood2',[[11,22],[25,22],[26,23],[48,23]]),
    // Rear hinge ends and small front lift handle.
    R('iron0',18,8,23,9),L('iron2',[[19,8],[21,8]]),
    R('iron0',44,8,49,9),L('iron2',[[45,8],[47,8]]),
    P('iron0',[[26,24],[34,24],[34,27],[31,28],[27,28],[26,27]]),
    P('iron1',[[27,25],[33,25],[33,26],[27,26]]),
    L('iron2',[[28,25],[31,25]]),
    L('edge',[[10,34],[10,36]]),L('edge',[[46,34],[46,36]]),
   ])
  ],
  relief:{
   layer:'wood',material:'wood',baseColors:[C.wood1,C.wood2],
   // Two authored bevels on distinct planks. Keep joints and glass outside
   // this plane, and protect the tool-marked board accent.
   planes:[
    {name:'Upper plank bevel',polygon:[[12,25],[43,25],[43,30],[12,30]],origin:[12,25],base:40,dx:0,dy:24},
    {name:'Lower plank turning away',polygon:[[12,32],[43,32],[43,36],[12,36]],origin:[12,32],base:190,dx:0,dy:-24},
   ],
   protect:{name:'Preserve timber grain accent',x:15,y:27,width:2,height:1},
  },
  masks:[
   {name:'Timber shell and framing',keys:['wood','lid','frame'],colors:[C.wood0,C.wood1,C.wood2,C.wood3,C.wood4]},
   {name:'Glazing reflections',keys:['glass'],colors:ramps.glass},
   {name:'Iron hinges and handle',keys:['frame'],colors:ramps.metal},
   {name:'Seedling silhouettes',keys:['glass'],colors:ramps.leaves},
  ]
 }
]
