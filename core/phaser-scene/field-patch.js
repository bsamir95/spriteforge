// Opt-in field actions preserve legacy generated runtime byte-for-byte.
export const fieldClipTags = ['field-dig','field-water']

// Serialized verbatim into the standalone exported game.
export function validateFieldContract(scene,map,tileset) {
  const player=scene.player, field=player?.field
  const check=(ok,message)=>{if(!ok)throw new Error('Invalid native field: '+message)}
  const point=value=>Array.isArray(value)&&value.length===2&&value.every(Number.isInteger)
  const supported=['down','right'],tags=['field-dig','field-water']
  check(field&&field.mode==='down-right'&&player.carry===undefined&&player.directionMode==='eight'&&
    supported.every(direction=>player.views?.[direction]),'expected explicit down/right field actions on an eight-view player')
  check(scene.tileSize===32&&Number.isInteger(scene.width)&&Number.isInteger(scene.height)&&
    scene.width>0&&scene.height>0&&scene.width%32===0&&scene.height%32===0,'scene dimensions')
  check(Number.isFinite(player.walkProjectionY)&&player.walkProjectionY>=.25&&player.walkProjectionY<=1&&
    Number.isFinite(player.walkSpeed)&&player.walkSpeed>=1&&player.walkSpeed<=512,'walk speed/projection')
  check(point(player.anchor)&&player.anchor.every((v,i)=>v>=0&&v<=[player.width,player.height][i]),'integer actor anchor')
  check(field.dugImage==='field-dug.png'&&field.wetImage==='field-wet.png','overlay images')
  check(Array.isArray(field.cells)&&field.cells.length>=1&&field.cells.length<=64,'field cells')
  check(map&&tileset&&map.width===scene.width/32&&map.height===scene.height/32&&
    map.tileSize===32&&tileset.tileSize===32&&Array.isArray(map.grid)&&Array.isArray(map.cells)&&
    Array.isArray(tileset.tiles)&&tileset.recipe?.foreground==='soil'&&tileset.recipe?.background==='grass'&&
    ['blob47','edge16','raw256'].includes(tileset.system),'map/tileset field semantics')
  const definitions=new Map(tileset.tiles.map(tile=>[tile.id,tile]))
  const seen=new Set()
  for(const cell of field.cells){
    check(point(cell)&&cell[0]>=0&&cell[1]>=0&&cell[0]<scene.width/32&&cell[1]<scene.height/32,'invalid cell')
    const id=map.cells[cell[1]*map.width+cell[0]],tile=definitions.get(id)
    check([-1,0,1].every(dy=>[-1,0,1].every(dx=>String(map.grid[cell[1]+dy]?.[cell[0]+dx])==='1'))&&
      tile?.material==='soil'&&tile?.mask===(tileset.system==='edge16'?15:255),'field cell must be interior soil')
    const overlaps=(x,y,w,h)=>cell[0]*32<x+w&&(cell[0]+1)*32>x&&cell[1]*32<y+h&&(cell[1]+1)*32>y
    for(const prop of scene.props){
      if(prop.collision)check(!overlaps(prop.x-prop.collision.width/2,prop.y-prop.collision.height/2,prop.collision.width,prop.collision.height),'field cell overlaps prop collision')
      for(const box of prop.collisionFootprints??[])check(!overlaps(prop.x+box.dx-box.width/2,prop.y+box.dy-box.height/2,box.width,box.height),'field cell overlaps prop footprint')
    }
    const key=cell.join(',')
    check(!seen.has(key)&&!scene.blocked.some(block=>block[0]===cell[0]&&block[1]===cell[1]),'duplicate or blocked cell')
    seen.add(key)
  }
  check(field.views&&Object.keys(field.views).length===2&&supported.every(direction=>Object.hasOwn(field.views,direction)),'invalid contact view set')
  for(const [direction,clips] of Object.entries(player.views)){
    if(!supported.includes(direction))check(!tags.some(tag=>Object.hasOwn(clips,tag)),'unsupported field facing '+direction)
  }
  for(const direction of supported){
    const contact=field.views[direction],clips=player.views[direction]
    check(contact&&Object.keys(contact).length===2&&Object.hasOwn(contact,'dig')&&Object.hasOwn(contact,'water'),'invalid contact action set')
    for(const [action,event] of [['dig','dig_ground'],['water','pour']]){
      const offsets=contact[action],frames=clips['field-'+action]
      check(Array.isArray(offsets)&&offsets.length>=1&&offsets.length<=player.width*player.height&&offsets.every(point),'contact offsets')
      const offsetSet=new Set()
      for(const offset of offsets){
        check(offset[0]>=-player.anchor[0]&&offset[0]<player.width-player.anchor[0]&&
          offset[1]>=-player.anchor[1]&&offset[1]<player.height-player.anchor[1],'offset outside actor raster')
        check(!offsetSet.has(offset.join(',')),'duplicate contact offset')
        offsetSet.add(offset.join(','))
      }
      check(Array.isArray(frames)&&frames.length>=2&&frames.length<=32,'missing field action '+direction+'/'+action)
      for(const frame of frames)check(typeof frame.image==='string'&&/^player-[0-9]+[.]png$/.test(frame.image)&&
        Number.isInteger(frame.duration)&&frame.duration>=10&&frame.duration<=60000&&frame.sound===undefined&&
        (frame.event===undefined||typeof frame.event==='string'),'invalid field frame')
      const events=frames.flatMap((frame,index)=>frame.event===undefined?[]:[[frame.event,index]])
      check(events.length===1&&events[0][0]===event&&events[0][1]>0&&events[0][1]<frames.length-1,'field event sequence '+direction+'/'+action)
    }
  }
}

