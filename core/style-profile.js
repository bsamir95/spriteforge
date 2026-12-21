import { materials, newProject } from './content.js'
import { styles } from './illustration.js'
import { check } from './raster.js'
import { int, label, register, rgb, size, z } from './registry.js'
import { digest } from './store.js'

const format = 'spriteforge.style-profile.v1'
const lowerHex = rgb.transform(ink=>ink.toLowerCase())
const fields = z.strictObject({
  name:label, primary:label, secondary:z.string().trim().max(96),
  renderer:z.enum(Object.keys(styles)),
  atmosphere:label, perspective:label, lighting:label, shadow:label, shading:label,
  palette:z.array(lowerHex).min(1).max(256), locked:z.boolean(),
  tileSize:size, pixelScale:size, worldScale:size,
  outline:int(0,64), outlineColor:lowerHex,
  materials:z.partialRecord(z.enum(Object.keys(materials)),z.array(lowerHex).length(4)),
})
const profile = z.strictObject({schema:z.literal(format),style:fields})
const defaults = newProject('portable','Portable').style
const omitted = ['id','version','references','masters','notes','rules','constraints','forbidden','linked styles','asset changes']

function normalize(style) {
  return {...style, materials:Object.fromEntries(Object.entries(style.materials).sort(([a],[b])=>a.localeCompare(b)))}
}
function current(project) {
  const source=project.style
  return normalize(fields.parse(Object.fromEntries(Object.keys(fields.shape).map(key=>
    [key,key==='renderer'?source.renderer??'pixel':source[key]??defaults[key]],
  ))))
}
const encoded = o => JSON.stringify(o)
const exported = project=>({schema:format,style:current(project)})
const example = {profile:{schema:format,style:{...current({style:defaults}),name:'Coastal pixels'}}}
function review(ctx,o) {
  const before=current(ctx.p), after=normalize(o.profile.style)
  const changes=Object.keys(fields.shape).filter(key=>encoded(before[key])!==encoded(after[key]))
    .map(key=>({field:key,before:before[key],after:after[key]}))
  const fingerprint=digest(encoded({projectId:ctx.p.id,version:ctx.row.version,before,after}))
  return {profile:{schema:format,style:after}, reviewedVersion:ctx.row.version,fingerprint,changes,omitted}
}
register('style_profile.export','Export a portable project pixel-art style profile as JSON without asset links, notes or linked styles.',
  {},{},({p})=>{
    const data=exported(p)
    return {profile:data, mimeType:'application/json',fileName:'spriteforge-style-profile.json',
      data:Buffer.from(JSON.stringify(data,null,2)+'\n').toString('base64'),omitted}
  },'read')

register('style_profile.preview','Review a portable style JSON profile against the active project without writing. Return a version and fingerprint for explicit apply.',
  {profile},example,review,'read')

register('style_profile.apply','Apply reviewed portable style settings only, in one undoable revision. Does not rewrite existing assets, linked styles or project-local references.',
  {profile,fingerprint:z.string().regex(/^[a-f0-9]{64}$/)},example,(ctx,o)=>{
    check(o.expectedVersion!==undefined,'Preview this style profile before applying')
    const plan=review(ctx,o)
    check(o.fingerprint===plan.fingerprint,'The reviewed style profile changed; preview it again.','CONFLICT')
    check(plan.changes.length>0,'This profile does not change the project style')
    Object.assign(ctx.p.style,plan.profile.style)
    ctx.p.style.version++
    return {style:ctx.p.style,changes:plan.changes,omitted}
  })
