// MCP transport only. Keep Engine/SDK results unchanged and make omitted data
// explicit. This profile is not used for default or per-call full responses.
export const responseProfileKey = 'spriteforge/responseProfile'

const isObject = (value) => value && typeof value === 'object' && !Array.isArray(value)
const pick = (source, keys) => Object.fromEntries(keys.flatMap(key =>
  Object.hasOwn(source, key) ? [[key, source[key]]] : []))
const assetKeys = ['id', 'projectId', 'name', 'category', 'width', 'height', 'version',
  'source', 'status', 'approved', 'renderer', 'pivot', 'anchor', 'direction', 'directionSet', 'previewKey']

export function leanMcpResponse(response) {
  const original = response.result
  if (!response.ok || !isObject(original)) return {
    structured: response,
    text: JSON.stringify(response),
  }
  const result = { ...original }
  const omitted = new Set()
  function assetSummary(value, path) {
    if (!isObject(value) || typeof value.id !== 'string' ||
      !Array.isArray(value.frames) || !Array.isArray(value.layers)) return value
    omitted.add(path + ' descriptor details (use asset.inspect)')
    const summary = pick(value, assetKeys)
    summary.frameCount = value.frames.length
    summary.layerCount = value.layers.length
    if (Array.isArray(value.clips)) summary.clips = value.clips.map(clip =>
      pick(clip, ['tag', 'direction', 'loop']))
    return summary
  }
  if (response.tool !== 'asset.inspect') {
    if (result.asset) result.asset = assetSummary(result.asset, 'asset')
    if (Array.isArray(result.assets)) result.assets = result.assets.map(value => assetSummary(value, 'assets[]'))
  }
  if (response.tool === 'tileset.preview' && typeof result.atlasData === 'string') {
    delete result.atlasData
    omitted.add('atlasData (use the full response profile)')
  }

  const structured = { ...response, result, responseProfile: 'lean',
    ...(omitted.size ? { detailOmitted: [...omitted] } : {}),
  }
  const summary = pick(result, ['assetId', 'assetIds', 'atlasId', 'count', 'name', 'preview',
    'fileName', 'mimeType', 'committed', 'ephemeralIds', 'reviewToken', 'reviewScope', 'unreviewedOutputs',
    'total', 'next', 'directionSet', 'fingerprint', 'packetFingerprint', 'reviewFingerprint', 'reviewedVersion',
    'status', 'validated', 'available'])
  // Preview/review pins and explicit readiness must survive text-first transport.
  // A completed invalid local review is not an approved proposal. Preserve the
  // bounded diagnostic; full evidence and masks remain in structuredContent.
  if (isObject(result.diagnostic)) summary.diagnostic=pick(result.diagnostic,['code','message'])
  // Text-first MCP clients must be able to discover exact IDs and required
  // arguments even when the full structured result exceeds the text budget.
  // Keep structuredContent unchanged; omit long duplicate descriptions and
  // schemas from the text synopsis, not the paginated operation names.
  if(response.tool==='system.search'&&Array.isArray(result.tools)){
    summary.tools=result.tools.map(row=>pick(row,['name','effect']))
    summary.detailHint='Descriptions remain in structuredContent. Use system.describe for a selected operation.'
  }
  if(response.tool==='system.describe'&&isObject(result.inputSchema)){
    const fields=result.inputSchema.properties??{}
    const required=result.inputSchema.required??[]
    Object.assign(summary,pick(result,['name','description','effect']))
    summary.required=required
    summary.optional=Object.keys(fields).filter(key=>!required.includes(key))
    summary.nestedRequired=Object.fromEntries(Object.entries(fields).flatMap(([key,schema])=>{
      const direct=schema.required??schema.items?.required
      return direct?.length?[[key,direct]]:[]
    }))
    if(isObject(result.example)&&JSON.stringify(result.example).length<=768)summary.example=result.example
    summary.detailHint='Exact constraints and schemas remain in structuredContent. For full text use call parameters _meta: {"spriteforge/responseProfile":"full"} (not inside tool arguments).'
  }
  if(response.tool==='python_analysis.review'&&result.analysis?.mode==='anatomy'){
    const report=result.analysis.report
    summary.anatomy={scope:report.scope,frames:report.frames.length,candidates:report.candidateCount,
      unmeasurableParts:report.frames.reduce((n,f)=>n+f.parts.filter(p=>['occluded','hidden','ambiguous-visibility'].includes(p.state)).length,0),
      frameCandidates:report.frames.map(f=>({index:f.index,position:f.position,candidates:f.candidateCount})),
      visualReview:report.visualReview,semanticRecognition:false,groundContactInferred:false}
    if(result.clip)summary.clip=pick(result.clip,['tag','direction','offset','total','loop'])
    summary.moreEvidence='Exact bone, layer, contact and frame measurements are in structuredContent'
  }
  if((response.tool==='timeline.preview_motion_pack'||response.tool==='timeline.apply_motion_pack')&&Array.isArray(result.rows)){
    Object.assign(summary,pick(result,['reviewedVersion','reviewToken','frameCount','maxContactError','donorArtworkTransferred','targetCelLinksDetached']))
    if(result.eventReview)summary.eventReview=result.eventReview
    summary.motionPack=result.rows.map(r=>({tag:r.tag,frames:r.frames.length,occurrences:r.destinationOrder.length,
      affectedEventOccurrences:r.eventsAtRisk?.length??0,
      distinctRenders:r.distinctRenders,rasterDependent:r.rasterDependent,warnings:r.warnings,omittedChannels:r.omittedChannels}))
    if(result.retarget)summary.retarget={method:result.retarget.method,rootScale:result.retarget.rootScale,
      mappedBones:result.retarget.boneMap.length,mappedChains:result.retarget.chainMap.length,
      maxAlignmentError:result.maxAlignmentError,policy:result.retarget.policy}
    if(result.artwork)summary.artwork={mappedLayers:result.artwork.layerPairs.length,completeMapping:result.artwork.completeMapping,copyLayerOrder:result.artwork.copyLayerOrder,explicitFrameCels:result.artwork.explicitFrameCels,baseFallbackCels:result.artwork.baseFallbackCels,detachedSourceCelLinks:result.artwork.detachedSourceCelLinks}
    summary.note=result.note
  }
  if(response.tool==='timeline.selection'&&result.poseReview){
    const r=result.poseReview
    summary.poseReview={checkedFrames:r.checkedFrames,maxContactError:r.maxContactError,maxAlignmentError:r.maxAlignmentError,
      ikControlledFrames:r.ikControlled.length,constrainedRotationFrames:r.constrainedRotations.length,
      boneCount:r.affected.boneIds.length,channels:r.affected.channels,chainCount:r.affected.chainIds.length,rigCount:r.affected.rigIds.length}
  }
  if(response.tool==='character.swap_attachment'&&Array.isArray(result.changedFrames)){
    summary.appearance={changedFrameCount:result.changedFrames.length,changedLayerCount:result.changedLayers.length,
      detachedLinkedCels:result.detachedLinkedCels,sourceFrame:result.sourceFrame,scope:'selected local pixels only'}
  }
  if(response.tool==='quality.review_style_pack'){
    Object.assign(summary,pick(result,['status','detail','reviewedVersion','summary','flaggedFrameCount','entriesOmitted','detailHint']))
    summary.coverage={assetCount:result.coverage?.length??0,allAssets:result.coverage?.filter(row=>row.coverage==='all').length??0,sampledAssets:result.coverage?.filter(row=>row.coverage==='sampled').length??0}
    summary.examples=(result.examples??[]).slice(0,2)
    if(result.page){
      summary.page=result.page
      summary.assetWarnings={assetsOnPage:result.coverage.length,anchorWarnings:result.page.anchorWarningAssets,contractWarningFrames:result.page.contractWarningFrames}
    }
    summary.moreEvidence='Exact coverage and requested rows are in structuredContent'
  }
  if (Array.isArray(result.assets)) summary.assetCount = result.assets.length
  if (response.tool==='project.export_file'&&isObject(result.selection))
    summary.selection=pick(result.selection,['selectedCount','retainedCount','omittedCount','rawBytes','portableBytes','omittedPropBrushPresetCount','omittedMaterialBrushPresetCount'])
  if (response.tool==='scene.prop_brush_preset.list'&&Array.isArray(result.presets)) {
    summary.presets=result.presets.map(row=>({...pick(row,['id','name','status']),memberCount:row.members?.length??0}))
  }
  if (response.tool==='scene.prop_brush_preset.get'&&isObject(result.preset))
    summary.preset={...pick(result.preset,['id','name','status']),memberCount:result.preset.members?.length??0}
  if (Array.isArray(result.outputs)) summary.reviewedOutputCount = result.outputs.length
  if (isObject(result.validation)) {
    summary.validation = pick(result.validation, ['status', 'visual'])
    for (const key of ['errors', 'warnings']) {
      if (Array.isArray(result.validation[key]) && result.validation[key].length) {
        summary.validation[key] = result.validation[key].slice(0, 2)
        summary.validation[key + 'Count'] = result.validation[key].length
      }
    }
    // The explicit variant edge-preserve mode retains existing risky
    // source boundaries; disclose it even in compact text-only review.
    if(isObject(result.validation.edgeContact))
      summary.validation.edgeContact=pick(result.validation.edgeContact,['policy','framesChecked','sourceEdgeFrames','framesWithPreservedContact','limitation'])
    const { issues, jitter } = result.validation
    if(Array.isArray(result.validation.contacts)){
      const soleContacts=result.validation.contacts.filter(row=>row.sole)
      if(soleContacts.length)summary.validation.soleContacts={count:soleContacts.length,
        measured:soleContacts.filter(row=>row.sole.status==='measured').length,
        notComparable:soleContacts.filter(row=>row.sole.status==='not-comparable').length,
        examples:soleContacts.slice(0,4).map(row=>({...pick(row,['assetId','tag','boneId','start','end']),
          jointDrift:row.drift,...pick(row.sole,['layerId','status','drift','tolerance','unknownPositions','worstPosition'])}))}
    }
    if (Array.isArray(issues) && issues.length) {
      summary.validation.issues = issues.slice(0, 2)
      summary.validation.issueCount = issues.length
    }
    const { palette, anchors } = result.validation
    if (isObject(palette)) {
      summary.validation.palette = pick(palette, ['framesChecked', 'framesOutside', 'pixelsOutside'])
      if (palette.examples?.length) {
        const first = palette.examples[0]
        summary.validation.palette.firstFrame = {
          ...pick(first, ['tag', 'direction', 'position', 'index', 'pixelsOutside']),
          firstColor: first.colors[0],
        }
      }
    }
    if (Array.isArray(anchors) && anchors.length) {
      const flagged = anchors.filter(({ status }) => status !== 'Matched')
      summary.validation.anchors = { checked: anchors.length, flagged: flagged.length }
      if (flagged.length) summary.validation.anchors.first = flagged.find(({ status }) => status === 'Offset') ?? flagged[0]
    }
    const { anatomy } = result.validation
    if (isObject(anatomy)) summary.validation.anatomy = {
      ...pick(anatomy, ['framesChecked', 'framesNotComparable']),
      parts: anatomy.parts.map(part => pick(part, ['name', 'framesChecked', 'framesNotComparable', 'belowThreshold', 'minObservedVisibleLayers', 'minObservedVisiblePixels'])),
      ...(anatomy.color ? { colorCandidates: anatomy.color.candidates } : {}),
      ...(anatomy.fragments ? { fragmentFrames: anatomy.fragments.framesWithCandidates } : {}),
    }
    if (jitter?.candidates?.length) {
      summary.validation.jitter = { candidateCount: jitter.candidates.length, first: jitter.candidates[0] }
    }
  }
  // No binary in text. Small responses remain useful to text-first clients;
  // keep large ones single-copy in structuredContent, with a textual synopsis.
  const small = !['data', 'atlasData', 'contactSheet', 'vectorPreview'].some(key => key in result)
  const text = JSON.stringify({ ...pick(structured, ['ok', 'tool', 'projectId', 'version', 'operationId',
    'responseProfile', 'detailOmitted']), result: small && JSON.stringify(result).length <= 2048 ? result : summary })
  return { structured, text }
}
