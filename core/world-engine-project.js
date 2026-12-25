import {png,get,check} from './raster.js'
import {jsonFile} from './pack.js'
import {readFileSync} from 'node:fs'
import {createRequire} from 'node:module'
const require=createRequire(import.meta.url)
const key=(x,y)=>x+','+y
const int=n=>Number.isInteger(n)
function worldRoute(routing,[x,y]) {
 return int(x)&&int(y)&&x>=0&&y>=0&&x<routing.w&&y<routing.h&&get(routing,x,y)[0]===0
}
export function worldEngineData({image,routing,metadata,recipe}) {
 const {originY,tileSize,worldWidth,worldHeight}=metadata
 check(int(originY)&&originY>=0&&tileSize===32&&worldWidth===routing.w&&worldHeight===routing.h,'Invalid world routing dimensions')
 check(image.w===metadata.width&&image.h===metadata.height&&image.w===routing.w&&image.h===routing.h+originY,'Invalid projection dimensions')
 const anchors=metadata.anchors,links=metadata.links
 check(Array.isArray(anchors)&&Array.isArray(links),'Missing world graph')
 const nodes=[], seen=new Map()
 for(const a of anchors) {
  check(int(a.x)&&int(a.y)&&Array.isArray(a.pixel)&&a.pixel.every(int)&&a.pixel.length===2&&a.pixel[0]>=0&&a.pixel[0]<image.w&&a.pixel[1]>=0&&a.pixel[1]<image.h,'Invalid anchor')
  const id=key(a.x,a.y);check(!seen.has(id),'Duplicate anchor');seen.set(id,nodes.length);nodes.push({...a,id})
 }
 const edges=[]
 for(const pair of links) {
  check(Array.isArray(pair)&&pair.length===2&&pair.every(a=>Array.isArray(a)&&a.length===2),'Invalid world link')
  const [a,b]=pair,ids=[seen.get(key(...a)),seen.get(key(...b))]
  check(ids.every(int)&&Math.abs(a[0]-b[0])+Math.abs(a[1]-b[1])===1,'Invalid noncardinal world link')
  edges.push(ids)
 }
 check(nodes.length>0,'World has no movement anchors')
 // Prove an approach without inventing free-space elevation navigation:
 // only traverse unobstructed ground-level pixels outside the bridge span.
 // A projected dry anchor must already have a legal cardinal graph edge.
 const usable=new Set(edges.flat()),heights=recipe?.elevation?.heights
 function landingPath(start,other) {
  if(!heights)return null
  const sx=Math.sign(other[0]-start[0]),sy=Math.sign(other[1]-start[1])
  const candidates=new Map()
  for(let i=0;i<nodes.length;i++){
   const a=nodes[i],p=[a.pixel[0],a.pixel[1]-originY]
   if(a.level===0&&usable.has(i)&&worldRoute(routing,p)&&(p[0]-start[0])*sx+(p[1]-start[1])*sy<=0)
    candidates.set(key(...p),i)
  }
  const startKey=key(...start),prev=new Map([[startKey,null]]),queue=[start]
  const safe=(p)=>{
   if(!worldRoute(routing,p)||Math.abs(p[0]-start[0])+Math.abs(p[1]-start[1])>96||
      (p[0]-start[0])*sx+(p[1]-start[1])*sy>0)return false
   // Conservative projection guard: no raised cells can cast/overlap this
   // ground location within the entire allowed elevation offset.
   for(let y=Math.max(0,(p[1]-6)>>5);y<=Math.min(heights.length-1,(p[1]+originY+6)>>5);y++)
    for(let x=Math.max(0,(p[0]-6)>>5);x<=Math.min(heights[0].length-1,(p[0]+6)>>5);x++)
     if(heights[y][x]!=='0')return false
   return true
  }
  if(!safe(start))return null
  for(let pos=0;pos<queue.length;pos++){
   const p=queue[pos],k=key(...p)
   if(candidates.has(k)) {
    const points=[];let at=k
    while(at!==null){points.push(at.split(',').map(Number));at=prev.get(at)}
    return {node:candidates.get(k),points:points.reverse()}
   }
   for(const d of [[1,0],[-1,0],[0,1],[0,-1]]){
    const v=[p[0]+d[0],p[1]+d[1]],vk=key(...v)
    if(!prev.has(vk)&&safe(v)){prev.set(vk,k);queue.push(v)}
   }
  }
  return null
 }
 const crossings=(metadata.crossings??[]).map(c=>{
  const [a,b]=c.landings
  check(a.every(int)&&b.every(int)&&(a[0]===b[0]||a[1]===b[1]),'Invalid bridge axis')
  const dx=Math.sign(b[0]-a[0]),dy=Math.sign(b[1]-a[1]),steps=Math.abs(b[0]-a[0])+Math.abs(b[1]-a[1])
  check(steps>0,'Empty bridge')
  const points=Array.from({length:steps+1},(_,i)=>[a[0]+dx*i,a[1]+dy*i])
  check(points.every(p=>worldRoute(routing,p)),'Bridge route crosses blocked pixels')
  // At least one blocked neighbor beside the central deck must be present.
  const blocked=points.flatMap(p=>[[p[0]+(dy||0)*Math.ceil(c.clearWidth/2),p[1]+(dx||0)*Math.ceil(c.clearWidth/2)]])
     .find(p=>!worldRoute(routing,p)&&p[0]>=0&&p[1]>=0&&p[0]<routing.w&&p[1]<routing.h)
  const left=landingPath(a,b),right=landingPath(b,a)
  const connection=left&&right&&left.node!==right.node?{
   nodes:[left.node,right.node],points:[...left.points.slice(1).reverse(),...points,...right.points.slice(1)]
  }:null
  return {points,blocked:blocked??null,axis:c.axis,connection}
 })
 return {width:image.w,height:image.h,worldWidth,worldHeight,originY,tileSize,nodes,edges,crossings}
}
const godotScript=(graphScene=false)=>`extends Node2D
var data: Dictionary
var routing: Image
var actor := Polygon2D.new()
var hint := Label.new()
var current := 0
var bridge := -1
var bridge_i := 0
var bridge_direction := 1
func fail(message: String):
    printerr(message)
    get_tree().quit(1)
func read_png(file: String) -> Image:
    var im := Image.new()
    if im.load_png_from_buffer(FileAccess.get_file_as_bytes(file)) != OK:
        fail("Cannot load " + file)
    return im
func _ready():
    data = JSON.parse_string(FileAccess.get_file_as_string("res://runtime.json"))
    routing = read_png("res://routing-mask.png")
    var bg := Sprite2D.new()
    bg.centered = false
    bg.texture = ImageTexture.create_from_image(read_png("res://world.png"))
    bg.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
    add_child(bg)
${graphScene?`    var overlay := Sprite2D.new()
    overlay.centered = false
    overlay.texture = ImageTexture.create_from_image(read_png("res://scene-overlay.png"))
    overlay.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
    add_child(overlay)
