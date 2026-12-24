// Native pose geometry only. No raster generation, resize or inferred art.
// All lengths use the native view joint coordinates. Speed follows stride.
import assert from 'node:assert/strict'

const sides = ['near','far']
const dirAxes = {right:[1,0],left:[-1,0],down:[0,1],up:[0,-1]}
const mag=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
const move=(p,axis,d)=>[p[0]+axis[0]*d,p[1]+axis[1]*d]
const addY=(p,y)=>[p[0],p[1]+y]
const round6=n=>Math.round(n*1e6)/1e6
const nonzero=(value,name)=>assert.ok(Number.isFinite(value)&&value>0,name)
const phases8 = ['contact','down','passing','up','contact','down','passing','up']
const phases4 = ['contact','passing','contact','passing']

// Choose the bend nearest the authored knee/elbow (or preferred bend vector).
// Reject impossible endpoints instead of making the bone longer.
function solveJoint(start,end,L1,L2,preferred,sign=1) {
 const d=mag(start,end)
 assert.ok(d<=L1+L2+1e-7&&d>=Math.abs(L1-L2)-1e-7&&d>1e-7,'Unreachable limb endpoint')
 const [ux,uy]=[(end[0]-start[0])/d,(end[1]-start[1])/d]
 const t=(L1*L1-L2*L2+d*d)/(2*d), h=Math.sqrt(Math.max(0,L1*L1-t*t))
 const bend=[-uy,ux],center=[start[0]+t*ux,start[1]+t*uy]
 const pref=(preferred[0]-center[0])*bend[0]+(preferred[1]-center[1])*bend[1]
 return move(center,bend,h*(Math.abs(pref)>1e-8?Math.sign(pref):sign))
}

// The profiles have canonically authored coordinates for *each* direction.
// Compact four-frame cycles deliberately imply omitted in-between poses.
export function deriveWalkRecipe(profile,{frameCount,frameMs=100,stepFraction=.65,depthScale=.35,swingLiftFraction=.15,armSwingFraction=.5}={}){
 const [w,h]=profile.canvas
 assert.ok(Number.isInteger(w)&&Number.isInteger(h)&&w>0&&h>0)
 frameCount ??= h<=16?4:8
 assert.ok(frameCount===4||frameCount===8,'Four or eight frames required')
 nonzero(frameMs,'frameMs'); assert.ok(stepFraction>0&&stepFraction<=1)
 assert.ok(depthScale>0&&depthScale<=1)
 assert.ok(swingLiftFraction>=0&&swingLiftFraction<=.25)
 assert.ok(armSwingFraction>=0&&armSwingFraction<=.75)
 let minLeg=Infinity
 for (const direction of Object.keys(dirAxes)){
  const j=profile.views[direction]?.joints; assert.ok(j,'Missing '+direction+' view')
  assert.deepEqual(j.root,profile.anchor)
  for(const side of sides){
   const b=j[side]; const L1=mag(b.hip,b.knee),L2=mag(b.knee,b.ankle)
   nonzero(L1,'thigh');nonzero(L2,'shin')
   nonzero(mag(b.shoulder,b.elbow),'upper-arm');nonzero(mag(b.elbow,b.hand),'forearm')
   minLeg=Math.min(minLeg,L1+L2)
  }
 }
 // Integer native stride prevents an arbitrary speed constraint forcing extension.
 const stepDistance=Math.floor(minLeg*stepFraction)
 assert.ok(stepDistance>=1,'Profile cannot support a one pixel step')
 const half=frameCount/2, worldStep=stepDistance/half
 const durationSeconds=frameCount*frameMs/1000
 const views={}
 for(const [direction,axis] of Object.entries(dirAxes)){
  const source=profile.views[direction].joints
  const axial=axis[1]!==0,projection=axial?depthScale:1
  const stride=stepDistance*projection
  const frames=[]
  for(let i=0;i<frameCount;i++){
   const limbs={}
   let bob=0
   for(const side of sides){
    const b=source[side],phase=(i+(side==='far'?half:0))%frameCount
    const support=phase<half,t=(phase%half)/half
    // During support, local position exactly cancels world translation.
    // Swing follows a linear ground-plane trajectory and sine-shaped lift.
    const offset=support?stride*(.5-t):stride*(-.5+t)
    const lift=support?0:Math.sin(Math.PI*t)*minLeg*swingLiftFraction
    const end=addY(move(b.ankle,axis,offset),-lift)
    const L1=mag(b.hip,b.knee),L2=mag(b.knee,b.ankle)
    const horizontal=Math.abs(end[0]-b.hip[0]);assert.ok(horizontal<L1+L2,'Stride exceeds leg reach')
    const reach=Math.sqrt((L1+L2)**2-horizontal**2)
    // Shared body drop, never longer limbs. A small optional down pose.
    bob=Math.max(bob,end[1]-b.hip[1]-reach)
    limbs[side]={b,phase,support,t,offset,lift,end,L1,L2}
   }
   const down=frameCount===8&&i%half===1?Math.min(.5,minLeg*.08):0
   bob=Math.max(bob,down,0)+1e-7
   assert.ok(bob<=minLeg*.4,'Stride requires excessive pelvis drop')
   const joints={root:[...source.root],head:addY(source.head,bob),torso:addY(source.torso,bob),hips:addY(source.hips,bob)}
   const contacts={}
   for(const side of sides){
    const {b,support,offset,lift,end,L1,L2,phase}=limbs[side]
    const hip=addY(b.hip,bob)
    const knee=solveJoint(hip,end,L1,L2,addY(b.knee,bob),axis[0]>=0?1:-1)
    const shoulder=addY(b.shoulder,bob)
    const armL1=mag(b.shoulder,b.elbow),armL2=mag(b.elbow,b.hand)
    // Swing opposite the foot, shortening only projected vertical reach,
    // with a rigid two-link chain. Lift arms if necessary (not stretching).
    const armShift=-offset*armSwingFraction
    let hand=move(addY(b.hand,bob),axis,armShift)
    const dx=hand[0]-shoulder[0],maxY=Math.sqrt(Math.max(0,(armL1+armL2)**2-dx**2))
    hand=[hand[0],shoulder[1]+Math.min(hand[1]-shoulder[1],maxY)]
    const elbow=solveJoint(shoulder,hand,armL1,armL2,addY(b.elbow,bob),axis[0]>=0?-1:1)
    joints[side]={hip,knee,ankle:end,shoulder,elbow,hand}
    contacts[side]={support,phase,groundOffset:round6(offset),lift:round6(lift)}
   }
   const worldDisplacement=move([0,0],axis,worldStep*i)
   const projectedWorld=move([0,0],axis,worldStep*i*projection)
   frames.push({index:i,phase:(frameCount===4?phases4:phases8)[i],timeMs:i*frameMs,joints,contacts,worldDisplacement,projectedWorld,bob})
  }
  views[direction]={axis:[...axis],projection,frames}
 }
 return {profileId:profile.id,nativeCanvas:[w,h],anchor:[...profile.anchor],frameCount,frameMs,stepDistance,cycleDistance:stepDistance*2,durationSeconds,speedPixelsPerSecond:stepDistance*2/durationSeconds,views,
  limitations:['Projection uses authored direction-specific joints, not 3D anatomy.','Fractional analytic coordinates may round at raster render; visual QA and engine contact tests remain required.','Four-frame recipe intentionally omits explicit intermediate down/up poses.']}
}
