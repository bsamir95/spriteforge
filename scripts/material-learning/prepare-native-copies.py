"""Explicit native-compatible copies for the three source PNGs with trailing data.
Original artist PNGs remain byte-exact. Decoded pixels are checked, not redrawn.
"""
import json, hashlib
from pathlib import Path
import cv2,numpy as np
root=Path("sample/material-data-pro");out=root/"native-copies"
manifest=json.loads((root/"manifest.json").read_text())
sha=lambda b:hashlib.sha256(b).hexdigest()
records=[]
for row in manifest["examples"]:
    if row["id"] not in {"crawl-00","crawl-01","crawl-02"}:continue
    source=Path(row["png"]);assert sha(source.read_bytes())==row["sha256"]
    im=cv2.imread(str(source),cv2.IMREAD_UNCHANGED)
    assert im.dtype==np.uint8 and im.ndim==3 and im.shape[2]==4
    p=out/(row["id"]+".png")
    if p.exists():raise FileExistsError(p)
    assert cv2.imwrite(str(p),im)
    reread=cv2.imread(str(p),cv2.IMREAD_UNCHANGED);assert np.array_equal(im,reread)
    records.append({"id":row["id"],"sourceSha256":row["sha256"],"copy":str(p),"copySha256":sha(p.read_bytes()),"rgbaSha256":sha(cv2.cvtColor(im,cv2.COLOR_BGRA2RGBA).tobytes()),"reason":"Original strict PNG decoder rejects trailing data; exact pixels re-encoded only."})
(out/"catalog.json").write_text(json.dumps({"records":records},indent=2)+"\n")
print(len(records),"native pixel-exact copies")
