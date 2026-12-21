import assert from 'node:assert/strict'
import test from 'node:test'
import { Engine } from '../core/index.js'
import { bitmap, decode, get, hex, png, set } from '../core/raster.js'
import { flatPotionReference, referenceCutout, sharedSwatchPotion } from './fixtures/reference-cutout.js'

test('reference preview is read-only; reviewed draft is exact, palette-mapped and editable', t => {
  const engine = new Engine(':memory:')
  t.after(() => engine.store.db.close())
  const call = (name, args) => {
    const out = engine.call(name, args)
    assert.ok(out.ok, out.error?.message)
    return out
  }
  const project = () => engine.store.load('woodland')
  const before = project()
  const args = { data: referenceCutout().toString('base64'), width: 32, height: 32, alphaThreshold: 128, padding: 2 }
  const preview = call('reference.prepare_preview', args)
  const image = decode(Buffer.from(preview.result.data, 'base64'))
  assert.equal(preview.result.metrics.thresholdedPixels, 74)
  assert.equal(preview.result.metrics.bounds.h, 28)
  assert.ok(preview.result.metrics.bounds.x >= 2)
  assert.ok(preview.result.metrics.recoloredPixels > 0)
  assert.deepEqual(project().row, before.row)
  assert.deepEqual(project().p, before.p)
  assert.deepEqual(call('reference.prepare_preview', args).result, preview.result)
  for (let i = 0; i < image.data.length; i+=4) {
    assert.ok([0,255].includes(image.data[i+3]))
    if (image.data[i+3]) assert.ok(before.p.style.palette.includes(hex(image.data.subarray(i,i+4))))
  }
  const save = { ...args, expectedVersion: preview.version, fingerprint: preview.result.fingerprint }
  assert.equal(engine.call('reference.prepare_asset', { ...save, fingerprint: '0'.repeat(64) }).error.code, 'CONFLICT')
  assert.equal(engine.call('reference.prepare_asset', { ...save, expectedVersion: preview.version + 1 }).error.code, 'CONFLICT')
  assert.equal(engine.call('reference.prepare_asset', args).ok, false)
  assert.deepEqual(project().p, before.p)
  const { result, version } = call('reference.prepare_asset', save)
  const id = result.assetId
  assert.equal(version, preview.version + 1)
  assert.equal(result.asset.layers.length, 1)
  assert.equal(result.asset.frames.length, 1)
  assert.equal(call('render.preview', { assetId: id }).result.data, preview.result.data)
  const file = call('project.export_file').result
  const reopened = call('project.import_file', { data: file.data }).result.id
  assert.equal(call('render.preview', { projectId: reopened, assetId: id }).result.data, preview.result.data)
  call('draw.set_pixel', { assetId: id, x: 0, y: 0, color: before.p.style.palette[0] })
  assert.notEqual(call('render.preview', { assetId: id }).result.data, preview.result.data)
  call('history.undo')
  assert.equal(call('render.preview', { assetId: id }).result.data, preview.result.data)
  assert.deepEqual(project().p.style, before.p.style)
  for (const original of Object.values(before.p.assets)) assert.deepEqual(project().p.assets[original.id], original)
})

test('opaque, empty and invalid PNGs fail without a write', t => {
  const engine = new Engine(':memory:')
  t.after(() => engine.store.db.close())
  const before = engine.store.row('woodland')
  const opaque = bitmap(8,8)
  opaque.data.fill(255)
  const validate = data => engine.call('reference.prepare_preview', { data })
  assert.match(validate(png(opaque).toString('base64')).error.message, /transparent background/)
  assert.match(validate(png(bitmap(8,8)).toString('base64')).error.message, /No pixels remain/)
  assert.match(validate(Buffer.from('bogus').toString('base64')).error.message, /valid PNG/)
  assert.deepEqual(engine.store.row('woodland'), before)
})


