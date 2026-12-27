// Opt-in decorative scene playback. Nothing in the static runtime is changed
// unless an export actually contains a reviewed animation manifest.
import {createHash} from 'node:crypto'
import {decode} from '../raster.js'

const digest=b=>createHash('sha256').update(b).digest('hex')
const validDuration=d=>Number.isInteger(d)&&d>=10&&d<=60000
function valid(condition,message){if(!condition)throw new Error(message)}
function assetBytes(props,name){return props instanceof Map?props.get(name):props[name]}

function validRootCollision(p){
 const b=p.collisionFootprints?.[0],a=p.anchor
 return p.animation?.collisionMode==='fixed-root'&&!p.collision&&!p.style&&Array.isArray(p.collisionFootprints)&&p.collisionFootprints.length===1&&
  b&&Object.keys(b).length===4&&[b.dx,b.dy,b.width,b.height].every(Number.isInteger)&&
  b.width>=1&&b.width<=64&&b.height>=1&&b.height<=64&&Array.isArray(a)&&a.length===2&&
  a[0]+b.dx-b.width/2>=0&&a[1]+b.dy-b.height/2>=0&&
  a[0]+b.dx+b.width/2<=p.width&&a[1]+b.dy+b.height/2<=p.height&&
  Number.isInteger(a[0]+b.dx-b.width/2)&&Number.isInteger(a[1]+b.dy-b.height/2)
}

export function animatedPropFiles(manifest,props){
 const files=new Map()
 let pixels=0
 for(const [index,p] of manifest.props.entries()){
  if(p.animation===undefined)continue
  const a=p.animation
  valid(a&&typeof a==='object'&&!Array.isArray(a)&&a.loop===true&&typeof a.tag==='string'&&a.tag.length>0,'Invalid animated prop loop')
  valid(a.collisionMode===undefined?(!p.collision&&!p.collisionFootprints&&!p.style):validRootCollision(p),'Animated prop must be decorative or have an exact fixed-root footprint')
  valid(Number.isInteger(p.width)&&Number.isInteger(p.height)&&p.width>0&&p.height>0&&p.width<=256&&p.height<=256,'Invalid animated prop dimensions')
  valid(Array.isArray(p.anchor)&&p.anchor.length===2&&p.anchor.every((v,i)=>Number.isInteger(v)&&v>=0&&v<=[p.width,p.height][i]),'Invalid animated prop anchor')
  valid(Array.isArray(a.frames)&&a.frames.length>=2&&a.frames.length<=32,'Invalid animated prop frame count')
  const total=a.frames.reduce((sum,f)=>sum+(validDuration(f?.duration)?f.duration:NaN),0)
  valid(Number.isInteger(total)&&Number.isInteger(a.phaseMs)&&a.phaseMs>=0&&a.phaseMs<total,'Invalid animated prop duration or phase')
  pixels+=p.width*p.height*a.frames.length
  valid(pixels<=16*1024*1024,'Animated prop decoded pixel budget exceeded')
  let at=a.phaseMs,phaseIndex=0
  while(at>=a.frames[phaseIndex].duration)at-=a.frames[phaseIndex++].duration
  valid(p.image===`prop-${index}.png`&&p.sha256===a.frames[phaseIndex].sha256,'Animated prop still must match its initial phase')
  const still=assetBytes(props,p.image)
  valid(still instanceof Uint8Array&&digest(still)===p.sha256,'Invalid animated prop still PNG')
  for(const [j,frame] of a.frames.entries()){
   valid(frame.image===`prop-${index}-anim-${j}.png`&&/^[0-9a-f]{64}$/.test(frame.sha256),'Invalid animated prop frame filename or hash')
   const data=assetBytes(props,frame.image)
   valid(data instanceof Uint8Array&&digest(data)===frame.sha256,'Invalid animated prop frame PNG')
   const image=decode(Buffer.from(data),256)
   valid(image.w===p.width&&image.h===p.height,'Animated prop frame dimensions changed')
   valid(!files.has(frame.image),'Duplicate animated prop frame filename')
   files.set(frame.image,Buffer.from(data))
  }
 }
 return files
}

function replace(source,from,to){
 if(!source.includes(from))throw Error('Animated prop runtime insertion point changed: '+from)
 return source.replace(from,to)
}

