import assert from 'node:assert/strict'
import test from 'node:test'
import { assetMatches, bindAssetPickerSearch } from '../public/asset-search.js'

const stone = {name:'02-stone-cottage / door / glazed',category:'Rural modular sources',tags:['wooden trim']}
const repair = {name:'Rural O · Daş ev · Təmir edilmiş',category:'Rural building states O',tags:[]}
test('asset search matches independent Unicode words in observable catalog metadata', () => {
  for (const query of ['stone cottage glazed door','DOOR glazed 02 stone','cottage / glazed','wooden trim cottage','02-stone-cottage','   ', 'glaz', 'door rural modular sources'])
    assert.ok(assetMatches(stone,query),query)
  for (const query of ['daş ev təmir','DAS EV TEMIR','edilmiş TƏMİR DAŞ','kənd daŞ']) {
    assert.equal(assetMatches(repair,query,'Kənd tikililərinin vəziyyətləri'),true,query)
  }
  assert.equal(assetMatches({name:'İşıq və qış',category:'Effects'},'ISIQ QIS'),true)
  assert.equal(assetMatches(stone,'glazed window'),false)
  assert.equal(assetMatches(stone,'!!!!'),false)
  assert.equal(assetMatches(stone,'/'),true)
  assert.equal(assetMatches({name:'Oak',category:'Nature',tags:[]},'təbiət','Təbiət'),true)
  assert.equal(assetMatches({name:'Oak',category:'Nature',tags:[]},'nature','Təbiət'),true)
})

test('filter hides existing picker rows without clearing or disabling selections', () => {
  const listeners={}
  const input={value:'',addEventListener:(name,callback)=>listeners[name]=callback}
  const status={},list={scrollTop:75}
  const items=[stone,repair].map(asset=>({asset,row:{hidden:false},box:{checked:false,disabled:false}}))
  const t=(key,values={})=>key.replace(/\{(\w+)\}/g,(_,k)=>values[k])
  const refresh=bindAssetPickerSearch({input,status,items,list,t})
  assert.equal(status.textContent,'2 of 2 assets')
  items[0].box.checked=true
  input.value='daş təmir';listeners.input()
  assert.equal(list.scrollTop,0)
  assert.equal(items[0].row.hidden,true)
  assert.equal(items[1].row.hidden,false)
  assert.equal(items[0].box.checked,true)
  assert.equal(items[0].box.disabled,false)
  assert.equal(status.textContent,'1 of 2 assets · Selected outside search: 1')
  items[1].box.checked=true;refresh()
  input.value='impossible';listeners.input()
  assert.equal(status.textContent,'0 of 2 assets · Selected outside search: 2')
  input.value='';listeners.input()
  assert.ok(items.every(x=>!x.row.hidden&&x.box.checked))
  assert.equal(status.textContent,'2 of 2 assets')
  let prevented=0
  listeners.keydown({key:'Enter',isComposing:false,preventDefault:()=>prevented++})
  listeners.keydown({key:'Enter',isComposing:true,preventDefault:()=>prevented++})
  listeners.keydown({key:'Tab',preventDefault:()=>prevented++})
  assert.equal(prevented,1)
})

test('public SDK and CLI search share token matching and keep exact scope and order', async t => {
  const {studio}=await import('../sdk.js')
  const {mkdtemp,rm}=await import('node:fs/promises')
  const {tmpdir}=await import('node:os')
  const {join}=await import('node:path')
  const {execFileSync}=await import('node:child_process')
  const dir=await mkdtemp(join(tmpdir(),'spriteforge-library-search-'))
  t.after(()=>rm(dir,{recursive:true,force:true}))
  const database=join(dir,'test.sqlite')
  const app=studio({database})
  let projectId
  const call=async(tool,args={})=>(await app.call(tool,{...args,...(projectId?{projectId}:{})})).result
  try {
    projectId=(await call('project.create',{name:'Search test'})).id
    const ids=[]
    for(const [i,a] of [stone,repair,{...repair,name:'Archive · Daş ev · Təmir edilmiş',category:'Archive examples'}, {...repair,name:'Daş ev · Karkas'}].entries()){
      const {assetId}=await call('asset.create',{name:a.name,category:a.category,width:8,height:8})
      ids.push(assetId)
      await call('asset.update',{assetId,patch:{tags:a.tags,favorite:i===1||i===2,status:i===2?'Archived':'Draft'}})
    }
    const get=async(args)=> (await call('library.search',args)).assets.map(a=>a.id)
    assert.deepEqual(await get({query:'glazed cottage door'}),[ids[0]])
    assert.deepEqual(await get({query:'das ev temir'}),[ids[1],ids[2]])
    assert.deepEqual(await get({query:'DAS EV TEMIR',category:repair.category,favorites:true}),[ids[1]])
    assert.deepEqual(await get({query:'rural building states o'}),[ids[1],ids[3]])
    assert.deepEqual(await get({query:''}),ids)
    const args={projectId,query:'das ev temir',favorites:true}
    const cli=JSON.parse(execFileSync(process.execPath,['cli.js','library.search',JSON.stringify(args)],{
      encoding:'utf8',env:{...process.env,SPRITEFORGE_DB:database},
    }))
    assert.ok(cli.ok,cli.error?.message)
    assert.deepEqual(cli.result.assets.map(a=>a.id),[ids[1],ids[2]])
  }finally{app.close()}
})