test('solid-edge mode removes only connected background and keeps the matching color inside the subject', t => {
  const engine = new Engine(':memory:')
  t.after(() => engine.store.db.close())
  const old = engine.store.row('woodland')
  const scene = bitmap(16,16)
  const edgeColor = [96,170,153,255]
  for (let y=0;y<16;y++) for (let x=0;x<16;x++) set(scene,x,y,edgeColor)
  for (let y=4;y<12;y++) for (let x=4;x<12;x++)
    if (x===4 || x===11 || y===4 || y===11) set(scene,x,y,[220,101,49,255])
  const args = { data:png(scene).toString('base64'), background:'flat-edge', edgeTolerance:0, width:16,height:16 }
  const preview = engine.call('reference.prepare_preview',args)
  assert.ok(preview.ok,preview.error?.message)
  assert.equal(preview.result.metrics.backgroundRemovedPixels,192)
  assert.equal(preview.result.metrics.backgroundColor,'#60aa99')
  assert.equal(get(decode(Buffer.from(preview.result.data,'base64')),8,8)[3],255)
  assert.equal(get(decode(Buffer.from(preview.result.data,'base64')),0,0)[3],0)
  assert.deepEqual(engine.store.row('woodland'),old)
  const saved = engine.call('reference.prepare_asset',{...args,expectedVersion:preview.version,fingerprint:preview.result.fingerprint})
  assert.ok(saved.ok,saved.error?.message)
  assert.equal(engine.call('render.preview',{assetId:saved.result.assetId}).result.data,preview.result.data)
  assert.equal(saved.version,preview.version+1)
})

test('tolerance handles minor edge variation, but mixed borders and a missing subject are rejected', t => {
  const engine = new Engine(':memory:')
  t.after(() => engine.store.db.close())
  const old = engine.store.row('woodland')
  const run = (image,edgeTolerance) => engine.call('reference.prepare_preview',{
    data:png(image).toString('base64'),background:'flat-edge',edgeTolerance,
  })
  const potion = decode(flatPotionReference())
  assert.match(run(potion,0).error.message,/not a single solid color/)
  const valid = run(potion,12)
  assert.ok(valid.ok,valid.error?.message)
  assert.ok(valid.result.metrics.backgroundRemovedPixels>4000)
  for(let x=0;x<40;x++) set(potion,x,0,[120,80,70,255])
  assert.match(run(potion,12).error.message,/not a single solid color/)
  const solid = bitmap(8,8)
  solid.data.fill(255)
  assert.match(run(solid,12).error.message,/leaves no subject/)
  assert.deepEqual(engine.store.row('woodland'),old)
})

test('palette layers flatten identically, and recoloring one leaves the other pixels untouched', t => {
  const e = new Engine(':memory:')
  t.after(() => e.store.db.close())
  const call = (tool, args) => {
    const result = e.call(tool, args)
    assert.ok(result.ok, tool + ': ' + result.error?.message)
    return result
  }
  const base = { data:flatPotionReference().toString('base64'), background:'flat-edge' }
  const flat=call('reference.prepare_preview',base)
  const options={...base,layerMode:'by-color'}
  const proof=call('reference.prepare_preview',options)
  assert.equal(flat.result.data,proof.result.data)
  assert.notEqual(flat.result.fingerprint,proof.result.fingerprint)
  assert.equal(e.call('reference.prepare_asset',{...options,expectedVersion:proof.version,fingerprint:flat.result.fingerprint}).error.code,'CONFLICT')
  assert.equal(e.store.row('woodland').version,proof.version)
  const { asset, assetId } = call('reference.prepare_asset',{
    ...options,expectedVersion:proof.version,fingerprint:proof.result.fingerprint,
  }).result
  assert.ok(asset.layers.length > 2)
  assert.equal(asset.layers.length,proof.result.metrics.layerCount)
  assert.equal(call('render.preview',{assetId}).result.data,proof.result.data)
  assert.equal(call('export.asset',{assetId,format:'png'}).result.data,proof.result.data)
  const read = () => e.store.load('woodland').p.assets[assetId]
  const original=read()
  const layer=original.layers.find(l=>l.name==='Source '+proof.result.metrics.layerColors[2])
  const from=layer.name.slice(-7)
  const palette=call('style.get').result.style.palette
  const to=palette.find(ink=>!proof.result.metrics.layerColors.includes(ink))
  assert.ok(to)
  const before=decode(Buffer.from(proof.result.data,'base64'))
  const mask=e.store.pixels(original,layer.pixels)
  const layerData=original.layers.map(l=>e.store.pixels(original,l.pixels).data)
  const visible=Array.from({length:before.w*before.h},(_,i)=>layerData.filter(data=>data[4*i+3]).length)
  assert.ok(visible.every(v=>v<=1))
  call('palette.map_layers',{assetId,layerIds:[layer.id],mapping:[{from,to}]})
  const after=decode(Buffer.from(call('render.preview',{assetId}).result.data,'base64'))
  const expected=Buffer.from(to.slice(1),'hex')
  let edited=0
  for(let i=0;i<before.data.length;i+=4) {
    if (mask.data[i+3]) {
      assert.deepEqual(after.data.subarray(i,i+3),expected)
      assert.equal(after.data[i+3],before.data[i+3])
      edited++
    } else assert.deepEqual(after.data.subarray(i,i+4),before.data.subarray(i,i+4))
  }
  assert.ok(edited>0)
  assert.deepEqual(decode(Buffer.from(call('export.asset',{assetId,format:'png'}).result.data,'base64')),after)
  const native=call('project.export_file').result.data
  const reopened=call('project.import_file',{data:native}).result.id
  assert.equal(call('render.preview',{assetId,projectId:reopened}).result.data,call('render.preview',{assetId}).result.data)
  call('history.undo')
  assert.equal(call('render.preview',{assetId}).result.data,proof.result.data)
})

