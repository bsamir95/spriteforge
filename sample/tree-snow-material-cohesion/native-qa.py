"""Independent Pillow audit of exact authored snow role replacement."""
from PIL import Image
from pathlib import Path
from collections import Counter
import hashlib,json,sys
tree=Path(sys.argv[1] if len(sys.argv)>1 else 'output/native-tree-lifecycle')
out=Path(sys.argv[2] if len(sys.argv)>2 else 'output/tree-snow-material')
proof=json.loads((out/'proof.json').read_text())
a=Image.open(tree/'winter.png').convert('RGBA')
b=Image.open(out/'candidate.png').convert('RGBA')
mask=Image.open(tree/'winter-layer-8.png').convert('RGBA')
candidate=Image.open(out/'candidate-snow-layer.png').convert('RGBA')
assert a.size==b.size==mask.size==candidate.size==(76,82)
mp={k:v['to'] for k,v in proof['mapping'].items()}
rgb=lambda p:'#'+bytes(p[:3]).hex()
counts=Counter();outside=0;alpha=0
for y in range(a.height):
    for x in range(a.width):
        old=a.getpixel((x,y));new=b.getpixel((x,y))
        m=mask.getpixel((x,y));n=candidate.getpixel((x,y))
        assert m[3]==n[3]
        if m[3]:
            assert m[3]==255 and rgb(n)==mp[rgb(m)]
            counts[rgb(m)]+=1
        else:
            assert m==n
            outside+=old!=new
        alpha+=old[3]!=new[3]
assert dict(counts)=={k:v['pixels'] for k,v in proof['mapping'].items()}
assert outside==alpha==0
assert hashlib.sha256(b.tobytes()).hexdigest()==proof['candidateNativeHash']
assert hashlib.sha256(candidate.tobytes()).hexdigest()==proof['candidateSnowLayerSha256']
board=Image.open(out/'shared-snow-native.png').convert('RGBA')
# House left crop, aligned by the same native pivot in both rows, must match.
assert board.crop((10,4,106,100)).tobytes()==board.crop((10,108,106,204)).tobytes()
for i,c in enumerate(proof['houseRoleRamp']):
    assert rgb(board.getpixel((16+i*27,205)))==c
report={'exactSnowRolePixels':sum(counts.values()),'outsideSnowChanged':outside,'alphaChanged':alpha,'housePairRGBAExact':True,'sharedRampSwatchesExact':True,'scope':'Independent geometry/color verification; no aesthetic ranking'}
(out/'python-qa.json').write_text(json.dumps(report,indent=2)+'\n')
print(json.dumps(report))
