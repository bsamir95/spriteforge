// Original manually authored native bell stand; no generator.
// Every geometric piece is drawn via existing SDK raster operations.
import {studio} from '../../sdk.js'
import {mkdir,writeFile} from 'node:fs/promises'
import {resolve,join} from 'node:path'
import {PNG} from 'pngjs'
import assert from 'node:assert/strict'
const out=resolve(process.argv[2]??'sample/pro-reference-workflow-h')
await mkdir(out,{recursive:true})
const sdk=studio({database:':memory:'})
const run=async(tool,args={})=>(await sdk.call(tool,args)).result
const projectId=(await run('project.create',{name:'Bell stand hand-drawn native study'})).id
const go=(tool,args={})=>run(tool,{projectId,...args})
const {asset}=await go('asset.create',{name:'Village bell stand',width:48,height:56,category:'Props'})
const rows=[]
const P=(color,points)=>rows.push({kind:'polygon',filled:true,color,points})
const R=(color,x1,y1,x2,y2)=>rows.push({kind:'rectangle',filled:true,color,points:[[x1,y1],[x2,y2]]})
const D=(color,x,y)=>rows.push({kind:'pencil',color,points:[[x,y]]})
const wood=['#34262b','#594034','#845b41','#bb8959','#dcac72'],roof=['#342a31','#48515a','#63747b','#8a9b99'],bronze=['#422e32','#74523a','#b77a42','#daa85d','#f1cf82'],stone=['#34333b','#555961','#737b7c','#9caaa6']
P(stone[0],[[4,46],[35,46],[43,50],[40,53],[8,53],[4,50]])
P(stone[1],[[5,47],[34,47],[41,50],[38,51],[8,51],[5,50]])
P(stone[2],[[7,46],[36,46],[40,48],[36,49],[8,49],[5,48]])
R(stone[3],8,47,21,47);R(stone[3],25,47,34,47);R(stone[0],17,50,17,52);R(stone[0],32,50,32,52)
for(const x of [7,36]){
 R(wood[0],x,13,x+5,46);R(wood[2],x+1,15,x+3,44);R(wood[3],x+1,16,x+1,29);R(wood[1],x+4,14,x+4,43);R(wood[1],x+2,34,x+2,40);R(wood[4],x+1,35,x+1,38)
 R(wood[0],x-1,43,x+6,46);R(wood[3],x,43,x+4,43)
}
P(wood[0],[[7,16],[13,16],[20,23],[18,25],[12,20],[11,23],[7,20]])
P(wood[2],[[10,17],[13,17],[18,22],[17,23],[12,19],[10,20]])
P(wood[0],[[36,16],[40,16],[40,21],[35,22],[30,25],[28,22],[34,17]])
P(wood[1],[[35,17],[38,17],[38,20],[35,20],[31,23],[30,22]])
P(roof[0],[[3,13],[19,3],[28,2],[44,11],[44,14],[5,16],[3,15]])
P(roof[2],[[4,13],[19,4],[27,4],[41,12],[7,14]])
P(roof[1],[[19,4],[27,3],[42,11],[43,13],[30,13]])
R(roof[3],16,6,20,6);R(roof[3],11,9,15,9);R(roof[3],7,12,11,12)
R(roof[1],14,11,23,11);R(roof[1],22,7,29,7);R(roof[2],32,11,37,11)
R(wood[0],7,15,41,17);R(wood[3],8,15,36,15);R(wood[2],8,16,36,16)
R(bronze[0],22,18,26,22);R(bronze[2],23,18,25,20)
P(bronze[0],[[20,21],[28,21],[30,24],[31,30],[33,35],[33,38],[15,38],[15,35],[17,31],[18,24]])
P(bronze[2],[[20,22],[27,22],[29,24],[30,30],[31,34],[16,35],[19,29],[19,25]])
P(bronze[1],[[27,22],[29,24],[30,30],[32,35],[26,35],[25,27]])
P(bronze[3],[[20,23],[23,23],[23,25],[21,28],[20,33],[18,33],[19,27]])
R(bronze[4],20,24,21,26);R(bronze[3],18,34,26,34);R(bronze[2],16,35,30,35);R(bronze[3],16,36,30,36)
R(bronze[1],16,37,32,37);R(bronze[0],20,38,28,38);R(bronze[0],23,39,26,41);R(bronze[2],24,39,25,40)
D(bronze[4],18,36);D(bronze[4],19,36)
const assetId=asset.id,layerId=asset.layers[0].id
await go('workflow.batch',{steps:rows.map(args=>({tool:'draw.stroke',args:{assetId,layerId,...args}}))})
const render=await go('render.preview',{assetId}),source=Buffer.from(render.data,'base64')
const im=PNG.sync.read(source);assert.deepEqual([im.width,im.height],[48,56])
assert.ok(im.data.every((v,i)=>i%4!==3||v===0||v===255))
await writeFile(join(out,'bell-stand.png'),source)
await writeFile(join(out,'source-editable.spriteforge'),Buffer.from((await go('project.export_file')).data,'base64'))
await writeFile(join(out,'author-proof.json'),JSON.stringify({width:48,height:56,strokes:rows.length,originalManualNative:true},null,2)+'\n')
await sdk.close()
