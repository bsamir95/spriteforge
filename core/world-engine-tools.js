import {z,register} from './registry.js'
import {worldSchema,worldExample,renderWorld} from './terrain-world.js'
import {worldEngineFiles} from './world-engine-project.js'
import {zip} from './pack.js'
register('terrain.world.engine_export','Export the composed terrain as standalone Godot/Phaser graph-step demo or Tiled raster and route objects. Connected bridge routes are validated between dry graph anchors; not native tilemap or free movement.',{recipe:worldSchema,target:z.enum(['godot','phaser','tiled']).default('godot')},{recipe:worldExample,target:'godot'},(_,{recipe,target})=>{
 const data=worldEngineFiles(renderWorld(recipe),target)
 return {data:Buffer.from(zip(Object.fromEntries(Object.entries(data).map(([name,value])=>[name,typeof value==='string'?Buffer.from(value):value])))).toString('base64'),mimeType:'application/zip',fileName:'terrain-world-'+target+'.zip'}
},'read')
