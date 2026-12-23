import {register} from './registry.js'
import {worldSchema,worldExample} from './terrain-world.js'
import {worldMotionGodotFiles} from './world-motion-godot.js'
import {zip} from './pack.js'
register('terrain.world.motion_godot_export','Export opt-in Godot animated mixed-world demo using real six-frame atlas and unchanged route runtime; not a native TileMap.',{recipe:worldSchema},{recipe:worldExample},(_,{recipe})=>{
 const files=worldMotionGodotFiles(recipe)
 return {data:Buffer.from(zip(Object.fromEntries(Object.entries(files).map(([name,value])=>[name,typeof value==='string'?Buffer.from(value):value])))).toString('base64'),mimeType:'application/zip',fileName:'terrain-world-motion-godot.zip'}
},'read')
