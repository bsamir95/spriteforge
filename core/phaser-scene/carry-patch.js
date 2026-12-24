// Inject carry-only support into the frozen Phaser export. The legacy source
// and any scene without an explicit carry contract remain byte-identical.
export const carryClipTags = ['floor-pickup','floor-putdown','carry-idle','carry-walk']

// Kept self-contained: exported to the browser alongside the runtime so the
// generator and browser reject the same malformed carry manifests.
export function validateCarryContract(scene) {
  const player = scene.player, carry = player?.carry
  if (carry === undefined) return
  const check = (ok, message) => { if (!ok) throw new Error('Invalid player carry: ' + message) }
  const point = (value) => Array.isArray(value) && value.length === 2 && value.every(Number.isInteger)
  const facing = player.views?.down
  check(carry && player.directionMode === 'eight' && carry.facing === 'down' && facing, 'expected explicit eight directions with front actions')
  check(Number.isFinite(player.walkProjectionY) && player.walkProjectionY >= .25 && player.walkProjectionY <= 1, 'walk projection')
  check(Number.isFinite(player.walkSpeed) && player.walkSpeed >= 1 && player.walkSpeed <= 512 &&
    Number.isFinite(carry.carrySpeed) && carry.carrySpeed >= 1 && carry.carrySpeed <= player.walkSpeed, 'speed')
  check(Number.isInteger(carry.propIndex) && carry.propIndex >= 0 && carry.propIndex < scene.props.length, 'prop index')
  const prop = scene.props[carry.propIndex]
  check(!prop.collision && !prop.collisionFootprints && point(prop.anchor), 'carry prop must be a static noncolliding explicitly anchored sprite')
  check(point(carry.floorOffset) && carry.floorOffset[1] > 0 && point(carry.objectAnchor) && prop.anchor.every((value,i) => value === carry.objectAnchor[i]), 'native offsets and object anchor')
  const clipTags = ['floor-pickup','floor-putdown','carry-idle','carry-walk']
  for (const tag of clipTags) {
    const frames = facing[tag]
    check(Array.isArray(frames) && frames.length >= (tag === 'carry-idle' ? 1 : 2) && frames.length <= 32, 'missing clip ' + tag)
    for (const frame of frames) {
      check(typeof frame.image === 'string' && /^player-[0-9]+[.]png$/.test(frame.image) && Number.isInteger(frame.duration) && frame.duration >= 10 && frame.duration <= 60000 && frame.sound === undefined, 'frame')
      check(frame.ownership === 'world' || frame.ownership === 'held', 'ownership')
      check(point(frame.objectOffset), 'object offset')
      if (frame.ownership === 'world') check(frame.objectOffset.every((value,i) => value === carry.floorOffset[i]), 'world object must remain at authored floor offset')
      check(frame.event === undefined || typeof frame.event === 'string', 'event')
    }
  }
  const actions = [['floor-pickup','crate_grasp','crate_lifted','world','held'],['floor-putdown','crate_grounded','crate_release','held','world']]
  for (const [tag,event1,event2,before,after] of actions) {
    const frames = facing[tag]
    const events = frames.flatMap((frame,index) => frame.event === undefined ? [] : [[frame.event,index]])
    check(events.length === 2 && events[0][0] === event1 && events[1][0] === event2 && events[1][1] > events[0][1] && events[0][1] > 0 && events[1][1] < frames.length - 1, 'event sequence ' + tag)
    const switchAt = tag === 'floor-pickup' ? events[0][1] : events[1][1]
    check(frames.every((frame,i) => frame.ownership === (i < switchAt ? before : after)), 'event/ownership mismatch ' + tag)
    check(frames[switchAt].objectOffset.every((value,i) => value === carry.floorOffset[i]), 'object must meet floor exactly at ownership switch')
    if (tag === 'floor-putdown') check(frames.slice(events[0][1]).every(frame => frame.objectOffset.every((value,i) => value === carry.floorOffset[i])), 'grounded frames must remain at floor offset')
    else check(frames[events[1][1]].objectOffset[1] < carry.floorOffset[1], 'lift event must lift the object')
  }
  for (const tag of ['carry-idle','carry-walk']) check(facing[tag].every(frame => frame.ownership === 'held' && frame.event === undefined), 'held looping clip ' + tag)
}

