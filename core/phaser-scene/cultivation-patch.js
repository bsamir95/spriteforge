// Explicit three-facing cultivation. Legacy field serialization stays untouched.
export const cultivationClipTags=['field-plant','field-harvest']

// Serialized verbatim into the generated standalone game.
export function validateCultivationContract(scene) {
  const player=scene.player,field=player?.field,c=field?.cultivation
  const check=(ok,message)=>{if(!ok)throw new Error('Invalid native cultivation: '+message)}
  const exact=(o,keys)=>o&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k))
  const point=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isInteger)
  check(field?.mode==='down-left-right'&&exact(c,['seedImage','cropImage','ripeCells','actions'])&&
    c.seedImage==='field-seed.png'&&c.cropImage==='field-crop.png','expected explicit three-facing cultivation with seed/crop images')
  check(Array.isArray(c.ripeCells)&&c.ripeCells.length<=field.cells.length,'invalid ripe cells')
  const ripeKeys=new Set()
  for(const cell of c.ripeCells){
    check(point(cell)&&field.cells.some(p=>p[0]===cell[0]&&p[1]===cell[1])&&!ripeKeys.has(cell.join(',')),'duplicate or non-field ripe cell')
    ripeKeys.add(cell.join(','))
  }
  check(exact(c.actions,['plant','harvest']),'expected exact cultivation action set')
  for(const [direction,clips] of Object.entries(player.views)){
    if(direction!=='down')check(!['field-plant','field-harvest'].some(tag=>Object.hasOwn(clips,tag)),'unsupported cultivation facing '+direction)
  }
  for(const [name,event] of [['plant','plant_seed'],['harvest','harvest_grasp']]){
    const action=c.actions[name],frames=player.views.down['field-'+name]
    check(exact(action,['offsets','root','event'])&&action.event===event&&point(action.root)&&
      action.root.every(n=>n>=0&&n<32),'invalid '+name+' actor root or event')
    check(Array.isArray(action.offsets)&&action.offsets.length>=1&&action.offsets.length<=128&&action.offsets.every(point),'invalid '+name+' offsets')
    if(name==='plant')check(action.offsets.length===3,'expected settled three-pixel seed')
    const seen=new Set()
    for(const offset of action.offsets){
      check(!seen.has(offset.join(','))&&offset.every((n,i)=>n+action.root[i]>=4&&n+action.root[i]<28&&
        n+player.anchor[i]>=0&&n+player.anchor[i]<32),'duplicate or out of bounds '+name+' offset')
      seen.add(offset.join(','))
    }
    check(Array.isArray(frames)&&frames.length>=3&&frames.length<=32,'invalid '+name+' frame count')
    for(const frame of frames)check(frame&&typeof frame.image==='string'&&/^player-[0-9]+[.]png$/.test(frame.image)&&
      Number.isInteger(frame.duration)&&frame.duration>=10&&frame.duration<=60000&&frame.sound===undefined&&
      (frame.event===undefined||typeof frame.event==='string'),'invalid '+name+' frame')
    const events=frames.flatMap((f,i)=>f.event===undefined?[]:[[f.event,i]])
    check(events.length===1&&events[0][0]===event&&events[0][1]>0&&events[0][1]<frames.length-1,'invalid '+name+' event sequence')
    if(name==='plant')check(events[0][1]>=2&&events[0][1]+3<frames.length,'missing authored plant release/settle/recover phases')
  }
}