`:''}    actor.polygon = PackedVector2Array([Vector2(-3,-8),Vector2(3,-8),Vector2(4,-1),Vector2(0,0),Vector2(-4,-1)])
    actor.color = Color("#ffe2a2")
    add_child(actor)
    hint.position=Vector2(4,4)
    hint.add_theme_color_override("font_color",Color("#ffe2a2"))
    add_child(hint)
${graphScene?'    current=int(data.startNode)':`    if data.edges.size()>0:
        current=int(data.edges[0][0])`}
    refresh()
    if "--verify" in OS.get_cmdline_user_args():
        verify()
func refresh():
    var p: Array = data.nodes[current].pixel if bridge < 0 else data.crossings[bridge].connection.points[bridge_i]
    actor.position = Vector2(p[0],p[1] + (0 if bridge<0 else data.originY))
    hint.text="Arrows: move"
    if bridge>=0:
        hint.text="Bridge: right/down forward; left/up reverse"
    else:
        for c in data.crossings:
            if c.connection!=null and current in c.connection.nodes:
                hint.text="Arrows: move · B: cross bridge"
func legal(a: int,b: int) -> bool:
    for e in data.edges:
        if (e[0]==a and e[1]==b) or (e[1]==a and e[0]==b):
            return true
    return false
func graph_step(b: int) -> bool:
    if not legal(current,b):
        return false
    current=b
    refresh()
    return true
func clear_pixel(p: Array) -> bool:
    return p[0]>=0 and p[1]>=0 and p[0]<routing.get_width() and p[1]<routing.get_height() and routing.get_pixel(p[0],p[1]).r<0.5
func begin_bridge(k: int) -> bool:
    if bridge>=0 or k<0 or k>=data.crossings.size():
        return false
    var c=data.crossings[k].connection
    if c==null or (current!=int(c.nodes[0]) and current!=int(c.nodes[1])):
        return false
    bridge=k
    bridge_direction=1 if current==int(c.nodes[0]) else -1
    bridge_i=0 if bridge_direction==1 else c.points.size()-1
    refresh()
    return true
func bridge_step(i: int) -> bool:
    if bridge<0: return false
    var c=data.crossings[bridge].connection
    if abs(i-bridge_i)!=1 or i<0 or i>=c.points.size() or not clear_pixel(c.points[i]):
        return false
    bridge_i=i
    if i==0 or i==c.points.size()-1:
        current=int(c.nodes[0] if i==0 else c.nodes[1])
        bridge=-1
    refresh()
    return true
func _unhandled_key_input(e: InputEvent):
    if not e is InputEventKey or not e.pressed or e.echo:
        return
    if e.keycode==KEY_B and data.crossings.size()>0:
        for k in range(data.crossings.size()):
            if begin_bridge(k): return
        return
    if bridge>=0:
        if e.keycode in [KEY_DOWN,KEY_RIGHT]:
            bridge_step(bridge_i+bridge_direction)
        elif e.keycode in [KEY_UP,KEY_LEFT]:
            bridge_step(bridge_i-bridge_direction)
        return
    var d=Vector2i.ZERO
    if e.keycode==KEY_RIGHT: d.x=1
    elif e.keycode==KEY_LEFT: d.x=-1
    elif e.keycode==KEY_DOWN: d.y=1
    elif e.keycode==KEY_UP: d.y=-1
    var a=data.nodes[current]
    for j in range(data.nodes.size()):
        if data.nodes[j].x==a.x+d.x and data.nodes[j].y==a.y+d.y:
            graph_step(j)
            return
func verify():
    var legal_steps=0
    var forbidden=0
    var ramps=0
    for e in data.edges:
        current=int(e[0])
        if not graph_step(int(e[1])): fail("Legal graph move rejected");return
        if data.nodes[e[0]].level!=data.nodes[e[1]].level: ramps+=1
        if not graph_step(int(e[0])): fail("Reverse graph move rejected");return
        legal_steps+=2
    for i in range(data.nodes.size()):
        for j in range(i+1,data.nodes.size()):
            var a=data.nodes[i]
            var b=data.nodes[j]
            if abs(a.x-b.x)+abs(a.y-b.y)==1 and not legal(i,j):
                current=i
                if graph_step(j): fail("Illegal graph move accepted");return
                forbidden+=1
    var bridge_steps=0
    var blocked_pixels=0
    var connected_bridges=0
    var bridge_graph_steps=0
    for k in range(data.crossings.size()):
        var c=data.crossings[k]
        if c.connection==null: continue
        var route=c.connection
        current=int(route.nodes[0])
        var before=-1
        var after=-1
        for edge in data.edges:
            if int(edge[0])==current: before=int(edge[1])
            elif int(edge[1])==current: before=int(edge[0])
            if int(edge[0])==int(route.nodes[1]): after=int(edge[1])
            elif int(edge[1])==int(route.nodes[1]): after=int(edge[0])
        if before<0 or after<0: fail("Disconnected bridge graph");return
        current=before
        if not graph_step(int(route.nodes[0])): fail("Bridge approach graph rejected");return
        if not begin_bridge(k): fail("Could not enter bridge from graph");return
        for i in range(1,route.points.size()):
            if not bridge_step(i): fail("Bridge step rejected");return
            bridge_steps+=1
        if bridge>=0 or current!=int(route.nodes[1]): fail("Bridge exit failed");return
        if not graph_step(after): fail("Bridge exit graph rejected");return
        if not graph_step(int(route.nodes[1])) or not begin_bridge(k): fail("Reverse bridge access rejected");return
        for i in range(route.points.size()-2,-1,-1):
            if not bridge_step(i): fail("Reverse bridge step rejected");return
            bridge_steps+=1
        if bridge>=0 or current!=int(route.nodes[0]): fail("Reverse exit failed");return
        if not graph_step(before): fail("Reverse exit graph rejected");return
        bridge_graph_steps+=4
        connected_bridges+=1
        if c.blocked!=null:
            if clear_pixel(c.blocked): fail("Bridge rail/water traversable");return
            blocked_pixels+=1
    print("WORLD_ENGINE_PASS ",JSON.stringify({"graphSteps":legal_steps,"blockedEdges":forbidden,"rampLinks":ramps,"bridgeSteps":bridge_steps,"blockedPixels":blocked_pixels,"connectedBridges":connected_bridges,"bridgeGraphSteps":bridge_graph_steps}))
    get_tree().quit()
`
function godotFiles(data,graphScene=false) {
 return {'project.godot': `config_version=5
[application]
config/name="SpriteForge Terrain Route Demo"
run/main_scene="res://world.tscn"
[display]
window/size/viewport_width=${data.width}
window/size/viewport_height=${data.height}
[rendering]
renderer/rendering_method="gl_compatibility"
`,'world.tscn':'[gd_scene load_steps=2 format=3]\n[ext_resource type="Script" path="res://world.gd" id="1"]\n[node name="Terrain" type="Node2D"]\nscript = ExtResource("1")\n','world.gd':godotScript(graphScene)}
}
const phaserScript=(graphScene=false)=>`
const data=await (await fetch('runtime.json')).json()
let idx=${graphScene?"data.startNode":"data.edges[0]?.[0]??0"}, bridge=-1,step=0,direction=1,actor
const route=new Image();route.src='routing-mask.png';await route.decode()
const canvas=document.createElement('canvas');canvas.width=route.width;canvas.height=route.height
const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(route,0,0)
const masks=ctx.getImageData(0,0,route.width,route.height).data
const clearPixel=([x,y])=>x>=0&&y>=0&&x<route.width&&y<route.height&&masks[(y*route.width+x)*4]===0
const legal=(a,b)=>data.edges.some(([x,y])=>x===a&&y===b||x===b&&y===a)
function refresh(){let p=bridge<0?data.nodes[idx].pixel:data.crossings[bridge].connection.points[step];actor?.setPosition(p[0],p[1]+(bridge<0?0:data.originY))}
function graphStep(b){if(!legal(idx,b))return false;idx=b;refresh();return true}
function beginBridge(k){const r=data.crossings[k]?.connection;if(bridge>=0||!r||!r.nodes.includes(idx))return false;bridge=k;direction=r.nodes[0]===idx?1:-1;step=direction===1?0:r.points.length-1;refresh();return true}
function bridgeStep(i){if(bridge<0)return false;const r=data.crossings[bridge].connection;if(Math.abs(i-step)!==1||i<0||i>=r.points.length||!clearPixel(r.points[i]))return false;step=i;if(i===0||i===r.points.length-1){idx=r.nodes[i===0?0:1];bridge=-1}refresh();return true}
const scene={preload(){this.load.image('world','world.png')${graphScene?";this.load.image('overlay','scene-overlay.png')":""}},create(){this.add.image(0,0,'world').setOrigin(0);${graphScene?"this.add.image(0,0,'overlay').setOrigin(0);":""}actor=this.add.rectangle(0,0,7,9,0xffe2a2).setOrigin(.5,1);refresh();const keydown=e=>{if(e.code==='KeyB'&&data.crossings.length){for(let k=0;k<data.crossings.length;k++)if(beginBridge(k))return;return}
const d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.code];if(!d)return;e.preventDefault();if(bridge>=0){bridgeStep(step+(d[0]||d[1])*direction);return}
const a=data.nodes[idx],j=data.nodes.findIndex(b=>b.x===a.x+d[0]&&b.y===a.y+d[1]);if(j>=0)graphStep(j)};window.addEventListener('keydown',keydown);const removeKeys=()=>window.removeEventListener('keydown',keydown);this.events.once('shutdown',removeKeys);this.events.once('destroy',removeKeys);window.worldReady=true}}
new Phaser.Game({type:Phaser.CANVAS,width:data.width,height:data.height,pixelArt:true,scene})
window.worldState=()=>({idx,bridge,step,direction,position:[actor.x,actor.y]})
window.verifyWorld=()=>{let graphSteps=0,blockedEdges=0,rampLinks=0,bridgeSteps=0,blockedPixels=0;const must=(v)=>{if(!v)throw Error('World route verification failed')};for(const [a,b] of data.edges){idx=a;must(graphStep(b));must(graphStep(a));graphSteps+=2;if(data.nodes[a].level!==data.nodes[b].level)rampLinks++}
for(let i=0;i<data.nodes.length;i++)for(let j=i+1;j<data.nodes.length;j++){let a=data.nodes[i],b=data.nodes[j];if(Math.abs(a.x-b.x)+Math.abs(a.y-b.y)===1&&!legal(i,j)){idx=i;must(!graphStep(j));blockedEdges++}}
let connectedBridges=0,bridgeGraphSteps=0
for(let k=0;k<data.crossings.length;k++){const c=data.crossings[k],r=c.connection;if(!r)continue
const neighbor=n=>{let e=data.edges.find(e=>e.includes(n));return e?.find(i=>i!==n)}
const before=neighbor(r.nodes[0]),after=neighbor(r.nodes[1]);must(before!==undefined&&after!==undefined);idx=before;must(graphStep(r.nodes[0]));must(beginBridge(k));
for(let i=1;i<r.points.length;i++){must(bridgeStep(i));bridgeSteps++}
must(bridge===-1&&idx===r.nodes[1]);must(graphStep(after));must(graphStep(r.nodes[1]));must(beginBridge(k))
for(let i=r.points.length-2;i>=0;i--){must(bridgeStep(i));bridgeSteps++}
must(bridge===-1&&idx===r.nodes[0]);must(graphStep(before));connectedBridges++;bridgeGraphSteps+=4;if(c.blocked){must(!clearPixel(c.blocked));blockedPixels++}}
bridge=-1;refresh();return {graphSteps,blockedEdges,rampLinks,bridgeSteps,blockedPixels,connectedBridges,bridgeGraphSteps}}
`
function tiledFile(data){
 let id=1
 const lines=data.edges.map(([a,b])=>{let x=data.nodes[a].pixel,y=data.nodes[b].pixel;return {id:id++,name:'cardinal route',x:x[0],y:x[1],polyline:[{x:0,y:0},{x:y[0]-x[0],y:y[1]-x[1]}]}})
 for(let c of data.crossings){const points=c.connection?.points??c.points,a=points[0];lines.push({id:id++,name:c.connection?'connected bridge route':'bridge centerline (not connected)',x:a[0],y:a[1]+data.originY,polyline:points.map(p=>({x:p[0]-a[0],y:p[1]-a[1]}))})}
 return {type:'map',version:'1.10',tiledversion:'1.11.0',orientation:'orthogonal',renderorder:'right-down',tilewidth:32,tileheight:32,width:Math.ceil(data.width/32),height:Math.ceil(data.height/32),infinite:false,nextlayerid:3,nextobjectid:id,tilesets:[],layers:[{id:1,type:'imagelayer',name:'Projected raster (not editable tiles)',image:'world.png',opacity:1,visible:true,x:0,y:0},{id:2,type:'objectgroup',name:'Route metadata',objects:lines,opacity:1,visible:false,x:0,y:0}]}
}
export function worldEngineFiles(world,target='godot',scene){
 const data=worldEngineData(world)
 // Optional graph scene is additive. Its original terrain and graph arrays
 // are never edited; the separate native overlay and explicit connected
 // spawn are validated before selecting the runtime template.
 if(scene){
   check(target==='godot'||target==='phaser','Graph scene runtime supports Godot and Phaser')
   check(Number.isInteger(scene.startNode)&&data.edges.some(e=>e.includes(scene.startNode)),
    'Graph scene spawn must belong to a connected route')
   check(scene.overlay?.w===world.image.w&&scene.overlay?.h===world.image.h,'Graph scene overlay dimensions must match projected terrain')
   data.startNode=scene.startNode
 }
 const files={'world.png':png(world.image),'routing-mask.png':png(world.routing),'runtime.json':jsonFile(data),
   ...(scene?{'scene-overlay.png':png(scene.overlay)}:{})}
 if(target==='godot')return {...files,...godotFiles(data,!!scene)}
 if(target==='phaser')return {...files,'index.html':'<!doctype html><meta charset="utf-8"><p>Arrow keys: graph steps. B: enter bridge route from connected graph anchor; right/down advances, up/left reverses.</p><script src="phaser.js"></script><script type="module" src="world.js"></script>','world.js':phaserScript(!!scene),'phaser.js':readFileSync(require.resolve('phaser').replace(/phaser\.js$/, 'phaser.min.js')),'PHASER-LICENSE.md':readFileSync(require.resolve('phaser').replace(/dist\/phaser\.js$/, 'LICENSE.md'))}
 check(target==='tiled','Unknown world engine target')
 return {...files,'world.tmj':jsonFile(tiledFile(data))}
}
