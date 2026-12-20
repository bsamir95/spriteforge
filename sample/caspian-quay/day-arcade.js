// Hand-authored vector geometry for a working market counter, not a raster trace.
// Paths are grouped so the posts, fish, valance and shade can be edited independently.
const layer=(id,name,paths)=>({name,paths:paths.map(([key,role,d])=>({id:id+'-'+key,role,d}))})
export const dayArcade={
  name:'Sea-glass Market Counter',width:82,height:56,style:'cartoon',
  layers:[
    layer('shade','Shade on limestone',[['ground','stone','M5 43 L41 33 L80 44 L72 52 L20 52 Z']]),
    layer('frame','Timber frame',[8,70].flatMap(x=>[
      [x+'post','ink',`M${x} 10 H${x+4} V47 H${x+6} V51 H${x-2} V47 H${x} Z`],
      [x+'rim','detail',`M${x} 15 H${x+1} V45 H${x} Z`],
    ])),
    layer('canvas','Sea-glass sailcloth',[
      ['edge','foliageShade','M3 9 L12 3 H74 L80 9 L75 21 H3 Z'],
      ['fabric','foliage','M5 10 L13 4 H72 L77 10 L74 16 H5 Z'],
      ['hem','glass','M4 17 H75 V20 H4 Z'],
      ...[17,32,47,62].flatMap(x=>[
        [x+'stripe','foliageLight',`M${x+2} 5 H${x+8} L${x+5} 16 H${x-1} Z`],
        [x+'hem','foliage',`M${x-1} 17 H${x+5} V21 L${x+1} 24 L${x-2} 20 Z`],
      ]),
    ]),
    layer('counter','Counter and fish',[
      ['base','ink','M16 35 L28 31 H65 L69 37 L64 45 H16 Z'],
      ['top','base','M17 35 L29 32 H64 L67 36 L62 39 H17 Z'],
      ['lip','detail','M18 41 H64 V42 H18 Z'],
      ...[[23,37],[32,36],[43,36],[55,35]].flatMap(([x,y])=>[
        [x+'fish','accent',`M${x} ${y} L${x+4} ${y-2} L${x+8} ${y} L${x+4} ${y+1} Z`],
        [x+'eye','foliageShade',`M${x+6} ${y-1} H${x+7} V${y} H${x+6} Z`],
      ]),
    ]),
  ],
}
export const dayArcadeRecipe={
  schema:'spriteforge.linked-style-recipe.v1',name:'Caspian · Sea Glass',
  style:'cartoon',
  colors:{
    stone:'#9c835e',ink:'#604945',detail:'#a9764e',base:'#bb8e59',
    foliageShade:'#2d514d',foliage:'#4c8e84',foliageLight:'#8bb7a0',
    glass:'#3c7369',accent:'#91b6a1',
  },
  finish:{outline:0,shadow:0,texture:0},
}
