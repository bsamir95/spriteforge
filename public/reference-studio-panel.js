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

export function openReferenceStudio({asset,layer,assets,go,t=translate}) {
  const dialog=document.createElement('dialog')
  dialog.setAttribute('aria-labelledby','reference-studio-title')
  dialog.style.cssText='width:min(570px,92vw);max-height:84vh;overflow:auto;padding:16px'
  const text=(tag,value)=>{const n=document.createElement(tag);n.textContent=value;return n}
  const title=text('h2',t('Reference Studio'));title.id='reference-studio-title'
  const current=text('p',asset?t('Current sprite: {name}',{name:asset.name}):t('No sprite open.'))
  current.style.overflowWrap='anywhere'
  const list=document.createElement('ol')
  list.style.cssText='display:grid;gap:11px;padding-left:26px;margin:12px 0'
  const raster=supportsDetailContrast(asset,layer)
  const selected=raster&&asset.hasSelection
  const editable=raster&&!asset.approved
  const open=key=>{dialog.close();dialog.remove();go(key)}
  function step(label,detail,entries){
    const row=document.createElement('li'), description=text('p',t(detail)), buttons=document.createElement('div')
    description.className='muted';description.style.margin='4px 0 6px'
    buttons.className='row';buttons.style.cssText='flex-wrap:wrap;gap:5px'
    row.append(text('strong',t(label)),description,buttons)
    for(const [label,key,enabled=true] of entries){
      const button=text('button',t(label));button.type='button';button.className='outline'
      button.style.minHeight='40px';button.disabled=!enabled
      button.addEventListener('click',()=>open(key));buttons.append(button)
    }
    list.append(row)
  }
  step('Prepare a reference','Preview a PNG or JPEG and save an editable sprite.',[['Prepare reference image','referenceImport'],['Recover native pixel grid','pixelRefinement'],['Review approximate pixel grid','approxGrid'],['Adaptive shared palette','adaptivePalette',supportsAdaptivePalette(asset)],['Inspect pixel defects','pixelDiagnostics']])
  step('Choose pixels on the canvas',selected?'A selection is ready. Add a missed area or remove pixels that belong to a different part.':'Return to the canvas and drag over the area. Reopen Reference Studio when you are ready.',[
    ['Select on canvas','referenceSelect',raster], ['Freehand lasso','referenceLasso',raster],
    ...(selected?[['Add with lasso','referenceLassoAdd'],['Subtract with lasso','referenceLassoRemove'],['Trim transparent from selection','referenceTrimTransparent'],['Add rectangle to selection','referenceSelectAdd'],['Remove rectangle from selection','referenceSelectRemove']]:[]),
    ['Keep selected colors','referenceKeepColors',selected&&supportsReferenceComponent(asset,layer)],
    ['Suggest a sprite part','referencePartSuggestions',supportsPartSuggestions(asset,layer)],
    ['Suggest material areas','materialRegions',editable],
    ['Suggest material layers','referenceMaterial',editable&&supportsReferenceComponent(asset,layer)],
    ['Separate several reviewed parts','materialRegions',editable&&supportsReferenceComponent(asset,layer)],
    ['Separate marked material parts','referenceSegmentation',supportsReferenceSegmentation(asset,layer)],
    ['Separate captured selections','referenceMultiCapture',editable&&supportsReferenceComponent(asset,layer)],
    ['Vision proposal review','referenceVision',editable&&supportsReferenceComponent(asset,layer)],
    ['Separate component','referenceComponent',selected&&supportsReferenceComponent(asset,layer)],
  ])
  step('Keep parts unchanged',asset?.protectedRegionCount?'Saved protection stays with the sprite.':'Select the part to protect and save it by name. Then select the part you want to edit.',[
    ['Protected areas','protectedRegions',editable],
  ])
  step('Review the edit at 1×','Preview the result first and save an editable copy if you like it.',[
    ['Project one visible flat face','referencePlane',supportsReferencePlane(asset,layer)],['Rectify one visible flat face','referenceRectify',supportsReferencePlane(asset,layer)],['Assemble three visible faces','referenceMultiface',supportsReferenceMultiface(assets)],['Repair missing pixels from matching part','referenceRepair',supportsReferenceRepair(asset,layer)],['Separate and reshape','referenceReshape',selected&&supportsReferenceComponent(asset,layer)],
    ['Reshape component','componentReshape',selected&&supportsComponentReshape(asset,layer)],['Material tones','materialRamp',selected],['Match several parts to project style','referenceStyleParts',raster&&asset.layers?.length>=2],['Adapt full material tones','referenceStyleAdapt',supportsReferenceStyleAdapt(asset)],['Inspect project style fit','referenceStyleFit',supportsReferenceStyleFit(asset)],['Detail contrast','detailContrast',selected],['Material finish','materialFinish',selected],
  ])
  step('Save or export','Keep the editable project or export the current sprite as PNG.',[['Export asset','export',!!asset],['Download editable project','saveProjectFile',!!asset]])
  if(asset&&!raster)dialog.append(title,current,text('p',t('Choose an unlocked static raster layer to use material tools.')))
  else dialog.append(title,current)
  const close=text('button',t('Close'));close.type='button';close.addEventListener('click',()=>dialog.close())
  dialog.append(list,close)
  dialog.addEventListener('close',()=>dialog.remove(),{once:true})
  document.body.append(dialog);dialog.showModal()
}