export function applyAnimatedPropRuntime(code,rooted=false){
 // Export validation above authenticates encoded PNGs. Browser validation also
 // bounds every local path and frame size before any frame is switched.
 code=replace(code,'    const playerArt = scene.player',`    const propAnimations = []
    let animationPixels = 0
    scene.props.forEach((prop,index) => {
      if (prop.animation === undefined) return
      const a = prop.animation
      requireFit(a && a.loop === true && typeof a.tag === 'string' && a.tag.length &&
        ${rooted?`(a.collisionMode === undefined ? !prop.collision && !prop.collisionFootprints && !prop.style : (${validRootCollision.toString()})(prop))`:'!prop.collision && !prop.collisionFootprints && !prop.style'} &&
        Array.isArray(a.frames) && a.frames.length >= 2 && a.frames.length <= 32, 'Invalid decorative prop animation.')
      requireFit([prop.width,prop.height].every(n=>Number.isInteger(n)&&n>0&&n<=256) &&
        Array.isArray(prop.anchor)&&prop.anchor.length===2&&prop.anchor.every((v,i)=>Number.isInteger(v)&&v>=0&&v<=[prop.width,prop.height][i]),'Invalid animated prop dimensions or anchor.')
      let total = 0
      a.frames.forEach((frame,j)=>{
        requireFit(frame && frame.image === 'prop-'+index+'-anim-'+j+'.png' && /^[0-9a-f]{64}$/.test(frame.sha256) &&
          Number.isInteger(frame.duration) && frame.duration>=10 && frame.duration<=60000,'Invalid animated prop frame.')
        total += frame.duration
      })
      requireFit(Number.isInteger(a.phaseMs)&&a.phaseMs>=0&&a.phaseMs<total,'Invalid animated prop phase.')
      let remaining=a.phaseMs, initial=0
      while(remaining>=a.frames[initial].duration)remaining-=a.frames[initial++].duration
      requireFit(prop.image==='prop-'+index+'.png'&&prop.sha256===a.frames[initial].sha256,'Animated prop initial phase mismatch.')
      animationPixels += a.frames.length*prop.width*prop.height
      requireFit(animationPixels<=16*1024*1024,'Animated prop pixel budget exceeded.')
      propAnimations.push({index,total,phaseMs:a.phaseMs,frames:a.frames,anchor:prop.anchor,width:prop.width,height:prop.height})
    })
    const playerArt = scene.player`)
 code=replace(code,"        for (const image of uniqueFrames) this.load.image(image,path(image))",`        for (const image of uniqueFrames) this.load.image(image,path(image))
        for (const animation of propAnimations) for (const frame of animation.frames) this.load.image(frame.image,path(frame.image))`)
 code=replace(code,'        this.physics.world.setBounds(0, 0, scene.width, scene.height)',`        const liveProps = propAnimations.map(animation => {
          for(const frame of animation.frames){
            const texture = this.textures.get(frame.image).getSourceImage()
            requireFit(texture.width===animation.width && texture.height===animation.height,'Animated prop frame dimensions changed.')
          }
          const sprite=props[animation.index]
          // Phaser 4 Canvas batchSprite expands destination width/height by
          // half a pixel with roundPixels enabled. It duplicates edge-touch
          // texels at 1×. These decorative positions and origins are native
          // integer pixels, so no positional rounding is necessary.
          const renderCanvas=sprite.renderCanvas
          sprite.renderCanvas=function(renderer,source,camera,parentMatrix){
            if(!camera.roundPixels || camera.zoom!==1 || camera.rotation!==0 ||
              ![camera.x,camera.y,camera.scrollX,camera.scrollY,source.x,source.y,source.displayOriginX,source.displayOriginY].every(Number.isInteger) ||
              source.scaleX!==1 || source.scaleY!==1 || source.rotation!==0 || parentMatrix)
              return renderCanvas.call(this,renderer,source,camera,parentMatrix)
            camera.roundPixels=false
            try{return renderCanvas.call(this,renderer,source,camera,parentMatrix)}
            finally{camera.roundPixels=true}
          }
          return {...animation,sprite,time:animation.phaseMs,frame:-1}
        })
        const selectLiveFrame = item => {
          let remaining=item.time, index=0
          while(remaining>=item.frames[index].duration)remaining-=item.frames[index++].duration
          if(item.frame!==index){
            item.frame=index
            item.sprite.setTexture(item.frames[index].image).setDisplayOrigin(...item.anchor)
          }
        }
        const advanceLiveProps = delta => {
          if(!Number.isFinite(delta)||delta<0)return
          for(const item of liveProps){item.time=(item.time+delta)%item.total;selectLiveFrame(item)}
        }
        advanceLiveProps(0)
        this.physics.world.setBounds(0, 0, scene.width, scene.height)`)
 code=replace(code,"        this.events.on('postupdate', sync)",`        this.events.on('postupdate', sync)
        this.events.on('postupdate', (_time,delta)=>advanceLiveProps(delta))`)
 code=replace(code,'              version: Phaser.VERSION, physicsFps,',`              animations: liveProps.map(item=>({index:item.index,timeMs:item.time,frame:item.frame,image:item.sprite.texture.key,
                anchor:[item.sprite.displayOriginX,item.sprite.displayOriginY],depth:item.sprite.depth,x:item.sprite.x,y:item.sprite.y})),
              version: Phaser.VERSION, physicsFps,`)
 // Proof-only exact boundary control. Unmodified automatic elapsed playback is
 // checked independently by waiting real update events.
 code=replace(code,"            terrainOnly: (b) =>",`            animationSeek: ms => {
              requireFit(Number.isFinite(ms)&&ms>=0,'Invalid proof animation time.')
              for(const item of liveProps){item.time=(item.phaseMs+ms)%item.total;selectLiveFrame(item)}
            },
            terrainOnly: (b) =>`)
 return code
}
