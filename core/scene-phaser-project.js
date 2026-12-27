// Offline playable scene export uses the exact reviewed upstream browser build.
import { readFileSync } from 'node:fs'
import { phaserVendor } from './phaser-runtime-vendor.js'
import { extendedFootprints } from './building-scene-placement.js'
import { jsonFile } from './pack.js'
import { decode } from './raster.js'
import { animatedPropFiles, applyAnimatedPropRuntime } from './phaser-scene/animated-prop-patch.js'
import { eightScenePlayerDirections } from '../public/scene-player-clips.js'
import { applyCarryRuntime, applyThreeCarryRuntime, carryClipTags, validateCarryContract, validateThreeCarryContract } from './phaser-scene/carry-patch.js'

import { applyCultivationRuntime, cultivationClipTags, validateCultivationContract, validateCultivationRasters } from './phaser-scene/cultivation-patch.js'
import { applyFieldRuntime, fieldClipTags, validateFieldContract, validateThreeFieldContract, validateFieldRasters } from './phaser-scene/field-patch.js'

const runtimeFiles = ['README.md', 'index.html', 'game.js', 'serve.mjs']
let runtime
function projectBoilerplate() {
  if (runtime) return runtime
  const { script, license } = phaserVendor()
  runtime = {
    ...Object.fromEntries(runtimeFiles.map(file => [file, readFileSync(new URL('./phaser-scene/' + file, import.meta.url))])),
    'vendor/phaser.min.js': script,
    'vendor/PHASER-LICENSE.md': license,
  }
  return runtime
}

function pngBytes(bytes, label) {
  if (!(bytes instanceof Uint8Array) || !bytes.byteLength) throw new Error('Missing Phaser scene PNG: ' + label)
  return Buffer.from(bytes)
}

