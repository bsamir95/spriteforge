/* global Phaser */
'use strict'
{
  const status = document.querySelector('#status')
  const params = new URLSearchParams(location.search)
  const proof = params.has('proof')
  const physicsFps = proof && params.get('physicsFps') === '30' ? 30 : 60
  const path = (name) => 'assets/' + name
  const file = async (name) => {
    const result = await fetch(path(name))
    if (!result.ok) throw new Error('Could not load ' + name)
    return result.json()
  }
  function requireFit(ok, description) {
    if (!ok) throw new Error(description)
  }
  async function start() {
    const [scene, map, tileset] = await Promise.all(['scene.json', 'map.json', 'tileset.json'].map(file))
    if (typeof scene.name === 'string' && scene.name.trim()) {
      document.querySelector('#scene-title').textContent = scene.name
      document.title = scene.name + ' | SpriteForge'
    }
    const playerArt = scene.player
    const views = playerArt?.views
    const sets = views ? ['down', 'left', 'right', 'up'].map((facing) => views[facing]) : [playerArt?.clips]
    const uniqueFrames = new Set(), uniqueSounds = new Set()
    if (playerArt) {
      requireFit(Number.isInteger(playerArt.width) && Number.isInteger(playerArt.height) && playerArt.width > 0 && playerArt.height > 0, 'Invalid player image dimensions.')
      requireFit(Array.isArray(playerArt.anchor) && playerArt.anchor.length === 2 &&
        playerArt.anchor.every((v,i) => Number.isFinite(v) && v >= 0 && v <= [playerArt.width,playerArt.height][i]), 'Invalid player foot anchor.')
      for (const clips of sets) for (const tag of ['idle','walk', ...['dig','mine'].filter(tag => views && clips?.[tag] !== undefined)]) {
        const frames = clips?.[tag]
        requireFit(Array.isArray(frames) && frames.length > 0, 'Missing player clip: ' + tag)
        for (const {image,duration,event,sound} of frames) {
          requireFit(/^player-[0-9]+[.]png$/.test(image) && Number.isInteger(duration) && duration > 0, 'Invalid player frame.')
          requireFit(event === undefined || typeof event === 'string', 'Invalid player event.')
          uniqueFrames.add(image)
          if (sound !== undefined) {
            requireFit(typeof sound === 'string' && /^player-[0-9]+[.]wav$/.test(sound) && typeof event === 'string' && event.length, 'Invalid player sound.')
            uniqueSounds.add(sound)
          }
        }
      }
    }
    const size = scene.tileSize
    requireFit([scene, map, tileset].every(m => m.schemaVersion === 1 && m.tileSize === size) && size === 32, 'Expected the exported 32px scene format.')
    requireFit(scene.width === map.width * size && scene.height === map.height * size && map.cells.length === map.width * map.height, 'Terrain dimensions do not match the scene.')
    const definitions = new Map(tileset.tiles.map(({ id, col, row }) => [id, row * tileset.columns + col]))
    requireFit(map.cells.every(id => definitions.has(id)), 'Unknown exported map cell.')
    const tileRows = Array.from({ length: map.height }, (_, i) =>
      map.cells.slice(i * map.width, (i + 1) * map.width).map(id => definitions.get(id)))
    const cellCenter = (value) => value * size + size / 2
    const start = { x: cellCenter(scene.spawn[0]), y: cellCenter(scene.spawn[1]) }

    class ExportedScene extends Phaser.Scene {
      constructor() { super('SpriteForgeScene') }
      preload() {
        this.load.image('atlas', path('atlas.png'))
        for (const image of uniqueFrames) this.load.image(image,path(image))
        for (const sound of uniqueSounds) this.load.audio(sound, path(sound))
        scene.props.forEach((prop, i) => {
          requireFit(/^prop-[a-z0-9-]+[.]png$/i.test(prop.image), 'Invalid local prop image path.')
          this.load.image('prop-' + i, path(prop.image))
        })
        this.load.on('loaderror', ({ key }) => { throw new Error('Cannot load texture ' + key) })
      }
      create() {
        const tilemap = this.make.tilemap({ data: tileRows, tileWidth: size, tileHeight: size })
        const atlas = tilemap.addTilesetImage('atlas', 'atlas', size, size, 0, 0, 0)
        const layer = tilemap.createLayer(0, atlas, 0, 0).setDepth(-10000)
        requireFit(layer instanceof Phaser.Tilemaps.TilemapLayer, 'Native Phaser TilemapLayer creation failed.')
        const blockers = []
        const addBlocker = (x, y, width, height, key) => {
          const zone = this.add.zone(x, y, width, height)
          this.physics.add.existing(zone, true)
          blockers.push({ zone, key })
        }
        scene.blocked.forEach(([x, y], i) => addBlocker(cellCenter(x), cellCenter(y), size, size, 'tile-' + i))
        const props = scene.props.map((prop, index) => {
          if (prop.collision) addBlocker(prop.x, prop.y, prop.collision.width, prop.collision.height, 'prop-' + index)
          return this.add.image(prop.x, prop.y, 'prop-' + index).setOrigin(.5, 1).setDepth(prop.y)
        })
        this.physics.world.setBounds(0, 0, scene.width, scene.height)
        const foot = this.add.zone(start.x, start.y, 10, 10)
        this.physics.add.existing(foot)
        foot.body.setCircle(5).setCollideWorldBounds(true)
        const contacts = new Set()
        for (const { zone, key } of blockers) this.physics.add.collider(foot, zone, () => contacts.add(key))

        let clip = 'idle', frame = 0, elapsed = 0, facing = 'down', displayFacing = facing
        let acting = false, justStarted = false
        const actionEvents = []
        const getClips = () => views?.[facing] ?? playerArt?.clips
        const emitAction = (scene, index) => {
          const { event, sound } = getClips()[clip][index]
          if (!event) return
          const record = { event, clip, facing, frame: index, ...(sound ? { sound, played: this.sound.play(sound) } : {}) }
          if (proof) actionEvents.push(record)
          scene.events.emit('spriteforge:player-event', { ...record })
        }
        if (!playerArt) {
          const art = this.add.graphics()
          for (const [color, x, y, w, h] of [
            [0x263838,0,1,12,13], [0xf3d388,1,1,10,4], [0xc3874a,3,0,6,2],
            [0x4d7a84,2,5,8,5], [0x202b33,2,10,3,4], [0x202b33,7,10,3,4],
          ]) art.fillStyle(color).fillRect(x,y,w,h)
          art.generateTexture('player',12,14)
          art.destroy()
        } else {
          for (const image of uniqueFrames) {
            const texture = this.textures.get(image).getSourceImage()
            requireFit(texture.width === playerArt.width && texture.height === playerArt.height,'Player frame size changed.')
          }
        }
        const actor = this.add.image(start.x, start.y, getClips()?.idle[0].image ?? 'player').setDepth(start.y)
        if (playerArt) actor.setDisplayOrigin(...playerArt.anchor)
        else actor.setOrigin(.5,1)
        let oldX=foot.x,oldY=foot.y, sinceMove=Infinity
        const sync = (_time=0,delta=0) => {
          const moved = (oldX-foot.x)**2+(oldY-foot.y)**2 > 0.0225
          oldX=foot.x;oldY=foot.y
          if (playerArt) {
            // Rendering can run between Arcade's fixed physics steps. Hold
            // measured walk briefly across no-step renders, never inventing
            // motion from input alone, and drop straight to idle on release.
            sinceMove = moved ? 0 : sinceMove + delta
            if (acting) {
              if (justStarted) justStarted = false
              else elapsed += delta
              const list = getClips()[clip]
              while (elapsed >= list[frame].duration) {
                elapsed -= list[frame].duration
                if (frame + 1 === list.length) { acting = false; break }
                emitAction(this, ++frame)
              }
            }
            if (!acting) {
              const next = motion.lengthSq() > 0 && sinceMove < 40 ? 'walk' : 'idle'
              if (next !== clip || displayFacing !== facing) { clip=next; frame=0; elapsed=0 }
              else elapsed += delta
              const list = getClips()[clip]
              while (elapsed >= list[frame].duration) {
                elapsed -= list[frame].duration
                frame = (frame+1)%list.length
              }
            }
            displayFacing = facing
            const image = getClips()[clip][frame].image
            if (actor.texture.key !== image) actor.setTexture(image).setDisplayOrigin(...playerArt.anchor)
          }
          actor.setPosition(Math.round(foot.x), Math.round(foot.y)).setDepth(foot.y)
        }
        const arrows = this.input.keyboard.createCursorKeys()
        const keys = this.input.keyboard.addKeys('W,A,S,D,E,Q')
        const motion = new Phaser.Math.Vector2()
        this.events.on('update', () => {
          const dig = views && Phaser.Input.Keyboard.JustDown(keys.E)
          const mine = views && Phaser.Input.Keyboard.JustDown(keys.Q)
          if (!acting) {
            motion.set(Number(arrows.right.isDown || keys.D.isDown) - Number(arrows.left.isDown || keys.A.isDown),
              Number(arrows.down.isDown || keys.S.isDown) - Number(arrows.up.isDown || keys.W.isDown))
            if (views && motion.lengthSq()) {
              // Last axis wins while moving diagonally; favor vertical from a standstill.
              facing = motion.x && (!motion.y || facing === 'left' || facing === 'right')
                ? (motion.x > 0 ? 'right' : 'left') : (motion.y > 0 ? 'down' : 'up')
            }
            const action = dig && getClips().dig ? 'dig' : mine && getClips().mine ? 'mine' : null
            if (action) {
              acting = justStarted = true
              clip = action; frame = elapsed = 0
              motion.set(0, 0)
              foot.body.setVelocity(0, 0)
              emitAction(this, 0)
            }
          }
          if (acting) motion.set(0, 0)
          else motion.normalize().scale(110)
          foot.body.setVelocity(motion.x, motion.y)
        })
        this.events.on('postupdate', sync)
        const canvas = this.game.canvas
        canvas.tabIndex = 0
        canvas.addEventListener('pointerdown', () => canvas.focus())
        status.textContent = 'Phaser ' + Phaser.VERSION + ' · ' + scene.width + '×' + scene.height + ' native pixels'
        status.dataset.state = 'ready'
        if (proof) {
          window.spriteforgeProof = {
            sample: () => ({
              x: foot.x, y: foot.y, depth: actor.depth, contacts: [...contacts], world: [scene.width, scene.height],
              tilemap: layer instanceof Phaser.Tilemaps.TilemapLayer, physics: foot.body instanceof Phaser.Physics.Arcade.Body,
              cells: layer.layer.data.flat().map(tile => tile.index),
              props: props.map(prop => ({ x: prop.x, y: prop.y, depth: prop.depth, origin: [prop.originX, prop.originY] })),
              blocks: blockers.map(({zone, key}) => ({ key, x:zone.body.x, y:zone.body.y, w:zone.body.width,h:zone.body.height })),
              version: Phaser.VERSION, physicsFps,
              player: playerArt ? { clip, frame, image: actor.texture.key, anchor: [actor.displayOriginX, actor.displayOriginY], ...(views ? { facing, acting, events: actionEvents.map((item) => ({ ...item })) } : {}) } : null,
            }),
            place: (x,y,hold=false) => { contacts.clear(); foot.body.reset(x,y); foot.body.moves = !hold; oldX=foot.x;oldY=foot.y;sinceMove=Infinity; sync() },
            terrainOnly: (b) => { actor.setVisible(!b); props.forEach(prop => prop.setVisible(!b)) },
            pixel: (x,y) => [...canvas.getContext('2d').getImageData(x,y,1,1).data],
          }
        }
      }
    }
    new Phaser.Game({
      type: Phaser.CANVAS, parent: 'stage', width: scene.width, height: scene.height,
      backgroundColor: '#15201c', pixelArt: true, roundPixels: true, scene: ExportedScene,
      physics: { default:'arcade', arcade:{ debug:false, gravity:{x:0,y:0}, fixedStep:true, fps:physicsFps } },
      scale: { mode: Phaser.Scale.NONE },
    })
  }
  start().catch(error => {
    status.dataset.state = 'error'
    status.textContent = error.message
    console.error(error)
  })
}
