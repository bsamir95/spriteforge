import test from 'node:test'
import assert from 'node:assert/strict'
import { deflateRawSync } from 'node:zlib'
import { Engine } from '../core/index.js'
import { digest } from '../core/store.js'
import { validateVectorSvg, MAX_VECTOR_BYTES } from '../core/safe-vector-svg.js'
import { styles, subjects, svgRaster } from '../core/illustration.js'
import { compose } from '../core/studio.js'

const wrap=body=>'<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">'+body+'</svg>'
const validPath='<path d="M2 2L30 2L16 30Z" fill="#d8a270"/>'
const attacks=[
  ['script',wrap('<script>alert(1)</script>')],
  ['foreign HTML',wrap('<foreignObject><div>hello</div></foreignObject>')],
  ['iframe',wrap('<iframe src="https://example.invalid/"/>')],
  ['external CSS',wrap('<style>@import "https://example.invalid/";</style>')],
  ['style attribute',wrap('<path d="M1 1" style="fill:url(https://example.invalid/)"/>')],
  ['event',wrap('<path d="M1 1" onload="alert(1)"/>')],
  ['quoted event breakout',wrap('<path d="M1 1" fill="#ffffff"onload="alert(1)"/>')],
  ['network image',wrap('<image href="https://example.invalid/a.svg"/>')],
  ['embedded script SVG',wrap('<image href="data:image/svg+xml,%3Csvg%3E"/>')],
  ['external paint',wrap('<path d="M1 1" fill="url(https://example.invalid/a.svg#x)"/>')],
  ['escaped paint URL',wrap('<path d="M1 1" fill="url(\u0026#x68;ttps://example.invalid/a.svg#x)"/>')],
  ['external gradient',wrap('<defs><linearGradient id="g" href="https://example.invalid/#g"/></defs>')],
  ['foreign namespace',wrap('<g xmlns="http://www.w3.org/1999/xhtml"/>')],
  ['xml base',wrap('<g xml:base="https://example.invalid/"/>')],
  ['namespace prefix',wrap('<path d="M1 1" xlink:href="https://example.invalid/"/>')],
  ['doctype','<!DOCTYPE svg [<!ENTITY x SYSTEM "file:///etc/passwd">]>'+wrap('<title>&x;</title>')],
  ['processing instruction','<?xml-stylesheet href="https://example.invalid/css"?>'+wrap(validPath)],
  ['CDATA',wrap('<![CDATA[unsafe]]>')],
  ['animation',wrap('<animate attributeName="href" values="https://example.invalid/"/>')],
  ['invalid closing hierarchy',wrap('<g><path d="M1 1"></g></path>')],
  ['duplicate attribute',wrap('<path d="M1 1" d="M2 2"/>')],
  ['duplicate local ID',wrap('<defs><linearGradient id="g"/><linearGradient id="g"/></defs>')],
  ['unresolved fragment',wrap('<path d="M1 1" fill="url(#missing)"/>')],
  ['wrong fragment target',wrap('<g id="g"/><path d="M1 1" fill="url(#g)"/>')],
  ['recursive paint graph',wrap('<defs><pattern id="p" width="1" height="1"><path d="M1 1" fill="url(#p)"/></pattern></defs>')],
  ['second root',wrap(validPath)+wrap(validPath)],
  ['malformed UTF8',Buffer.from([0xc0,0xaf])],
  ['control character',wrap('<title>x\u0000</title>')],
  ['oversized coordinate',wrap('<path d="M1e99 1"/>')],
  ['too deeply nested',wrap('<g>'.repeat(65)+validPath+'</g>'.repeat(65))],
  ['oversized blur',wrap('<defs><filter id="f"><feGaussianBlur stdDeviation="999999"/></filter></defs>')],
]
const bytes=v=>Buffer.isBuffer(v)?v:Buffer.from(v)
const call=(e,tool,args={})=>{
  const r=e.call(tool,args);assert.ok(r.ok,tool+': '+r.error?.message);return r.result
}
const counts=e=>Object.fromEntries(['projects','revisions','blobs','audit'].map(table=>[table,e.store.db.prepare('SELECT count(*) n FROM '+table).get().n]))
function vectorProject(e) {
  const projectId=call(e,'project.create',{name:'Safe vector fixture'}).id
  const assetId=call(e,'asset.create',{projectId,name:'V',width:32,height:32}).assetId
  const layerId=call(e,'vector.draw',{projectId,assetId,paths:[{d:'M2 2L30 2L16 30Z',fill:'#d8a270'}]}).layerId
  return {projectId,assetId,layerId}
}
test('strict inert SVG grammar accepts generated vectors and effects while rejecting unsafe or malformed markup',()=>{
  const sample=wrap('<defs><linearGradient id="g"><stop offset="0" stop-color="#123456"/></linearGradient>'+
    '<filter id="f"><feGaussianBlur in="SourceAlpha" stdDeviation="2" result="blur"/><feOffset in="blur" dx="1" dy="2" result="shift"/>'+
    '<feFlood flood-color="#334455" flood-opacity=".5" result="paint"/><feComposite in="paint" in2="shift" operator="in" result="shadow"/>'+
    '<feMerge><feMergeNode in="shadow"/><feMergeNode in="SourceGraphic"/></feMerge></filter>'+
    '<clipPath id="c" clipPathUnits="userSpaceOnUse"><path d="M1 1L30 1L16 30Z"/></clipPath>'+
    '<mask id="m" maskUnits="objectBoundingBox" maskContentUnits="userSpaceOnUse" mask-type="luminance"><path d="M1 1L30 1L16 30Z" fill="#ffffff"/></mask></defs>'+
    '<title>Inert &lt;note&gt;</title><g filter="url(#f)" clip-path="url(#c)" mask="url(#m)" transform="translate(0 0)"><path d="M1 1L30 1L16 30Z" fill="url(#g)"/></g>')
  assert.equal(validateVectorSvg(Buffer.from(sample)),sample)
  assert.ok(svgRaster(sample))
  const quotedTitle=sample.replace('Inert &lt;note&gt;','id="g" url(#g)')
  const prefixed=validateVectorSvg(Buffer.from(quotedTitle),{prefix:'layer-1-'})
  assert.match(prefixed,/<title>id="g" url\(#g\)<\/title>/)
  assert.match(prefixed,/id="layer-1-g"/)
  assert.match(prefixed,/url\(#layer-1-g\)/)
  assert.ok(svgRaster(prefixed))
  for(const [name,svg]of attacks)assert.throws(()=>validateVectorSvg(bytes(svg)),/Unsafe or invalid vector SVG blob/,name)
  assert.throws(()=>validateVectorSvg(Buffer.alloc(MAX_VECTOR_BYTES+1)),/Unsafe or invalid vector SVG blob/)
  assert.throws(()=>validateVectorSvg(Buffer.from(wrap('<g/>'.repeat(65536)))),/Unsafe or invalid vector SVG blob/)
})
test('portable import rejects hash-correct hostile vector blobs atomically, including selected project exports',()=>{
  const source=new Engine(':memory:'),dest=new Engine(':memory:')
  try{
    const {projectId,assetId,layerId}=vectorProject(source)
    const archive=JSON.parse(Buffer.from(call(source,'project.export_file',{projectId,assetIds:[assetId]}).data,'base64'))
    const original=archive.project.assets[assetId].layers.find(l=>l.id===layerId)
    const before=counts(dest)
    for(const [name,svg]of attacks){
      const a=structuredClone(archive),b=bytes(svg),key=digest(b)
      a.project.assets[assetId].layers.find(l=>l.id===layerId).vector.blob=key
      delete a.blobs[original.vector.blob];a.blobs[key]=b.toString('base64')
      const r=dest.call('project.import_file',{data:Buffer.from(JSON.stringify(a)).toString('base64')})
      assert.equal(r.ok,false,name)
      assert.match(r.error.message,/Unsafe or invalid vector SVG blob/,name)
      assert.deepEqual(counts(dest),before,name)
      // New compressed archives must enforce exactly the same SVG boundary.
      const v2={...a,version:2,encoding:'deflate-raw',blobs:Object.fromEntries(Object.entries(a.blobs).map(([k,v])=>[k,deflateRawSync(Buffer.from(v,'base64')).toString('base64')]))}
      const compressed=dest.call('project.import_file',{data:Buffer.from(JSON.stringify(v2)).toString('base64')})
      assert.equal(compressed.ok,false,name+' v2')
      assert.match(compressed.error.message,/Unsafe or invalid vector SVG blob/,name+' v2')
      assert.deepEqual(counts(dest),before,name+' v2')
    }
    const imported=call(dest,'project.import_file',{data:Buffer.from(JSON.stringify(archive)).toString('base64')})
    assert.equal(call(dest,'export.svg',{projectId:imported.id,assetId}).data,call(source,'export.svg',{projectId,assetId}).data)
  }finally{source.store.db.close();dest.store.db.close()}
})
test('legacy local hostile vectors cannot escape through portable export or direct SVG export',()=>{
  const e=new Engine(':memory:')
  try{
    const {projectId,assetId,layerId}=vectorProject(e)
    const initial=e.store.load(projectId)
    for(const [name,svg]of attacks){
      const p=structuredClone(initial.p),v=p.assets[assetId].layers.find(l=>l.id===layerId).vector
      v.blob=e.store.put({data:bytes(svg)})
      e.store.save(p,e.store.row(projectId),'Simulate pre-hardening stored vector')
      const before=counts(e)
      for(const [tool,args]of [['export.svg',{assetId}],['project.export_file',{}],['project.export_file',{assetIds:[assetId]}]]){
        const r=e.call(tool,{projectId,...args})
        assert.equal(r.ok,false,name+' '+tool)
        assert.match(r.error.message,/Unsafe or invalid vector SVG blob/,name)
      }
      assert.deepEqual(counts(e),before)
    }
    const malformed=structuredClone(initial.p)
    malformed.assets[assetId].frames[0].overrides[layerId]={x:'0)"><script>alert(1)</script><g transform="translate(0'}
    e.store.save(malformed,e.store.row(projectId),'Simulate pre-hardening malformed frame offset')
    const invalidPlacement=e.call('export.svg',{projectId,assetId})
    assert.equal(invalidPlacement.ok,false)
    assert.match(invalidPlacement.error.message,/Invalid vector layer placement/)
    const p=structuredClone(initial.p),a=p.assets[assetId],key=a.layers.find(l=>l.id===layerId).vector.blob
    // Older databases can contain a corrupted digest or an inflate bomb. The
    // direct export path must bound the decode/request before XML handling.
    e.store.db.prepare('UPDATE blobs SET data=? WHERE id=?').run(deflateRawSync(Buffer.alloc(MAX_VECTOR_BYTES+1)),key)
    e.store.save(p,e.store.row(projectId),'Simulate oversized stored vector')
    assert.equal(e.call('export.svg',{projectId,assetId}).ok,false)
    e.store.db.prepare('UPDATE blobs SET data=? WHERE id=?').run(deflateRawSync(Buffer.from(wrap(validPath))),key)
    assert.equal(e.call('export.svg',{projectId,assetId}).ok,false)
  }finally{e.store.db.close()}
})
test('all currently generated vector recipes validate per-layer and export without altering original SVG bytes',()=>{
  let checked=0
  for(const revision of [1,2])for(const kind of Object.keys(subjects))for(const style of Object.keys(styles)){
    if(['pixel','watercolor'].includes(style))continue
    const art=compose({kind,style,width:96,height:96,seed:221,shadow:true,revision})
    assert.ok(art.svg)
    assert.equal(validateVectorSvg(Buffer.from(art.svg)),art.svg)
    for(const part of art.parts){assert.equal(validateVectorSvg(Buffer.from(part.vector)),part.vector);checked++}
  }
  assert.ok(checked>100)
})
