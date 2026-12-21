// Source-specific art notes for the FreeGameSprites CC0 Potion Shelf.
// These masks are authored for this particular sprite, not automatic material recognition.
import assert from 'node:assert/strict'
import { get, hex } from '../core/raster.js'

const liquids = {
  '#982424':['r','R','f'], '#9c2424':['r','R','f'], '#244894':['b','B','g'],
  '#a89828':['y','Y','h'], '#8428a4':['p','P','i'],
}
const swatches = {
  r:'#993e39', R:'#c35463', f:'#f2798a', b:'#344579', B:'#518ed1', g:'#74d7d4',
  y:'#aa704b', Y:'#f7c453', h:'#fbe283', p:'#624272', P:'#90549f', i:'#c081c9',
}
export const shelfSwatches=swatches
export const potionShelfSource='https://freegamesprites.com/en/assets/dungeon-potion-shelf'
// Four small bottles, four middle bottles, three broad jars. Anchors double as identity QA.
export const flaskAnchors = [
  [4,7,'red'],[10,7,'blue'],[15,7,'amber'],[22,7,'amber'],
  [4,18,'amber'],[10,18,'amber'],[16,18,'violet'],[22,18,'red'],
  [5,26,'violet'],[13,26,'red'],[21,26,'blue'],
]
const colorFamily={r:'red',R:'red',f:'red',b:'blue',B:'blue',g:'blue',y:'amber',Y:'amber',h:'amber',p:'violet',P:'violet',i:'violet'}
export function finishPotionShelf(src, palette) {
  assert.equal(src.w,28)
  assert.equal(src.h,32)
  assert.ok(Object.values(swatches).every(ink=>Object.values(palette).includes(ink)))
  const material = (x,y) => liquids[hex(get(src,x,y))]?.[0]
  const keys=Array.from({length:36},()=>Array(32).fill('.'))
  const wood=keys.map(row=>[...row]), glass=keys.map(row=>[...row])
  for(let y=0;y<32;y++) for(let x=0;x<28;x++){
    const old=get(src,x,y)
    assert.equal(old[3],255,'this recipe assumes the approved native opaque reference')
    const ink=hex(old), glassRamp=liquids[ink]
    let key
    // Top edge and shelf rails move the room light to the upper left; cavities stay dark.
    if (glassRamp) {
      const [base,lit,glint]=glassRamp
      const isCork=(y===2&&x===4)||(y===3&&[4,10,16,22].includes(x)) ||
        (y===12&&[4,10,16,22].includes(x))
      if(isCork) key=x<16?'H':'M'
      else {
        const left=material(x-1,y)===base, right=material(x+1,y)===base
        const above=material(x,y-1)===base, below=material(x,y+1)===base
        const wide=left&&right || material(x+2,y)===base
        if(!above && below && (wide||right)) key=glint
        else if(!left && right && below) key=lit
        else if(left&&right&&below) key=lit
        else if(!right && left && wide && below) key=base
        else key=base
      }
      glass[y+2][x+2]=key
    } else {
      const level=old[0]
      if(x===0 || x===27) key='O'
      else if(y===0) key=x<18?'H':'M'
      else if(y===31) key=(x<3||x>24)?'D':'O'
      else if(x===1) key=([1,12,23].some(start=>y>=start && y<start+5))?'H':'M'
      else if(x===26) key=y%11<2?'C':'D'
      else if([10,21,30].includes(y)) key=(x<20 && level>0x20)?'M':'C'
      else if([11,22].includes(y)) key=x<18?'C':'D'
      else if([2,13,23].includes(y)) key='D'
      else if (level>=0x48) key=x<14?'M':'C'
      else if(level>=0x38) key='C'
      else if(level>=0x28) key='D'
      else key='O'
      wood[y+2][x+2]=key
    }
    keys[y+2][x+2]=key
  }
  for(const [x,y,family] of flaskAnchors)
    assert.equal(colorFamily[keys[y+2][x+2]],family,'bottle family must stay readable at its original anchor')
  return {keys,parts:[['Wood | rails, shadows and grain',wood],['Glass | corks, liquids and glints',glass]], anchors:flaskAnchors.map(([x,y])=>[x+2,y+2])}
}
