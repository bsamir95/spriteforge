"""Optional independent Pillow/NumPy read-only checks of SDK-produced PNGs."""
import argparse, hashlib, json
from pathlib import Path
from collections import Counter
import numpy as np
from PIL import Image

ap=argparse.ArgumentParser()
ap.add_argument("--directory",default="sample/blank-asset-benchmark/wetland")
ap.add_argument("--previous",help="Optional first-attempt scene native PNG")
args=ap.parse_args()
root=Path(args.directory); p=json.loads((root/"proof.json").read_text())
profile={tuple(bytes.fromhex(x[1:])) for x in p["profile"]["palette"]}
def load(name):
    return np.array(Image.open(root/name).convert("RGBA"))
def hashfile(path):return hashlib.sha256(path.read_bytes()).hexdigest()
def rgb(text):return tuple(bytes.fromhex(text[1:]))
rows={}
for name,meta in p["originalAssets"].items():
    path=root/(name+".png");a=load(path.name)
    visible=a[:,:,3]>0
    assert set(np.unique(a[:,:,3])).issubset({0,255})
    assert a.shape[:2]==(meta["height"],meta["width"])
    rgbset={tuple(r) for r in a[:,:,:3][visible]}
    assert rgbset<=profile
    assert hashfile(path)==meta["sha256"]
    assert hashfile(root/(name+".sfasset.zip"))==meta["archiveHash"]
    ys,xs=np.where(visible); bounds={"x":int(xs.min()),"y":int(ys.min()),"w":int(np.ptp(xs)+1),"h":int(np.ptp(ys)+1)}
    assert bounds==meta["bounds"]
    rows[name]={"width":a.shape[1],"height":a.shape[0],"opaquePixels":int(visible.sum()),"colors":len(rgbset),"partialAlpha":0,"outsidePalettePixels":0}
families={}
for material in ["water","mud","snow","grass"]:
    tiles=[load(material+"-"+k+".png") for k in "abc"]
    assert all(np.all(t[:,:,3]==255) for t in tiles)
    assert all(np.array_equal(t[0],t[-1]) and np.array_equal(t[:,0],t[:,-1]) for t in tiles)
    assert all(np.array_equal(t[0],tiles[0][0]) and np.array_equal(t[-1],tiles[0][-1]) and np.array_equal(t[:,0],tiles[0][:,0]) and np.array_equal(t[:,-1],tiles[0][:,-1]) for t in tiles)
    # Same-material supplied tile differences independently of resolved map.
    diffs=[int(np.any(tiles[i]!=tiles[j],axis=2).sum()) for i,j in [(0,1),(0,2),(1,2)]]
    assert all(x>0 for x in diffs)
    nonbase=[]
    for t in tiles:
        c=Counter(map(tuple,t[:,:,:3].reshape(-1,3)));nonbase.append(1024-max(c.values()))
    families[material]={"allEdgesExact":True,"pairwiseDifferentPixels":diffs,"nonDominantPixels":nonbase}
maps={}
for name in ["wetland","snow-grass"]:
    a=load(name+"-map.png")
    rgbset={tuple(r) for r in a[:,:,:3].reshape(-1,3)}
    assert rgbset<=profile and np.all(a[:,:,3]==255)
    assert hashfile(root/(name+"-map.png"))==p["terrain"][name]["mapHash"]
    maps[name]={"paletteColors":len(rgbset),"outsidePalettePixels":0,"size":[a.shape[1],a.shape[0]]}
def visible_ripples(a):
    water_colors=[rgb(x) for x in ['#31535a','#47777c','#70a2a0','#a4c7b8']]
    counts=[int(np.all(a[:,:,:3]==c,axis=2).sum()) for c in water_colors]
    return {"waterRGBPixels":sum(counts),"darkRipplePixels":counts[0],"baseWaterPixels":counts[1],"highlightPixels":counts[2]+counts[3],"highlightShare":round((counts[2]+counts[3])/sum(counts),5)}
scene=load("wetland-scene-native.png");assert hashfile(root/"wetland-scene-native.png")==p["scene"]["hash"]
result={"assets":rows,"tileFamilies":families,"maps":maps,"scene":{"size":[scene.shape[1],scene.shape[0]],"waterRGB":visible_ripples(scene)},"scope":"Read-only native PNG inspection; no artistic rating, no training."}
if args.previous:
    before=np.array(Image.open(args.previous).convert("RGBA"))
    assert before.shape==scene.shape
    result["firstAttemptSceneWaterRGB"]=visible_ripples(before)
    board=Image.new("RGBA",(scene.shape[1]*2+8,scene.shape[0]))
    board.paste(Image.fromarray(before),(0,0));board.paste(Image.fromarray(scene),(scene.shape[1]+8,0));board.save(root/"wetland-first-final-native.png",optimize=True)
(root/"python-qa.json").write_text(json.dumps(result,indent=2)+"\n")
print(json.dumps({"checkedAssets":len(rows),"families":families,"maps":maps,"scene":result["scene"],"firstAttempt":result.get("firstAttemptSceneWaterRGB")}))
