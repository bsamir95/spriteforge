"""Independent read-only RGBA geometry oracle for exact rectangular positive controls."""
import hashlib
import json
import sys
from pathlib import Path
from PIL import Image
root=Path(sys.argv[1] if len(sys.argv)>1 else "sample/pro-reference-intelligence-h/grid")
rows=json.loads((root/"proof.json").read_text())
out=[]
for r in rows:
    name=r["name"]
    source=root/f"{name}-source.png"
    assert hashlib.sha256(source.read_bytes()).hexdigest()==r["sourceSha256"]
    if "candidate" not in r:
        out.append({"name":name,"sourceHashExact":True,"jsDiagnosticAbstained":r["rectangular"]=="abstain"})
        continue
    original=Image.open(source).convert("RGBA")
    truth=Image.open(root/f"{name}-truth.png").convert("RGBA")
    recovered=Image.open(root/f"{name}-recovered.png").convert("RGBA")
    legacy=Image.open(root/f"{name}-legacy-prepare.png").convert("RGBA")
    assert recovered.size==truth.size==tuple(r["native"])
    assert recovered.tobytes()==truth.tobytes()
    assert hashlib.sha256(recovered.tobytes()).hexdigest()==r["nativeSha256"]
    c=r["candidate"]
    box=c["crop"]
    stretched=recovered.resize((box["width"],box["height"]),Image.Resampling.NEAREST)
    full=Image.new("RGBA",original.size)
    full.paste(stretched,(box["x"],box["y"]))
    assert full.tobytes()==original.tobytes()
    mismatches=sum(a!=b for a,b in zip(legacy.get_flattened_data() if hasattr(legacy,'get_flattened_data') else legacy.getdata(),truth.get_flattened_data() if hasattr(truth,'get_flattened_data') else truth.getdata(),strict=True))
    assert mismatches==r["legacyChangedPixels"]
    n=Image.open(root/f"{name}-1x.png").convert("RGBA")
    z=Image.open(root/f"{name}-4x.png").convert("RGBA")
    assert n.resize(z.size,Image.Resampling.NEAREST).tobytes()==z.tobytes()
    out.append({"name":name,"nativePixelsExact":truth.width*truth.height,"sourcePixelsExact":original.width*original.height,"legacyDifferentPixels":mismatches,"nearestZoomExact":True})
print(json.dumps(out,indent=2))