test('large palette split reports the layer limit without saving', t => {
  const e=new Engine(':memory:')
  t.after(()=>e.store.db.close())
  const image=bitmap(16,16)
  const palette=Array.from({length:25},(_,i)=>'#'+i.toString(16).padStart(2,'0')+'354c')
  assert.ok(e.call('style.update',{patch:{palette}}).ok)
  palette.forEach((ink,i)=>set(image,2+i%5,2+Math.floor(i/5),[i,53,76,255]))
  const args={data:png(image).toString('base64'),width:16,height:16}
  const head=e.store.row('woodland')
  assert.equal(e.call('reference.prepare_preview',args).result.metrics.paletteUsed.length,25)
  assert.match(e.call('reference.prepare_preview',{...args,layerMode:'by-color'}).error.message,/more than 24 colors/)
  assert.deepEqual(e.store.row('woodland'),head)
})

test('scope follows the canvas selection, preserves same-swatch pixels elsewhere and undoes cleanly', t => {
  const e = new Engine(':memory:')
  t.after(() => e.store.db.close())
  const call = (tool, args) => {
    const r = e.call(tool,args)
    assert.ok(r.ok,r.error?.message)
    return r
  }
  const data = sharedSwatchPotion().toString('base64')
  const args = { data, layerMode:'by-color' }
  const preview = call('reference.prepare_preview',args)
  const { assetId,asset } = call('reference.prepare_asset',{...args,
    expectedVersion:preview.version,fingerprint:preview.result.fingerprint}).result
  const before = () => call('render.preview',{assetId}).result.data
  const original = decode(Buffer.from(before(),'base64'))
  const from = hex(get(original,14,5))
  const to = call('style.get').result.style.palette.find(c=>!preview.result.metrics.paletteUsed.includes(c))
  const layer = asset.layers.find(l=>l.name==='Source '+from)
  const edit = { assetId,layerIds:[layer.id],mapping:[{from,to}],selectionOnly:true }
  assert.match(e.call('palette.map_layers',edit).error.message,/selection first/)
  call('selection.create_mask',{assetId,mode:'rectangle',x:1,y:1,width:1,height:1})
  const blankVersion = e.store.row('woodland').version
  assert.match(e.call('palette.map_layers',edit).error.message,/No pixels/)
  assert.equal(e.store.row('woodland').version,blankVersion)
  // Put the color layer at a non-zero canvas position; the selection is in canvas coordinates.
  call('layer.update',{assetId,layerId:layer.id,patch:{x:2,y:1}})
  const selected = call('selection.create_mask',{assetId,mode:'rectangle',x:14,y:14,width:8,height:10})
  const last = before()
  const base = decode(Buffer.from(last,'base64'))
  assert.equal(hex(get(base,16,6)),from)
  const changed = call('palette.map_layers',{...edit,expectedVersion:selected.version})
  assert.equal(changed.version,selected.version+1)
  assert.equal(changed.result.changedPixels,80)
  const after = decode(Buffer.from(before(),'base64'))
  for (let y=0;y<32;y++) for (let x=0;x<32;x++) {
    const pixel=get(after,x,y), old=get(base,x,y)
    if (x>=14 && x<=21 && y>=14 && y<=23 && old[3] && hex(old)===from) {
      assert.equal(hex(pixel),to)
      assert.equal(pixel[3],old[3])
    } else assert.deepEqual(pixel,old)
  }
  call('history.undo')
  assert.equal(before(),last)
})
