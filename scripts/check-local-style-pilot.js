import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { Resvg } from '@resvg/resvg-js'
import { blit, decode, png, resize } from '../core/raster.js'
import { digest } from '../core/store.js'

const providerEnv = /^(OPENAI_API_KEY$|SPRITEFORGE_(?:OPENAI_|IMAGE_|COMFY_))/
for (const key of Object.keys(process.env)) if (providerEnv.test(key)) delete process.env[key]
const denyFetch = 'globalThis.fetch = async () => { throw new Error("External fetch disabled for the local style pilot") }'
const fetchOriginal = globalThis.fetch
globalThis.fetch = async () => { throw new Error('External fetch disabled for the local style pilot') }
const { studio } = await import('../sdk.js')
const temp = await mkdtemp(join(tmpdir(),'spriteforge-style-pilot-'))
const db = join(temp,'style-pilot.sqlite')
const output = resolve(process.argv[2] ?? 'output/style-pilot')
const env = { ...process.env, SPRITEFORGE_DB: db }
const seed = 221
const kinds = [['cottage','Ev',64],['oak','Ağac',64],['potion','Butulka',32]]
const styles = [['pixel','Pixel art'],['flat','Flat Vector'],['cartoon','Cartoon'],['watercolor','Watercolor'],['ink','Pen & ink'],['neon','Neon']]
const spec = (kind,style,width=128) => ({kind,style,width,height:width,seed,season:'summer',mood:'day',light:'left',shadow:true,detail:1,resolution:Math.min(width,80)})
const rgb = bytes => decode(Buffer.from(bytes,'base64'))
const esc = s => s.replaceAll('&','&amp;').replaceAll('<','&lt;')
function board(title, subtitle, rows, atGameSize=false) {
  const cellW=156, cellH=156, left=26, top=113, width=988, height=top+rows.length*179
  let m = '<rect width="100%" height="100%" fill="#171a20"/><g font-family="DejaVu Sans" fill="#eef0f2">'
  m += '<text x="26" y="36" font-size="22" font-weight="700">'+esc(title)+'</text>'
  m += '<text x="26" y="62" font-size="13" fill="#aeb7c2">'+esc(subtitle)+'</text>'
  for(const [x,[,label]] of styles.entries())
    m+='<text x="'+(left+x*cellW+72)+'" y="89" font-size="13" text-anchor="middle">'+esc(label)+'</text>'
  for(const [row,entry] of rows.entries()){
    const y=top+row*179
    m+='<text x="'+left+'" y="'+(y-6)+'" font-size="12" fill="#d6dbe1">'+entry.label+(atGameSize?' · '+entry.size+' px':' · 128 px')+'</text>'
    for(let col=0;col<styles.length;col++)
      m+='<rect x="'+(left+col*cellW)+'" y="'+y+'" width="145" height="'+cellH+'" rx="7" fill="#dfded9"/>'
  }
  const svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+width+'" height="'+height+'">'+m+'</g></svg>'
  const back=decode(new Resvg(svg).render().asPng())
  for(const [y,r] of rows.entries())for(const [x,v] of r.images.entries()){
    const source=atGameSize ? v.game : v.base
    const src=atGameSize ? resize(source,source.w*2,source.h*2) : source
    blit(back,src,left+x*cellW+Math.floor((145-src.w)/2),top+y*179+Math.floor((cellH-src.h)/2))
  }
  return png(back)
}
function comparison(a,b) {
  let shared=0, union=0, different=0
  for(let i=0;i<a.data.length;i+=4){
    const p=a.data[i+3]>=128,q=b.data[i+3]>=128
    if(p||q){union++; if(a.data.readUInt32BE(i)!==b.data.readUInt32BE(i)) different++}
    if(p&&q)shared++
  }
  return {opaqueShapeOverlap:+(shared/union).toFixed(3), unionPixelsChanged:+(different/union).toFixed(3)}
}

