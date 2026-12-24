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
