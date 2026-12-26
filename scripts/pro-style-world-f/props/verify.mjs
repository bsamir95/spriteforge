import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
const root=fileURLToPath(new URL('../../../',import.meta.url));
const dir=resolve(process.argv[2]??join(root,'sample/pro-style-world-f/props'));
const m=JSON.parse(readFileSync(join(dir,'manifest.json')));
const tmp=mkdtempSync(join(tmpdir(),'misli-props-'));
const hash=b=>createHash('sha256').update(b).digest('hex');
const env={...process.env,SPRITEFORGE_DB:join(tmp,'cli.sqlite')};
function run(args,input){
 const p=spawnSync(process.execPath,args,{cwd:root,env,input,encoding:'utf8',maxBuffer:4*1024*1024});
 assert.equal(p.status,0,p.stderr+'\n'+p.stdout);return p.stdout;
}
try{
 const bytes=readFileSync(join(dir,m.project));
 assert.equal(hash(bytes),m.archiveSha256);
 const projectId=JSON.parse(run(['cli.js','project.import_file','-'],JSON.stringify({data:bytes.toString('base64')}))).result.id;
 for(const r of m.assets){
  const file=join(tmp,r.slug+'.png');
  run(['cli.js','render.preview',JSON.stringify({projectId,assetId:r.assetId}),file]);
  assert.equal(hash(readFileSync(file)),r.sha256);
 }
 run(['scripts/pro-style-world-f/props/build.mjs',join(tmp,'replay')]);
 const replay=JSON.parse(readFileSync(join(tmp,'replay','manifest.json')));
 assert.deepEqual(replay.assets.map(a=>a.sha256),m.assets.map(a=>a.sha256));
 assert.deepEqual(replay.assets.flatMap(a=>a.layers.map(l=>l.sha256)),m.assets.flatMap(a=>a.layers.map(l=>l.sha256)));
 assert.equal(replay.styleLocked,true);assert.equal(replay.undoPixelExact,true);
 console.log(JSON.stringify({cliNativeAssetsExact:m.assets.length,sdkReplayNativeAssetsExact:m.assets.length,sdkReplayLayersExact:m.roundTrip.layers,paletteLock:true,undoPixelExact:true}));
}finally{rmSync(tmp,{recursive:true,force:true})}
