import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {renderWorld} from '../core/terrain-world.js'
import {digest} from '../core/store.js'
import {prepareWorldWaterMotion,worldWaterMotionAtlas} from '../core/world-water-motion.js'
import {png,get} from '../core/raster.js'
const legacy=JSON.parse(readFileSync(new URL('./fixtures/legacy-terrain-landscape-31f3caa.json',import.meta.url),'utf8'))
test('landscape additions preserve exact 31f3caa terrain, routing and legal graph edges',()=>{
 const p=renderWorld(legacy)
 assert.equal(digest(p.image.data),'40522bc8d33d87125c61dd700e0b34e57f199cf1465d8816521909b124c23b23')
 assert.equal(digest(p.routing.data),'d0779aa3b2ba411b2d2f7a41f361727c590d064995d95624f2dd3905d1dd28a8')
 assert.equal(digest(png(p.image)),'7002d6e36190d4289b5e94f4c079fea7be9a2eb244cb2f713fdd8c4253314fb4')
 for(const [[x,y],[u,v]] of p.metadata.links)for(let i=0;i<=32;i++)assert.equal(get(p.routing,x*32+16+(u-x)*i,y*32+16+(v-y)*i)[0],0)
})
const terrace={version:1,elevation:{version:1,heights:['1111111111','1122222211','1122222211','1122222211','1111111111','1111111111'],rise:18,seed:93,rock:'sandstone',relief:'organic',artRevision:2,ramps:[],lateralRamps:[{x:2,y:3,direction:'west'},{x:7,y:3,direction:'east'}]}}
test('independent level-two terrace keeps both lateral exits and top trails separate from cliff',()=>{
 const p=renderWorld(terrace)
 const path={level:2,points:[{x:106,y:66,width:10},{x:153,y:70,width:12},{x:206,y:72,width:10}]}
 const q=renderWorld({...terrace,elevatedPaths:[path]})
 assert.deepEqual(p.routing.data,q.routing.data);assert.deepEqual(p.metadata.links,q.metadata.links)
 assert.deepEqual(q.image.data,renderWorld(q.recipe).image.data)
 assert.ok(q.metadata.elevatedPath.paintedPixels>500)
 for(const [a,b] of [[[1,3],[2,3]],[[2,3],[3,3]],[[6,3],[7,3]],[[7,3],[8,3]]])assert.ok(q.metadata.links.some(([u,v])=>JSON.stringify([u,v])===JSON.stringify([a,b])))
 for(const [a,b] of [[[2,2],[2,3]],[[2,3],[2,4]],[[7,2],[7,3]],[[7,3],[7,4]]])assert.ok(!q.metadata.links.some(([u,v])=>JSON.stringify([u,v])===JSON.stringify([a,b])))
 for(let i=0;i<q.image.data.length;i+=4)if(!q.elevatedPathMask.data[i+3])assert.equal(q.image.data.readUInt32LE(i),p.image.data.readUInt32LE(i))
 assert.throws(()=>renderWorld({...terrace,elevatedPaths:[{...path,points:[{x:48,y:64,width:10},...path.points]}]}))
})

test('independent double-level waterfall-only world blocks both cells and reserves all static pixels',()=>{
 const {recipe}=JSON.parse(readFileSync(new URL('./fixtures/landscape-fall-only-2level.json',import.meta.url),'utf8'))
 const w=renderWorld(recipe),p=prepareWorldWaterMotion(recipe),{frames}=worldWaterMotionAtlas(p)
 assert.equal(w.metadata.waterfall.dropLevels,2);assert.equal(w.metadata.waterfall.dropPixels,36)
 assert.equal(new Set(frames.map(f=>digest(f.data))).size,6)
 assert.deepEqual(p.world.routing.data,w.routing.data)
 assert.deepEqual(renderWorld(w.recipe).image.data,w.image.data)
 for(const edge of w.metadata.links)for(const [x,y] of edge)assert.ok(!(x===2&&(y===1||y===2)))
 for(let i=0;i<w.image.data.length;i+=4)if(!p.mask.data[i])for(const f of frames)assert.equal(f.data.readUInt32LE(i),w.image.data.readUInt32LE(i))
})
