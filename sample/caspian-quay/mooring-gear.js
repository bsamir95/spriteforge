// Independent hand-drawn props that use the same semantic palette as the counter.
// The rack and basket are alternative silhouettes, not seed or palette variants.
const group=(id,name,paths)=>({name,paths:paths.map(([key,role,d])=>({id:id+'-'+key,role,d}))})
const make=(name,layers)=>({name,style:'cartoon',width:34,height:27,layers})
const floats=[8,16,24].map((x,i)=>{
  const y=[11,13,12][i]
  return [
    [i+'cord','detail',`M${x+2} 7 H${x+3} V${y+2} H${x+2} Z`],
    [i+'rim','foliageShade',`M${x+1} ${y} H${x+4} L${x+6} ${y+2} L${x+5} ${y+8} H${x+1} L${x-1} ${y+6} L${x-1} ${y+2} Z`],
    [i+'face',i===1?'foliage':'base',`M${x+1} ${y+1} H${x+4} L${x+5} ${y+3} L${x+4} ${y+7} H${x+1} L${x} ${y+5} V${y+2} Z`],
    [i+'band',i===1?'foliageLight':'stoneLight',`M${x} ${y+3} H${x+5} V${y+5} H${x} Z`],
  ]
}).flat()
export const buoyRack=make('Fishers’ Buoy Rack',[
  group('foot','Ground contact',[
    ['shade','stone','M3 22 L26 20 L33 23 V25 H11 L2 24 Z'],
  ]),
  group('frame','Wood rack',[
    ['posts','foliageShade','M4 5 L27 3 L30 5 V24 H26 V9 L8 11 V24 H4 Z'],
    ['beam','detail','M5 5 L27 4 L29 5 L7 8 Z'],
    ['rims','stoneShade','M5 9 H6 V23 H5 Z M28 8 H29 V22 H28 Z'],
  ]),
  group('buoys','Floats and lashings',floats),
])
export const tackleBasket=make('Open Tackle Basket',[
  group('base','Basket and shadow',[
    ['shade','stone','M3 20 L23 17 L33 22 L29 26 L9 25 L1 23 Z'],
    ['lip','ink','M2 10 L7 7 L24 6 L32 10 L29 23 L26 25 H9 L4 21 Z'],
    ['wall','detail','M5 14 L15 17 L29 13 L27 22 L24 24 L9 23 L6 20 Z'],
    ['weave','base','M6 16 L15 19 L28 16 V17 L15 20 L6 18 Z M7 20 L15 22 L27 19 V20 L15 23 L8 21 Z'],
    ['rim','base','M4 10 L12 7 H24 L31 10 L25 15 L15 16 L5 13 Z'],
    ['inside','ink','M7 10 L13 8 H24 L28 10 L24 13 L14 15 L8 12 Z'],
  ]),
  group('gear','Coiled net and floats',[
    ['net','foliage','M9 11 L13 9 H18 L21 11 L19 14 H13 Z'],
    ['mesh','foliageLight','M11 10 H17 V11 H11 Z M14 12 H19 V13 H14 Z'],
    ['float','stoneLight','M20 10 L23 8 L26 9 V11 L24 13 H21 Z'],
    ['float-band','base','M22 10 L24 9 L25 10 L23 12 H22 Z'],
  ]),
])
