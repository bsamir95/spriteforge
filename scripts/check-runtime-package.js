// Verify the actual npm tarball, not the source checkout. Source/pilot
// evidence remains in Git; only the built-in rasters and a small style example ship.
import assert from 'node:assert/strict'
import {mkdtemp,mkdir,writeFile,readFile,rm,stat,copyFile,access,readdir,lstat} from 'node:fs/promises'
import {spawnSync} from 'node:child_process'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
import {testServer} from './test-server.js'
import checkQuickStart from './quick-start-check.js'
import {verifyVendorRuntime,vendorFiles,sha256} from './vendor-runtime.js'

const flags=new Set(process.argv.slice(2))
assert.ok([...flags].every(x=>['--install','--browser'].includes(x))&&(!flags.has('--browser')||flags.has('--install')),'Use --install, optionally --browser')
const root=await mkdtemp(join(tmpdir(),'spriteforge-runtime-package-'))
const npm=process.env.npm_execpath
const sampleFiles=['sample/PROMPTS.md','sample/cottage.png','sample/pro-style-world-f/style-profile.json','sample/woodland.png']
const limit={compressed:8*1024*1024,unpacked:16*1024*1024}
const vendorSha=Object.fromEntries(vendorFiles.map(f=>[f.path.split('/').slice(2).join('/'),f.sha256]))
function run(cmd,args,options={}){
 const r=spawnSync(cmd,args,{encoding:'utf8',timeout:180000,maxBuffer:16*1024*1024,...options})
 if(r.error)throw r.error
 assert.equal(r.status,0,[cmd,...args].join(' ')+'\n'+r.stderr+'\n'+r.stdout)
 return r.stdout
}
const npmRun=(args,options={})=>npm?run(process.execPath,[npm,...args],options):run('npm',args,{shell:process.platform==='win32',...options})
async function logicalFileBytes(path){
 let bytes=0
 for(const entry of await readdir(path,{withFileTypes:true})){
  const child=join(path,entry.name)
  if(entry.isDirectory())bytes+=await logicalFileBytes(child)
  else if(entry.isFile())bytes+=(await lstat(child)).size
 }
 return bytes
}
try{
 verifyVendorRuntime()
 const meta=JSON.parse(npmRun(['pack','--json','--pack-destination',root]))[0]
 const names=meta.files.map(f=>f.path)
 for(const {path} of vendorFiles)assert.ok(names.includes(path),'Missing pinned vendor file: '+path)
 // Curated README visuals are part of the user-facing runtime docs.
 // Source-only research and bulky proof archives remain excluded.
 for(const readme of ['README.md','docs/README.az.md']){
  const markdown=await readFile(readme,'utf8')
  const images=[...markdown.matchAll(/!\[[^\]]*\]\(([^)]+)\)/g)].map(m=>m[1]).filter(p=>!p.includes('://'))
  assert.ok(images.length>0,readme+' must contain actual screenshots')
  for(const relative of images){
   const path=readme.startsWith('docs/')?'docs/'+relative:relative
   assert.ok(names.includes(path),'Missing packaged README image: '+path)
  }
 }
 assert.deepEqual(names.filter(x=>x.startsWith('sample/')).sort(),sampleFiles)
 assert.ok(meta.size<=limit.compressed&&meta.unpackedSize<=limit.unpacked,
   'Runtime package budget exceeded: '+meta.size+' compressed, '+meta.unpackedSize+' unpacked bytes')
 assert.ok(names.every(n=>!n.startsWith('sample/')||sampleFiles.includes(n)))
 assert.ok(!names.some(n=>/^(?:tests|scripts|output|data)\//.test(n)||/\.(?:spriteforge|sqlite|zip|bundle|tgz)$/.test(n)))
 for(const required of ['package.json','README.md','LICENSE','cli.js','sdk.js','sdk.d.ts','mcp.js','server.js','core/content.js','core/phaser-scene/game.js','core/phaser-scene/serve.mjs','public/index.html','public/app.js','docs/STYLE-LETTERING-OFL.txt','plugins/python-analysis/index.js','plugins/python-analysis/worker.py','plugins/python-analysis/grid_palette.py','plugins/python-analysis/motion_qa.py','plugins/python-analysis/anatomy.js','plugins/python-analysis/anatomy_qa.py','plugins/python-analysis/terrain_qa.py','plugins/python-analysis/requirements.txt'])assert.ok(names.includes(required),'Missing packaged runtime file: '+required)
 const tar=join(root,meta.filename)
 assert.equal((await stat(tar)).size,meta.size,'Pack metadata must match real tarball')
 console.log('Runtime tarball: '+meta.size+' packed bytes; '+meta.unpackedSize+' unpacked bytes; '+meta.entryCount+' files')
 if(flags.has('--install')){
  const consumer=join(root,'consumer'),db=join(root,'runtime.sqlite')
  await mkdir(consumer)
  await writeFile(join(consumer,'package.json'),JSON.stringify({name:'spriteforge-runtime-smoke',private:true,type:'module'}))
  // No checkout node_modules or symlink. npm installs the local tarball plus
  // its declared runtime dependencies in a genuinely separate consumer.
  npmRun(['install','--no-audit','--no-fund',tar],{cwd:consumer})
  const installed=join(consumer,'node_modules','spriteforge')
  const env={...process.env,SPRITEFORGE_DB:db}
  const packedManifest=JSON.parse(await readFile(join(installed,'package.json'),'utf8'))
  assert.equal(packedManifest.version,meta.version)
  const exampleStyle='sample/pro-style-world-f/style-profile.json'
  assert.deepEqual(await readFile(join(installed,exampleStyle)),await readFile(exampleStyle),'Packaged optional style profile must be exact')
  for(const name of ['lucide','phaser']){
   assert.equal(packedManifest.dependencies[name],undefined,'Unexpected full vendor npm dependency')
   for(const dir of [join(consumer,'node_modules'),join(installed,'node_modules')])await assert.rejects(access(join(dir,name)),{code:'ENOENT'})
  }
  for(const {path,sha256:hash} of vendorFiles)assert.equal(sha256(await readFile(join(installed,path))),hash,path)
  console.log('Installed runtime node_modules: '+await logicalFileBytes(join(consumer,'node_modules'))+' logical regular-file bytes (including SpriteForge)')
  for(const name of Object.keys(packedManifest.bin))assert.ok((await stat(join(consumer,'node_modules','.bin',name+(process.platform==='win32'?'.cmd':'')))).isFile(),'Missing installed bin '+name)
  const bin=(name,entry)=>process.platform==='win32'
   ?{command:process.execPath,args:[join(installed,entry)]}
   :{command:join(consumer,'node_modules','.bin',name),args:[]}
  const cliBin=bin('spriteforge','cli.js')
  const cli=(tool,args,overrides={})=>{
   const response=JSON.parse(run(cliBin.command,[...cliBin.args,tool,JSON.stringify(args)],{cwd:consumer,env:{...env,...overrides}}))
   assert.ok(response.ok,response.error?.message)
   return response.result
  }
  const asset=cli('generator.create_tree',{seed:12}).assetId
  const preview=cli('render.preview',{assetId:asset}).data
  const disabled=cli('system.capabilities',{}, {SPRITEFORGE_PYTHON_ANALYSIS:'0'})
  assert.ok(!disabled.tools.some(name=>name.startsWith('python_analysis.')))
  if(process.env.SPRITEFORGE_TEST_PYTHON){
   const pythonEnv={SPRITEFORGE_PYTHON_ANALYSIS:'1',SPRITEFORGE_PYTHON_EXECUTABLE:process.env.SPRITEFORGE_TEST_PYTHON}
   assert.equal(cli('python_analysis.health',{},pythonEnv).available,true)
   assert.ok(cli('python_analysis.inspect',{assetId:'cottage'},pythonEnv).analysis.frames[0].visible>0)
   for(const options of [{mode:'motion'},{mode:'grid',scale:2},{mode:'terrain',tileSize:16}])assert.equal(cli('python_analysis.review',{assetId:'cottage',options},pythonEnv).analysis.mode,options.mode)
   const id=cli('asset.inspect',{assetId:'cottage'}).asset.layers[0].id
   const anatomy=cli('python_analysis.review',{assetId:'cottage',options:{mode:'anatomy',parts:[{role:'sample pixel layer',layerIds:[id]}]}},pythonEnv)
   assert.equal(anatomy.analysis.report.scope,'declared-pixel-parts')
   assert.equal(anatomy.analysis.report.frames[0].parts[0].layers[0].layerId,id)
   console.log('Installed optional Python/OpenCV analytics: PASS (default disabled)')
  }
  // Consumer imports npm exports by package name, not an absolute checkout
  // path. Also exercise the actual Phaser vendor files and scene generator.
  await writeFile(join(consumer,'verify-sdk.mjs'),`
import assert from 'node:assert/strict'
import {writeFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {studio,render} from 'spriteforge'
import {unzipSync} from 'fflate'
const app=studio({database:process.env.SPRITEFORGE_DB})
const sha=bytes=>createHash('sha256').update(bytes).digest('hex')
try {
 const call=async(tool,args={})=>(await app.call(tool,args)).result
 const oak=await call('render.preview',{assetId:'oak'}),cottage=await call('render.preview',{assetId:'cottage'})
 assert.ok(oak.data&&cottage.data,'Both built-in sample PNG inputs must be readable')
 const a=await call('render.preview',{assetId:process.argv[2]})
 assert.equal(a.data,process.argv[3])
 const direct=render({kind:'cottage',style:'cartoon',width:64,height:64,seed:12})
 assert.equal(direct.png.subarray(1,4).toString(),'PNG')
 const map=await call('tileset.save',{materialPair:'grass-soil',grid:['0000','0110','0110','0000']})
 const scene={mapId:map.assetId,spawn:[0,0],blocked:[],props:[]}
 for(const target of ['godot','phaser']){
  const r=await call('scene.stage.export',{scene,target})
  const files=unzipSync(Buffer.from(r.data,'base64'))
  if(target==='godot')assert.ok(files['project.godot']&&files['scene-main.tscn'])
  else {
   assert.ok(files['vendor/phaser.min.js']&&files['vendor/PHASER-LICENSE.md']&&files['game.js']&&files['serve.mjs'])
   assert.equal(sha(files['vendor/phaser.min.js']),'${vendorSha['phaser/phaser.min.js']}')
   assert.equal(sha(files['vendor/PHASER-LICENSE.md']),'${vendorSha['phaser/LICENSE.md']}')
  }
 }
 const {recipe}=await call('terrain.world.example')
 const world=unzipSync(Buffer.from((await call('terrain.world.engine_export',{recipe,target:'phaser'})).data,'base64'))
 assert.equal(sha(world['phaser.js']),'${vendorSha['phaser/phaser.min.js']}')
 assert.equal(sha(world['PHASER-LICENSE.md']),'${vendorSha['phaser/LICENSE.md']}')
 console.log('Installed SDK render, both native samples and exact Phaser vendor in both scene/world ZIPs; Godot scene ZIP')
} finally {app.close()}
`)
  process.stdout.write(run(process.execPath,[join(consumer,'verify-sdk.mjs'),asset,preview],{cwd:consumer,env}))
  const client=new Client({name:'installed-runtime-smoke',version:'1'})
  try{
   const mcpBin=bin('spriteforge-mcp','mcp.js')
   const transport=new StdioClientTransport({command:mcpBin.command,args:[...mcpBin.args,'--compact','--lean'],cwd:consumer,env})
   await client.connect(transport,{timeout:90000})
   const tools=await client.listTools(undefined,{timeout:90000})
   assert.ok(tools.tools.some(t=>t.name==='system.invoke'))
   const result=await client.callTool({name:'system.invoke',arguments:{tool:'render.preview',args:{assetId:asset}}},undefined,{timeout:90000})
   assert.ok(!result.isError,JSON.stringify(result.structuredContent))
   assert.equal(result.structuredContent.responseProfile,'lean')
   const image=result.content.find(c=>c.type==='image')
   assert.equal(image?.mimeType,'image/png')
   assert.equal(image.data,preview,'Lean MCP image content must match installed CLI preview')
  } finally {await client.close()}
  const server=await testServer(db,[join(installed,'cli.js'),'serve'],{cwd:consumer,startupTimeout:90000})
  try{
   for(const path of ['/','/app.js','/icons.js','/spriteforge.svg','/touch-icon.png','/inter.woff2','/inter-cyrillic.woff2','/inter-latin-ext.woff2','/style-family-example.svg']){
    const response=await fetch(server.url+path,{signal:AbortSignal.timeout(30000)})
    assert.equal(response.status,200,path)
    const bytes=Buffer.from(await response.arrayBuffer())
    assert.ok(bytes.byteLength>100,path)
    if(path==='/icons.js')assert.equal(sha256(bytes),vendorSha['lucide/lucide.min.js'])
   }
   const r=await fetch(server.url+'/api/call',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({tool:'render.preview',args:{assetId:asset}}),signal:AbortSignal.timeout(30000)})
   assert.equal((await r.json()).result.data,preview)
   if(flags.has('--browser')){
    const {chromium}=await import('playwright')
    await mkdir('output/playwright',{recursive:true})
    const browser=await chromium.launch({executablePath:process.env.SPRITEFORGE_CHROMIUM||process.env.SPRITEFORGE_BROWSER_PATH||undefined})
    try{
     const page=await browser.newPage()
     const proof=await checkQuickStart(page,server.url)
     assert.deepEqual(proof.errors,[])
     const evidence='output/playwright/runtime-package'
     await mkdir(evidence,{recursive:true})
     for(const name of ['quick-start-desktop.png','quick-start-narrow.png','quick-start-az.png'])
      await copyFile('output/playwright/'+name,evidence+'/'+name)
     console.log('Installed runtime Quick Start: '+proof.quickStart)
    } finally {await browser.close()}
   }
  } finally {await server.stop()}
  console.log('PASS: clean npm install, bundled assets, CLI, SDK, compact lean MCP, HTTP editor, Godot/Phaser packages'+(flags.has('--browser')?', interactive Quick Start':''))
 }
} finally {await rm(root,{recursive:true,force:true,maxRetries:5,retryDelay:100})}
