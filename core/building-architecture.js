// Optional architectural variants. All geometry is in native world pixels;
// the renderer projects it through the same depth-tested surface pipeline.
export const BUILDING_ROOF_FORMS=['gable-x','gable-y','hip','shed','flat','gambrel-x','gambrel-y','barrel-x','barrel-y']
export const BUILDING_ROOF_COVERS=['clay-tiles','slate','thatch','wood-shake']
export const BUILDING_WINDOW_STYLES=['pointed','oval','shutters','slot','none']
export const BUILDING_DOOR_STYLES=['double','pointed','round']
export const BUILDING_ORNAMENTS=['stone-band','timber-brace']
export const BUILDING_GABLE_DETAILS=['louver','oculus']

// These defaults only replace the roof tone roles for the chosen surface;
// project/recipe colors remain authoritative. No invented material textures.
export const ROOF_COVER_PALETTES=Object.freeze({
  slate:{roofD:'#4b555b',roof:'#657078',roofL:'#8b9390',roofShade:'#505d63',roofMid:'#717e82'},
  thatch:{roofD:'#816344',roof:'#aa8852',roofL:'#c6a66a',roofShade:'#917247',roofMid:'#b99a61'},
  'wood-shake':{roofD:'#5f5043',roof:'#927353',roofL:'#b29a73',roofShade:'#745f48',roofMid:'#a38460'},
})
export const roofAlongX=roof=>['gable-x','gambrel-x','barrel-x'].includes(roof)
export const roofAlongY=roof=>['gable-y','gambrel-y','barrel-y'].includes(roof)

// Equal nominal ridge height for a symmetric gable, gambrel and barrel.
// Gambrel: steep first break, shallower crown; barrel: circular cross
// section. A distance field keeps shared boundaries continuous for rooms.
export function roofProfileDistance(roof,d,halfSpan) {
  if(!roof.startsWith('gambrel-')&&!roof.startsWith('barrel-'))return d
  const q=Math.max(0,Math.min(1,d/halfSpan))
  if(roof.startsWith('gambrel-'))return halfSpan*(q<=.42?q*1.56:.6552+(q-.42)*(.3448/.58))
  return halfSpan*Math.sqrt(q*(2-q))
}

// Structural cell-space contour masks, evaluated on the native facade plane.
// Coordinates are integer samples of a shape; no downscaling or AA.
export function openingMask(style,w,h){
  const cx=(w-1)/2,cy=(h-1)/2,rx=w/2,ry=h/2
  const contains=(x,y)=>{
    if(x<0||x>=w||y<0||y>=h)return false
    const dx=Math.abs(x-cx)
    if(style==='oval')return ((x-cx)/rx)**2+((y-cy)/ry)**2<=1
    if(style==='pointed'){
      const spring=Math.floor(h*.55)
      return y<=spring||y<=spring+(h-1-spring)*(1-Math.max(0,dx-.5)/rx)+.001
    }
    if(style==='round'){
      const arch=Math.max(2,Math.min(Math.floor(w/2),Math.floor(h/2)))
      const spring=h-arch
      return y<spring|| (dx/rx)**2+((y-spring+.5)/arch)**2<=1
    }
    return true
  }
  return {contains,boundary:(x,y)=>contains(x,y)&&[[-1,0],[1,0],[0,-1],[0,1]].some(([u,v])=>!contains(x+u,y+v))}
}
