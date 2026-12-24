// Original native projected gait: 8 explicit key phases, no third-party pixels.
// Axial foreshortening differs from side projection. Contact means the declared
// support sole is world-stable at sample times; swing can rise in screen space.
export const phases=['Contact near','Down near','Passing near','Swing far','Contact far','Down far','Passing far','Swing near']
export const speed=24, ms=95, step=speed*ms/1000
export const dirs=['down','up','right','left']
export const vectors={down:[0,1],up:[0,-1],right:[1,0],left:[-1,0]}
export function stance(coords,d,pos){
 const c=coords[d],side=d==='right'||d==='left',dir=d==='left'?-1:1
 const bob=[0,1,-1,0,0,1,-1,0][pos],pose={head:[c.head[0],c.head[1]+bob],torso:[c.torso[0],c.torso[1]+bob],hips:[c.torso[0],20+bob]}
 for(const s of ['far','near']){
  const near=s==='near',sc=c[s],q=(pos+(near?0:4))%8
  let hip=[sc.hip[0],sc.hip[1]-1+bob],ankle,knee,shoulder=[sc.shoulder[0],sc.shoulder[1]+bob],hand,elbow
  if(side){
   const base=20,ground=near?27:26
   // Support = q0..3. The heel recovers from the trailing position, rises,
   // passes just above the supporting foot and extends toward next contact.
   const footX=[base,base-step,base-2*step,base-3*step,base-7.2,base-6.8,base-4.1,base-.7][q]
   const footY=ground+[0,0,0,0,-1,-2,-2,-1][q]
   ankle=[d==='right'?footX:31-footX,footY]
   const knees=[.15,.75,.1,.2,1.0,1.7,1.6,.5]
   knee=[(hip[0]+ankle[0])/2+dir*knees[q],(hip[1]+ankle[1])/2+[0,.25,0,0,-.3,-.7,-.5,0][q]]
   const armSwing=[-2.4,-1.5,0,1.7,2.6,1.4,-.1,-1.7]
   hand=[shoulder[0]+dir*armSwing[q],shoulder[1]+[5,6,6,5.5,5,6,6,5.5][q]]
   elbow=[(shoulder[0]+hand[0])/2-dir*.65,(shoulder[1]+hand[1])/2+.2]
  }else{
   // q0..2 contact in the compressed axial projection; last toe phase is
   // deliberately lifted before the opposite contact.  Do not make all Y equal.
   const yy=d==='down'?[28,28-step,28-2*step,23.8,23.9,23.1,24.2,26.4]:[23,23+step,23+2*step,27.7,27.7,27.1,27.0,24.2]
   ankle=[sc.ankle[0],yy[q]]
   const inwards=Math.sign(c.torso[0]-hip[0])
   knee=[hip[0]+inwards*[0,.15,.15,0,.45,.6,.4,0][q],Math.max(hip[1]+1.2,(hip[1]+ankle[1])/2)]
   const armY=d==='down'?[21.5,22.2,23.0,23.4,23.4,22.9,23.0,22.0]:[23.0,23.6,23.0,22.0,21.5,22.2,23.0,23.6]
   const sideSign=Math.sign(sc.hand[0]-c.torso[0])
   hand=[sc.hand[0]+sideSign*[0,-.2,0,-.25,0,-.2,0,-.25][q],armY[q]+bob]
   elbow=[sc.elbow[0]-sideSign*.3,(shoulder[1]+hand[1])/2]
  }
  pose[s]={hip,knee,ankle,shoulder,elbow,hand,phase:q,planted:q<=(side?3:2)}
 }
 return pose
}
export function contactSpecs(id,d){
 const side=d==='right'||d==='left'
 return [[0,'near-foot'],[4,'far-foot']].map(([start,boneId])=>({assetId:id,tag:'walk',boneId,start,end:start+(side?3:2),velocity:vectors[d].map(x=>x*speed),axis:'xy',tolerance:.01}))
}
