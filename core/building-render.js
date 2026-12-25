import {bitmap, color, check} from './raster.js'
import {BUILDING_ROOF_COVERS,BUILDING_WINDOW_STYLES,BUILDING_DOOR_STYLES,BUILDING_ORNAMENTS,BUILDING_GABLE_DETAILS,ROOF_COVER_PALETTES,roofAlongX,roofAlongY,roofProfileDistance,openingMask,doorClearanceGeometry} from './building-architecture.js'

// Native orthographic sprite rasterizer: x screen = east - south/4,
// y screen = south/2 - elevation. All surfaces use the same depth buffer.
// No source bitmap, stretching, AA, or independent room sprite stamps.
export const BUILDING_PALETTE = Object.freeze({
  outline:'#51483e', woodD:'#725740', wood:'#947252', woodL:'#b18a63', woodH:'#c5a57e',
  plasterD:'#af9677', plaster:'#cfb99a', plasterL:'#e0cba8', plasterSide:'#a58b70',
  stoneD:'#727368', stone:'#918c7b', stoneL:'#aaa18c',
  roofD:'#79534b', roof:'#9d6957', roofL:'#b27d65', roofShade:'#8c5d51', roofMid:'#a87561',
  glassD:'#455d5e', glass:'#6a8780', glassL:'#a6b8a5', shade:'#53664c', brass:'#c9a875'
})
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n))
const KEY=(x,y)=>x+','+y
const DIR={n:[0,-1],e:[1,0],s:[0,1],w:[-1,0]}
const SIDES=['n','e','s','w']
const names=['Contact shadow','Exterior walls','Continuous roof surfaces','Openings and architecture','Porch and terrace']
function hash(x,y,seed){let n=(Math.imul(x|0,374761393)^Math.imul(y|0,668265263)^Math.imul(seed|0,1274126177))|0;n=Math.imul(n^(n>>>13),1274126177);return (n^(n>>>16))>>>0}
const distanceSeg=(p,a,b)=>p<a?a-p:p>b?p-b:0
const C=(hex)=>color(hex.toLowerCase())
function colors(appearance,lockedPalette){
  const entries={...BUILDING_PALETTE,...ROOF_COVER_PALETTES[appearance.roofCover],...appearance.palette},lock=lockedPalette?.filter(s=>/^#[a-f0-9]{6}$/i.test(s)).map(C)
  check(!lockedPalette||lock.length===lockedPalette.length&&lock.length>0,'Invalid locked building palette')
  const result={}
  for(const [name,hex] of Object.entries(entries)){
    check(/^#[0-9a-f]{6}$/i.test(hex),'Invalid building color: '+name)
    let c=C(hex)
    if(lock){let best=Infinity,chosen;for(const t of lock){const d=(c[0]-t[0])**2+(c[1]-t[1])**2+(c[2]-t[2])**2;if(d<best){best=d;chosen=t}}c=chosen}
    result[name]=c
  }
  return result
}
function surfaceGroups(plan){
  const cellMap=new Map(plan.cells.map(c=>[KEY(c.x,c.y),c])),seen=new Set(),groups=[],groupByCell=new Map()
  for(const first of plan.cells){
    const key=KEY(first.x,first.y);if(seen.has(key)||first.kind==='terrace')continue
    const g={roof:first.roof,wallHeight:first.wallHeight,kind:first.kind,cells:[],edges:[],id:groups.length,minX:first.x,maxX:first.x+1,minY:first.y,maxY:first.y+1}
    const queue=[first];seen.add(key)
    while(queue.length){
      const c=queue.pop();g.cells.push(c);groupByCell.set(KEY(c.x,c.y),g)
      g.minX=Math.min(g.minX,c.x);g.maxX=Math.max(g.maxX,c.x+1);g.minY=Math.min(g.minY,c.y);g.maxY=Math.max(g.maxY,c.y+1)
      for(const side of SIDES){
        const [dx,dy]=DIR[side],k=KEY(c.x+dx,c.y+dy),n=cellMap.get(k)
        if(n&&n.kind===g.kind&&n.wallHeight===g.wallHeight&&n.roof===g.roof){if(!seen.has(k)){seen.add(k);queue.push(n)}}
        else g.edges.push({x:c.x,y:c.y,side,neighbor:n})
      }
    }
    groups.push(g)
  }
  return {groups,groupByCell,cellMap}
}

/** Construct the native image from normalized room topology.
 *  appearance defaults: 24px cell, 12px depth, 6px skew, roof rise 8px/cell.
 *  Optional locked palette quantizes each named material ramp once, no blends.
 *  collisionRects are row-strip projected approximations; exact footprint
 *  polygons and logical collision rectangles are retained in metadata.
 */
export function renderBuilding(plan,appearance={},lockedPalette=undefined){
  const cell=appearance.cellSize??24,pitch=appearance.roofPitch??8,seed=appearance.seed??0,facade=appearance.facade??'plaster'
  check([16,24].includes(cell)&&Number.isInteger(pitch)&&pitch>=4&&pitch<=12&&Number.isInteger(seed)&&seed>=0&&seed<=2147483647,'Invalid building appearance')
  check(['timber','plaster','stone'].includes(facade),'Invalid facade')
  check(plan?.cells?.length>0&&plan.cells.length<=64&&Array.isArray(plan.edges)&&Array.isArray(plan.rooms),'Invalid normalized building plan')
  for(const [option,values] of [['roofCover',BUILDING_ROOF_COVERS],['windowStyle',BUILDING_WINDOW_STYLES],['doorStyle',BUILDING_DOOR_STYLES],['ornament',BUILDING_ORNAMENTS],['gableDetail',BUILDING_GABLE_DETAILS]])
    check(appearance[option]===undefined||values.includes(appearance[option]),'Invalid building '+option)
  const P=colors(appearance,lockedPalette),{groups,groupByCell,cellMap}=surfaceGroups(plan)
  const specialArchitecture=(appearance.roofCover&&appearance.roofCover!=='clay-tiles')||appearance.windowStyle||appearance.doorStyle||appearance.ornament||appearance.gableDetail||plan.rooms.some(r=>r.facade&&r.facade!==facade||r.roofCover&&r.roofCover!==(appearance.roofCover??'clay-tiles')||r.roof.startsWith('gambrel-')||r.roof.startsWith('barrel-'))
  const roofPaletteCache=new Map([[appearance.roofCover,P]])
  const roofCoverFor=c=>c?.roofCover??appearance.roofCover
  const roofPalette=c=>{const cover=roofCoverFor(c);if(!roofPaletteCache.has(cover))roofPaletteCache.set(cover,colors({...appearance,roofCover:cover},lockedPalette));return roofPaletteCache.get(cover)}
  const m=5,project=(x,y,z=0)=>[x-y/4,y/2-z,y]
  // Continuous, piecewise-linear anisotropic distance to exposed roof edges.
  // Same roof groups share this field at all cell boundaries. Adjacent mixed
  // groups are closed by vertical flashing only between their actual heights.
  const top=(g,x,y)=>{
    const base=g.wallHeight
    if(g.roof==='flat')return base
    if(g.roof==='shed')return base+pitch*(g.maxY-y/cell)
    let d=Infinity
    for(const e of g.edges){
      const ex=e.x*cell,ey=e.y*cell,ns=e.side==='n'||e.side==='s'
      if(roofAlongX(g.roof)&&!ns||roofAlongY(g.roof)&&ns)continue
      const ds=ns?Math.abs(y-(ey+(e.side==='s'?cell:0)))+distanceSeg(x,ex,ex+cell):Math.abs(x-(ex+(e.side==='e'?cell:0)))+distanceSeg(y,ey,ey+cell)
      d=Math.min(d,ds)
    }
    const halfSpan=cell*(roofAlongY(g.roof)?g.maxX-g.minX:g.maxY-g.minY)/2
    return base+pitch*(Number.isFinite(d)?roofProfileDistance(g.roof,d,halfSpan)/cell:0)
  }
  // An original small stack belongs only to a suitably broad enclosed roof,
  // not a hardcoded decoration pasted onto every room. It follows the
  // roof field and is assembled as shaded native faces.
  const stacks=[]
  check(appearance.chimney===undefined||appearance.chimney==='none','Invalid building chimney')
  if(appearance.chimney!=='none')for(const g of groups)if(g.kind==='room'&&g.cells.length>=8&&g.roof!=='flat'){
    const choices=g.cells.filter(c=>c.y<g.maxY-1&&c.x>g.minX&&c.x<g.maxX-1)
    if(choices.length){
      const c=choices[hash(g.minX,g.minY,seed)%choices.length],x=c.x*cell+Math.floor(cell*.35),y=c.y*cell+Math.floor(cell*.35)
      const sx=7,sy=8,roof=Math.max(top(g,x,y),top(g,x+sx,y),top(g,x,y+sy),top(g,x+sx,y+sy))
      stacks.push({x,y,sx,sy,z:Math.ceil(roof)+8})
    }
  }
  let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity
  const sampleBounds=(x,y,z)=>{const [u,v]=project(x,y,z);minX=Math.min(minX,u);maxX=Math.max(maxX,u);minY=Math.min(minY,v);maxY=Math.max(maxY,v)}
  for(const c of plan.cells){
    const x=c.x*cell,y=c.y*cell,g=groupByCell.get(KEY(c.x,c.y))
    for(let u=x;u<=x+cell;u+=2)for(let v=y;v<=y+cell;v+=2){sampleBounds(u,v,0);if(g)sampleBounds(u,v,top(g,u,v));else sampleBounds(u,v,3)}
  }
  for(const st of stacks)for(const [x,y] of [[st.x,st.y],[st.x+st.sx,st.y],[st.x,st.y+st.sy],[st.x+st.sx,st.y+st.sy]])sampleBounds(x,y,st.z+1)
  const offX=m-Math.floor(minX),offY=m-Math.floor(minY),width=Math.ceil(maxX)-Math.floor(minX)+2*m+1,height=Math.ceil(maxY)-Math.floor(minY)+2*m+1
  check(width<=256&&height<=256,'Native building exceeds 256px canvas; reduce rooms/cell size or roof pitch')
  const layers=names.map(name=>({name,image:bitmap(width,height)})),depth=new Float64Array(width*height).fill(-Infinity),owners=new Int8Array(width*height).fill(-1)
  // Tag only pixels won by the actual requested opening. All later
  // winning surfaces clear ownership, including other architectural details.
  const doorOwners=appearance.doorClearance?new Uint8Array(width*height):null
  let paintingDoor=false,clearanceGeometry=null
  const pr=(x,y,z)=>{const p=project(x,y,z);return [p[0]+offX,p[1]+offY,p[2]]}
  function plot(layer,x,y,d,c){
    if(x<0||y<0||x>=width||y>=height)return
    const i=y*width+x,at=i*4
    if(layer===0){layers[0].image.data.set(c,at);return}
    if(d<depth[i]-1e-6)return
    const old=owners[i];if(old!==-1&&old!==layer)layers[old].image.data.fill(0,at,at+4)
    depth[i]=d;owners[i]=layer;if(doorOwners)doorOwners[i]=paintingDoor?1:0;layers[layer].image.data.set(c,at)
  }
  function tri(layer,a,b,c,col,bias=0){
    const den=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1]);if(Math.abs(den)<1e-8)return
    const lx=clamp(Math.floor(Math.min(a[0],b[0],c[0])),0,width-1),hx=clamp(Math.ceil(Math.max(a[0],b[0],c[0])),0,width-1),ly=clamp(Math.floor(Math.min(a[1],b[1],c[1])),0,height-1),hy=clamp(Math.ceil(Math.max(a[1],b[1],c[1])),0,height-1)
    for(let y=ly;y<=hy;y++)for(let x=lx;x<=hx;x++){
      const px=x+.5,py=y+.5,u=((b[1]-c[1])*(px-c[0])+(c[0]-b[0])*(py-c[1]))/den,v=((c[1]-a[1])*(px-c[0])+(a[0]-c[0])*(py-c[1]))/den,w=1-u-v
      if(u>=-1e-7&&v>=-1e-7&&w>=-1e-7)plot(layer,x,y,u*a[2]+v*b[2]+w*c[2]+bias,col)
    }
  }
  const quad=(layer,a,b,c,d,col,bias=0)=>{a=pr(...a);b=pr(...b);c=pr(...c);d=pr(...d);tri(layer,a,b,c,col,bias);tri(layer,a,c,d,col,bias)}
  const plane=(layer,x,y,w,h,z,col,bias=0)=>quad(layer,[x,y,z],[x+w,y,z],[x+w,y+h,z],[x,y+h,z],col,bias)
  const edgeAt=(e,t)=>{
    const x=e.x*cell,y=e.y*cell
    return e.side==='n'?[x+t,y]:e.side==='s'?[x+t,y+cell]:e.side==='e'?[x+cell,y+t]:[x,y+t]
  }
  function face(layer,e,a,b,loA,hiA,loB,hiB,col,bias=0){
    if(Math.max(hiA-loA,hiB-loB)<=0)return
    const [x,y]=edgeAt(e,a),[u,v]=edgeAt(e,b)
    quad(layer,[x,y,loA],[u,v,loB],[u,v,hiB],[x,y,hiA],col,bias)
  }
  // Narrow contact shadow follows each ground footprint, not canvas bounds.
  for(const c of plan.cells){const x=c.x*cell,y=c.y*cell;plane(0,x+1,y+2,cell,cell,0,P.shade)}
  // Terraces have visible floor decking, no fictitious enclosing room or roof.
  for(const c of plan.cells)if(c.kind==='terrace'){
    const x=c.x*cell,y=c.y*cell
    plane(4,x,y,cell,cell,2,P.wood)
    for(let v=0;v<cell;v+=5){plane(4,x,y+v,cell,1,2,P.woodD,.001);plane(4,x,y+v+1,cell,1,2,P.woodL,.001)}
    for(const side of SIDES)if(!cellMap.has(KEY(c.x+DIR[side][0],c.y+DIR[side][1])))face(4,{...c,side},0,cell,0,2,0,2,P.stoneD)
  }
  // Every exterior wall is derived from exposed occupancy edges. No wall at
  // an enclosed-enclosed interior join. Gable end fills reach roof surface.
  const extWalls=plan.edges.filter(e=>e.kind==='room')
  const facadeColor=e=>{
    const east=e.side==='e'||e.side==='n',wallMaterial=e.facade??cellMap.get(KEY(e.x,e.y))?.facade??facade
    return wallMaterial==='timber'?(east?P.woodD:P.wood):wallMaterial==='stone'?(east?P.stoneD:P.stone):east?P.plasterSide:P.plaster
  }
  function drawWall(e){
    const g=groupByCell.get(KEY(e.x,e.y)),east=e.side==='e'||e.side==='n',H=g.wallHeight,wallMaterial=e.facade??facade
    const base=facadeColor(e)
    for(let t=0;t<cell;t++){
      const a=edgeAt(e,t),b=edgeAt(e,t+1),za=top(g,...a),zb=top(g,...b)
      face(1,e,t,t+1,0,za,0,zb,base)
      face(1,e,t,t+1,0,1,0,1,P.outline,.0001)
      face(1,e,t,t+1,1,5,1,5,east?P.stoneD:P.stone,.0002)
      face(1,e,t,t+1,5,6,5,6,east?P.stone:P.stoneL,.0002)
      face(1,e,t,t+1,Math.max(6,za-4),za,Math.max(6,zb-4),zb,east?P.woodD:P.plasterSide,.0002)
      face(1,e,t,t+1,Math.max(6,za-2),za,Math.max(6,zb-2),zb,P.woodD,.0003)
      const wCoord=e.side==='s'||e.side==='n'?a[0]:a[1]
      if(wallMaterial==='timber'&&wCoord%7===0)face(1,e,t,t+1,6,specialArchitecture?Math.max(6,za-3):H-3,6,specialArchitecture?Math.max(6,zb-3):H-3,P.woodD,.0002)
      if(specialArchitecture&&wallMaterial==='timber'&&wCoord%7===1)face(1,e,t,t+1,7,Math.max(7,za-4),7,Math.max(7,zb-4),east?P.wood:P.woodL,.0002)
      if(wallMaterial==='stone'){
        for(let z=11;z<(specialArchitecture?Math.min(za,zb):H)-4;z+=6)if(wCoord%14!==1){
          face(1,e,t,t+1,z,z+1,z,z+1,P.stoneD,.0002)
          if((wCoord+(Math.floor(z/6)%2)*6)%12===0)face(1,e,t,t+1,z-4,z,z-4,z,P.stoneD,.0002)
          if(specialArchitecture&&!east&&wCoord%12<7&&hash(Math.floor(wCoord/12),z,seed)%3===0)
            face(1,e,t,t+1,z-4,z-3,z-4,z-3,P.stoneL,.0002)
        }
      }
      if(wallMaterial==='plaster'&&!east&&wCoord%19<4){const q=hash(Math.floor(wCoord/19),e.y,seed)%9,z=10+q*2;if(z<H-4)face(1,e,t,t+1,z,z+1,z,z+1,P.plasterD,.0002)}
      if(specialArchitecture&&za>=H+5&&zb>=H+5){
        // Continuous gable beam at the actual eave-height junction; not a
        // flat sticker. Extend material color into the exposed gable area.
        if(wallMaterial==='timber')face(1,e,t,t+1,H-2,H,H-2,H,east?P.woodD:P.woodL,.0006)
        if(wallMaterial==='plaster'&&wCoord%13<3){
          const z=H+1+(hash(Math.floor(wCoord/13),e.y,seed)%3)
          if(Math.min(za,zb)>=z+5)face(1,e,t,t+1,z,z+1,z,z+1,east?P.plasterSide:P.plasterD,.0002)
        }
      }
      const [ux,uy]=e.side==='s'||e.side==='n'?[1,0]:[0,1]
      const continues=(dx,dy)=>{const near=cellMap.get(KEY(e.x+dx,e.y+dy)),outer=cellMap.get(KEY(e.x+dx+DIR[e.side][0],e.y+dy+DIR[e.side][1]));return near?.kind==='room'&&near.wallHeight===H&&outer?.kind!=='room'}
      if((t<1&&!continues(-ux,-uy))||(t>=cell-1&&!continues(ux,uy)))face(1,e,t,t+1,6,H-2,6,H-2,east?P.woodD:P.wood,.0004)
      if(wCoord%9===0)face(1,e,t,t+1,1,4,1,4,P.stoneD,.0003)
      // Authored ornament remains on the actual wall plane. Windows/doors
      // take the nearer architectural depth and mask any intersecting trim.
      if(appearance.ornament==='stone-band'&&H>=24){
        face(1,e,t,t+1,H-9,H-7,H-9,H-7,east?P.stoneD:P.stoneL,.0005)
        face(1,e,t,t+1,H-7,H-6,H-7,H-6,P.stoneD,.0006)
        if(t<2||t>=cell-2)face(1,e,t,t+1,7,H-9,7,H-9,east?P.stoneD:P.stone,.0007)
      }
      if(appearance.ornament==='timber-brace'&&H>=24){
        if(t<2||t>=cell-2)face(1,e,t,t+1,6,H-4,6,H-4,P.woodD,.0005)
        const brace=u=>8+Math.floor((1-Math.abs(u/(cell-1)*2-1))*(H-16))
        face(1,e,t,t+1,brace(t),brace(t)+2,brace(Math.min(cell-1,t+1)),brace(Math.min(cell-1,t+1))+2,east?P.woodD:P.wood,.0005)
      }

    }
  }
  for(const e of extWalls)drawWall(e)
  // Solid wall when enclosed room meets open porch/terrace: it is the
  // exterior-facing wall of the enclosed room, not an internal room divider.
  const openJoins=[]
  for(const c of plan.cells)if(c.kind==='room')for(const side of SIDES){const n=cellMap.get(KEY(c.x+DIR[side][0],c.y+DIR[side][1]));if(n&&n.kind!=='room'){const e={...c,side};drawWall(e);openJoins.push(e)}}
  // Select an entrance facing south. Favor an attached porch, then the
  // widest accessible frontage (one candidate per exposed cell).
  const south=[...extWalls,...openJoins].filter(e=>e.side==='s').sort((a,b)=>b.y-a.y||a.x-b.x)
  const porchSouth=openJoins.filter(e=>e.side==='s'&&cellMap.get(KEY(e.x,e.y+1))?.kind==='porch')
  const entryPool=porchSouth.length?porchSouth:south.length?south:[...extWalls,...openJoins].filter(e=>e.side==='e')
  const specified=appearance.entrance
  const entry=specified?[...extWalls,...openJoins].find(e=>e.x===specified.x&&e.y===specified.y&&e.side===specified.side&&['s','e'].includes(e.side)):entryPool[Math.floor(entryPool.length/2)]
  check(!specified||Boolean(entry),'Entrance must be on a visible exterior room wall')
  const openings=[],gableDetails=[]
  function shapedArchitecture(e,isDoor,style){
    // Keep opening dimensions bounded by the actual cell width / wall height.
    // A double door is genuinely wider than its legacy single-door sibling.
    const H=e.wallHeight,clearance=isDoor&&appearance.doorClearance?doorClearanceGeometry(style,appearance.doorClearance,cell,H):null
    const w=clearance?clearance.w:isDoor?(style==='double'?cell-4:Math.min(14,cell-4)):
      style==='slot'?Math.min(7,cell-6):style==='shutters'?cell-4:Math.min(style==='oval'?14:12,cell-6)
    const y0=isDoor?1:Math.max(8,Math.floor(H*(style==='pointed'?.28:.37)))
    const h=clearance?clearance.h:isDoor?Math.min(style==='double'?31:32,H-y0-4):Math.min(style==='pointed'?21:style==='oval'?11:14,H-y0-5)
    if(h<5||w<5)return
    const start=Math.floor((cell-w)/2),end=start+w,y1=y0+h,mask=clearance?.mask??openingMask(style,w,h)
    const east=e.side==='e'||e.side==='n',material=e.facade??facade
    const stoneFrame=style==='pointed'||style==='round'||style==='oval'||material==='stone'
    const frame=stoneFrame?(east?P.stone:P.stoneL):P.woodL,frameDark=stoneFrame?P.stoneD:P.woodD
    const paint=(a,b,z0,z1,col,bias=.003)=>face(3,e,a,b,z0,z1,z0,z1,col,bias)
    const mid=Math.floor(w/2),midZ=Math.floor(h/2)
    if(clearance)paintingDoor=true
    for(let z=0;z<h;z++)for(let x=0;x<w;x++){
      if(!mask.contains(x,z))continue
      let col
      if(mask.boundary(x,z)){
        col=style==='oval'?(!east&&x<mid&&z>midZ?P.stoneL:P.outline):style==='double'?((z===h-1||x===0)&&!east?P.woodL:P.outline):((x<mid||z>=midZ)&&!east?frame:frameDark)
      }else if(isDoor){
        col=P.wood
        if(style==='double'){
          col=(x===mid||x%5===0)?P.outline:x===mid-1||x%5===1?P.wood:P.woodD
          const leafX=x<mid?x:2*mid-x
          // Real double-leaf cross bracing and two visible metal catches.
          const d1=2+Math.round(leafX*(h-6)/Math.max(1,mid-1))
          const d2=h-1-d1
          if(Math.abs(z-d1)<=.6||Math.abs(z-d2)<=.6)col=P.wood
          if(z===midZ&&(x===mid-2||x===mid+2))col=P.brass
        }else{
          if(x%4===0)col=P.woodD
          else if(x%4===1)col=P.woodL
          if(x===w-4&&z===midZ)col=P.brass
        }
      }else if(style==='shutters'&&(x<Math.floor(w/4)||x>=w-Math.floor(w/4))){
        col=(z%4===0)?P.woodD:((z%4===1&&!east)?P.woodL:P.wood)
      }else {
        col=z>midZ&&x<Math.floor(w*.38)&&!east?P.glassL:z>Math.floor(h*.48)?P.glass:P.glassD
        if(style!=='slot'&&(x===mid||style==='shutters'&&z===midZ))col=frameDark
      }
      paint(start+x,start+x+1,y0+z,y0+z+1,col,.004)
    }
    if(clearance){paintingDoor=false;clearanceGeometry={...clearance,e,start,y0}}
    if(isDoor){
      paint(start-1,end+1,0,2,P.stoneL,.008)
      if(!cellMap.has(KEY(e.x+DIR[e.side][0],e.y+DIR[e.side][1]))){
        const [x,y]=edgeAt(e,start-1)
        if(e.side==='s'){plane(4,x,y,w+2,4,1,P.stone);plane(4,x,y+2,w+2,1,1,P.stoneL,.002)}
        if(e.side==='e'){plane(4,x,y,4,w+2,1,P.stoneD);plane(4,x+1,y,1,w+2,1,P.stone,.002)}
      }
    }else if(style!=='oval'){
      paint(start-1,end+1,y0-2,y0,P.stoneD,.008);paint(start-1,end+1,y0-1,y0,P.stoneL,.009)
    }
    const [x,y]=edgeAt(e,(start+end)/2),pos=pr(x,y,0)
    openings.push({kind:isDoor?'door':'window',roomId:e.roomId,side:e.side,cell:[e.x,e.y],foot:[Math.round(pos[0]),Math.round(pos[1])],nativeWidth:w,nativeHeight:h,style})
  }
  function architecture(e,isDoor){
    const style=isDoor?(appearance.doorStyle??(appearance.doorClearance?'double':undefined)):appearance.windowStyle
    if(style==='none')return
    if(style)return shapedArchitecture(e,isDoor,style)
    const H=e.wallHeight,doorW=Math.min(16,cell-2),w=isDoor?doorW:Math.min(12,cell-6),start=Math.floor((cell-w)/2),end=start+w,y0=isDoor?1:Math.max(9,Math.floor(H*.32)),h=isDoor?Math.min(29,H-5):Math.min(13,H-y0-5),y1=y0+h
    if(h<5)return
    const paint=(a,b,z0,z1,col,bias=.003)=>face(3,e,a,b,z0,z1,z0,z1,col,bias)
    paint(start,end,y0,y1,P.woodD);paint(start+1,end-1,y0+1,y1-1,P.outline,.004)
    paint(start+2,end-2,y0+2,y1-2,isDoor?P.wood:P.glassD,.005)
    paint(start+1,start+2,y0+2,y1-1,P.woodL,.006);paint(start+1,end-1,y1-1,y1,P.woodL,.006)
    if(isDoor){
      paint(start+3,start+5,y0+3,y1-3,P.woodL,.006);paint(start+7,start+8,y0+2,y1-2,P.woodD,.006)
      paint(end-5,end-3,y0+Math.floor(h/2),y0+Math.floor(h/2)+2,P.brass,.007)
      paint(start-1,end+1,0,2,P.stoneL,.008)
      paint(start-1,end+1,y1,y1+1,P.woodD,.009);paint(start,end,y1+1,y1+2,P.woodL,.009)
      paint(start,start+2,y0+2,y1,P.woodD,.009)
    }else{
      paint(start+3,start+6,y1-6,y1-3,P.glassL,.006);paint(start+3,end-3,y0+3,y1-4,P.glass,.006)
      paint(Math.floor((start+end)/2),Math.floor((start+end)/2)+1,y0+1,y1-1,P.woodD,.007);paint(start+1,end-1,y0+Math.floor(h/2),y0+Math.floor(h/2)+1,P.woodD,.007)
      paint(start-1,end+1,y0-2,y0,P.stoneD,.008);paint(start-1,end+1,y0-1,y0,P.stoneL,.009)
    }
    if(isDoor&&!cellMap.has(KEY(e.x+DIR[e.side][0],e.y+DIR[e.side][1]))){
      const [x,y]=edgeAt(e,start-1)
      if(e.side==='s'){plane(4,x,y,w+2,4,1,P.stone);plane(4,x,y+2,w+2,1,1,P.stoneL,.002)}
      if(e.side==='e'){plane(4,x,y,4,w+2,1,P.stoneD);plane(4,x+1,y,1,w+2,1,P.stone,.002)}
    }
    const [x,y]=edgeAt(e,(start+end)/2),pos=pr(x,y,0)
    openings.push({kind:isDoor?'door':'window',roomId:e.roomId,side:e.side,cell:[e.x,e.y],foot:[Math.round(pos[0]),Math.round(pos[1])],nativeWidth:w,nativeHeight:h})
  }
  for(const e of [...extWalls,...openJoins]){
    if(e.side!=='s'&&e.side!=='e')continue
    if(entry&&e.roomId===entry.roomId&&e.x===entry.x&&e.y===entry.y&&e.side===entry.side){architecture(e,true);continue}
    if(e.kind==='room'&&e.wallHeight>=20){
      const along=e.side==='s'?e.x:e.y,first=e.side==='s'?e.x-1:e.x,last=e.side==='s'?e.y:e.y-1
      const prev=cellMap.get(KEY(first,last)),next=cellMap.get(KEY(e.side==='s'?e.x+1:e.x,e.side==='s'?e.y:e.y+1))
      const solitary=prev?.kind!=='room'&&next?.kind!=='room'
      if(solitary||((along+(e.side==='e'?1:0))%2===0))architecture(e,false)
    }
  }
  if(appearance.gableDetail){
    for(const g of groups){
      if(g.kind!=='room'||(!roofAlongX(g.roof)&&!roofAlongY(g.roof)))continue
      const side=roofAlongY(g.roof)?'s':'e'
      const choices=extWalls.filter(e=>e.side===side&&groupByCell.get(KEY(e.x,e.y))===g)
      let chosen=null
      for(const e of choices)for(let t=5;t<=cell-5;t++){
        const a=edgeAt(e,t-4),b=edgeAt(e,t+4),clearance=Math.floor(Math.min(top(g,...a),top(g,...b))-g.wallHeight)
        if(clearance>=10&&(!chosen||clearance>chosen.clearance))chosen={e,t,clearance}
      }
      if(!chosen)continue
      const {e,t,clearance}=chosen,w=8,h=Math.min(7,clearance-4),start=t-4,y0=g.wallHeight+Math.floor((clearance-h)/2)
      const mask=openingMask(appearance.gableDetail==='oculus'?'oval':'rectangle',w,h)
      for(let z=0;z<h;z++)for(let x=0;x<w;x++)if(mask.contains(x,z)){
        const border=mask.boundary(x,z),col=appearance.gableDetail==='oculus'?(border?P.stoneL:x===4||z===Math.floor(h/2)?P.stoneD:P.glassD):
          border?(x===0||z===h-1?P.woodL:P.woodD):z%2===0?P.wood:P.outline
        face(3,e,start+x,start+x+1,y0+z,y0+z+1,y0+z,y0+z+1,col,.008)
      }
      gableDetails.push({roomId:e.roomId,side:e.side,cell:[e.x,e.y],kind:appearance.gableDetail,wallOffset:t,elevation:y0,width:w,height:h})
    }
  }
  // Open porch supports only at outside boundary corners, never room walls.
  const supportPoints=new Set()
  for(const c of plan.cells)if(c.kind==='porch'){
    const x=c.x*cell,y=c.y*cell;plane(4,x,y,cell,cell,2,P.stone)
    for(let v=1;v<cell;v+=6){plane(4,x,y+v,cell,1,2,P.stoneD,.001)}
    for(const side of ['s','e'])if(!cellMap.has(KEY(c.x+DIR[side][0],c.y+DIR[side][1]))){
      const e={...c,side};face(4,e,0,cell,0,2,0,2,P.stoneD,.001)
      const contiguous=(d)=>{
        const [dx,dy]=side==='s'?[d,0]:[0,d],n=cellMap.get(KEY(c.x+dx,c.y+dy)),outer=cellMap.get(KEY(c.x+dx+DIR[side][0],c.y+dy+DIR[side][1]))
        return n?.kind==='porch'&&!outer
      }
      for(const t of [1,cell-3].filter(t=>t===1?!contiguous(-1):!contiguous(1))){const [px,py]=edgeAt(e,t),k=KEY(px,py);if(supportPoints.has(k))continue;supportPoints.add(k)
        face(4,e,t,t+2,2,c.wallHeight,2,c.wallHeight,P.woodD,.001);face(4,e,t,t+1,3,c.wallHeight-2,3,c.wallHeight-2,P.woodL,.002)}
    }
  }
  // Small native roof courses, never rescaled. World-aligned phase is shared
  // across cells; only sparse staggered joins and localized highlights.
  function roofColor(g,x,y,z,owner){
    const cover=roofCoverFor(owner),P=roofPalette(owner)
    const dx=top(g,x+1,y)-top(g,x-1,y),dy=top(g,x,y+1)-top(g,x,y-1)
    const shadow=dx<-.05||dy>.05,side=shadow?P.roofD:P.roof
    const at=top(g,x,y),ridgeX=at>=top(g,x-1,y)&&at>=top(g,x+1,y)&&at>Math.min(top(g,x-1,y),top(g,x+1,y))+.05,ridgeY=at>=top(g,x,y-1)&&at>=top(g,x,y+1)&&at>Math.min(top(g,x,y-1),top(g,x,y+1))+.05
    if((roofAlongX(g.roof)&&ridgeY||roofAlongY(g.roof)&&ridgeX||g.roof==='hip'&&(ridgeX||ridgeY)))return shadow?P.roofShade:P.roofL
    const across=roofAlongY(g.roof)?x:y,along=roofAlongY(g.roof)?y:x
    // Texture strokes lie along the roof plane, never world-screen noise.
    // Modest local material clusters are seeded in world coordinates.
    if(cover==='slate'){
      const row=Math.floor(across/6),u=(along+(row&1)*4)%8,v=across%6
      if(v<1||u<1&&v>=1&&v<4)return P.roofShade
      if(v>4&&u>=1&&u<=5&&hash(Math.floor(along/8),row,seed)%4!==0)return shadow?P.roofShade:P.roofMid
      return side
    }
    if(cover==='thatch'){
      const row=Math.floor(across/12),strand=Math.floor((along+row*2)/6),phase=(across+hash(strand,row,seed)%3)%12
      if(phase<1.4)return P.roofShade
      if(along%6<2&&phase>2&&phase<8)return shadow?P.roofShade:P.roofMid
      if(phase>8&&along%6>=2&&along%6<=4&&hash(strand,row,seed)%4===0)return shadow?P.roofShade:P.roofMid
      return side
    }
    if(cover==='wood-shake'){
      const row=Math.floor(across/9),u=(along+((row&1)*3))%7,v=across%9
      if(v<1||u<1&&v<6)return P.roofShade
      if(v>6&&u>1&&hash(Math.floor(along/7),row,seed)%3!==0)return shadow?P.roofShade:P.roofL
      return side
    }
    const row=Math.floor(across/9),u=(along+((row&1)*5))%11,v=across%9
    if(v<1&&u<9)return P.roofShade
    if(v<2.4&&hash(Math.floor(along/11),row,seed)%4!==0)return shadow?P.roofShade:P.roofMid
    if(u<1&&v>2&&v<5&&hash(Math.floor(along/11),row,seed)%3!==0)return P.roofShade
    if(v>7&&hash(Math.floor(along/11),row,seed)%8===0)return shadow?P.roofShade:P.roofL
    return side
  }
  function raisedWallDetail(e,t,loA,hiA,loB,hiB){
    if(!specialArchitecture||Math.max(hiA-loA,hiB-loB)<3)return
    const own=cellMap.get(KEY(e.x,e.y)),material=own?.facade??facade,east=e.side==='e'||e.side==='n'
    const p=edgeAt(e,t),along=e.side==='n'||e.side==='s'?p[0]:p[1]
    const band=(z0,z1,col)=>{
      // Clip the nominal material course to the visible span at both
      // ends. If one side is absent, a zero-height edge remains.
      const a0=clamp(z0,loA,hiA),a1=clamp(z1,loA,hiA),b0=clamp(z0,loB,hiB),b1=clamp(z1,loB,hiB)
      if(a1>a0||b1>b0)face(1,e,t,t+1,a0,a1,b0,b1,col,.0112)
    }
    if(material==='stone'){
      for(let z=11;z<Math.ceil(Math.max(hiA,hiB))-1;z+=6){
        if(along%14!==1)band(z,z+1,P.stoneD)
        if((along+(Math.floor(z/6)%2)*6)%12===0)band(z-4,z,P.stoneD)
        if(!east&&along%12<7&&hash(Math.floor(along/12),z,seed)%3===0)band(z-4,z-3,P.stoneL)
      }
    }else if(material==='timber'){
      if(along%7===0)band(0,256,P.woodD)
      else if(along%7===1)band(0,256,east?P.wood:P.woodL)
      const h=own.wallHeight;band(h-2,h,east?P.woodD:P.woodL)
    }else if(!east&&along%13<3){
      const z=own.wallHeight+1+(hash(Math.floor(along/13),e.y,seed)%3)
      band(z,z+1,P.plasterD)
    }
  }
  for(const g of groups){
    // Rasterize triangulated continuous height field at single logical pixel
    // steps. Shared vertices prevent cracks at same-profile room joins.
    for(const c of g.cells){
      const X=c.x*cell,Y=c.y*cell
      for(let y=Y;y<Y+cell;y++)for(let x=X;x<X+cell;x++){
        const a=top(g,x,y),b=top(g,x+1,y),z=top(g,x+1,y+1),d=top(g,x,y+1)
        quad(2,[x,y,a],[x+1,y,b],[x+1,y+1,z],[x,y+1,d],roofColor(g,x+.5,y+.5,a,c),.01)
      }
    }
    // Close native cantilever corner patches wherever both orthogonal
    // edges are exposed. Without this, the two independently extended edge
    // strips can enclose a 1px transparent hole at a convex roof corner.
    for(const c of g.cells)for(const [dx,dy] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
      if(groupByCell.has(KEY(c.x+dx,c.y))||groupByCell.has(KEY(c.x,c.y+dy)))continue
      const x=(c.x+(dx>0?1:0))*cell,y=(c.y+(dy>0?1:0))*cell,z=top(g,x,y)-.5
      quad(2,[x,y,z],[x+dx*2,y,z],[x+dx*2,y+dy*2,z],[x,y+dy*2,z],roofPalette(c).roofShade,.016)
      quad(2,[x+dx*2,y,z-2],[x+dx*2,y+dy*2,z-2],[x+dx*2,y+dy*2,z],[x+dx*2,y,z],P.woodD,.016)
      quad(2,[x,y+dy*2,z-2],[x+dx*2,y+dy*2,z-2],[x+dx*2,y+dy*2,z],[x,y+dy*2,z],P.woodD,.016)
    }
    for(const e of g.edges){
      const n=e.neighbor&&groupByCell.get(KEY(e.neighbor.x,e.neighbor.y))
      for(let t=0;t<cell;t++){
        const a=edgeAt(e,t),b=edgeAt(e,t+1),za=top(g,...a),zb=top(g,...b)
        if(!n){
          const [dx,dy]=DIR[e.side],u=[a[0]+dx*2,a[1]+dy*2],v=[b[0]+dx*2,b[1]+dy*2],oa=za-0.5,ob=zb-0.5
          // Two native-world-pixel cantilever. It belongs only to the
          // roof exterior, never an internal profile join.
          quad(2,[...a,za],[...b,zb],[...v,ob],[...u,oa],roofColor(g,a[0]+.5,a[1]+.5,za,cellMap.get(KEY(e.x,e.y))),.012)
          quad(2,[...u,oa-2],[...v,ob-2],[...v,ob],[...u,oa],P.woodD,.014)
          quad(2,[...u,oa-1],[...v,ob-1],[...v,ob],[...u,oa],P.woodL,.015)
          if(specialArchitecture&&(e.side==='s'||e.side==='e'))quad(2,[...u,oa-2],[...v,ob-2],[...v,ob-1],[...u,oa-1],P.outline,.016)
        }
        else {
          // Close only positive height gaps. The raised vertical plane is a
          // wall/gable, not roofing: preserve the exposed room wall already
          // drawn against an open porch, and use the facade material for a
          // raised enclosed-enclosed junction. Roof-colored flashing is
          // restricted to the actual one-pixel lower join.
          const na=top(n,...a),nb=top(n,...b),la=Math.min(za,na),lb=Math.min(zb,nb)
          if(g.kind==='room'&&n.kind==='room'){
            face(1,e,t,t+1,la,za,lb,zb,facadeColor(e),.011)
            raisedWallDetail(e,t,la,za,lb,zb)
            face(1,e,t,t+1,Math.max(la,za-2),za,Math.max(lb,zb-2),zb,P.woodD,.012)
          }else if(g.kind!=='room'){
            // The exposed upper roof edge on an open structure is timber
            // fascia, not a giant sheet of roof tile across the opening.
            face(4,e,t,t+1,Math.max(la,za-2),za,Math.max(lb,zb-2),zb,P.woodD,.012)
          }
          face(2,e,t,t+1,la,Math.min(za,la+1),lb,Math.min(zb,lb+1),roofPalette(cellMap.get(KEY(e.x,e.y))).roofD,.013)
        }
      }
    }
  }
  for(const st of stacks){
    const {x,y,sx,sy,z}=st,z0=z-12
    const f=(xx,yy,uu,vv,l,h,c,bias=0)=>quad(3,[xx,yy,l],[uu,vv,l],[uu,vv,h],[xx,yy,h],c,bias)
    f(x,y+sy,x+sx,y+sy,z0,z,P.stone);f(x+sx,y,x+sx,y+sy,z0,z,P.stoneD)
    for(let a=z-3;a>z0;a-=4){f(x,y+sy,x+sx,y+sy,a,a+1,P.stoneD,.002);f(x+sx,y,x+sx,y+sy,a,a+1,P.outline,.002)}
    plane(3,x-1,y-1,sx+2,sy+2,z,P.stoneL,.003);plane(3,x+1,y+1,sx-2,sy-2,z+.05,P.outline,.004)
  }
  check(!specified||openings.some(o=>o.kind==='door'),'Specified entrance cannot fit this room wall')
  if(appearance.doorClearance){
    check(clearanceGeometry,'Requested entrance clearance has no visible exterior opening')
    const {e,start,y0,clearWidth,clearHeight}=clearanceGeometry
    const ground=edgeAt(e,start+1),[gx,gy]=pr(...ground,0),points=[],visible=[]
    // Inverse the actual native facade projection at raster pixel centers.
    // This measures the preserved core, not the door or canvas bounding box.
    for(let y=0;y<height;y++)for(let x=0;x<width;x++){
      const px=x+.5,py=y+.5,t=e.side==='s'?px-gx:(gx-px)*4,z=gy+(e.side==='e'?t/2:0)-py
      if(t>=0&&t<clearWidth&&z>=y0+1&&z<y0+1+clearHeight){
        points.push([x,y]);if(doorOwners[y*width+x])visible.push([x,y])
      }
    }
    check(points.length>0&&visible.length===points.length,'Requested entrance clearance is occluded by the rendered architecture')
    const extents=pts=>{const xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]),x=Math.min(...xs),y=Math.min(...ys);return {x,y,width:Math.max(...xs)-x+1,height:Math.max(...ys)-y+1}}
    const all=[];for(let i=0;i<doorOwners.length;i++)if(doorOwners[i])all.push([i%width,Math.floor(i/width)])
    const door=openings.find(o=>o.kind==='door')
    door.clearance={target:appearance.doorClearance,nativeWidth:clearWidth,nativeHeight:clearHeight,projectedClearance:extents(points),visibleOpening:extents(all),requiredPixels:points.length,visiblePixels:visible.length,scope:'closed-door facade; no traversal validation'}
  }
  const nativeRect=(r)=>{const y=(r.y+.5)*cell,lp=pr(r.x*cell,y,0);return{x:Math.round(lp[0]),y:Math.round(pr(0,r.y*cell,0)[1]),width:r.width*cell,height:r.height*cell/2}}
  const collisionRects=[]
  for(const r of plan.collisionRects??[])for(let y=r.y;y<r.y+r.height;y++){
    const q=nativeRect({x:r.x,y,width:r.width,height:1});for(let x=q.x;x<q.x+q.width;){const w=Math.min(64,q.x+q.width-x);collisionRects.push({x,y:q.y,width:w,height:q.height});x+=w}
  }
  const polygon=r=>[[r.x,r.y],[r.x+r.width,r.y],[r.x+r.width,r.y+r.height],[r.x,r.y+r.height]].map(([x,y])=>pr(x*cell,y*cell,0).slice(0,2).map(Math.round))
  const pivot=[Math.round((Math.floor(minX)+Math.ceil(maxX))/2+offX),Math.round(maxY+offY)]
  const metadata={projection:{cellSize:cell,depthStep:cell/2,depthSkew:cell/4,offset:[offX,offY]},openings,doorFoot:openings.find(o=>o.kind==='door')?.foot??null,
    footprintPolygons:(plan.footprintRects??[]).map(polygon),collisionPolygons:(plan.collisionRects??[]).map(polygon),logicalCollisionRects:plan.collisionRects??[],
    collisionMode:'projected-row-strips',roofGroups:groups.map(g=>({id:g.id,roof:g.roof,kind:g.kind,wallHeight:g.wallHeight,cells:g.cells.map(c=>[c.x,c.y]),roomIds:[...new Set(g.cells.map(c=>c.roomId))]})),roomCount:plan.rooms.length,
    chimneys:stacks.map(st=>({x:st.x,y:st.y,height:st.z})),joinMode:'continuous same-profile roof field; material-bearing raised walls with narrow flashing between differing profiles',enclosedWallFaces:extWalls.length+openJoins.length,
    ...((appearance.roofCover||appearance.doorStyle||appearance.windowStyle||appearance.ornament||appearance.gableDetail||appearance.entrance||appearance.chimney||appearance.doorClearance||plan.rooms.some(r=>r.facade||r.roofCover))?{
      architectureProfile:{roofCover:appearance.roofCover??'clay-tiles',facade,windowStyle:appearance.windowStyle??'classic',
        doorStyle:appearance.doorStyle??(appearance.doorClearance?'double':'classic'),ornament:appearance.ornament??'none',
        ...(appearance.doorClearance?{doorClearance:appearance.doorClearance}:{}),...(appearance.chimney?{chimney:appearance.chimney}:{}),...(appearance.entrance?{entrance:appearance.entrance}:{}),...(appearance.gableDetail?{gableDetail:appearance.gableDetail,gableDetails}:{}),
        roomMaterials:plan.rooms.map(r=>({roomId:r.id,facade:r.facade??facade,roofCover:r.roofCover??appearance.roofCover??'clay-tiles'}))}
    }:{})}
  return {width,height,pivot,layers,collisionRects,metadata}
}
