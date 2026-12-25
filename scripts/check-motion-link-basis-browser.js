// Real UI on the independently authored body variants. Source and target
// silhouettes are native SpriteForge layers, not simplified geometry fixtures.
import assert from 'node:assert/strict';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {chromium} from 'playwright';
import {testServer} from './test-server.js';
import {decode} from '../core/raster.js';
const [archive,manifest,out='output/night-character-variations-ui']=process.argv.slice(2);
assert.ok(archive&&manifest,'node scripts/check-motion-link-basis-browser.js <archive> <manifest> [out]');
const data=(await readFile(archive)).toString('base64'),m=JSON.parse(await readFile(manifest,'utf8'));await mkdir(out,{recursive:true});
const sourceId=m.assets.find(a=>a.profile==='stout'&&a.direction==='down').id,baseId=m.assets.find(a=>a.profile==='tall'&&a.direction==='down').id;
const hash=b=>createHash('sha256').update(b).digest('hex'),browser=await chromium.launch({executablePath:process.env.SPRITEFORGE_BROWSER_PATH||'/tmp/chromium',args:['--no-sandbox']});const proofs=[];
try{for(const width of [1440,390]){const az=width===390,server=await testServer(),page=await browser.newPage({viewport:{width,height:az?844:1000},hasTouch:az});const errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(60000);
 try{const call=async(tool,args={})=>{const r=await (await page.request.post(server.url+'/api/call',{data:{tool,args}})).json();assert.ok(r.ok,tool+': '+r.error?.message);return r.result};
  const projectId=(await call('project.import_file',{data})).id,api=(tool,args={})=>call(tool,{projectId,...args}),read=id=>api('asset.inspect',{assetId:id}).then(r=>r.asset);
  const source=await read(sourceId),orig=await read(baseId),targetId=(await api('asset.duplicate',{assetId:baseId,name:'Independent body — FK transfer UI'})).assetId;
  assert.equal(orig.frames.length,13);await api('timeline.selection',{assetId:targetId,operation:'delete',indices:[9,10,11,12]});const before=await read(targetId);assert.equal(before.frames.length,9);
  if(az)await page.addInitScript(()=>localStorage.setItem('spriteforge.preferences',JSON.stringify({language:'az'})));
  await page.goto(`${server.url}/?project=${projectId}&asset=${targetId}`);await page.locator('#project').waitFor();await page.waitForFunction(async([p,id])=>{const a=await import('/app.js');return a.s.projectId===p&&a.asset()?.id===id&&!!a.layer()},[projectId,targetId]);await page.locator('[data-do=animation]').first().click();
  const modal=page.getByRole('dialog');await page.locator('#dock [data-do=rigMenu]').click();await page.locator('[data-do=motionPack]').last().click();await modal.waitFor();await modal.locator('[name=sourceAssetId]').selectOption(sourceId);await modal.locator('[name=targetFrame]').selectOption('0');await modal.locator('[data-pack-tags] input[value="gesture"]').check();
  assert.ok(!await modal.locator('[name=packLinkBasis]').isChecked());const response=tool=>page.waitForResponse(x=>x.url().endsWith('/api/call')&&x.request().postDataJSON().tool===tool),raw=async p=>(await p).json();
  let p=response('timeline.preview_motion_pack');await modal.locator('[data-pack-preview]').click();const strict=await raw(p);assert.equal(strict.ok,false);assert.match(strict.error.message,/rest direction/);assert.ok(await modal.locator('.primary').isDisabled());await page.waitForFunction(()=>!document.querySelector('[data-pack-preview]').disabled);
  await modal.locator('[name=packLinkBasis]').check();p=response('timeline.preview_motion_pack');await modal.locator('[data-pack-preview]').click();let valid=await raw(p);assert.ok(valid.ok,valid.error?.message);assert.equal(valid.result.retarget.method,'link-basis-fk-v1');await modal.locator('[data-pack-output] img').waitFor();await page.waitForFunction(()=>!document.querySelector('dialog .primary').disabled);
  assert.equal(valid.result.frameCount,4);assert.deepEqual(await read(targetId),before);await modal.screenshot({path:join(out,`preview-${width}.png`)});
  await modal.locator('[name=packLinkBasis]').uncheck();assert.ok(await modal.locator('.primary').isDisabled());await modal.locator('[name=packLinkBasis]').check();p=response('timeline.preview_motion_pack');await modal.locator('[data-pack-preview]').click();valid=await raw(p);assert.ok(valid.ok);await page.waitForFunction(()=>!document.querySelector('dialog .primary').disabled);
  p=response('timeline.apply_motion_pack');await modal.locator('.primary').click();const applied=await raw(p);assert.ok(applied.ok,applied.error?.message);await modal.waitFor({state:'hidden'});const after=await read(targetId);assert.deepEqual(after.frames.slice(0,9),before.frames);assert.deepEqual(after.layers,before.layers);assert.deepEqual(after.skeleton,before.skeleton);assert.deepEqual(await read(sourceId),source);assert.deepEqual(await read(baseId),orig);
  for(const f of applied.result.rows[0].frames){const png=(await api('render.preview',{assetId:targetId,frame:f.index})).data;assert.equal(hash(decode(Buffer.from(png,'base64')).data),f.rgbaSha256)}assert.equal(after.frames.length,13);assert.deepEqual(errors,[]);proofs.push({width,language:az?'az':'en',strictDefaultRejected:true,linkBasis:true,previewInvalidatedOnToggle:true,frames:4,oldFramesExact:true,sourceExact:true});console.log('PASS',width,'native body link basis UI, guarded preview/apply')
 }finally{await page.close();await server.stop()}
}}finally{await browser.close()};await writeFile(join(out,'proof.json'),JSON.stringify(proofs,null,2)+'\n');