// All anchors are native integer pixels. Runtime position of the player body
// can be fractional from the physics integrator; use the displayed rounded
// anchor rather than moving the body/prop to manufacture a successful grip.
export function applyCarryRuntime(source) {
  function replaceOnce(search, replacement) {
    if (typeof search === 'string') {
      const at = source.indexOf(search)
      if (at < 0 || source.indexOf(search,at+search.length) >= 0) throw new Error('Phaser carry runtime anchor changed: ' + search.slice(0,64))
    } else if ([...source.matchAll(new RegExp(search.source, 'g'))].length !== 1) throw new Error('Phaser carry runtime anchor changed: ' + search.source)
    source = source.replace(search,replacement)
  }
  replaceOnce('    const uniqueFrames = new Set(), uniqueSounds = new Set()',`    const uniqueFrames = new Set(), uniqueSounds = new Set()
    const validateCarryContract = ${validateCarryContract.toString()}
    validateCarryContract(scene)
    const carry = playerArt.carry`)
  replaceOnce('    const size = scene.tileSize',`    for (const tag of ${JSON.stringify(carryClipTags)}) for (const frame of views.down[tag]) uniqueFrames.add(frame.image)
    const size = scene.tileSize`)
  replaceOnce('        const actionEvents = []',`        const actionEvents = []
        const carriedProp = props[carry.propIndex]
        const crateTexture = carriedProp.texture.getSourceImage()
        requireFit(crateTexture && carry.objectAnchor[0] >= 0 && carry.objectAnchor[0] <= crateTexture.width &&
          carry.objectAnchor[1] >= 0 && carry.objectAnchor[1] <= crateTexture.height, 'Invalid carry object anchor.')
        requireFit(carriedProp.displayOriginX === carry.objectAnchor[0] && carriedProp.displayOriginY === carry.objectAnchor[1], 'Invalid carry prop origin.')
        let carryState = 'world', carryOwnership = 'world', carryDropTarget = null
        const carryGround = () => [Math.round(foot.x) + carry.floorOffset[0], Math.round(foot.y) + carry.floorOffset[1]]
        const canDrop = ([x,y]) => {
          const left = x - carry.objectAnchor[0], top = y - carry.objectAnchor[1]
          const right = left + crateTexture.width, bottom = top + crateTexture.height
          if (left < 0 || top < 0 || right > scene.width || bottom > scene.height) return false
          return !blockers.some(({zone}) => {
            const body = zone.body
            return left < body.x + body.width && right > body.x && top < body.y + body.height && bottom > body.y
          })
        }
        const canPick = () => {
          const [x,y] = carryGround()
          return facing === 'down' && carryState === 'world' && carryOwnership === 'world' && carriedProp.x === x && carriedProp.y === y && canDrop([x,y])
        }
        const carryInteraction = () => {
          if (canPick()) {
            carryState = 'picking'
            return 'floor-pickup'
          }
          if (carryState === 'held' && facing === 'down') {
            const destination = carryGround()
            if (canDrop(destination)) {
              carryDropTarget = destination
              carryState = 'putting'
              return 'floor-putdown'
            }
          }
          return null
        }
        const carryFrame = (entry) => {
          if (!entry?.ownership) return
          if (entry.event === 'crate_grasp') {
            requireFit(carryState === 'picking' && carryOwnership === 'world', 'Unexpected crate grasp.')
            carryOwnership = 'held'
            carriedProp.setVisible(false)
          } else if (entry.event === 'crate_release') {
            requireFit(carryState === 'putting' && carryOwnership === 'held' && carryDropTarget, 'Unexpected crate release.')
            carryOwnership = 'world'
            carriedProp.setPosition(...carryDropTarget).setDepth(carryDropTarget[1]).setVisible(true)
          }
          requireFit(carryOwnership === entry.ownership, 'Carry frame ownership mismatch.')
        }
        const carryFinish = (tag) => {
          if (tag === 'floor-pickup') {
            requireFit(carryState === 'picking' && carryOwnership === 'held', 'Pickup ended before grasp.')
            carryState = 'held'
          } else if (tag === 'floor-putdown') {
            requireFit(carryState === 'putting' && carryOwnership === 'world', 'Putdown ended before release.')
            carryState = 'world'
            carryDropTarget = null
          }
        }`)
  replaceOnce('          const { event, sound } = getClips()[clip][index]',`          const entry = getClips()[clip][index]
          carryFrame(entry)
          const { event, sound } = entry`)
  replaceOnce('                if (frame + 1 === list.length) { acting = false; break }','                if (frame + 1 === list.length) { acting = false; carryFinish(clip); break }')
  replaceOnce('let oldX=foot.x,oldY=foot.y, sinceMove=Infinity','let oldX=foot.x,oldY=foot.y, sinceMove=Infinity, sinceCarryMove=Infinity')
  replaceOnce('          oldX=foot.x;oldY=foot.y',`          // Ignore tiny collision depenetration and distinguish actual forward
          // displacement from input intent or off-axis body correction.
          const carryMoved = carryState === 'held' && foot.y-oldY > carry.carrySpeed * playerArt.walkProjectionY / physicsFps * .05
          sinceCarryMove = carryMoved ? 0 : sinceCarryMove + delta
          oldX=foot.x;oldY=foot.y`)

  replaceOnce(/              const next = motion\.lengthSq\(\) > 0 && sinceMove < 40 \? [^\n]+/,line=>line.replace('const next = ','const worldNext = ')+`\n              const next = carryState === 'held' ? (motion.y > 0 && sinceCarryMove < 40 && !foot.body.blocked.down && !foot.body.touching.down ? 'carry-walk' : 'carry-idle') : worldNext`)
  replaceOnce("this.input.keyboard.addKeys('W,A,S,D,E,Q')", `this.input.keyboard.addKeys('W,A,S,D,E,Q,F')
        let carryInteractPending = false
        keys.F.on('down', () => { carryInteractPending = true })`)
  replaceOnce("          const mine = views && Phaser.Input.Keyboard.JustDown(keys.Q)",`          const mine = views && Phaser.Input.Keyboard.JustDown(keys.Q)
          const interact = carryInteractPending
          carryInteractPending = false`)
  replaceOnce('            if (views && motion.lengthSq()) {',`            if (carryState === 'held' && (motion.x !== 0 || motion.y < 0)) motion.set(0,0)
            if (views && motion.lengthSq()) {`)
  replaceOnce("            const action = dig && getClips().dig ? 'dig' : mine && getClips().mine ? 'mine' : null",`            const action = interact ? carryInteraction() : carryState === 'world' ?
              (dig && getClips().dig ? 'dig' : mine && getClips().mine ? 'mine' : null) : null`)
  replaceOnce(/motion\.normalize\(\)\.scale\(([^\n]+)\)/,(_whole,existing)=>`motion.normalize().scale(carryState === 'held' ? carry.carrySpeed : (${existing}))`)
  replaceOnce('              version: Phaser.VERSION, physicsFps,',`              version: Phaser.VERSION, physicsFps,
              carry: { state: carryState, ownership: carryOwnership, propIndex: carry.propIndex,
                x: carriedProp.x, y: carriedProp.y, visible: carriedProp.visible,
                dropTarget: carryDropTarget ? [...carryDropTarget] : null,
                objectOffset: getClips()?.[clip]?.[frame]?.objectOffset ?? null },`)
  replaceOnce('oldX=foot.x;oldY=foot.y;sinceMove=Infinity; sync()', 'oldX=foot.x;oldY=foot.y;sinceMove=Infinity;sinceCarryMove=Infinity; sync()')
  replaceOnce('terrainOnly: (b) => { actor.setVisible(!b); props.forEach(prop => prop.setVisible(!b)) }','terrainOnly: (b) => { actor.setVisible(!b); props.forEach((prop,index) => prop.setVisible(!b && (index !== carry.propIndex || carryOwnership === \'world\'))) }')
  return source
}

