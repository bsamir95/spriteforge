"""Build an editable project ZIP; exclude caches, import outputs, private paths."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import json, sys

root=Path(__file__).resolve().parent
out=Path(sys.argv[1]).resolve()
proof=json.loads((out/'runtime-proof.json').read_text())
assert proof['exactOccurrenceFrames']==24 and proof['clipEndLoopChecks']==4
assert proof['totalRgbaMismatchPixels']==0 and proof['noSolvedBoneTransformTracks'] and proof['unreachableTargetRejectedNoWrite']
project=(out/'project.godot').read_text()
if 'run/main_scene=' not in project:
    project=project.replace('[application]\n','[application]\nrun/main_scene="res://actor.tscn"\n')
(out/'project.godot').write_text(project)
dest=out/'SpriteForge-Godot-Editable-IK-Pilot.zip'
with ZipFile(dest,'w',compression=ZIP_DEFLATED,compresslevel=9) as z:
    for name in ('project.godot','actor.tscn','rig-manifest.json','verify.gd','live_ik.gd','target.gd','runtime-proof.json','python-pixel-proof.json','godot-editable-ik-playback-4x.png','godot-live-edit-6x.png'):
        z.write(out/name,name)
    z.write(root/'README.az.md','README.az.md')
    for folder in ('cels','reference','rendered'):
        for path in sorted((out/folder).glob('*.png')):
            z.write(path,path.relative_to(out).as_posix())
with ZipFile(dest) as z:
    assert z.testzip() is None
    names=z.namelist()
    assert names.count('actor.tscn')==1
    assert len([x for x in names if x.startswith('cels/')])==103
    assert not any(x.startswith('.godot/') or x.endswith('.import') for x in names)
print('PASS editable Godot ZIP',dest.stat().st_size,'bytes;',len(names),'entries')
