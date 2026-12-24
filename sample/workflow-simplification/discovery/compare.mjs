import {execFileSync} from 'node:child_process'
import {mkdtempSync,readFileSync,rmSync,symlinkSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {Engine} from '../../../core/index.js'
import assert from 'node:assert/strict'
// Fixed curated intents and expected actual tools; not a general language benchmark.
const cases=[['animation walk','timeline.preview_clip_motion'],['repair shape','reference_repair.preview'],['material match','reference_style.adapt_preview'],['tile seam','autotile.validate_tileset'],['export Godot','export.engine'],['yerimə animasiyası','timeline.preview_clip_motion'],['itkin pikselləri bərpa et','reference_repair.preview'],['materialı uyğunlaşdır','reference_style.adapt_preview'],['plitə tikişləri','autotile.validate_tileset'],['godot üçün ixrac','export.engine']]
const temporary=mkdtempSync(join(tmpdir(),'spriteforge-discovery-before-'))
let old,after
try{
 const archive=join(temporary,'base.tar');execFileSync('git',['archive','--format=tar','-o',archive,'e9f24c2','core','public','package.json','sample']);execFileSync('tar',['-xf',archive,'-C',temporary]);symlinkSync(resolve('node_modules'),join(temporary,'node_modules'),'dir')
 // data dependencies of sample default project may exist in the bundled core only.
 const {Engine:Before}=await import(pathToFileURL(join(temporary,'core/index.js')).href)
 old=new Before(':memory:');after=new Engine(':memory:')
 const rows=cases.map(([query,target])=>{const names=engine=>{const res=engine.call('system.search',{query,limit:3});assert.ok(res.ok);return res.result.tools.map(t=>t.name)};const baseline=names(old),current=names(after);return{query,target,baseline,current,beforeFound:baseline.includes(target),afterFound:current.includes(target)}})
 const result={base:'e9f24c2',kind:'curated exact phrase hit-rate, top three, actual local Engine search',notGeneralSemanticBenchmark:true,count:rows.length,before:rows.filter(x=>x.beforeFound).length,after:rows.filter(x=>x.afterFound).length,rows}
 assert.equal(result.before,1);assert.equal(result.after,10);writeFileSync(new URL('./results.json',import.meta.url),JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify({count:result.count,before:result.before,after:result.after}))
}finally{old?.store.db.close();after?.store.db.close();rmSync(temporary,{recursive:true,force:true})}
