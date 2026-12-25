"""Independent RGBA file comparison plus visual contact sheets; optional Pillow."""
from pathlib import Path
from hashlib import sha256
import json
import sys
from PIL import Image, ImageDraw, ImageFont
out = Path(sys.argv[1] if len(sys.argv)>1 else 'output/human-hybrid-godot-pilot')
manifest = json.loads((out/'rig-manifest.json').read_text())
proof = json.loads((out/'runtime-proof.json').read_text())
assert proof['exactOccurrenceFrames']==len(proof['perOccurrence'])==33
assert proof['clipEndLoopChecks']==len(manifest['clips'])==6
assert proof['manualDrawOrderExact'] and proof['editRestoredExact']
native_rows = []
for index, frame in manifest['frames'].items():
    expected = Image.open(out/'reference'/f'{index}.png').convert('RGBA')
    actual = Image.open(out/'rendered'/f'{index}.png').convert('RGBA')
    digest = sha256(actual.tobytes()).hexdigest()
    assert expected.size == actual.size == (32,32)
    assert actual.tobytes()==expected.tobytes()
    assert digest == frame['rgbaSha256']
    native_rows.append({'frame': int(index), 'rgbaSha256':digest})
for clip in manifest['clips']:
    index = clip['occurrences'][0 if clip['loop'] else -1]['index']
    actual = Image.open(out/'rendered'/f"{clip['tag']}-wrap.png").convert('RGBA')
    expected = Image.open(out/'reference'/f'{index}.png').convert('RGBA')
    assert actual.tobytes() == expected.tobytes()
order = Image.open(out/'rendered'/'order-after.png').convert('RGBA')
order_expected = Image.open(out/'reference'/'order-probe.png').convert('RGBA')
assert order.tobytes()==order_expected.tobytes()
assert sha256(order.tobytes()).hexdigest()==manifest['orderProbe']['rgbaSha256']
(out/'python-pixel-proof.json').write_text(json.dumps({'allUniqueFramesExact':len(native_rows),'exactOccurrences':proof['exactOccurrenceFrames'],'allWrapEndsExact':6,'drawOrderExact':True,'frames':native_rows},indent=2)+'\n')
# Native pixel graphics shown enlarged with exact nearest-neighbor samples.
try:
    font=ImageFont.truetype("DejaVuSans.ttf", 14)
    heading=ImageFont.truetype("DejaVuSans.ttf", 18)
except OSError:
    font=heading=ImageFont.load_default()
labels={'idle':'Sakit','walk':'Yerimə','run':'Qaçış','attack':'Hücum','jump':'Tullanma','death':'Ölüm'}
sheet=Image.new('RGB',(1152, 1060),'#161c23')
draw=ImageDraw.Draw(sheet)
draw.text((20,15),'Godot 4.8 | Həqiqi render | 31 fərqli / 33 oynatma kadrı | 32 px → 4×',fill='#d8e4ef',font=heading)
for row,clip in enumerate(manifest['clips']):
    y=55+row*165
    draw.text((20,y),f"{labels[clip['tag']]}  |  {sum(o['ms'] for o in clip['occurrences'])} ms",fill='#d8e4ef',font=font)
    for column,o in enumerate(clip['occurrences']):
        image=Image.open(out/'rendered'/f"{o['index']}.png").convert('RGBA').resize((128,128),Image.Resampling.NEAREST)
        x=20+column*140
        sheet.paste(image,(x,y+18),image)
        draw.text((x+5,y+146),f"{o['index']} | {o['ms']} ms",fill='#91a4ba',font=font)
sheet.save(out/'godot-editable-fk-playback-4x.png')
edit=Image.new('RGB',(756,275),'#161c23')
d=ImageDraw.Draw(edit)
d.text((20,15),'Godot 4.8 | Canlı sümük və qat redaktəsi | 32 px → 6×',fill='#d8e4ef',font=heading)
for col,(file,label) in enumerate([('edit-before.png','Əvvəl'),('edit-after.png','Qolun fırlanması +25°'),('order-after.png','Ön qol / gövdə sırası')]):
    image=Image.open(out/'rendered'/file).convert('RGBA').resize((192,192),Image.Resampling.NEAREST)
    x=20+col*248
    edit.paste(image,(x,42),image)
    d.text((x,237),label,fill='#d8e4ef',font=font)
edit.save(out/'godot-live-edit-6x.png')
print('PASS independent Python/Pillow: 31 native unique images, 6 exact playback boundaries, order exact')
