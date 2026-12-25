"""Independent animated file decode, no painting or frame generation."""
import json
from pathlib import Path
from PIL import Image
root=Path(__file__).resolve().parents[2]
directory=root/'sample/blank-asset-benchmark/environment'
manifest=json.loads((directory/'report.json').read_text())
rows=[]
for target in manifest['reports']:
    folder=directory/target['id']
    for filename in ('native.gif','native.apng'):
        image=Image.open(folder/filename)
        assert list(image.size)==target['dimensions'] and image.n_frames==target['frameCount']
        assert image.info.get('loop')==0
        timings=[]; changed=0
        for i in range(image.n_frames):
            image.seek(i)
            timings.append(image.info.get('duration'))
            a=list(image.convert('RGBA').get_flattened_data())
            b=list(Image.open(folder/f'frame-{i}.png').convert('RGBA').get_flattened_data())
            changed+=sum(x!=y and (x[3] or y[3]) for x,y in zip(a,b))
        assert changed==0
        if filename=='native.apng':
            assert timings==target['frameDurationMs']
        else:
            assert all(abs(a-b)<=5 for a,b in zip(timings,target['frameDurationMs']))
        rows.append({'asset':target['id'],'file':filename,'frames':image.n_frames,'loop':image.info.get('loop'),'frameDurationMs':timings,'durationDriftMs':sum(timings)-target['totalLoopMs'],'visibleRgbaMismatch':changed})
(directory/'animated-export-qa.json').write_text(json.dumps({'scope':'Pillow standalone read-only GIF/APNG decode; GIF timing 10ms granularity', 'rows':rows},indent=2)+'\n')
print(json.dumps(rows))
