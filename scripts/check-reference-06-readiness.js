// Explicit release-candidate gate. Never promotes a version or publishes.
// The ordinary npm test remains independent of optional Python/Chromium.
import {spawnSync} from 'node:child_process'
import {mkdir,writeFile,readdir} from 'node:fs/promises'
import {resolve,join} from 'node:path'
import assert from 'node:assert/strict'
const out=resolve(process.argv[2]??'output/reference-06-gate')
await mkdir(out,{recursive:true})
const python=process.env.SPRITEFORGE_TEST_PYTHON
assert.ok(python,'Set SPRITEFORGE_TEST_PYTHON to a Python interpreter with the optional analysis requirements installed.')
const cases=[]
function run(name,command,args,{test=false,timeout=240000}={}){
  const t=Date.now(),r=spawnSync(command,args,{env:process.env,encoding:'utf8',timeout,maxBuffer:24*1024*1024})
  const log=(r.stdout??'')+'\n'+(r.stderr??'')+(r.error?'\n'+r.error.message:'')
  const result={name,exitCode:r.status,signal:r.signal,elapsedMs:Date.now()-t,log:name+'.log'}
  if(test){
    for(const key of ['tests','pass','fail','skipped']){
      const match=log.match(new RegExp('^# '+key+' (\\d+)','m'));if(match)result[key]=Number(match[1])
    }
    result.ok=r.status===0&&result.tests>0&&result.pass===result.tests&&result.fail===0&&result.skipped===0
  }else result.ok=r.status===0
  cases.push(result)
  console.log((result.ok?'PASS ':'FAIL ')+name+' '+(result.tests??'')+' '+result.elapsedMs+'ms')
  return writeFile(join(out,result.log),log)
}
await run('python-health',python,['-c','import numpy, cv2; print(numpy.__version__, cv2.__version__)'])
const files=(await readdir('tests')).filter(f=>/^(?:reference-|pixel-grid-|material-(?:relief|mask|sample)|optional-python-analysis|python-).*\.test\.js$/.test(f)).sort().map(f=>'tests/'+f)
if(cases[0].ok) await run('independent-pixel-evidence',python,['scripts/reference-06-readiness/verify-native-evidence.py',join(out,'independent-pixel-evidence.json')])
if(cases[0].ok){
  for(const [name,source] of [['heldout-materials','sample/reference-06-workflow/heldout-materials'],['seed-cap-stress','sample/reference-06-workflow/seed-cap-stress']]){
    const replay=join(out,name)
    await run(name+'-replay',process.execPath,['scripts/reference-06-workflow/disconnected-holdout.js',source,replay])
    if(cases.at(-1).ok){
      await run(name+'-opencv',python,['scripts/reference-06-workflow/verify-disconnected-holdout.py',replay])
      await run(name+'-layer-runtime',process.execPath,['scripts/reference-06-workflow/verify-isolated-layers.js',replay,join(replay,'python-layer-runtime-proof.json')])
    }
  }
  const greenhouse=join(out,'greenhouse-upper-bound')
  await run('greenhouse-upper-bound-replay',process.execPath,['scripts/reference-06-workflow/greenhouse-connected-upper-bound.js',greenhouse])
  if(cases.at(-1).ok)await run('greenhouse-upper-bound-opencv',python,['scripts/reference-06-workflow/verify-greenhouse-upper-bound.py',greenhouse])
}
if(cases[0].ok) await run('native-and-optional-python',process.execPath,['--test','--test-reporter=tap',...files],{test:true,timeout:360000})
const browsers=[
  'check-reference-studio-flow',
  'check-seeded-segmentation-browser',
  'check-approx-grid-browser',
  'check-reference-plane-structure-browser',
  'check-reference-multiface-fit-browser',
  'check-reference-rectify-browser',
  'check-reference-style-adapt-browser',
  'check-reference-vision-provider-browser',
  'check-reference-vision-refinement-browser',
  'check-native-region-volume-browser',
  'check-material-mask-plane-browser',
  'check-disconnected-segmentation-browser',
  'check-reference-quick-start-browser',
  'check-python-analysis-browser',
]
process.env.SPRITEFORGE_FLOW_SCREENSHOTS=join(out,'check-reference-studio-flow')
for(const name of browsers) await run(name,process.execPath,['scripts/'+name+'.js',join(out,name)])
const report={scope:'local-guided-reference-technical-readiness',node:process.version,platform:process.platform,
  cases,passed:cases.every(c=>c.ok)&&cases.some(c=>c.name==='native-and-optional-python'),
  limitations:['No human first-use acceptance','No claim of premium visual quality or automatic semantic recognition','Vision provider browser proof uses loopback fixtures, not a live model','No version promotion or publication']}
await writeFile(join(out,'report.json'),JSON.stringify(report,null,2)+'\n')
if(!report.passed)process.exitCode=1
