// No external scripts or file requests. Keep all asset data out of the HTML
// syntax, even when custom layer names and frame tags contain markup.
export function partsPlayer(texture, manifest) {
  return Buffer.from(`<!doctype html>
<html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'">
<title>Spriteforge · Parts</title>
<style>
*{box-sizing:border-box}
body{background:#111318;color:#eeeaf7;font:15px system-ui;margin:auto;padding:4vh 4vw;max-width:1050px;color-scheme:dark}
header,footer,label{display:flex;align-items:center;gap:12px}
header{margin-bottom:20px;font-size:20px;font-weight:700}
small,output{color:#b6adc9;font-weight:400;margin-left:auto}
b{color:#c6acff}
main{display:grid;grid-template-columns:minmax(0,1fr) 245px;gap:20px}
section,aside{border-radius:15px;background:#1d1f28;padding:15px;min-width:0}
.stage{display:grid;place-items:center;border-radius:9px;background:repeating-conic-gradient(#272935 0 25%,#232530 0 50%) 0/28px 28px;height:60vh}
canvas{image-rendering:pixelated;max-width:100%;max-height:55vh;object-fit:contain}
footer{padding-top:14px;flex-wrap:wrap}
button,select{border:1px solid #454254;padding:9px 14px;border-radius:8px;background:#292b37;max-width:50%;font:inherit;cursor:pointer}
button:first-child{background:#bda2ff;color:#231838;font-weight:650}
label{padding:6px 8px;border-radius:5px;cursor:pointer;overflow-wrap:anywhere}
label:hover{background:#333343}
input{accent-color:#bda2ff}
#stack{margin-top:12px;max-height:58vh;overflow:auto}
#seek{width:100%;margin:15px 0 0}
@media(max-width:700px){main{grid-template-columns:1fr}.stage{height:42vh}canvas{max-height:40vh}}
</style>
<header><b>✦</b> Spriteforge <small id="summary"></small></header>
<main>
<section>
<div class="stage"><canvas></canvas></div>
<input id="seek" type="range" min="0" value="0" aria-label="Frame">
<footer><button id="play"></button><select aria-label="Clip"></select><output></output></footer>
</section>
<aside><button id="reset"></button><div id="stack"></div></aside>
</main>
<script>
const data = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob('${Buffer.from(manifest).toString('base64')}'), c => c.charCodeAt(0))))
const $ = selector => document.querySelector(selector)
const image = new Image(), canvas = $('canvas'), ctx = canvas.getContext('2d')
const select = $('select'), seek = $('#seek'), play = $('#play')
const lang = navigator.language.slice(0,2)
const [start, pause, all, reset, layers, frames] = ({
  az:['Oynat','Fasilə','Hamısı','Bərpa et','qat','kadr'],
  ru:['Пуск','Пауза','Все','Сброс','слоёв','кадров']
})[lang] || ['Play','Pause','All','Reset','layers','frames']
document.documentElement.lang = ['az','ru'].includes(lang) ? lang : 'en'
$('#summary').textContent = data.layers.length + ' ' + layers + ' · ' + data.frames.length + ' ' + frames
$('#reset').textContent = reset
canvas.width = data.size[0]
canvas.height = data.size[1]
canvas.style.width = Math.max(1,Math.floor(540/Math.max(...data.size))) * canvas.width + 'px'
const toggles = data.layers.map(layer => {
  const label = document.createElement('label'), box = document.createElement('input')
  box.type = 'checkbox'
  box.checked = layer.visible
  box.onchange = draw
  label.append(box, layer.name)
  $('#stack').prepend(label)
  return box
})
$('#reset').onclick = () => {
  toggles.forEach((box,i) => box.checked = data.layers[i].visible)
  draw()
}
const tags = [...new Set(data.frames.map(f=>f.tag).filter(Boolean))]
select.add(new Option(all,''))
for (const tag of tags) select.add(new Option(tag, tag))
let clip = data.frames, index = 0, timer, playing = true
let loop = true
function draw(){
  const frame = clip[index]
  ctx.clearRect(0,0,canvas.width,canvas.height)
  for(const part of frame.parts){
    if(!toggles[part.layer].checked) continue
    const [x,y,w,h] = data.rects[part.cel]
    const blend = data.layers[part.layer].blend
    ctx.globalCompositeOperation = ({normal:'source-over',add:'lighter'})[blend] || blend
    ctx.globalAlpha = part.opacity
    ctx.drawImage(image,x,y,w,h,part.x,part.y,w,h)
  }
  seek.value = index
  $('output').textContent = (index+1) + ' / ' + clip.length + ' · ' + frame.duration + ' ms'
}
function tick(){
  clearTimeout(timer)
  play.textContent = playing ? pause : start
  draw()
  if(playing && (clip.length>1 || !loop)) timer = setTimeout(()=>{
    if(!loop && index===clip.length-1) playing = false
    else index = (index+1)%clip.length
    tick()
  }, clip[index].duration)
}
select.onchange = () => {
  const tag = select.value || (tags.length===1 && data.frames.every(f=>f.tag===tags[0]) ? tags[0] : '')
  const settings = data.clips?.find(c=>c.tag===tag)
  clip = settings?.order ? settings.order.map(i=>data.frames[i]) : data.frames.filter(f=>!tag || f.tag===tag)
  loop = settings?.loop ?? true
  index = 0
  seek.max = clip.length-1
  tick()
}
play.onclick = () => {
  playing = !playing
  if(playing && !loop && index===clip.length-1) index = 0
  tick()
}
seek.oninput = () => { playing = false; index = Number(seek.value); tick() }
image.onload = select.onchange
image.src = 'data:image/png;base64,${texture.toString('base64')}'
</script></html>`)
}