// Three-direction mode is a separate additive contract and patch. Do not
// alter validateCarryContract/applyCarryRuntime: their serialized code is
// part of the frozen original front-only export.
export function validateThreeCarryContract(scene) {
  const player = scene.player, carry = player?.carry
  const check = (ok, message) => { if (!ok) throw new Error('Invalid three-direction carry: ' + message) }
  const point = (value) => Array.isArray(value) && value.length === 2 && value.every(Number.isInteger)
  const equal = (a,b) => point(a) && point(b) && a.every((value,i)=>value===b[i])
  const directions = ['down','left','right']
  check(carry && carry.mode === 'three' && player.directionMode === 'eight' && carry.facing === 'down' &&
    directions.every(direction=>player.views?.[direction]), 'expected explicit three authored actions on an eight-view player')
  const clipTags=['floor-pickup','floor-putdown','carry-idle','carry-walk']
  for (const [direction, clips] of Object.entries(player.views)) {
    if (!directions.includes(direction)) check(!clipTags.some(tag=>Object.hasOwn(clips,tag)), 'unsupported carry facing '+direction)
  }
  check(Number.isFinite(player.walkProjectionY) && player.walkProjectionY >= .25 && player.walkProjectionY <= 1, 'walk projection')
  check(Number.isFinite(player.walkSpeed) && player.walkSpeed >= 1 && player.walkSpeed <= 512 &&
    Number.isFinite(carry.carrySpeed) && carry.carrySpeed >= 1 && carry.carrySpeed <= player.walkSpeed, 'speed')
  check(Number.isInteger(carry.propIndex) && carry.propIndex >= 0 && carry.propIndex < scene.props.length, 'prop index')
  const prop=scene.props[carry.propIndex],variants=carry.variants
  check(!prop.collision && !prop.collisionFootprints && point(prop.anchor), 'carry prop must be a static noncolliding explicitly anchored sprite')
  check(variants && Object.keys(variants).length===3 && directions.every(direction=>Object.hasOwn(variants,direction)), 'missing or extra ground variants')
  for (const direction of directions) {
    const variant=variants[direction], facing=player.views[direction]
    const expectedImage=direction==='down' ? 'prop-'+carry.propIndex+'.png' : 'carry-ground-'+direction+'.png'
    check(variant && variant.image===expectedImage && Number.isInteger(variant.width) && Number.isInteger(variant.height) &&
      variant.width>0 && variant.height>0 && variant.width<=256 && variant.height<=256, 'ground variant '+direction)
    check(point(variant.objectAnchor) && variant.objectAnchor[0]>=0 && variant.objectAnchor[0]<=variant.width &&
      variant.objectAnchor[1]>=0 && variant.objectAnchor[1]<=variant.height && point(variant.floorOffset) && variant.floorOffset[1]>0, 'ground variant anchor '+direction)
    check(direction==='down' ? variant.floorOffset[1]>0 : direction==='left' ? variant.floorOffset[0]<0 : variant.floorOffset[0]>0, 'front/side floor offset '+direction)
    if(direction==='down')check(equal(carry.floorOffset,variant.floorOffset) && equal(carry.objectAnchor,variant.objectAnchor) &&
      equal(prop.anchor,variant.objectAnchor) && prop.image===variant.image && prop.width===variant.width && prop.height===variant.height,
    'initial ground prop must match authored down variant')
    for(const tag of clipTags){
      const frames=facing[tag]
      check(Array.isArray(frames) && frames.length >= (tag==='carry-idle'?1:2) && frames.length<=32,'missing clip '+direction+'/'+tag)
      for(const frame of frames){
        check(typeof frame.image==='string' && /^player-[0-9]+[.]png$/.test(frame.image) &&
          Number.isInteger(frame.duration) && frame.duration>=10 && frame.duration<=60000 && frame.sound===undefined,'frame')
        check(frame.ownership==='world'||frame.ownership==='held','ownership')
        check(point(frame.objectOffset),'object offset')
        if(frame.ownership==='world')check(equal(frame.objectOffset,variant.floorOffset),'world object must stay at authored floor offset')
        check(frame.event===undefined||typeof frame.event==='string','event')
      }
    }
    for(const [tag,event1,event2,before,after] of [['floor-pickup','crate_grasp','crate_lifted','world','held'],['floor-putdown','crate_grounded','crate_release','held','world']]){
      const frames=facing[tag],events=frames.flatMap((frame,index)=>frame.event===undefined?[]:[[frame.event,index]])
      check(events.length===2&&events[0][0]===event1&&events[1][0]===event2&&
        events[0][1]>0&&events[1][1]>events[0][1]&&events[1][1]<frames.length-1,'event sequence '+direction+'/'+tag)
      const switchAt=tag==='floor-pickup'?events[0][1]:events[1][1]
      check(frames.every((frame,i)=>frame.ownership===(i<switchAt?before:after)),'event/ownership mismatch '+direction+'/'+tag)
      check(equal(frames[switchAt].objectOffset,variant.floorOffset),'object must meet floor exactly at ownership switch')
      if(tag==='floor-putdown')check(frames.slice(events[0][1]).every(frame=>equal(frame.objectOffset,variant.floorOffset)),'grounded frames must stay at authored floor offset')
      else check(frames[events[1][1]].objectOffset[1]<variant.floorOffset[1],'lift event must lift object')
    }
    for(const tag of ['carry-idle','carry-walk'])check(facing[tag].every(frame=>frame.ownership==='held'&&frame.event===undefined),'held looping clip '+direction+'/'+tag)
  }
}