// Raster coordinates are exact authored local positions. An alpha support
// mismatch would make the engine's world item appear at the wrong pixel.
export function validateCultivationRasters(scene,getRaster) {
  const c=scene.player.field.cultivation
  const check=(ok,message)=>{if(!ok)throw new Error('Invalid native cultivation raster: '+message)}
  for(const [name,image] of [['plant',c.seedImage],['harvest',c.cropImage]]){
    const action=c.actions[name],raster=getRaster(image)
    check(raster.w===32&&raster.h===32&&raster.data.length===32*32*4,'invalid '+name+' dimensions')
    const expected=new Set(action.offsets.map(([dx,dy])=>(dy+action.root[1])*32+dx+action.root[0]))
    const present=new Set()
    for(let i=0;i<1024;i++){
      const alpha=raster.data[i*4+3]
      check(alpha===0||alpha===255,'invalid '+name+' alpha')
      if(alpha===255)present.add(i)
    }
    check(present.size===expected.size&&[...present].every(p=>expected.has(p)),'world '+name+' image must match exact contact support')
    for(const frame of scene.player.views.down['field-'+name]){
      const actor=getRaster(frame.image)
      check(actor.w===32&&actor.h===32&&actor.data.length===32*32*4,'invalid '+name+' actor frame dimensions')
      let opaque=0
      for(let i=3;i<actor.data.length;i+=4){check(actor.data[i]===0||actor.data[i]===255,'invalid '+name+' actor alpha');if(actor.data[i]===255)opaque++}
      check(opaque>0,'empty '+name+' actor frame')
    }
  }
}

