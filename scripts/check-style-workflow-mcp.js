import assert from 'node:assert/strict'
import { mkdtemp,readFile,rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { studio } from '../sdk.js'
const dir=await mkdtemp(join(tmpdir(),'sf-mcp-style-workflow-'))
const client=new Client({name:'style-workflow-test',version:'1'})
const database=join(dir,'mcp-style.sqlite')
const env={...process.env,SPRITEFORGE_DB:database}
const sdk=studio({database})
try {
  await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact'],env}))
  const invoke=async(tool,args={},projectId)=>{
    const output=await client.callTool({name:'system.invoke',arguments:{tool,args,...(projectId?{projectId}:{})}})
    assert.ok(!output.isError,tool+': '+JSON.stringify(output.structuredContent?.error))
    return {result:output.structuredContent.result,images:output.content.filter(c=>c.type==='image').map(c=>c.data)}
  }
  const fixtures=JSON.parse(await readFile(new URL('../tests/fixtures/style-family-shapes.json',import.meta.url)))
  const {assetId:house}=(await invoke('style_family.create',{...fixtures[0],style:'ink'})).result
  const recipe={schema:'spriteforge.linked-style-recipe.v1',name:'MCP Ink',style:'ink',
    colors:{ink:'#334433'},finish:{outline:.83,shadow:.13,texture:.36}}
  await invoke('style_family.recipe_apply',{recipe})
  const {result:written}=await invoke('style_family.recipe_export',{style:'ink'})
  assert.deepEqual(written.recipe,recipe)
  const {id:to}=(await invoke('project.create',{name:'Other custom drawing'})).result
  const {assetId:tree}=(await invoke('style_family.create',fixtures[2],to)).result
  const preview=(assetId,style,projectId)=>invoke('style_family.preview',{assetId,style},projectId).then(({images})=>images[0])
  const before=await preview(tree,'ink',to)
  await invoke('style_family.recipe_apply',{recipe:JSON.parse(Buffer.from(written.data,'base64'))},to)
  assert.notEqual(await preview(tree,'ink',to),before)
  const source=await preview(house,'ink')
  const cartoon=await preview(house,'cartoon')
  await invoke('style_family.finish_set',{assetId:house,style:'ink',finish:{outline:.32}})
  assert.notEqual(await preview(house,'ink'),source)
  assert.equal(await preview(house,'cartoon'),cartoon)
  const {assetId:mapId}=(await invoke('tileset.save',{system:'blob47',grid:Array(5).fill('111111')})).result
  const args={scene:{mapId,spawn:[0,0],props:[{assetId:house,x:90,y:120}],blocked:[]}}
  const mcp=await invoke('scene.stage.compare_styles',args)
  const viaSdk=(await sdk.call('scene.stage.compare_styles',args)).result
  assert.equal(mcp.images.length,5)
  assert.deepEqual(mcp.images,viaSdk.items.map(x=>x.data))
  assert.deepEqual(mcp.result.items.map(x=>x.id),viaSdk.items.map(x=>x.id))
  if(process.argv[2]){
    const folder=process.argv[2]
    const {id:projectId}=(await invoke('project.import_file',{
      data:(await readFile(join(folder,'caspian-market.spriteforge'))).toString('base64'),
    })).result
    const {assets}=(await invoke('workspace.inspect',{},projectId)).result
    const counter=assets.find(a=>a.name==='Sea-glass Market Counter')
    const rack=assets.find(a=>a.name==='Fishers’ Buoy Rack')
    const scene=assets.find(a=>a.name==='Caspian Fish Market')
    assert.ok(counter&&rack&&scene)
    const vars={assetId:scene.id,focusPropIndex:14}
    const m=await invoke('scene.stage.compare_styles',vars,projectId)
    const sdkProof=(await sdk.call('scene.stage.compare_styles',{projectId,...vars})).result
    assert.equal(m.result.linkedProps,2)
    assert.deepEqual(m.images,sdkProof.items.map(x=>x.data))
    for(const [i,{id}] of m.result.items.entries()){
      assert.equal(m.images[i],(await readFile(join(folder,'arcade-'+id+'.png'))).toString('base64'))
    }
    const market=(await invoke('scene.stage.preview',{assetId:scene.id},projectId)).images
    assert.equal(market[0],(await readFile(join(folder,'caspian-market.png'))).toString('base64'))
    console.log('Compact MCP: actual packaged market reopened; two linked props, five native PNGs byte-identical to SDK and delivered scene images.')
  }
  console.log('Compact MCP: recipe saved, carried to a different drawing/project, local style isolated; all five native PNG images match SDK.')
}finally{
  await client.close()
  sdk.close()
  await rm(dir,{force:true,recursive:true})
}
