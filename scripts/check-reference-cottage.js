import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { bitmap, blit, bounds, decode, get, hex, png, region, resize, set } from '../core/raster.js'
import { studio } from '../sdk.js'
import { testServer } from './test-server.js'
import { chromium } from 'playwright'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'

const sourceURL='https://pixor.art/library/village/house-small/'
const [input,outArg]=process.argv.slice(2)
assert.ok(input,'Supply the original Pixor house-small-selout-128.png sprite sheet')
const out=resolve(outArg||'output/reference-cottage')
mkdirSync(out,{recursive:true})
const save=(name,data)=>writeFileSync(join(out,name),Buffer.isBuffer(data)?data:Buffer.from(data,'base64'))
const read=data=>decode(Buffer.from(data,'base64'))
const sheet=decode(readFileSync(input))
assert.deepEqual([sheet.w,sheet.h],[128,1024])
const original=region(sheet,0,128,128,128)
assert.deepEqual(bounds(original),{x:8,y:2,w:111,h:123})
const sdk=studio({database:':memory:'})
const palette={
  E:'#392938',R0:'#653c46',R1:'#82434a',R2:'#a34a48',R3:'#bc5c4b',R4:'#d97659',R5:'#ed9873',
  P0:'#ad795c',P1:'#cf9a71',P2:'#e7be90',P3:'#f4d9a7',
  W0:'#523638',W1:'#744a3e',W2:'#925d42',W3:'#b4784f',W4:'#d69c65',
  S0:'#514754',S1:'#70606a',S2:'#91807c',S3:'#b2a08c',S4:'#d6c2a5',
  G0:'#3f3e50',G1:'#54586a',G2:'#698497',D:'#211e30',
}
// This is a hand-specified material/location study for this particular source,
// not an automatic material recognizer or an arbitrary reconstruction tool.
const colorRoles=[
  ['Roof | terracotta glaze',['#882a38','#651534','#b3483a','#30001c']],
  ['Plaster | sienna reflected shadows',['#ab9686','#c8b59e','#503d34']],
  ['Timber | glazed oak and trim',['#33100e','#160003','#603025','#4b2416','#6b4226','#856543','#2e060a']],
  ['Stone | warm foundation and chimney',['#4b5062','#1b1e2c','#676975','#8c8a86']],
  ['Glass | recessed blue-gray windows',['#171b34','#040518','#26304c']],
]
const colorIndex=new Map(colorRoles.flatMap(([_,values],i)=>values.map(v=>[v,i])))
function materialInk(c,x,y){
  // Light comes from upper left; vary small segments against existing roof courses,
  // not across transparent silhouette or over windows.
  if(c==='#30001c') return 'E'
  if(c==='#651534') return x+y*.35<72?'R1':'R0'
  if(c==='#b3483a') return (((x+Math.floor(y*.56))%15)<4 && y<48)?'R5':'R4'
  if(c==='#882a38'){
    const gridX=((x+Math.floor(y*.57)+(Math.floor((y+x*.51)/7)%2)*6)%14)
    const band=((Math.floor(y+x*.51)%7)+7)%7
    if(gridX<4 && band<2 && y<76) return x<85?'R4':'R3'
    if(gridX===10 && band===4 && x>66) return 'R1'
    return (x+y*.27)<82?'R3':'R2'
  }
  if(c==='#c8b59e') return y<87?'P3':'P2'
  if(c==='#ab9686') return y<96&&x<55?'P2':'P1'
  if(c==='#503d34') return 'P0'
  if(c==='#160003'||c==='#2e060a')return 'E'
  if(c==='#33100e')return 'W0'
  if(c==='#603025')return x<54?'W3':'W2'
  if(c==='#4b2416')return 'W1'
  if(c==='#6b4226')return 'W3'
  if(c==='#856543')return 'W4'
  if(c==='#1b1e2c')return 'S0'
  if(c==='#4b5062')return y<38?'S2':'S1'
  if(c==='#676975')return 'S2'
  if(c==='#8c8a86')return y<22?'S4':'S3'
  if(c==='#171b34')return 'G0'
  if(c==='#040518')return 'D'
  if(c==='#26304c')return y%11<3?'G2':'G1'
}
const project=(await sdk.call('project.create',{name:'Pixor CC0 cottage style holdout'})).result.id
const call=(tool,args={})=>sdk.call(tool,{projectId:project,...args})
const result=async(tool,args)=> (await call(tool,args)).result
const render=async assetId=>(await result('render.preview',{assetId})).data
const projectFile='Cottage-Reference-Proof.spriteforge'
try {
  const source=png(original).toString('base64')
  save('01-original-southeast.png',source)
  const {assetId:src}=await result('image.import',{name:'01 Pixor source | southeast',png:source,license:'CC0-1.0',provenance:sourceURL})
  const old=(await result('style.get')).style
  const style={palette:[...new Set([...Object.values(palette),...old.palette])],locked:true,outlineColor:palette.E,
    lighting:'Upper left',shadow:'Down and right',perspective:'Three-quarter',tileSize:32,pixelScale:1}
  await call('style.update',{patch:style})
  const prep={data:source,width:128,height:128,padding:1}
  const preview=await call('reference.prepare_preview',prep)
  const {assetId:mid}=await result('reference.prepare_asset',{...prep,fingerprint:preview.result.fingerprint,
    expectedVersion:preview.version,name:'02 Palette only | matched silhouette'})
  const baseline=await render(mid), base=read(baseline)
  assert.equal(preview.result.data,baseline)
  // The normalizer centers using tight bounds; reapply the exact original origin,
  // if needed, with a symmetric canvas when comparing a source with unequal padding.
  const origBox=bounds(original),box=bounds(base)
  assert.deepEqual([box.w,box.h],[origBox.w,origBox.h])
  const aligned=bitmap(128,128)
  blit(aligned,original,box.x-origBox.x,box.y-origBox.y)
  const alignedData=png(aligned).toString('base64')
  const {assetId:origin}=await result('image.import',{name:'01b Source aligned | unchanged colors',png:alignedData,
    license:'CC0-1.0',provenance:sourceURL})
  assert.deepEqual(base.data.filter((_,i)=>i%4===3),aligned.data.filter((_,i)=>i%4===3))
  save('02-palette-only.png',baseline)
  const {assetId:final}=await result('asset.duplicate',{assetId:mid,name:'03 Native cottage revision'})
  const layers=[]
  const counts={}
  const changes=Array.from({length:5},()=>Array.from({length:128},()=>Array(128).fill(null)))
  for(let y=0;y<128;y++)for(let x=0;x<128;x++){
    const p=get(aligned,x,y)
    if(!p[3])continue
    const c=hex(p), material=colorIndex.get(c)
    assert.ok(material!==undefined,'unknown fixture color: '+c)
    const ink=palette[materialInk(c,x,y)]
    assert.ok(ink)
    if(ink!==hex(get(base,x,y)))changes[material][y][x]=ink
  }
  for(const [i,[name]] of colorRoles.entries()){
    const {layerId}=await result('layer.create',{assetId:final,name})
    layers.push(layerId)
    const commands=[]
    let pixels=0
    for(let y=0;y<128;y++)for(let x=0;x<128;){
      const color=changes[i][y][x];let end=x
      while(end+1<128&&changes[i][y][end+1]===color)end++
      if(color){
        pixels+=end-x+1
        commands.push({tool:'draw.stroke',args:{assetId:final,layerId,kind:'line',points:[[x,y],[end,y]],color}})
      }
      x=end+1
    }
    for(let n=0;n<commands.length;n+=32)await result('workflow.batch',{steps:commands.slice(n,n+32)})
    counts[name]=pixels
  }
  const native=await render(final), done=read(native)
  assert.deepEqual(done.data.filter((_,i)=>i%4===3),base.data.filter((_,i)=>i%4===3))
  assert.equal(await render(src),source)
  assert.equal(await render(mid),baseline)
  assert.equal((await result('export.asset',{assetId:final,format:'png'})).data,native)
  save('03-native-revision.png',native)
  const {assetId:mapId}=await result('tileset.save',{name:'Fixed cottage grass and soil',system:'blob47',
    materialPair:'grass-soil',surface:'natural',seed:51,grid:['00000000','00000000','00000100','00000100','11111111','11111111','00000000']})
  // A separate non-solid matte. These coordinates are fixture-specific; keep the
  // same shadow under the aligned source, baseline and final without altering any sprite.
  const shadow=bitmap(128,128)
  for(let x=78;x<=143;x++){
    const lower=x<=89 ? 141+Math.floor((x-78)*.42) : 145-Math.floor((x-89)*.58)
    const depth=Math.min(x>112?10:7,1+Math.floor((x-78)*.7),1+Math.floor((143-x)*.9))
    for(let j=0;j<depth;j++) set(shadow,x-24,lower+18-36-j,[42,36,33,j===0?38:j===1?62:94])
  }
  const shadowData=png(shadow).toString('base64')
  const {assetId:shadowId}=await result('image.import',{name:'Shared contact shadow | non-solid prop',png:shadowData})
  assert.equal(await render(shadowId),shadowData)
  save('00-contact-shadow.png',shadowData)
  const sceneIds=[]
  const boards=[]
  for(const [i,assetId] of [origin,mid,final].entries()){
    const {assetId:id}=await result('scene.stage.save',{
      name:'Cottage contact frame '+i,scene:{mapId,spawn:[1,6],blocked:[],props:[{assetId:shadowId,x:128,y:164},{assetId,x:128,y:165}]}
    })
    sceneIds.push(id)
    const image=(await result('scene.stage.preview',{assetId:id})).data
    boards.push(image)
    save('scene-'+i+'.png',image)
  }
  for(const b of boards.slice(1)){
    const begin=read(boards[0]),next=read(b)
    for(let y=0;y<begin.h;y++)for(let x=0;x<begin.w;x++){
      if(x>=64&&x<192&&y>=37&&y<165) continue
      assert.deepEqual(get(begin,x,y),get(next,x,y),'scene changed outside the common asset rectangle')
    }
  }
  const overview=bitmap(3*176+2*8,192)
  boards.forEach((b,i)=>blit(overview,region(read(b),40,18,176,192),i*184,0))
  save('Cottage-Scene-1x.png',png(overview))
  save('Cottage-Scene-2x.png',png(resize(overview,overview.w*2,overview.h*2)))
  const isolated=bitmap(3*128+2*8,128)
  ;[alignedData,baseline,native].forEach((b,i)=>blit(isolated,read(b),i*136,0))
  save('Cottage-Sprites-2x.png',png(resize(isolated,isolated.w*2,isolated.h*2)))
  save('Cottage-Godot.zip',(await result('scene.stage.export',{assetId:sceneIds[2],target:'godot'})).data)
  const port=(await result('project.export_file')).data
  save(projectFile,port)
  const loaded=(await sdk.call('project.import_file',{data:port})).result.id
  for(const [i,id] of sceneIds.entries())
    assert.equal((await sdk.call('scene.stage.preview',{assetId:id,projectId:loaded})).result.data,boards[i])
  save('technical.json',Buffer.from(JSON.stringify({counts,visibleAlpha:done.data.filter((v,i)=>i%4===3&&v!==0).length},null,2)))
  console.log('Pixel counts by editable layer:',counts)
  if(process.argv.includes('--browser')){
    const temp=mkdtempSync(join(out,'runtime-')),database=join(temp,'proof.sqlite'), server=await testServer(database)
    const client=new Client({name:'cottage-proof',version:'1'})
    let browser
    try{
      browser=await chromium.launch({executablePath:process.env.SPRITEFORGE_CHROMIUM||undefined})
      const page=await browser.newPage({viewport:{width:1280,height:900}})
      await page.goto(server.url)
      await page.locator('#first-use').getByRole('button',{name:'Start here',exact:true}).click()
      const dialog=page.getByRole('dialog')
      await dialog.getByRole('button',{name:'Open editable project',exact:true}).click()
      await dialog.getByLabel('Spriteforge project file').setInputFiles(join(out,projectFile))
      const importing=page.waitForResponse(r=>r.url().endsWith('/api/call')&&r.request().postDataJSON()?.tool==='project.import_file')
      await dialog.getByRole('button',{name:'Open project',exact:true}).click()
      const reopened=await (await importing).json()
      assert.ok(reopened.ok,reopened.error?.message)
      await dialog.waitFor({state:'hidden'})
      await page.locator('#assets').getByText('03 Native cottage revision',{exact:true}).click()
      const visible=async(action,want)=>{
        for(const layer of layers){
          const writing=page.waitForResponse(r=>r.url().endsWith('/api/call')&&r.request().postDataJSON()?.tool==='layer.update')
          await page.locator('[data-layer="'+layer+'"]').getByRole('button',{name:action,exact:true}).click()
          assert.ok((await (await writing).json()).ok)
        }
        const image=await (await page.request.post(server.url+'/api/call',{data:{tool:'render.preview',args:{projectId:reopened.result.id,assetId:final}}})).json()
        assert.equal(image.result.data,want)
      }
      await visible('Hide layer',baseline)
      await visible('Show layer',native)
      await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],
        env:{...process.env,SPRITEFORGE_DB:database}}))
      const mcp=await client.callTool({name:'system.invoke',arguments:{tool:'scene.stage.preview',projectId:reopened.result.id,args:{assetId:sceneIds[2]}}})
      assert.equal(mcp.isError??false,false)
      assert.equal(mcp.content.find(x=>x.type==='image')?.data,boards[2])
      console.log('Browser layer toggles restore the exact baseline and final; compact MCP shows the same scene PNG.')
    }finally{await client.close();await browser?.close();await server.stop();rmSync(temp,{recursive:true,force:true})}
  }
}finally{sdk.close()}