// The three-facing extension reuses the reviewed two-facing rules without
// changing their serialized source or accepting incomplete additional views.
// Validate the common down/right pair, then validate the left pair by passing
// its actual frames through the same structural validator.
export function validateThreeFieldContract(scene,map,tileset) {
  const player=scene.player,field=player?.field,supported=['down','left','right']
  const check=(ok,message)=>{if(!ok)throw new Error('Invalid three-facing native field: '+message)}
  const tags=['field-dig','field-water']
  check(field?.mode==='down-left-right'&&player.width===32&&player.height===32&&
    field.views&&Object.keys(field.views).length===3&&supported.every(d=>Object.hasOwn(field.views,d)&&player.views?.[d]),
    'expected exact down/left/right contacts with a native 32px actor')
  for(const [direction,clips] of Object.entries(player.views))
    if(!supported.includes(direction))check(!tags.some(tag=>Object.hasOwn(clips,tag)),'unsupported field facing '+direction)
  const {left: leftContact,...rightContacts}=field.views
  const leftClips=player.views.left,ordinaryLeft=Object.fromEntries(Object.entries(leftClips).filter(([tag])=>!tags.includes(tag)))
  const common={...player,views:{...player.views,left:ordinaryLeft},field:{...field,mode:'down-right',views:rightContacts}}
  validateFieldContract({...scene,player:common},map,tileset)
  validateFieldContract({...scene,player:{...common,views:{...common.views,right:leftClips},
    field:{...common.field,views:{down:field.views.down,right:leftContact}}}},map,tileset)
  for(const direction of supported)for(const action of ['dig','water']){
    const offsets=field.views[direction][action],frames=player.views[direction]['field-'+action]
    check(frames.length>=3,'field action needs at least three frames')
    if(action==='water')check(frames.findIndex(frame=>frame.event==='pour')+2<frames.length,'water needs three consecutive flow frames from its event')
    check(offsets.length<=128&&offsets.every(([dx,dy])=>dy>=0&&(direction==='down'?dy>0:direction==='left'?dx<0:dx>0)),
      'contact must be in front of '+direction)
  }
}