const app=studio({database:db})
const client=new Client({name:'local-style-pilot',version:'1'})
try {
  const call=async (tool,args={})=>(await app.call(tool,args)).result
  const {id:projectId}=await call('project.create',{name:'Local style audit / clean'})
  const go=(tool,args={})=>call(tool,{...args,projectId})
  const before=await app.call('workspace.inspect',{projectId})
  assert.equal(before.result.assets.length,0)
  await client.connect(new StdioClientTransport({command:process.execPath,args:['--import','data:text/javascript,'+encodeURIComponent(denyFetch),'mcp.js','--compact'],env}))
  const cliPreview=(args)=>{
    const run=spawnSync(process.execPath,['--import','data:text/javascript,'+encodeURIComponent(denyFetch),'cli.js','generator.compare','-'],
      {env,input:JSON.stringify(args),encoding:'utf8',maxBuffer:8*1024*1024,timeout:15000})
    assert.equal(run.status,0,run.error?.message??run.stderr)
    return JSON.parse(run.stdout)
  }
  const mcp=async (tool,args)=>{
    const {projectId,...inner}=args
    const out=await client.callTool({name:'system.invoke',arguments:{tool,projectId,args:inner}})
    assert.ok(!out.isError&&out.structuredContent?.ok, JSON.stringify(out.structuredContent?.error))
    return { ...out.structuredContent.result, image:out.content.find(p=>p.type==='image')?.data }
  }
  const rows=[]
  const report={projectWasEmpty:true,externalFetchDisabled:true,seed,rendererRevision:2,profile:before.result.style,
    sdkCliMcpParity:[],results:[],comparisons:[],manualQualityReview:'required'}
  await mkdir(join(output,'raw'),{recursive:true})
  for(const [kind,label,size] of kinds){
    const items=styles.map(([id])=>spec(kind,id))
    const args={items,projectId}
    const sdk=await go('generator.compare',{items}), cli=cliPreview(args), alternate=await mcp('generator.compare',args)
    assert.equal(cli.ok,true)
    for(const other of [cli.result,alternate]){
      assert.deepEqual(other.items,sdk.items)
      assert.deepEqual(rgb(other.data??other.image).data,rgb(sdk.data).data)
    }
    assert.equal(new Set(sdk.items.map(i=>i.validation.sha256)).size,6)
    report.sdkCliMcpParity.push({kind,items:6,exactContactSheetPixels:true})
    const images=[]
    for(const [style] of styles){
      const req=spec(kind,style)
      const base=await go('generator.preview',req), repeat=await go('generator.preview',req)
      assert.equal(repeat.validation.sha256,base.validation.sha256)
      assert.equal(base.validation.status,'Passed',kind+'/'+style+': '+JSON.stringify(base.validation.warnings))
      assert.equal(sdk.items.find(i=>i.recipe.style===style).validation.sha256,base.validation.sha256)
      const game=await go('generator.preview',spec(kind,style,size))
      assert.equal(game.validation.status,'Passed',kind+'/'+style+': '+JSON.stringify(game.validation.warnings))
      const baseRaster=rgb(base.data),gameRaster=rgb(game.data)
      assert.equal(digest(baseRaster.data),base.validation.sha256)
      assert.equal(baseRaster.data[3],0)
      assert.equal(gameRaster.w,size)
      assert.equal(gameRaster.h,size)
      for(const [n,b] of [[128,base.data],[size,game.data]])await writeFile(join(output,'raw',kind+'-'+style+'-'+n+'.png'),Buffer.from(b,'base64'))
      report.results.push({kind,style,source:'local procedural',recipe:base.recipe,rgba128:base.validation.sha256,bounds:base.validation.bounds,
        gameSize:size,rgbaGame:game.validation.sha256,svg:base.vector})
      images.push({base:baseRaster,game:gameRaster})
    }
    for(const [a,b] of [['flat','cartoon'],['cartoon','watercolor']]){
      const aa=styles.findIndex(([n])=>n===a), bb=styles.findIndex(([n])=>n===b)
      report.comparisons.push({kind,a,b,...comparison(images[aa].base,images[bb].base)})
    }
    rows.push({label,size,images})
  }
  const afterPreviews=await app.call('workspace.inspect',{projectId})
  assert.equal(afterPreviews.version,before.version)
  assert.equal(afterPreviews.result.assets.length,0)
  const {assetId}=await go('generator.create',spec('cottage','cartoon'))
  const only=await go('workspace.inspect')
  assert.equal(only.assets.length,1)
  assert.equal(only.assets[0].source,'Procedural')
  assert.ok(only.assets[0].layers.length>1)
  const saved=await go('render.preview',{assetId})
  assert.equal(digest(rgb(saved.data).data),report.results.find(v=>v.kind==='cottage'&&v.style==='cartoon').rgba128)
  const editable=only.assets[0].layers.find(x=>x.visible!==false)
  assert.ok(editable)
  await go('draw.set_pixel',{assetId,layerId:editable.id,x:1,y:1,color:'#ac7148'})
  const updated=await go('render.preview',{assetId})
  assert.notEqual(digest(rgb(updated.data).data),digest(rgb(saved.data).data))
  report.previewNoWrites=true
  report.singleSavedLayeredEditable=true
  await writeFile(join(output,'local-2d-styles-128.png'),board('SpriteForge · 18 yerli 2D render','Təzə layihə · seed 221 · vahid fon · AI nümunəsi daxil deyil',rows))
  await writeFile(join(output,'local-2d-styles-native.png'),board('SpriteForge · Oyun ölçüləri','Fayllar yerli ölçüdə çəkilib, müqayisədə piksellər 2× göstərilir.',rows,true))
  await writeFile(join(output,'style-pilot-report.json'),JSON.stringify(report,null,2)+'\n')
  console.log('18 local 128px renders, 18 game-size renders; SDK/CLI/MCP pixel parity, no preview mutation, save/edit passed.')
  console.log(report.comparisons)
} finally {
  globalThis.fetch=fetchOriginal
  await client.close()
  await app.close()
  await rm(temp,{recursive:true,force:true})
}
