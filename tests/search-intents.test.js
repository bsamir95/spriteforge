import test from 'node:test'
import assert from 'node:assert/strict'
import {Engine} from '../core/index.js'
import {tools} from '../core/registry.js'
const cases=[
 [['animation walk','Walking animation','YERİMƏ ANİMASİYASI','yerime animasiyasi'],'timeline.preview_clip_motion'],
 [['repair shape','Formanı bərpa et','repair missing pixels'],'reference_repair.preview'],
 [['material match','MATERİALI UYĞUNLAŞDIR','match project palette'],'reference_style.adapt_preview'],
 [['tile seam','tile kənarlarını yoxla','Tileset tikişlərini yoxla'],'autotile.validate_tileset'],
 [['export Godot','GODOT ÜÇÜN İXRAC','export to Godot'],'export.engine'],
 [['select material by color','materialı rəngə görə seç'],'material_masks.preview'],
 [['create selection','Pikselləri seç'],'selection.create_mask'],
 [['rectify surface','Görünən səthi düzləşdir'],'reference_rectify.preview']
]
function context(t){
 const e=new Engine(':memory:');t.after(()=>e.store.db.close())
 const call=opts=>{const r=e.call('system.search',opts);assert.ok(r.ok,r.error?.message);return r.result}
 return {e,call}
}
function legacy(o){
 const words=(o.query??'').toLowerCase().split(/[\s._]+/).filter(Boolean)
 const rs=[...tools.values()].filter(({effect,info:{name,description}})=>
  (!o.effect||o.effect===effect)&&(!o.namespace||name.startsWith(o.namespace+'.'))&&
  words.every(w=>(name+' '+description).toLowerCase().includes(w)))
  .map(({effect,info:{name,description}})=>({name,description,effect}))
 const rank=name=>words.reduce((sum,w)=>sum+(name.toLowerCase().split(/[._-]/).includes(w)?2:name.toLowerCase().includes(w)?1:0),0)
 if(words.length)rs.sort((a,b)=>rank(b.name)-rank(a.name))
 const offset=o.offset??0,limit=o.limit??20
 return {total:rs.length,tools:rs.slice(offset,offset+limit),next:offset+limit<rs.length?offset+limit:null}
}
test('reviewed EN/AZ purposes surface actual audited contracts deterministically without executing tools',t=>{
 const {e,call}=context(t),before=e.store.row('woodland').head
 for(const [queries,expected] of cases){
  const result=call({query:queries[0]})
  assert.equal(result.tools[0].name,expected)
  assert.ok(result.tools.some(x=>x.name===expected))
  assert.ok(result.tools.every(x=>tools.has(x.name)&&x.effect===tools.get(x.name).effect))
  assert.equal(new Set(result.tools.map(x=>x.name)).size,result.total)
  for(const query of queries)assert.deepEqual(call({query}),result)
 }
 for(const query of ['infer hidden geometry','Gizli səthləri avtomatik yarat','train a neural model','orijinal musiqi yarat']){
  assert.deepEqual(call({query}),{total:0,tools:[],next:null})
 }
 assert.equal(e.store.row('woodland').head,before)
})
test('keyword fallback and exact tool ID remain backward compatible; intent filters and pagination unchanged',t=>{
 const {call}=context(t)
 for(const o of [{},{query:'material'},{query:'reference',effect:'read',limit:8,offset:5},
  {namespace:'reference_plane',limit:1,offset:1},{effect:'external-read'}, {query:'bezier'},
  {query:'render.preview'}, {query:'reference_style.adapt_preview'}, {query:'unknown fuzzy phrasing'},
  {namespace:'timeline',effect:'write',query:'clip',limit:2,offset:1}])assert.deepEqual(call(o),legacy(o))
 const all=call({query:'repair shape'})
 assert.deepEqual(call({query:'repair shape',namespace:'reference_repair',limit:1}),{total:2,tools:[all.tools[0]],next:1})
 assert.deepEqual(call({query:'repair shape',namespace:'reference_repair',limit:1,offset:1}),{total:2,tools:[all.tools[1]],next:null})
 assert.deepEqual(call({query:'repair shape',effect:'write'}),{total:1,tools:[all.tools[1]],next:null})
 assert.deepEqual(call({query:'repair shape',namespace:'tileset'}),{total:0,tools:[],next:null})
 assert.equal(call({query:'render.preview'}).tools[0].name,'render.preview')
})