export function applyCultivationRuntime(source) {
  function replaceOnce(search,replacement){
    const at=source.indexOf(search)
    if(at<0||source.indexOf(search,at+search.length)>=0)throw new Error('Phaser cultivation runtime anchor changed: '+search.slice(0,64))
    source=source.replace(search,replacement)
  }
  replaceOnce('    validateThreeFieldContract(scene,map,tileset)',`    validateThreeFieldContract(scene,map,tileset)
    const validateCultivationContract = ${validateCultivationContract.toString()}
    validateCultivationContract(scene)
    const cultivation=playerArt.field.cultivation`)
  replaceOnce('    const size = scene.tileSize',`    for(const tag of ${JSON.stringify(cultivationClipTags)})for(const frame of views.down[tag])uniqueFrames.add(frame.image)
    const size = scene.tileSize`)
  replaceOnce('        for (const image of uniqueFrames) this.load.image(image,path(image))',`        this.load.image(cultivation.seedImage,path(cultivation.seedImage))
        this.load.image(cultivation.cropImage,path(cultivation.cropImage))
        for (const image of uniqueFrames) this.load.image(image,path(image))`)
  replaceOnce('        const fieldCells=new Map(field.cells.map(([x,y])=>[x+\',\'+y,{x,y,state:\'bare\',sprite:null}]))',`        const validateCultivationRasters = ${validateCultivationRasters.toString()}
        validateCultivationRasters(scene,image=>{
          const texture=this.textures.get(image).getSourceImage(),canvas=document.createElement('canvas')
          canvas.width=texture.width;canvas.height=texture.height
          const context=canvas.getContext('2d');context.drawImage(texture,0,0)
          return {w:canvas.width,h:canvas.height,data:context.getImageData(0,0,canvas.width,canvas.height).data}
        })
        const fieldCells=new Map(field.cells.map(([x,y])=>[x+','+y,{x,y,state:'bare',sprite:null,item:null}]))
        const soil=(cell,image)=>{
          if(cell.sprite)cell.sprite.setTexture(image).setOrigin(0)
          else cell.sprite=this.add.image(cell.x*size,cell.y*size,image).setOrigin(0).setDepth(-9998)
        }
        const item=(cell,image)=>{
          if(cell.item){cell.item.destroy();cell.item=null}
          if(image)cell.item=this.add.image(cell.x*size,cell.y*size,image).setOrigin(0).setDepth(-9997)
        }
        for(const [x,y] of cultivation.ripeCells){
          const cell=fieldCells.get(x+','+y)
          cell.state='ripe';soil(cell,field.wetImage);item(cell,cultivation.cropImage)
        }`)
  const start=source.indexOf('        const fieldInteraction = action => {'),end=source.indexOf('        const fieldFinish = () =>',start)
  if(start<0||end<0)throw new Error('Phaser cultivation field state anchor changed')
  source=source.slice(0,start)+`        const actionSpec=(face,action)=>action==='plant'||action==='harvest'?(face==='down'?cultivation.actions[action]:null):
          field.views[face]?.[action]?{offsets:field.views[face][action],event:action==='dig'?'dig_ground':'pour'}:null
        const validState=(action,state)=>action==='dig'?state==='bare':action==='water'?state==='dug'||state==='planted':
          action==='plant'?state==='dug'||state==='wet':action==='harvest'?state==='ripe':false
        const matchTarget=(face,action,x,y)=>{
          const spec=actionSpec(face,action)
          if(!spec)return null
          const keys=spec.offsets.map(([dx,dy])=>Math.floor((x+dx)/size)+','+Math.floor((y+dy)/size))
          if(!keys.every(key=>key===keys[0]))return null
          const cell=fieldCells.get(keys[0])
          if(!cell||!validState(action,cell.state)||spec.root&&(x!==cell.x*size+spec.root[0]||y!==cell.y*size+spec.root[1]))return null
          return cell
        }
        const fieldInteraction=action=>{
          const x=Math.round(foot.x),y=Math.round(foot.y),cell=matchTarget(facing,action,x,y)
          if(!cell)return null
          fieldTarget=cell;fieldAction=action;fieldFacing=facing;fieldAnchor=[x,y]
          return 'field-'+action
        }
        const fieldEvent=event=>{
          if(!fieldTarget||clip!=='field-'+fieldAction||event!==actionSpec(fieldFacing,fieldAction)?.event)return
          const x=Math.round(foot.x),y=Math.round(foot.y)
          requireFit(fieldFacing===facing&&fieldAnchor&&fieldAnchor[0]===x&&fieldAnchor[1]===y&&
            matchTarget(facing,fieldAction,x,y)===fieldTarget,'Unexpected cultivation contact')
          if(fieldAction==='dig'){fieldTarget.state='dug';soil(fieldTarget,field.dugImage)}
          else if(fieldAction==='water'){
            fieldTarget.state=fieldTarget.state==='planted'?'watered':'wet';soil(fieldTarget,field.wetImage)
          }else if(fieldAction==='plant'){fieldTarget.state=fieldTarget.state==='wet'?'watered':'planted';item(fieldTarget,cultivation.seedImage)}
          else if(fieldAction==='harvest'){fieldTarget.state='harvested';item(fieldTarget,null)}
        }
`+source.slice(end)
  replaceOnce("this.input.keyboard.addKeys('W,A,S,D,E,Q,R')", "this.input.keyboard.addKeys('W,A,S,D,E,Q,R,T,H')")
  replaceOnce("        keys.R.on('down',()=>{fieldWaterPending=true})",`        keys.R.on('down',()=>{fieldWaterPending=true})
        let fieldPlantPending=false,fieldHarvestPending=false
        keys.T.on('down',()=>{fieldPlantPending=true})
        keys.H.on('down',()=>{fieldHarvestPending=true})`)
  replaceOnce('          fieldDigPending=fieldWaterPending=false',`          const fieldPlant=fieldPlantPending,fieldHarvest=fieldHarvestPending
          fieldDigPending=fieldWaterPending=fieldPlantPending=fieldHarvestPending=false
          const requestedFields=[fieldDig&&'dig',fieldWater&&'water',fieldPlant&&'plant',fieldHarvest&&'harvest'].filter(Boolean)`)
  replaceOnce("            const action = fieldDig!==fieldWater ? (motion.lengthSq()===0 ? fieldInteraction(fieldDig?'dig':'water') : null) :\n              !fieldDig&&!fieldWater&&mine&&getClips().mine ? 'mine' : null",
    "            const action = requestedFields.length===1&&!mine&&motion.lengthSq()===0 ? fieldInteraction(requestedFields[0]) :\n              requestedFields.length===0&&mine&&getClips().mine ? 'mine' : null")
  return source
}
