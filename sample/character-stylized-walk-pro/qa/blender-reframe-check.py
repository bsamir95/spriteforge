"""Cross-check an actual Blender armature action and orthographic pose output.
This is an independent geometry proof, not a replacement pixel-art renderer.
Run blender -b --python this.py -- guide.blend walk-proof.json out
"""
import bpy,json,math,sys
from pathlib import Path
from mathutils import Vector,Matrix
from bpy_extras.object_utils import world_to_camera_view
args=sys.argv[sys.argv.index("--")+1:]
guide=Path(args[0]).resolve();spec=json.loads(Path(args[1]).read_text());out=Path(args[2]).resolve();out.mkdir(parents=True,exist_ok=True)
bpy.ops.wm.open_mainfile(filepath=str(guide))
sc=bpy.context.scene;arm=bpy.data.objects['Canonical physical rig'];cam=sc.camera
to_world=lambda p: Vector((-p[0],p[1],p[2]))
w,h=spec['frames'][0]['rig']['canvas']
# The only change to the pre-validated Blender guide is camera framing.
# Parent/child 3D pose data is untouched. Original guide root anchor [16,29].
new_anchor=spec['frames'][0]['rig']['anchor']; dx,dy=new_anchor[0]-16,new_anchor[1]-29
right=cam.matrix_world.to_quaternion()@Vector((1,0,0));up=cam.matrix_world.to_quaternion()@Vector((0,1,0))
cam.location += -dx*right+dy*up
bpy.context.view_layer.update()

arm.animation_data_clear();arm.rotation_euler=(0,0,0)
sc.render.fps=int(1000/spec['frameMs']);sc.frame_start=1;sc.frame_end=spec['frameCount']
for frame in spec['frames']:
 sc.frame_set(frame['index']+1);joints=frame['rig']['joints']
 for name,info in joints.items():
  pb=arm.pose.bones[name];pb.rotation_mode='QUATERNION';pos=to_world(info['position']);parent=info['parentId']
  if parent is None:
   pb.matrix_basis=Matrix.Identity(4)
  else:
   head=to_world(joints[parent]['position']);v=pos-head
   rot=v.to_track_quat('Y','Z').to_matrix().to_4x4()
   sca=Matrix.Diagonal((1,v.length/pb.bone.length,1,1))
   pb.matrix=Matrix.Translation(head)@rot@sca
  bpy.context.view_layer.update()
  pb.keyframe_insert(data_path='location',frame=frame['index']+1)
  pb.keyframe_insert(data_path='rotation_quaternion',frame=frame['index']+1)
  pb.keyframe_insert(data_path='scale',frame=frame['index']+1)
 actual=arm.animation_data.action
# A sampled sprite timeline needs exact held poses between the keyed frames.
for fcurve in actual.fcurves:
 for key in fcurve.keyframe_points:key.interpolation='CONSTANT'
max_joint_error=0;max_projected_error=0;records=[]
for frame in spec['frames']:
 arm.rotation_euler=(0,0,0);sc.frame_set(frame['index']+1);bpy.context.view_layer.update();joints=frame['rig']['joints']
 for id,info in joints.items():
  pb=arm.pose.bones[id];p=pb.tail if info['parentId'] else pb.head
  error=(p-to_world(info['position'])).length;max_joint_error=max(max_joint_error,error);assert error<1e-3,(frame['index'],id,error)
 views={}
 e=math.radians(frame['rig']['elevationDegrees']);anchor=frame['rig']['anchor'];ppu=frame['rig']['pixelsPerUnit']
 for d,yaw_deg in spec['directionYaw'].items():
  yaw=math.radians(yaw_deg);arm.rotation_euler=(0,0,yaw);bpy.context.view_layer.update();actual={}
  for id,info in joints.items():
   pb=arm.pose.bones[id];native=pb.tail if info['parentId'] else pb.head;ndc=world_to_camera_view(sc,cam,arm.matrix_world@native)
   xy=[ndc.x*w,(1-ndc.y)*h]
   x,y,z=info['position'];X=x*math.cos(yaw)+y*math.sin(yaw);D=y*math.cos(yaw)-x*math.sin(yaw);expected=[anchor[0]+ppu*X,anchor[1]+ppu*(D*math.sin(e)-z*math.cos(e))]
   error=math.hypot(xy[0]-expected[0],xy[1]-expected[1]);max_projected_error=max(max_projected_error,error);assert error<1e-3,(frame['index'],d,id,error)
   actual[id]=xy
  views[d]=actual
 records.append({'index':frame['index'],'phase':frame['phase'],'xy':views})
arm.rotation_euler=(0,0,0);sc.frame_set(1);bpy.context.view_layer.update()
bpy.ops.wm.save_as_mainfile(filepath=str(out/'canonical-walk-guide.blend'),compress=True)
report={'blenderVersion':bpy.app.version_string,'originalAnchor':[16,29],'reframedAnchor':new_anchor,'actualBones':len(arm.pose.bones),'actualActionKeyframes':spec['frameCount'],'yawViews':len(spec['directionYaw']),'jointSamples':len(records)*len(spec['directionYaw'])*len(arm.pose.bones),'maxPhysicalJointErrorUnits':max_joint_error,'maxProjectionErrorPx':max_projected_error,'records':records}
(out/'blender-walk-proof.json').write_text(json.dumps(report,indent=2)+'\n')
print('PASS Blender actual armature sampled action',spec['frameCount'],'x',len(spec['directionYaw']),'views; projection max error',max_projected_error)
