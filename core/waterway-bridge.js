import { bitmap, color, get, set, check } from './raster.js'

const wood=['#3b2c25','#59402d','#775234','#926844','#ab7d4e','#c19660','#d0ab73','#594f3e']
const inks=wood.map(color)
const waterShadow=color('#254c61')
const rail=2, landing=6
const white=[255,255,255,255], black=[0,0,0,255]

function bridgeGeometry(b,w,h) {
  const horizontal=b.from[1]===b.to[1], vertical=b.from[0]===b.to[0]
  check(horizontal!==vertical,'Bridge endpoints must share one axis')
  const axis=horizontal?0:1, transverse=1-axis
  const begin=Math.min(b.from[axis],b.to[axis]), end=Math.max(b.from[axis],b.to[axis])
  const center=b.from[transverse],lo=center-Math.floor(b.width/2),hi=lo+b.width-1
  check(end-begin>=23 && end-begin<=220,'Bridge length must be 24–221 px')
  check(begin>=0 && end<(horizontal?w:h) && lo>=0 && hi<(horizontal?h:w),'Bridge lies outside canvas')
  const xy=(u,v)=>horizontal?[u,v]:[v,u]
  return {begin,end,lo,hi,center,horizontal,xy}
}
function crossing(b,waterMask,landMask,occupied) {
  const g=bridgeGeometry(b,waterMask.w,waterMask.h), {begin,end,lo,hi,xy}=g
  let commonStart=begin, commonEnd=end, totalWet=0
  for(let v=lo;v<=hi;v++){
    let first=-1,last=-1,closed=false
    for(let u=begin;u<=end;u++){
      const [x,y]=xy(u,v)
      const i=y*waterMask.w+x
      check(!occupied[i],'Bridge footprints must not overlap')
      const wet=waterMask.data[i*4]===255
      if(u<begin+landing || u>end-landing) check(landMask[i] && !wet,'Both bridge landings must be dry grass across full width')
      if(wet){
        check(!closed,'A bridge must cross one continuous water span, not islands or terraces')
        if(first<0) first=u
        last=u;totalWet++
      } else if(first>=0) closed=true
    }
    check(first>=begin+landing && last<=end-landing && last-first+1>=12,'Each bridge lane must cross at least twelve water pixels between dry landings')
    commonStart=Math.max(commonStart,first);commonEnd=Math.min(commonEnd,last)
  }
  check(commonEnd-commonStart+1>=8,'Bridge must span opposing banks, not run along a shore')
  for(let v=lo;v<=hi;v++)for(let u=begin;u<=end;u++){
    const [x,y]=xy(u,v);occupied[y*waterMask.w+x]=1
  }
  return {...g,totalWet,commonStart,commonEnd}
}
export function buildWaterwayBridges(image,waterMask,landMask,bridges,seed) {
  const occupied=new Uint8Array(image.w*image.h)
  // Validate the whole list before rendering. The original hydrology is never modified.
  const geometry=bridges.map(b=>crossing(b,waterMask,landMask,occupied))
  const deckMask=bitmap(image.w,image.h), routing=bitmap(image.w,image.h)
  for(let i=0;i<deckMask.data.length;i+=4){
    deckMask.data.set(black,i)
    routing.data.set(waterMask.data[i]===255?white:black,i)
  }
  const crossings=[]
  geometry.forEach((g,index)=>{
    const {begin,end,lo,hi,center,horizontal,xy,totalWet,commonStart,commonEnd}=g
    let passable=0,shadowPixels=0
    // Cast a short right/bottom shadow only over actual water; don't dirty the banks.
    for(let u=begin;u<=end;u++)for(let d=1;d<=3;d++){
      const [x,y]=xy(u,hi+d)
      if(x<0||x>=image.w||y<0||y>=image.h)continue
      const i=y*image.w+x
      if(occupied[i]||waterMask.data[i*4]!==255)continue
      if(d===3 && u%5===4)continue
      const before=get(image,x,y)
      if(before[0]!==waterShadow[0]||before[1]!==waterShadow[1]||before[2]!==waterShadow[2]) {
        set(image,x,y,waterShadow);shadowPixels++
      }
    }
    for(let v=lo;v<=hi;v++)for(let u=begin;u<=end;u++){
      const [x,y]=xy(u,v), p=u-begin, q=v-lo, width=hi-lo+1, length=end-begin+1
      const outside=q===0||q===width-1
      const railing=q<rail||q>=width-rail
      const post=railing&&(p===0||p===length-1||p%13<2||Math.abs(u-commonStart)<=1||Math.abs(u-commonEnd)<=1)
      const rim=p===0||p===length-1
      const plank=p%5
      const hash=(Math.imul((p/5)|0,73856093)^seed^Math.imul(q>>2,19349663))>>>0
      let shade
      if(outside) shade=0
      else if(post) shade=6
      else if(railing) shade=q===1?5:2
      else if(rim) shade=1
      else if(plank===4) shade=1
      else if(plank===0) shade=5
      else if(q===2 || q===width-3) shade=2
      else if(plank===2 && hash%11===0 && q>4&&q<width-4) shade=3
      else if((u===commonStart||u===commonEnd) && plank!==0)shade=3
      else shade=hash%9===0?2:hash%5===0?3:4
      set(image,x,y,inks[shade])
      set(deckMask,x,y,white)
      set(routing,x,y,railing?white:black)
      if(!railing)passable++
    }
    const corners=[xy(begin,lo),xy(end,hi)]
    crossings.push({
      bridge:index,axis:horizontal?'horizontal':'vertical',
      bounds:{x:corners[0][0],y:corners[0][1],width:corners[1][0]-corners[0][0]+1,height:corners[1][1]-corners[0][1]+1},
      landings:[xy(begin,center),xy(end,center)],deckWidth:hi-lo+1,
      clearWidth:hi-lo+1-2*rail,wetPixelsUnderDeck:totalWet,
      commonWaterSpan:[xy(commonStart,center),xy(commonEnd,center)],passablePixels:passable,shadowPixels
    })
  })
  return {deckMask,routing,crossings,palette:wood}
}
