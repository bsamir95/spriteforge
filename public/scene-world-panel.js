import {t,errorText} from './i18n.js'

// Projected-world scene authoring uses graph cells and projected anchors,
// never the native 32px grid board or its free-moving collision controls.
export function openWorldSceneEditor({dialog,esc,api,change,download,s,project,selected,openTileScene,openTileset}){
  const worlds=project.assets.filter(a=>a.worldSource?.recipe)
  const props=project.assets.filter(a=>!a.worldSource&&!a.grid&&!a.atlasId&&!a.tileset&&!a.sceneStage&&a.frames?.length===1&&a.width<=256&&a.height<=256)
  const nativeMaps=project.assets.some(a=>a.grid&&a.atlasId&&a.tileSize===32)
  const graphScenes=()=>s.p.assets.filter(a=>a.sceneStage?.worldGraph!==undefined)
  const q=k=>esc(t(k)), choices=items=>items.map(({id,name})=>'<option value="'+esc(id)+'">'+esc(name)+'</option>').join('')
  const btn=(key,label)=>'<button type="button" data-graph="'+key+'">'+q(label)+'</button>'
  dialog('Scene Editor','map',
    '<section id="graph-stage-root"><h3>'+q('Projected Terrain World scene')+'</h3>'+
    '<p>'+q('This scene keeps the original elevation, curved water, ramps, bridges and graph routing. It is not a tilemap or free movement scene.')+'</p>'+
    '<p class="muted">'+q('Place static decorative props on clear ground anchors. They do not block the route. The runtime uses the existing graph test marker; custom players and animated props are not supported yet.')+'</p>'+
    '<div class="row">'+btn('native',nativeMaps?'Open tilemap Scene Editor':'Open Tileset Creator')+'</div>'+
    '<div class="graph-world-layout"><section class="graph-world-controls">' +
    '<label class="control">'+q('Saved Terrain World')+'<select name="graphMap">'+choices(worlds)+'</select></label>'+
    '<label class="control">'+q('Scene name')+'<input name="graphName" required maxlength="96" value="'+q('New scene')+'"></label>'+
    '<label class="control">'+q('Connected graph anchor')+'<select name="graphAnchor"></select></label>'+
    '<div class="row">'+btn('spawn','Set player spawn')+'</div>'+
    '<label class="control">'+q('Library prop')+'<select name="graphProp">'+choices(props)+'</select></label>'+
    '<div class="row">'+btn('place','Place prop')+'</div>'+
    '<label class="control">'+q('Placed prop')+'<select name="graphPlaced"></select></label><div class="row">'+btn('remove','Remove prop')+'</div>'+
    '<label class="toggle"><input type="checkbox" name="graphMotion">'+q('Animate water in Godot')+'</label>'+
    '<p class="muted">'+q('Phaser graph export is static. Turn water motion off before downloading a Phaser scene.')+'</p>'+
    '<label class="control">'+q('Saved scene')+'<select name="graphSaved">'+choices(graphScenes())+'</select></label>'+
    '<div class="row" style="display:flex;flex-wrap:wrap">'+btn('open','Open saved scene')+btn('save','Save scene')+
    btn('copy','Save scene as copy')+btn('godot','Download Godot scene ZIP')+btn('phaser','Download Phaser scene ZIP')+'</div></section>'+
    '<section class="graph-world-view"><div id="graph-preview-wrap" style="position:relative;width:min(100%,768px);margin:12px 0;overflow:hidden" hidden>'+
    '<img id="graph-preview" alt="'+q('Scene preview')+'" style="display:block;width:100%;height:auto;image-rendering:pixelated;cursor:crosshair">'+
    '<span id="graph-spawn-marker" aria-hidden="true" style="position:absolute;width:11px;height:11px;border:2px solid white;border-radius:50%;background:#216d45;transform:translate(-50%,-50%);pointer-events:none"></span>'+
    '<span id="graph-selected-marker" aria-hidden="true" style="position:absolute;width:15px;height:15px;border:2px solid #fce2a0;border-radius:50%;transform:translate(-50%,-50%);pointer-events:none"></span></div>'+
    '<p id="graph-info" class="muted" role="status"></p>'+'</section></div></section>',undefined,undefined,true)
  const root=document.querySelector('#graph-stage-root'),form=root.closest('form'),e=form.elements,$=k=>root.querySelector(k)
  const projectId=s.projectId
  let scene,accepted,graph,width,height,editing,busy=false
  const active=()=>root.isConnected&&root.closest('dialog')?.open&&s.projectId===projectId
  const status=x=>$('#graph-info').textContent=x
  const error=err=>{form.querySelector('#err').textContent=errorText(err);status(t('Review the graph scene before saving.'))}
  const anchor=()=>graph?.nodes.find(n=>[n.x,n.y].join(',')===e.graphAnchor.value)
  const ready=()=>Boolean(accepted&&accepted.version===s.version)
  function marker(){
    if(!graph||!width||!height)return
    const spawn=graph.nodes.find(n=>n.x===scene.spawn[0]&&n.y===scene.spawn[1])
    for(const [node,id] of [[spawn,'#graph-spawn-marker'],[anchor(),'#graph-selected-marker']]){
      const el=$(id);el.hidden=!node;if(node){el.style.left=node.pixel[0]/width*100+'%';el.style.top=node.pixel[1]/height*100+'%'}
    }
  }
  function syncProps(){
    const prior=e.graphPlaced.value
    e.graphPlaced.replaceChildren(...scene.props.map((p,i)=>new Option((props.find(a=>a.id===p.assetId)?.name??p.assetId)+' · '+p.x+','+p.y,String(i))))
    if([...e.graphPlaced.options].some(o=>o.value===prior))e.graphPlaced.value=prior
  }
  function syncGraph(result){
    graph=result.graph;width=result.width;height=result.height
    const prior=e.graphAnchor.value
    e.graphAnchor.replaceChildren(...graph.nodes.filter(n=>n.connected).map(n=>new Option((n.x+1)+','+(n.y+1)+' · '+t('Height')+' '+n.level,[n.x,n.y].join(','))))
    e.graphAnchor.value=[...e.graphAnchor.options].some(o=>o.value===prior)?prior:scene.spawn.join(',')
    $('#graph-preview-wrap').hidden=false
    $('#graph-preview').src='data:image/png;base64,'+result.data
    e.graphMotion.checked=scene.worldGraph.waterMotion===true
    marker();syncProps()
    status(t('Graph scene preview ready. {nodes} connected anchors, {bridges} connected bridges.',{nodes:graph.nodes.filter(n=>n.connected).length,bridges:graph.connectedBridges}))
  }
  function controls(){
    for(const el of root.querySelectorAll('select,input,button'))el.disabled=busy
    const selected=anchor(),saved=graphScenes().find(a=>a.id===editing)
    $('[data-graph=spawn]').disabled=busy||!scene||!selected
    $('[data-graph=place]').disabled=busy||!scene||!selected||selected.level!==0||!e.graphProp.value||scene.props.length>=32
    $('[data-graph=remove]').disabled=busy||!scene||e.graphPlaced.value===''
    $('[data-graph=open]').disabled=busy||!e.graphSaved.value
    for(const k of ['save','copy','godot','phaser'])$('[data-graph='+k+']').disabled=busy||!ready()
    $('[data-graph=save]').disabled||=!!saved?.approved
    $('[data-graph=copy]').hidden=!editing
    $('[data-graph=phaser]').disabled||=!!scene?.worldGraph?.waterMotion
  }
  async function process(fn){
    if(busy||!active())return
    busy=true;controls();form.querySelector('#err').textContent=''
    try {await fn()}catch(err){if(active())error(err)}finally{busy=false;if(active())controls()}
  }
  async function preview(assetId){
    accepted=undefined
    status(t('Rendering…'))
    const version=s.version,{result}=await api('scene.stage.preview',{...(assetId?{assetId}:{scene}),expectedVersion:version})
    if(!active()||version!==s.version)return
    scene=result.scene;accepted={scene:structuredClone(scene),version};syncGraph(result)
  }
  async function chooseMap(id){
    editing=undefined;accepted=undefined;scene=undefined;graph=undefined;$('#graph-preview-wrap').hidden=true
    e.graphAnchor.replaceChildren();e.graphPlaced.replaceChildren()
    e.graphName.value=t('New scene');e.graphMap.value=id
    status(t('Rendering…'))
    const {result}=await api('terrain.world.open',{assetId:id})
    if(!active())return
    const spawn=result.metadata.links[0]?.[0]
    if(!spawn)throw Error(t('Choose a connected Terrain World graph spawn anchor'))
    scene={mapId:id,worldGraph:{},spawn,blocked:[],props:[]}
    await preview()
  }
  async function open(id){
    editing=undefined;accepted=undefined
    await preview(id)
    if(!active()||!accepted)return
    editing=id;e.graphMap.value=scene.mapId;e.graphName.value=graphScenes().find(a=>a.id===id)?.name??t('New scene')
  }
  function refreshSaved(){
    e.graphSaved.replaceChildren(...graphScenes().map(a=>new Option(a.name,a.id)))
    if(editing)e.graphSaved.value=editing
  }
  e.graphMap.addEventListener('change',()=>process(()=>chooseMap(e.graphMap.value)))
  e.graphAnchor.addEventListener('change',()=>{marker();controls()})
  e.graphProp.addEventListener('change',controls)
  e.graphPlaced.addEventListener('change',controls)
  e.graphSaved.addEventListener('change',controls)
  e.graphMotion.addEventListener('change',()=>process(async()=>{if(!scene)return;scene.worldGraph={...scene.worldGraph,waterMotion:e.graphMotion.checked};await preview()}))
  $('#graph-preview').addEventListener('click',event=>{
    if(busy||!graph)return
    const r=event.currentTarget.getBoundingClientRect(),x=(event.clientX-r.left)*width/r.width,y=(event.clientY-r.top)*height/r.height
    const node=graph.nodes.filter(n=>n.connected).reduce((best,n)=>!best||Math.hypot(n.pixel[0]-x,n.pixel[1]-y)<Math.hypot(best.pixel[0]-x,best.pixel[1]-y)?n:best,null)
    if(node){e.graphAnchor.value=[node.x,node.y].join(',');marker();controls()}
  })
  root.addEventListener('click',event=>{
    const button=event.target.closest('[data-graph]');if(!button||button.disabled)return
    const key=button.dataset.graph
    if(key==='native'){if(nativeMaps)openTileScene();else openTileset();return}
    process(async()=>{
      if(key==='open'){await open(e.graphSaved.value);return}
      if(key==='spawn'){const n=anchor();if(!n)return;scene.spawn=[n.x,n.y];await preview();return}
      if(key==='place'){
        const n=anchor(),a=props.find(p=>p.id===e.graphProp.value);if(!n||!a)return
        const [x,y]=n.pixel,anchorPoint=a.anchor??a.pivot??[.5,1]
        scene.props.push({assetId:a.id,x,y,anchor:[Math.round(anchorPoint[0]*a.width),Math.round(anchorPoint[1]*a.height)]})
        syncProps();e.graphPlaced.value=String(scene.props.length-1);await preview();return
      }
      if(key==='remove'){scene.props.splice(Number(e.graphPlaced.value),1);syncProps();await preview();return}
      if(!ready())return
      const args={scene:accepted.scene,expectedVersion:accepted.version}
      if(key==='save'||key==='copy'){
        if(!e.graphName.reportValidity())return
        const name=key==='copy'?e.graphName.value+' · '+t('Copy'):e.graphName.value
        const result=await change('scene.stage.save',{...args,name:name.slice(0,96),...(key==='save'&&editing?{replaceAssetId:editing}:{})},true)
        if(!active())return
        editing=result.assetId;e.graphName.value=name.slice(0,96);refreshSaved();accepted.version=s.version;status(t('Scene saved to Asset Library.'));return
      }
      const {result}=await api('scene.stage.export',{...args,target:key})
      if(active()){download(result);status(t('World ZIP downloaded.'))}
    })
  })
  controls()
  const id=selected?.sceneStage?.worldGraph!==undefined?selected.sceneStage.mapId:selected?.worldSource?selected.id:worlds[0]?.id
  if(!id){status(t('Save a Terrain World copy first.'));return}
  process(()=>selected?.sceneStage?.worldGraph!==undefined?open(selected.id):chooseMap(id))
}