export function scenePhaserProjectFiles({ manifest, tileset, map, atlas, props = {}, playerFrames = {}, playerAudio = {}, pathOverlay }) {
  if (!Array.isArray(manifest?.props) || !tileset || !map) throw new Error('Phaser export requires a native tilemap scene.')
  const output = {
    ...Object.fromEntries(Object.entries(projectBoilerplate()).map(([name, bytes]) => [name, Buffer.from(bytes)])),
    'assets/scene.json': jsonFile(manifest),
    'assets/tileset.json': jsonFile(tileset),
    'assets/map.json': jsonFile(map),
    'assets/atlas.png': pngBytes(atlas,'atlas.png'),
  }
  if (manifest.pathOverlay) {
    if (manifest.pathOverlay.image !== 'path-overlay.png') throw new Error('Invalid path overlay image')
    output['assets/path-overlay.png']=pngBytes(pathOverlay,'path-overlay.png')
    output['game.js']=Buffer.from(output['game.js'].toString('utf8')
      .replace('    const playerArt = scene.player', `    requireFit(scene.pathOverlay && scene.pathOverlay.image==='path-overlay.png' &&
      scene.pathOverlay.width===scene.width && scene.pathOverlay.height===scene.height,'Invalid path overlay metadata.')
    const pathOverlayError = (message) => {
      status.dataset.state = 'error'
      status.textContent = message
    }
    const playerArt = scene.player`)
      .replace("this.load.image('atlas', path('atlas.png'))", `this.load.image('atlas', path('atlas.png'))
        this.load.image('path-overlay',path('path-overlay.png'))`)
      .replace("this.load.on('loaderror', ({ key }) => { throw new Error('Cannot load texture ' + key) })", `this.load.on('loaderror', ({ key }) => {
          if (key === 'path-overlay') return pathOverlayError('Cannot load path overlay PNG.')
          throw new Error('Cannot load texture ' + key)
        })`)
      .replace('      create() {', `      create() {
        if (status.dataset.state === 'error') return
        if (!this.textures.exists('path-overlay')) return pathOverlayError('Cannot load path overlay PNG.')
        const overlaySource = this.textures.get('path-overlay').getSourceImage()
        if (!overlaySource || overlaySource.width!==scene.width || overlaySource.height!==scene.height)
          return pathOverlayError('Path overlay dimensions do not match world.')`)
      .replace('        const blockers = []', `        this.add.image(0,0,'path-overlay').setOrigin(0).setDepth(-9999)
        const blockers = []`))
  }
  if(manifest.player?.walkSpeed!==undefined){
    output['game.js']=Buffer.from(output['game.js'].toString('utf8')
      .replace('    const playerArt = scene.player',`    const playerArt = scene.player
    const walkSpeed = playerArt?.walkSpeed
    requireFit(Number.isFinite(walkSpeed) && walkSpeed>=1 && walkSpeed<=512,'Invalid player walk speed.')`)
      .replace('motion.normalize().scale(110)','motion.normalize().scale(walkSpeed)'))
  }
  if(manifest.player?.walkProjectionY!==undefined){
    if(manifest.player.walkSpeed===undefined)throw new Error('Walk projection Y requires an explicit walk speed')
    output['game.js']=Buffer.from(output['game.js'].toString('utf8')
      .replace("    requireFit(Number.isFinite(walkSpeed) && walkSpeed>=1 && walkSpeed<=512,'Invalid player walk speed.')",`    requireFit(Number.isFinite(walkSpeed) && walkSpeed>=1 && walkSpeed<=512,'Invalid player walk speed.')
    const walkProjectionY = playerArt?.walkProjectionY
    requireFit(Number.isFinite(walkProjectionY) && walkProjectionY>=0.25 && walkProjectionY<=1,'Invalid player walk projection Y.')`)
      .replace('else motion.normalize().scale(walkSpeed)',`else {
            motion.normalize().scale(walkSpeed)
            motion.y *= walkProjectionY
          }`)
      .replace('(oldX-foot.x)**2+(oldY-foot.y)**2 > 0.0225','(oldX-foot.x)**2+(oldY-foot.y)**2 > 0.00000001'))
  }
  if(manifest.player?.directionMode==='eight'){
    const directions=eightScenePlayerDirections, views=manifest.player.views
    if(!views||Object.keys(views).length!==directions.length||!directions.every(direction=>Object.hasOwn(views,direction)))
      throw new Error('Eight-direction playback requires all eight views')
    for(const action of ['dig','mine']){
      const count=directions.filter(direction=>Object.hasOwn(views[direction],action)).length
      if(count!==0&&count!==directions.length)throw new Error('Incomplete eight-direction action: '+action)
    }
    output['game.js']=Buffer.from(output['game.js'].toString('utf8')
      .replace("    const sets = views ? ['down', 'left', 'right', 'up'].map((facing) => views[facing]) : [playerArt?.clips]",`    const directions = ${JSON.stringify(directions)}
    requireFit(playerArt?.directionMode === 'eight' && views && Object.keys(views).length===8 && directions.every(direction=>Object.hasOwn(views,direction)),'Invalid eight-direction player views.')
    const sets = directions.map(facing => views[facing])
    for (const action of ['dig','mine']) {
      const count = sets.filter(view=>view && Object.hasOwn(view,action)).length
      requireFit(count===0 || count===8,'Incomplete eight-direction action.')
    }`)
      .replace(`              // Last axis wins while moving diagonally; favor vertical from a standstill.
              facing = motion.x && (!motion.y || facing === 'left' || facing === 'right')
                ? (motion.x > 0 ? 'right' : 'left') : (motion.y > 0 ? 'down' : 'up')`,`              // Decide direction on ground input before projecting screen Y.
              facing = motion.x && motion.y
                ? (motion.y > 0 ? 'down-' : 'up-') + (motion.x > 0 ? 'right' : 'left')
                : motion.x ? (motion.x > 0 ? 'right' : 'left') : (motion.y > 0 ? 'down' : 'up')`)
      .replace('(oldX-foot.x)**2+(oldY-foot.y)**2 > 0.0225','(oldX-foot.x)**2+(oldY-foot.y)**2 > 0.00000001'))
  }
  if(manifest.player?.runSpeed!==undefined){
    const {runSpeed,walkSpeed,directionMode,views}=manifest.player
    const runDirections=directionMode==='eight'?eightScenePlayerDirections:['down','left','right','up']
    if((directionMode!==undefined&&directionMode!=='eight')||!Number.isFinite(walkSpeed)||walkSpeed<1||walkSpeed>512||
       !Number.isFinite(runSpeed)||runSpeed<=walkSpeed||runSpeed>512||
       !views||Object.keys(views).length!==runDirections.length||runDirections.some(d=>!Array.isArray(views[d]?.run)||views[d].run.length<2||views[d].run.length>32))
      throw new Error('Run requires a faster explicit speed and looping frames in every linked direction')
    output['game.js']=Buffer.from(output['game.js'].toString('utf8')
      .replace('    const views = playerArt?.views',`    const runSpeed = playerArt?.runSpeed
    requireFit(Number.isFinite(runSpeed) && runSpeed>walkSpeed && runSpeed<=512,'Invalid player Run speed.')
    const views = playerArt?.views`)
      .replace("['idle','walk', ...['dig','mine'].filter", "['idle','walk','run', ...['dig','mine'].filter")
      .replace("requireFit(Array.isArray(frames) && frames.length > 0, 'Missing player clip: ' + tag)",
        "requireFit(Array.isArray(frames) && frames.length > 0 && (tag!=='run'||frames.length>=2 && frames.length<=32), 'Missing or invalid player clip: ' + tag)")
      .replace('motion.normalize().scale(walkSpeed)','motion.normalize().scale(arrows.shift.isDown ? runSpeed : walkSpeed)')
      .replace("const next = motion.lengthSq() > 0 && sinceMove < 40 ? 'walk' : 'idle'",
        "const next = motion.lengthSq() > 0 && sinceMove < 40 ? (arrows.shift.isDown ? 'run' : 'walk') : 'idle'"))
    // Cardinal opt-in needs its own runtime manifest guard and low-speed motion epsilon;
    // the existing eight-direction output already includes both.
    if(directionMode===undefined)output['game.js']=Buffer.from(output['game.js'].toString('utf8')
      .replace('    const views = playerArt?.views',`    const views = playerArt?.views
    requireFit(views && Object.keys(views).length===4 && ['down','left','right','up'].every(direction=>Object.hasOwn(views,direction)),'Invalid four-direction Run player views.')`)
      .replace('(oldX-foot.x)**2+(oldY-foot.y)**2 > 0.0225','(oldX-foot.x)**2+(oldY-foot.y)**2 > 0.00000001'))
  }
  if (manifest.props.some(prop => prop.anchor)) {
    const legacy = "return this.add.image(prop.x, prop.y, 'prop-' + index).setOrigin(.5, 1).setDepth(prop.y)"
    const authored = `const sprite = this.add.image(prop.x, prop.y, 'prop-' + index)
          const anchor = prop.anchor ?? [sprite.width / 2, sprite.height]
          requireFit(Array.isArray(anchor) && anchor.length === 2 && anchor.every(Number.isFinite) &&
            anchor[0] >= 0 && anchor[0] <= sprite.width && anchor[1] >= 0 && anchor[1] <= sprite.height, 'Invalid native prop anchor.')
          return sprite.setOrigin(anchor[0] / sprite.width, anchor[1] / sprite.height).setDepth(prop.y)`
    output['game.js'] = Buffer.from(output['game.js'].toString('utf8').replace(legacy, authored))
  }
  if (manifest.props.some(prop => prop.collisionFootprints)) {
    const legacy = "if (prop.collision) addBlocker(prop.x, prop.y, prop.collision.width, prop.collision.height, 'prop-' + index)"
    const extended=manifest.props.some(prop=>extendedFootprints(prop.collisionFootprints))
    const local = `${legacy}
          if (prop.collisionFootprints !== undefined) {
            requireFit(!prop.collision && Array.isArray(prop.collisionFootprints) && prop.collisionFootprints.length >= 1 && prop.collisionFootprints.length <= ${extended?32:4}, 'Invalid local prop footprints.')
            prop.collisionFootprints.forEach((box,i) => {
              requireFit(box && ${extended?'[box.dx,box.dy].every(n=>Number.isFinite(n)&&Number.isInteger(2*n)) && [box.width,box.height].every(Number.isInteger)':'[box.dx,box.dy,box.width,box.height].every(Number.isInteger)'} &&
                Math.abs(box.dx)<=256 && Math.abs(box.dy)<=256 && box.width>=1 && box.width<=${extended?256:64} && box.height>=1 && box.height<=${extended?256:64}, 'Invalid local prop footprint.')
              const x=prop.x+box.dx,y=prop.y+box.dy
              requireFit(x-box.width/2>=0 && y-box.height/2>=0 && x+box.width/2<=scene.width && y+box.height/2<=scene.height, 'Local prop footprint outside map.')
              addBlocker(x,y,box.width,box.height,'prop-'+index+':'+i)
            })
          }`
    output['game.js']=Buffer.from(output['game.js'].toString('utf8').replace(legacy,local))
  }
  const threeCarry = manifest.player?.carry?.mode === 'three'
  if (manifest.player?.carry !== undefined) {
    if (threeCarry) validateThreeCarryContract(manifest)
    else {
      if (manifest.player.carry?.mode !== undefined) throw new Error('Unsupported Phaser carry mode')
      validateCarryContract(manifest)
    }
    const frontRuntime = applyCarryRuntime(output['game.js'].toString('utf8'))
    output['game.js'] = Buffer.from(threeCarry ? applyThreeCarryRuntime(frontRuntime) : frontRuntime)
    const html = output['index.html'].toString('utf8')
    const walkHelp = '<kbd>↑ ↓ ← →</kbd> or <kbd>W A S D</kbd> to walk'
    if (!html.includes(walkHelp)) throw new Error('Phaser carry controls markup changed')
    const carryHelp = threeCarry ?
      '<br><kbd>F</kbd> pick up / put down crate · while holding: <kbd>← ↓ →</kbd> or <kbd>A S D</kbd>, no diagonals; approach the dropped crate from its matching direction' :
      '<br><kbd>F</kbd> pick up / put down crate · while holding: <kbd>↓</kbd> or <kbd>S</kbd> only'
    output['index.html'] = Buffer.from(html.replace(walkHelp, walkHelp + carryHelp))
  }
  const threeField = manifest.player?.field?.mode === 'down-left-right'
  const cultivation = manifest.player?.field?.cultivation !== undefined
  if (manifest.player?.field !== undefined) {
    if(!cultivation&&Object.values(manifest.player.views??{}).some(view=>cultivationClipTags.some(tag=>Object.hasOwn(view,tag))))throw new Error('Cultivation clips require explicit field cultivation')
    if(threeField)validateThreeFieldContract(manifest,map,tileset)
    else validateFieldContract(manifest,map,tileset)
    const fieldRuntime=applyFieldRuntime(output['game.js'].toString('utf8'),threeField)
    if(cultivation)validateCultivationContract(manifest)
    output['game.js'] = Buffer.from(cultivation?applyCultivationRuntime(fieldRuntime):fieldRuntime)
    const html = output['index.html'].toString('utf8'), walkHelp = '<kbd>↑ ↓ ← →</kbd> or <kbd>W A S D</kbd> to walk'
    if (!html.includes(walkHelp)) throw new Error('Phaser field controls markup changed')
    output['index.html'] = Buffer.from(html.replace(walkHelp, walkHelp +
      (threeField?'<br><kbd>E</kbd> till nominated soil · <kbd>R</kbd> water tilled soil · stop facing down, left or right and align the tool with one field cell':'<br><kbd>E</kbd> till nominated soil · <kbd>R</kbd> water tilled soil · stop facing down or right and align the tool with one field cell')))
    if(cultivation)output['index.html']=Buffer.from(output['index.html'].toString('utf8').replace(walkHelp,walkHelp+'<br><kbd>T</kbd> sow dug/wet soil · <kbd>H</kbd> gather nominated ripe crop · stand at the exact front-facing plot root'))
    for (const image of [manifest.player.field.dugImage, manifest.player.field.wetImage,...(cultivation?[manifest.player.field.cultivation.seedImage,manifest.player.field.cultivation.cropImage]:[])]) {
      const bytes = props instanceof Map ? props.get(image) : props[image]
      const png=pngBytes(bytes,image)
      const raster=decode(png,32)
      if(raster.w!==32||raster.h!==32)throw new Error('Invalid field overlay dimensions: '+image)
      output['assets/' + image] = png
    }
    if(cultivation)validateCultivationRasters(manifest,image=>{
      const source=image.startsWith('player-')?playerFrames:props
      return decode(pngBytes(source instanceof Map?source.get(image):source[image],image))
    })
    validateFieldRasters(manifest,map,tileset,image=>{
      const bytes=image==='atlas.png'?atlas:image==='path-overlay.png'?pathOverlay:props instanceof Map?props.get(image):props[image]
      return decode(pngBytes(bytes,image))
    })
  }
  for (const { image } of manifest.props) {
    if (typeof image !== 'string' || !/^prop-[a-z0-9-]+[.]png$/i.test(image)) throw new Error('Invalid Phaser scene prop filename')
    const bytes = props instanceof Map ? props.get(image) : props[image]
    output['assets/' + image] = pngBytes(bytes,image)
  }
  if (manifest.props.some(prop=>prop.animation!==undefined)) {
    if(manifest.player?.carry!==undefined||manifest.player?.field!==undefined)
      throw new Error('Animated decorations are not supported with specialized carry/field scenes')
    for(const [name,data] of animatedPropFiles(manifest,props))output['assets/'+name]=data
    output['game.js']=Buffer.from(applyAnimatedPropRuntime(output['game.js'].toString('utf8'),manifest.props.some(p=>p.animation?.collisionMode==='fixed-root')))
  }
  if (threeCarry) {
    for (const direction of ['left','right']) {
      const image = manifest.player.carry.variants[direction].image
      const bytes = props instanceof Map ? props.get(image) : props[image]
      output['assets/' + image] = pngBytes(bytes,image)
    }
  }
  if (manifest.player) {
    const views = manifest.player.views
    const sets = views ? (manifest.player.directionMode==='eight'?eightScenePlayerDirections:['down', 'left', 'right', 'up']).map((facing) => views[facing]) : [manifest.player.clips]
    for (const clips of sets) for (const tag of ['idle', 'walk', ...(manifest.player.runSpeed!==undefined?['run']:[]), ...['dig','mine'].filter(tag => views && clips?.[tag] !== undefined), ...(manifest.player.carry !== undefined && (clips === views?.down || threeCarry && (clips === views?.left || clips === views?.right)) ? carryClipTags : []), ...(manifest.player.field !== undefined && (clips === views?.down || clips === views?.right || threeField&&clips===views?.left) ? fieldClipTags : []), ...(cultivation&&clips===views?.down?cultivationClipTags:[])]) {
      const frames = clips?.[tag]
      if (!Array.isArray(frames) || !frames.length) throw new Error('Phaser player requires idle and walk frames')
      for (const { image, sound } of frames) {
        if (typeof image !== 'string' || !/^player-[0-9]+[.]png$/.test(image)) throw new Error('Invalid Phaser player frame filename')
        const bytes = playerFrames instanceof Map ? playerFrames.get(image) : playerFrames[image]
        output['assets/' + image] = pngBytes(bytes,image)
        if (sound !== undefined) {
          if (typeof sound !== 'string' || !/^player-[0-9]+[.]wav$/.test(sound)) throw new Error('Invalid Phaser player sound filename')
          const wav = playerAudio instanceof Map ? playerAudio.get(sound) : playerAudio[sound]
          if (!(wav instanceof Uint8Array) || !wav.byteLength) throw new Error('Missing Phaser player WAV: ' + sound)
          output['assets/' + sound] = Buffer.from(wav)
        }
      }
    }
  }
  return output
}
