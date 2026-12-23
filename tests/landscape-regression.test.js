import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {renderWorld} from '../core/terrain-world.js'
import {digest} from '../core/store.js'
import {png,get} from '../core/raster.js'
const legacy=JSON.parse(readFileSync(new URL('./fixtures/legacy-terrain-landscape-31f3caa.json',import.meta.url),'utf8'))
test('landscape additions preserve exact 31f3caa terrain, routing and legal graph edges',()=>{
 const p=renderWorld(legacy)
 assert.equal(digest(p.image.data),'40522bc8d33d87125c61dd700e0b34e57f199cf1465d8816521909b124c23b23')
 assert.equal(digest(p.routing.data),'d0779aa3b2ba411b2d2f7a41f361727c590d064995d95624f2dd3905d1dd28a8')
 assert.equal(digest(png(p.image)),'7002d6e36190d4289b5e94f4c079fea7be9a2eb244cb2f713fdd8c4253314fb4')
 for(const [[x,y],[u,v]] of p.metadata.links)for(let i=0;i<=32;i++)assert.equal(get(p.routing,x*32+16+(u-x)*i,y*32+16+(v-y)*i)[0],0)
})