// The same raster acceptance rule runs before ZIP creation and against
// the actual decoded textures in the exported standalone game.
export function validateFieldRasters(scene,map,tileset,getRaster) {
  const field=scene.player.field, check=(ok,message)=>{if(!ok)throw new Error('Invalid native field raster: '+message)}
  const overlays=[getRaster(field.dugImage),getRaster(field.wetImage)]
  for(const overlay of overlays){
    check(overlay.w===32&&overlay.h===32,'overlay dimensions')
    let visible=false
    for(let i=3;i<overlay.data.length;i+=4){
      const alpha=overlay.data[i]
      check(alpha===0||alpha===255,'overlay must have binary alpha')
      visible ||= alpha===255
    }
    check(visible,'empty overlay')
  }
  const atlas=getRaster('atlas.png')
  const definitions=new Map(tileset.tiles.map(tile=>[tile.id,tile]))
  const path=scene.pathOverlay?getRaster('path-overlay.png'):null
  if(path)check(path.w===scene.width&&path.h===scene.height,'path overlay dimensions')
  const props=scene.props.map(prop=>{
    const raster=getRaster(prop.image),anchor=prop.anchor??[raster.w/2,raster.h]
    check(raster.w===prop.width&&raster.h===prop.height,'prop dimensions')
    return {x:Math.floor(prop.x-anchor[0]),y:prop.y-anchor[1],w:raster.w,h:raster.h}
  })
  for(const [col,row] of field.cells){
    const x=col*32,y=row*32, tile=definitions.get(map.cells[row*map.width+col])
    check(!props.some(p=>x<p.x+p.w&&x+32>p.x&&y<p.y+p.h&&y+32>p.y),'cell overlaps placed prop')
    if(path)for(let py=y;py<y+32;py++)for(let px=x;px<x+32;px++)
      check(!path.data[(py*path.w+px)*4+3],'cell overlaps visible path')
    check(tile&&tile.col>=0&&tile.row>=0&&(tile.col+1)*32<=atlas.w&&(tile.row+1)*32<=atlas.h,'tile atlas rectangle')
    const differs=[false,false,false]
    for(let v=0;v<32;v++)for(let u=0;u<32;u++){
      const ai=((tile.row*32+v)*atlas.w+tile.col*32+u)*4,oi=(v*32+u)*4
      for(let c=0;c<4;c++){
        const base=atlas.data[ai+c],dug=overlays[0].data[oi+3]?overlays[0].data[oi+c]:base,wet=overlays[1].data[oi+3]?overlays[1].data[oi+c]:base
        if(u<4||v<4||u>=28||v>=28)check(base===dug&&base===wet,'soil four-pixel perimeter changed')
        differs[0] ||= base!==dug;differs[1] ||= base!==wet;differs[2] ||= dug!==wet
      }
    }
    check(differs.every(Boolean),'bare, dug, wet must be distinct')
  }
}

