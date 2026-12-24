"""Independent Blender armature/camera projection cross-check. No sprite art
is rendered here; SpriteForge remains the editable native pixel authoring tool.
Run: blender -b --python this.py -- canonical-rig.json output-directory
"""
import bpy, json, math, sys
from pathlib import Path
from mathutils import Vector, Quaternion
from bpy_extras.object_utils import world_to_camera_view
from math import sin,cos,radians
args=sys.argv[sys.argv.index("--")+1:]
spec=json.loads(Path(args[0]).read_text())
out=Path(args[1]);out.mkdir(parents=True,exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
w,h=spec['canvas']; anchor=spec['anchor']; ppu=spec['pixelsPerUnit']; e=radians(spec['elevationDegrees'])
assert w==h and ppu>0
sc.render.resolution_x=w;sc.render.resolution_y=h;sc.render.resolution_percentage=100
# canonical x is anatomical-left; Blender's camera-right corresponds to -X.
to_world=lambda v:Vector((-v[0],v[1],v[2]))
joints=spec['joints']
if isinstance(joints,dict): joints=[{'id':key,**v} for key,v in joints.items()]
ids={v['id']:v for v in joints}
def pos(i): return to_world(ids[i]['position'])
ad=bpy.data.armatures.new('Canonical physical anatomy')
arm=bpy.data.objects.new('Canonical physical rig',ad)
sc.collection.objects.link(arm);bpy.context.view_layer.objects.active=arm;arm.select_set(True)
bpy.ops.object.mode_set(mode='EDIT')
created={}
pending=list(joints)
while pending:
 previous=len(pending)
 for j in pending[:]:
  pid=j.get('parentId')
  if pid and pid not in created: continue
  bone=ad.edit_bones.new(j['id'])
  if pid:
   bone.head=pos(pid);bone.tail=pos(j['id']);bone.parent=created[pid]
   assert (bone.tail-bone.head).length>0,j['id']
  else: bone.head=pos(j['id']);bone.tail=bone.head+Vector((0,0,1))
  created[j['id']]=bone;pending.remove(j)
 assert len(pending)<previous,'cyclic/missing parent'
bpy.ops.object.mode_set(mode='OBJECT')
arm.show_in_front=True
cam_data=bpy.data.cameras.new('Native orthographic camera')
cam_data.type='ORTHO';cam_data.ortho_scale=w/ppu
cam=bpy.data.objects.new('Native orthographic camera',cam_data);sc.collection.objects.link(cam)
sc.camera=cam
up=Vector((0,-sin(e),cos(e)))
centre=up*((anchor[1]-h/2)/ppu)+Vector((-((w/2-anchor[0])/ppu),0,0))
look=Vector((0,cos(e),sin(e)))
cam.location=centre+look*100
cam.rotation_euler=(-look).to_track_quat('-Z','Y').to_euler()
# Landmark empties are rigidly attached to the canonical body, not detached
# screen-space points; normals remain in the schema for visibility checks.
landmarks=spec.get('landmarks',[])
if isinstance(landmarks,dict): landmarks=[{'id':k,**v} for k,v in landmarks.items()]
marks={}
for v in landmarks:
 ob=bpy.data.objects.new('Landmark '+v['id'],None);ob.empty_display_type='SPHERE';ob.empty_display_size=.3
 sc.collection.objects.link(ob);ob.parent=arm;ob.location=to_world(v['position']);marks[v['id']]=ob
dirs=['down','down-right','right','up-right','up','up-left','left','down-left']
results={};max_error=0
for i,d in enumerate(dirs):
 yaw=radians(i*45);arm.rotation_euler=(0,0,yaw);bpy.context.view_layer.update()
 record={'joints':{},'landmarks':{}}
 def check(world,coordinate):
  global max_error
  ndc=world_to_camera_view(sc,cam,world)
  x,y,z=coordinate;X=x*cos(yaw)+y*sin(yaw);D=y*cos(yaw)-x*sin(yaw)
  expect=[anchor[0]+ppu*X,anchor[1]+ppu*(D*sin(e)-z*cos(e))]
  observed=[ndc.x*w,(1-ndc.y)*h]
  err=math.hypot(*(a-b for a,b in zip(expect,observed)))
  max_error=max(max_error,err)
  assert err<1e-4,(d,coordinate,expect,observed,err)
  return {'xyBlender':observed,'xyAnalytic':expect,'errorPixels':err}
 for j in joints:
  b=ad.bones[j['id']]
  local=b.tail_local if j.get('parentId') else b.head_local
  record['joints'][j['id']]=check(arm.matrix_world@local,j['position'])
 for v in landmarks: record['landmarks'][v['id']]=check(marks[v['id']].matrix_world.translation,v['position'])
 results[d]=record
# Independent physical elbow bend: left-hand bone spans elbow→wrist.
# Rotate quaternion about the canonical sagittal world axis; verify Blender
# actual pose tail in all camera directions, not a translated point.
arm.rotation_euler=(0,0,0);bpy.context.view_layer.update()
hand=arm.pose.bones['left-hand']
local_axis=hand.bone.matrix_local.to_quaternion().inverted()@Vector((1,0,0))
hand.rotation_mode='QUATERNION';hand.rotation_quaternion=Quaternion(local_axis,radians(45))
E=ids['left-forearm']['position'];H=ids['left-hand']['position']
dx,dy,dz=[H[i]-E[i] for i in range(3)];t=radians(45)
posed=[E[0]+dx,E[1]+dy*cos(t)-dz*sin(t),E[2]+dy*sin(t)+dz*cos(t)]
pose_results={}
for i,d in enumerate(dirs):
 yaw=radians(i*45);arm.rotation_euler=(0,0,yaw);bpy.context.view_layer.update()
 pose_results[d]=check(arm.matrix_world@hand.tail,posed)
hand.rotation_quaternion=Quaternion((1,0,0,0))
arm.rotation_euler=(0,0,0);bpy.context.view_layer.update()
bpy.ops.wm.save_as_mainfile(filepath=str((out/'canonical-rig-guide.blend').resolve()),compress=True)
report={'blenderVersion':bpy.app.version_string,'actualBones':len(ad.bones),'camera':'orthographic','canvas':[w,h],'testedViews':len(results),'jointSamples':len(joints)*len(results),'landmarkSamples':len(landmarks)*len(results),'maxErrorPixels':max_error,'records':results,'actualPhysicalLeftElbowBend45':pose_results}
(out/'blender-projection-proof.json').write_text(json.dumps(report,indent=2)+'\n')
print('PASS actual Blender',len(ad.bones), 'bones',len(results),'views, max projection error',max_error)