/** Apply solely to already generated front carry runtime when mode is three. */
export function applyThreeCarryRuntime(source) {
  function replaceOnce(search,replacement) {
    if(typeof search==='string'){
      const at=source.indexOf(search)
      if(at<0||source.indexOf(search,at+search.length)>=0)throw new Error('Phaser three-direction carry anchor changed: '+search.slice(0,64))
    }else if([...source.matchAll(new RegExp(search.source,'g'))].length!==1)throw new Error('Phaser three-direction carry anchor changed: '+search.source)
    source=source.replace(search,replacement)
  }
  // Phaser 4 Canvas roundPixels expands frame dimensions by half a
  // texel, which rasterizes an extra edge row/column at native scale.
  // Actor sync already rounds positions and authored ground props are integral.
  replaceOnce('      create() {', `      create() {
        this.cameras.main.setRoundPixels(false)`)
  replaceOnce('    const validateCarryContract = '+validateCarryContract.toString(),
    '    const validateCarryContract = '+validateThreeCarryContract.toString())
  replaceOnce('    for (const tag of '+JSON.stringify(carryClipTags)+') for (const frame of views.down[tag]) uniqueFrames.add(frame.image)',`    for (const direction of ['down','left','right']) for (const tag of ${JSON.stringify(carryClipTags)}) for (const frame of views[direction][tag]) uniqueFrames.add(frame.image)`)
  replaceOnce('        for (const image of uniqueFrames) this.load.image(image,path(image))',`        for (const direction of ['left','right']) {
          const image=carry.variants[direction].image
          this.load.image(image,path(image))
        }
        for (const image of uniqueFrames) this.load.image(image,path(image))`)
  replaceOnce(/        const crateTexture = carriedProp\.texture\.getSourceImage\(\)\n[\s\S]*?        const carryFrame = \(entry\) => \{/, `        const carryTextureKeys = {down:'prop-'+carry.propIndex,left:carry.variants.left.image,right:carry.variants.right.image}
        for(const direction of ['down','left','right']){
          const variant=carry.variants[direction],texture=this.textures.get(carryTextureKeys[direction]).getSourceImage()
          requireFit(texture && texture.width===variant.width && texture.height===variant.height,'Carry ground texture size changed: '+direction)
        }
        requireFit(carriedProp.displayOriginX === carry.objectAnchor[0] && carriedProp.displayOriginY === carry.objectAnchor[1], 'Invalid carry prop origin.')
        let carryState = 'world', carryOwnership = 'world', carryDropTarget = null, carryWorldFacing = carry.facing, carryDropFacing = null, carryActionFacing = null
        const carryGround = (direction=facing) => {
          const offset=carry.variants[direction].floorOffset
          return [Math.round(foot.x)+offset[0],Math.round(foot.y)+offset[1]]
        }
        const canDrop = ([x,y],direction=facing) => {
          const variant=carry.variants[direction]
          const left=x-variant.objectAnchor[0],top=y-variant.objectAnchor[1]
          const right=left+variant.width,bottom=top+variant.height
          if(left<0||top<0||right>scene.width||bottom>scene.height)return false
          return !blockers.some(({zone}) => {
            const body=zone.body
            return left<body.x+body.width&&right>body.x&&top<body.y+body.height&&bottom>body.y
          })
        }
        const canPick = () => {
          if(carryState!=='world'||carryOwnership!=='world'||!carriedProp.visible||facing!==carryWorldFacing)return false
          const [x,y]=carryGround()
          return carriedProp.x===x&&carriedProp.y===y&&canDrop([x,y])
        }
        const carryInteraction = () => {
          if(canPick()){
            carryState='picking'
            carryActionFacing=facing
            return 'floor-pickup'
          }
          if(carryState==='held'&&Object.hasOwn(carry.variants,facing)){
            const destination=carryGround()
            if(canDrop(destination)){
              carryDropTarget=destination
              carryDropFacing=facing
              carryActionFacing=facing
              carryState='putting'
              return 'floor-putdown'
            }
          }
          return null
        }
        const carryFrame = (entry) => {`)
  replaceOnce('          if (!entry?.ownership) return',`          if (!entry?.ownership) return
          requireFit(carryActionFacing===facing,'Carry action changed facing.')`)
  replaceOnce('            carriedProp.setPosition(...carryDropTarget).setDepth(carryDropTarget[1]).setVisible(true)',`            requireFit(carryDropFacing===facing,'Carry release changed facing.')
            const variant=carry.variants[carryDropFacing]
            carriedProp.setTexture(carryTextureKeys[carryDropFacing]).setDisplayOrigin(...variant.objectAnchor)
              .setPosition(...carryDropTarget).setDepth(carryDropTarget[1]).setVisible(true)
            carryWorldFacing=carryDropFacing`)
  replaceOnce("            carryState = 'held'","            carryState = 'held'\n            carryActionFacing = null")
  replaceOnce("            carryDropTarget = null","            carryDropTarget = null\n            carryDropFacing = null\n            carryActionFacing = null")
  replaceOnce("          const carryMoved = carryState === 'held' && foot.y-oldY > carry.carrySpeed * playerArt.walkProjectionY / physicsFps * .05\n          sinceCarryMove = carryMoved ? 0 : sinceCarryMove + delta",`          const carryStep = carry.carrySpeed / physicsFps * .05
          const carryMoved = carryState==='held' && (facing==='down' ? foot.y-oldY > carryStep*playerArt.walkProjectionY :
            facing==='left' ? oldX-foot.x > carryStep : facing==='right' ? foot.x-oldX > carryStep : false)
          sinceCarryMove = carryMoved ? 0 : facing!==displayFacing ? Infinity : sinceCarryMove + delta`)
  replaceOnce("              const next = carryState === 'held' ? (motion.y > 0 && sinceCarryMove < 40 && !foot.body.blocked.down && !foot.body.touching.down ? 'carry-walk' : 'carry-idle') : worldNext",`              const carryAxisMotion = facing==='down' ? motion.y>0 : facing==='left' ? motion.x<0 : facing==='right' ? motion.x>0 : false
              const next = carryState==='held' ? (carryAxisMotion && sinceCarryMove<40 && !foot.body.blocked[facing] && !foot.body.touching[facing] ? 'carry-walk' : 'carry-idle') : worldNext`)
  replaceOnce("            if (carryState === 'held' && (motion.x !== 0 || motion.y < 0)) motion.set(0,0)", "            if (carryState==='held' && (motion.y<0 || motion.x!==0 && motion.y!==0)) motion.set(0,0)")
  replaceOnce('                dropTarget: carryDropTarget ? [...carryDropTarget] : null,',`                dropTarget: carryDropTarget ? [...carryDropTarget] : null, dropFacing: carryDropFacing,
                worldFacing: carryWorldFacing, worldImage: carry.variants[carryWorldFacing].image,
                worldSize: [carriedProp.width,carriedProp.height], objectAnchor: [carriedProp.displayOriginX,carriedProp.displayOriginY],
                texture: carriedProp.texture.key,`)
  return source
}