export function applyFieldRuntime(source, three=false) {
  function replaceOnce(search,replacement){
    const at=source.indexOf(search)
    if(at<0||source.indexOf(search,at+search.length)>=0)throw new Error('Phaser field runtime anchor changed: '+search.slice(0,64))
    source=source.replace(search,replacement)
  }
  replaceOnce('    const uniqueFrames = new Set(), uniqueSounds = new Set()',`    const uniqueFrames = new Set(), uniqueSounds = new Set()
    const validateFieldContract = ${validateFieldContract.toString()}
    ${three?`const validateThreeFieldContract = ${validateThreeFieldContract.toString()}
    validateThreeFieldContract(scene,map,tileset)`:'validateFieldContract(scene,map,tileset)'}
    const field = playerArt.field`)
  replaceOnce('    const size = scene.tileSize',`    for(const direction of ${three?"['down','left','right']":"['down','right']"}) for(const tag of ${JSON.stringify(fieldClipTags)}) for(const frame of views[direction][tag]) uniqueFrames.add(frame.image)
    const size = scene.tileSize`)
  replaceOnce('        for (const image of uniqueFrames) this.load.image(image,path(image))',`        this.load.image(field.dugImage,path(field.dugImage))
        this.load.image(field.wetImage,path(field.wetImage))
        for (const image of uniqueFrames) this.load.image(image,path(image))`)
  replaceOnce('      create() {',`      create() {
        // Native actor positions are explicitly rounded by sync; Phaser Canvas
        // roundPixels would enlarge each image by half a texel.
        this.cameras.main.setRoundPixels(false)`)
  replaceOnce('        const blockers = []',`        const validateFieldRasters = ${validateFieldRasters.toString()}
        const textureNames=new Map(scene.props.map((prop,index)=>[prop.image,'prop-'+index]))
        textureNames.set('atlas.png','atlas')
        if(scene.pathOverlay)textureNames.set('path-overlay.png','path-overlay')
        validateFieldRasters(scene,map,tileset,image=>{
          const texture=this.textures.get(textureNames.get(image)??image).getSourceImage()
          const canvas=document.createElement('canvas')
          canvas.width=texture.width;canvas.height=texture.height
          const context=canvas.getContext('2d')
          context.drawImage(texture,0,0)
          return {w:canvas.width,h:canvas.height,data:context.getImageData(0,0,canvas.width,canvas.height).data}
        })
        const fieldCells=new Map(field.cells.map(([x,y])=>[x+','+y,{x,y,state:'bare',sprite:null}]))
        let fieldTarget=null,fieldAction=null,fieldFacing=null,fieldAnchor=null
        const blockers = []`)
  replaceOnce('        const getClips = () => views?.[facing] ?? playerArt?.clips',`        const getClips = () => views?.[facing] ?? playerArt?.clips
        const fieldInteraction = action => {
          const offsets=field.views[facing]?.[action]
          if(!offsets)return null
          const x=Math.round(foot.x), y=Math.round(foot.y)
          const keys=offsets.map(([dx,dy])=>Math.floor((x+dx)/size)+','+Math.floor((y+dy)/size))
          const key=keys[0]
          if(!keys.every(value=>value===key))return null
          const cell=fieldCells.get(key)
          if(!cell||cell.state!==(action==='dig'?'bare':'dug'))return null
          fieldTarget=cell;fieldAction=action;fieldFacing=facing;fieldAnchor=[x,y]
          return 'field-'+action
        }
        const fieldEvent = event => {
          if(!fieldTarget||clip!=='field-'+fieldAction)return
          if(event!==(fieldAction==='dig'?'dig_ground':'pour'))return
          const x=Math.round(foot.x),y=Math.round(foot.y)
          requireFit(fieldFacing===facing&&fieldAnchor&&fieldAnchor[0]===x&&fieldAnchor[1]===y&&
            field.views[facing][fieldAction].every(([dx,dy])=>Math.floor((x+dx)/size)===fieldTarget.x&&Math.floor((y+dy)/size)===fieldTarget.y)&&
            fieldTarget.state===(fieldAction==='dig'?'bare':'dug'),'Unexpected field contact')
          fieldTarget.state=fieldAction==='dig'?'dug':'wet'
          const image=fieldAction==='dig'?field.dugImage:field.wetImage
          if(fieldTarget.sprite)fieldTarget.sprite.setTexture(image).setOrigin(0)
          else fieldTarget.sprite=this.add.image(fieldTarget.x*size,fieldTarget.y*size,image).setOrigin(0).setDepth(-9998)
        }
        const fieldFinish = () => { fieldTarget=null;fieldAction=null;fieldFacing=null;fieldAnchor=null }`)
  replaceOnce('          if (!event) return',`          if (!event) return
          fieldEvent(event)`)
  replaceOnce('                if (frame + 1 === list.length) { acting = false; break }','                if (frame + 1 === list.length) { acting = false; fieldFinish(); break }')
  replaceOnce("this.input.keyboard.addKeys('W,A,S,D,E,Q')",`this.input.keyboard.addKeys('W,A,S,D,E,Q,R')
        let fieldDigPending=false,fieldWaterPending=false
        keys.E.on('down',()=>{fieldDigPending=true})
        keys.R.on('down',()=>{fieldWaterPending=true})`)
  replaceOnce('          const dig = views && Phaser.Input.Keyboard.JustDown(keys.E)',`          const fieldDig=fieldDigPending,fieldWater=fieldWaterPending
          fieldDigPending=fieldWaterPending=false`)
  replaceOnce("            const action = dig && getClips().dig ? 'dig' : mine && getClips().mine ? 'mine' : null",`            const action = fieldDig!==fieldWater ? (motion.lengthSq()===0 ? fieldInteraction(fieldDig?'dig':'water') : null) :
              !fieldDig&&!fieldWater&&mine&&getClips().mine ? 'mine' : null`)
  replaceOnce('              version: Phaser.VERSION, physicsFps,',`              version: Phaser.VERSION, physicsFps,
              field: {
                cells: [...fieldCells.values()].map(({x,y,state})=>({x,y,state})),
                target: fieldTarget?[fieldTarget.x,fieldTarget.y]:null,
                action: fieldAction, facing: fieldFacing
              },`)
  return source
}
