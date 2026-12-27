import { t as translate } from './i18n.js'
import {supportsAdaptivePalette} from './adaptive-palette-panel.js'
import {supportsReferenceSegmentation} from './reference-segmentation-panel.js'
import {supportsReferenceStyleAdapt} from './reference-style-adapt-panel.js'
import {supportsReferenceMultiface} from './reference-multiface-panel.js'
import {supportsReferencePlane} from './reference-plane-panel.js'
import {supportsReferenceRepair} from './reference-repair-panel.js'
import {supportsReferenceStyleFit} from './reference-style-fit-panel.js'
import { supportsDetailContrast } from './detail-contrast-panel.js'
import { supportsComponentReshape } from './component-reshape-panel.js'
import { supportsReferenceComponent } from './reference-component-panel.js'
import { supportsPartSuggestions } from './part-suggestions-panel.js'
import {supportsMaterialBrushStudio} from './material-brush-studio.js'

// One canonical route inventory supplies landing suggestions, stages and search.
// Keep operation eligibility here and leave each actual panel/approval unchanged.
export function referenceStudioStages({asset,layer,assets}){
  const raster=supportsDetailContrast(asset,layer),selected=raster&&asset.hasSelection,editable=raster&&!asset.approved
  const component=supportsReferenceComponent(asset,layer)
  const route=(label,key,enabled=true,aliases=[])=>({label,key,enabled:!!enabled,aliases})
  return [
    {key:'prepare',label:'Prepare reference',detail:'Preview a PNG or JPEG and save an editable sprite.',routes:[
      route('Prepare reference image','referenceImport'),route('Recover native pixel grid','pixelRefinement'),route('Review approximate pixel grid','approxGrid'),route('Adaptive shared palette','adaptivePalette',supportsAdaptivePalette(asset))]},
    {key:'select',label:'Select pixels',detail:selected?'A selection is ready. Add a missed area or remove pixels that belong to a different part.':'Return to the canvas and drag over the area. Reopen Reference Studio when you are ready.',routes:[
      route('Select on canvas','referenceSelect',raster),route('Freehand lasso','referenceLasso',raster),
      route('Add with lasso','referenceLassoAdd',selected),route('Subtract with lasso','referenceLassoRemove',selected),route('Trim transparent from selection','referenceTrimTransparent',selected),route('Add rectangle to selection','referenceSelectAdd',selected),route('Remove rectangle from selection','referenceSelectRemove',selected),
      route('Keep selected colors','referenceKeepColors',selected&&component),
      route('Suggest a sprite part','referencePartSuggestions',supportsPartSuggestions(asset,layer)),
      route('Suggest material areas','materialRegions',editable,['Separate several reviewed parts']),
      route('Suggest material layers','referenceMaterial',editable&&component),
      route('Separate marked material parts','referenceSegmentation',supportsReferenceSegmentation(asset,layer)),
      route('Separate captured selections','referenceMultiCapture',editable&&component),
      route('Vision proposal review','referenceVision',editable&&component),
      route('Separate component','referenceComponent',selected&&component),
      route('Protected areas','protectedRegions',editable),
      route('Material brush studio','materialBrushStudio',supportsMaterialBrushStudio(asset,layer),['Saved material masks','Preview material mask','Refine or update saved mask'])]},
    {key:'edit',label:'Edit asset',detail:'Change the selected shape, material or detail with the existing tools.',routes:[
      route('Project one visible flat face','referencePlane',supportsReferencePlane(asset,layer)),route('Rectify one visible flat face','referenceRectify',supportsReferencePlane(asset,layer)),route('Assemble three visible faces','referenceMultiface',supportsReferenceMultiface(assets)),route('Repair missing pixels from matching part','referenceRepair',supportsReferenceRepair(asset,layer)),route('Separate and reshape','referenceReshape',selected&&component),
      route('Reshape component','componentReshape',selected&&supportsComponentReshape(asset,layer)),route('Material tones','materialRamp',selected),route('Match several parts to project style','referenceStyleParts',raster&&asset.layers?.length>=2),route('Adapt full material tones','referenceStyleAdapt',supportsReferenceStyleAdapt(asset)),route('Detail contrast','detailContrast',selected),route('Material finish','materialFinish',selected)]},
    {key:'review',label:'Review result',detail:'Preview the result first and save an editable copy if you like it.',routes:[
      route('Inspect pixel defects','pixelDiagnostics'),route('Inspect project style fit','referenceStyleFit',supportsReferenceStyleFit(asset))]},
    {key:'export',label:'Export files',detail:'Keep the editable project or export the current sprite as PNG.',routes:[
      route('Export asset','export',!!asset),route('Download editable project','saveProjectFile',!!asset)]},
  ]
}
const normalize=s=>String(s).normalize('NFKC').toLocaleLowerCase().trim()
export function openReferenceStudio({asset,layer,assets,go,t=translate}) {
  const stages=referenceStudioStages({asset,layer,assets}),routes=stages.flatMap(s=>s.routes)
  const dialog=document.createElement('dialog')
  dialog.setAttribute('aria-labelledby','reference-studio-title')
  dialog.style.cssText='width:min(570px,92vw);max-height:84vh;overflow:auto;padding:16px;box-sizing:border-box'
  const text=(tag,value)=>{const n=document.createElement(tag);n.textContent=value;return n}
  const title=text('h2',t('Reference Studio'));title.id='reference-studio-title'
  const current=text('p',asset?t('Current sprite: {name}',{name:asset.name}):t('No sprite open.'))
  current.style.overflowWrap='anywhere'
  const content=document.createElement('section');content.id='reference-studio-content'
  const close=text('button',t('Close'));close.type='button';close.addEventListener('click',()=>dialog.close())
  const open=key=>{dialog.close();dialog.remove();go(key)}
  function button(label,fn){
    const b=text('button',t(label));b.type='button';b.className='outline'
    b.style.cssText='min-height:44px;max-width:100%;white-space:normal;text-align:left;overflow-wrap:anywhere'
    b.addEventListener('click',fn);return b
  }
  function action(route){
    const b=button(route.label,()=>open(route.key==='materialBrushStudio'?'materialBrushStudio:mask':route.key));b.disabled=!route.enabled;b.dataset.referenceRoute=route.key
    if(route.aliases.length)b.title=route.aliases.map(t).join(' · ')
    return b
  }
  function row(parent,entries){
    const list=document.createElement('div');list.style.cssText='display:flex;flex-wrap:wrap;gap:6px;min-width:0'
    for(const entry of entries)list.append(action(entry))
    parent.append(list)
  }
  function description(label){
    const p=text('p',t(label));p.className='muted';p.style.cssText='margin:4px 0 10px;overflow-wrap:anywhere';return p
  }
  function back(){const b=button('Back to Reference Studio',()=>home(true));b.dataset.referenceBack='';return b}
  function home(focus=false){
    content.replaceChildren()
    const headings=text('h3',t('Suggested next steps'));headings.style.margin='8px 0'
    const selected=!!(supportsDetailContrast(asset,layer)&&asset.hasSelection)
    const preferred=!asset?['referenceImport','pixelRefinement','approxGrid']:selected?
      ['materialRamp','protectedRegions','export']:['referenceSelect','materialRegions','export','referenceStyleAdapt','referenceImport']
    const suggestions=preferred.map(k=>routes.find(r=>r.key===k)).filter(r=>r?.enabled).slice(0,3)
    if(suggestions.length){content.append(headings);row(content,suggestions)}
    const stageTitle=text('h3',t('Choose a workflow stage'));stageTitle.style.margin='16px 0 8px';content.append(stageTitle)
    const list=document.createElement('ol');list.style.cssText='display:grid;gap:7px;padding:0;list-style:none;margin:8px 0 12px'
    for(const [i,s] of stages.entries()){
      const li=document.createElement('li'),b=button(s.label,()=>stage(s))
      b.dataset.referenceStage=s.key
      b.style.cssText+=';width:100%;display:flex;align-items:center;justify-content:flex-start;gap:8px'
      const number=text('span',String(i+1));number.setAttribute('aria-hidden','true');number.style.cssText='flex:0 0 26px;text-align:center;border:1px solid currentColor;border-radius:6px;padding:2px'
      b.prepend(number);b.setAttribute('aria-label',t(s.label));li.append(b);list.append(li)
    }
    content.append(list)
    const all=button('All Reference Studio tools',()=>allTools());all.dataset.referenceAll='';all.style.width='100%';content.append(all)
    if(focus)content.querySelector('[data-reference-stage]')?.focus()
  }
  function stage(s){
    content.replaceChildren(back())
    const heading=text('h3',t(s.label));heading.tabIndex=-1;content.append(heading,description(s.detail))
    row(content,s.routes)
    if(s.key==='edit'&&supportsMaterialBrushStudio(asset,layer)){
      content.append(description('For saved material masks, native stamps and authored height relief, use Material brush studio.'))
      const shortcut=button('Material brush studio',()=>open('materialBrushStudio'));shortcut.dataset.referenceShortcut='materialBrushStudio';content.append(shortcut)
    }
    if(s.routes.some(r=>!r.enabled))content.append(description('Unavailable tools need a compatible sprite, layer or selection.'))
    heading.focus()
  }
  function allTools(){
    content.replaceChildren(back())
    const heading=text('h3',t('All Reference Studio tools'));content.append(heading)
    const label=text('label',t('Search Reference Studio tools')),input=document.createElement('input')
    input.type='search';input.placeholder=t('Search by name or purpose');input.setAttribute('aria-label',t('Search Reference Studio tools'))
    input.style.cssText='display:block;width:100%;min-height:44px;box-sizing:border-box;margin:6px 0 10px'
    label.append(input);content.append(label,description('Unavailable tools need a compatible sprite, layer or selection.'))
    const result=document.createElement('div');const count=text('p','');count.setAttribute('role','status');content.append(count,result)
    function draw(){
      result.replaceChildren()
      const query=normalize(input.value),words=query.split(/\s+/).filter(Boolean)
      let matches=0
      for(const s of stages){
        const entries=s.routes.filter(r=>{
          const haystack=normalize([r.label,t(r.label),r.key,...r.aliases,...r.aliases.map(t),s.label,t(s.label)].join(' '))
          return words.every(word=>haystack.includes(word))
        })
        if(!entries.length)continue
        matches+=entries.length;const section=document.createElement('section');section.style.cssText='margin:12px 0'
        section.append(text('h4',t(s.label)));row(section,entries);result.append(section)
      }
      count.textContent=t('{count} Reference Studio tools',{count:matches})
      if(!matches)result.append(description('No matching tools. Try another name or stage.'))
    }
    input.addEventListener('input',draw);draw();input.focus()
  }
  dialog.append(title,current)
  if(asset&&!supportsDetailContrast(asset,layer))dialog.append(description('Choose an unlocked static raster layer to use material tools.'))
  dialog.append(content,close);home()
  dialog.addEventListener('close',()=>dialog.remove(),{once:true})
  document.body.append(dialog);dialog.showModal()
}
