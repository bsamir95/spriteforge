/* global Phaser */
'use strict'
{
  const status = document.querySelector('#status')
  const proof = new URLSearchParams(location.search).has('proof')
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

        const art = this.add.graphics()
        for (const [color, x, y, w, h] of [
          [0x263838,0,1,12,13], [0xf3d388,1,1,10,4], [0xc3874a,3,0,6,2],
          [0x4d7a84,2,5,8,5], [0x202b33,2,10,3,4], [0x202b33,7,10,3,4],
        ]) art.fillStyle(color).fillRect(x,y,w,h)
        art.generateTexture('player',12,14)
        art.destroy()
        const actor = this.add.image(start.x, start.y, 'player').setOrigin(.5,1).setDepth(start.y)
        const sync = () => actor.setPosition(Math.round(foot.x), Math.round(foot.y)).setDepth(foot.y)
        const arrows = this.input.keyboard.createCursorKeys()
        const keys = this.input.keyboard.addKeys('W,A,S,D')
        const motion = new Phaser.Math.Vector2()
        this.events.on('update', () => {
          motion.set(Number(arrows.right.isDown || keys.D.isDown) - Number(arrows.left.isDown || keys.A.isDown),
            Number(arrows.down.isDown || keys.S.isDown) - Number(arrows.up.isDown || keys.W.isDown)).normalize().scale(110)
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
              version: Phaser.VERSION,
            }),
            place: (x,y,hold=false) => { contacts.clear(); foot.body.reset(x,y); foot.body.moves = !hold; sync() },
            terrainOnly: (b) => { actor.setVisible(!b); props.forEach(prop => prop.setVisible(!b)) },
            pixel: (x,y) => [...canvas.getContext('2d').getImageData(x,y,1,1).data],
          }
        }
      }
    }
    new Phaser.Game({
      type: Phaser.CANVAS, parent: 'stage', width: scene.width, height: scene.height,
      backgroundColor: '#15201c', pixelArt: true, roundPixels: true, scene: ExportedScene,
      physics: { default:'arcade', arcade:{ debug:false, gravity:{x:0,y:0}, fixedStep:true } },
      scale: { mode: Phaser.Scale.NONE },
    })
  }
  start().catch(error => {
    status.dataset.state = 'error'
    status.textContent = error.message
    console.error(error)
  })
}
