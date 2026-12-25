"""Independent pixel/ZIP checks; does not render or redraw assets."""
import pathlib, hashlib, json, zipfile
from io import BytesIO
from PIL import Image, ImageDraw
base=pathlib.Path("sample/environment-decor-motion-pro")
assets=base/"assets";scene=base/"scene"
profile=json.loads(pathlib.Path("scripts/blank-asset-benchmark/profile.json").read_text())
p={bytes.fromhex(s[1:]) for s in profile["palette"]}
sha=lambda b:hashlib.sha256(b).hexdigest()
r=json.loads((assets/"report.json").read_text())
runtime=json.loads((scene/"runtime-proof.json").read_text())
assert sha((assets/"environment-motion.spriteforge").read_bytes())==runtime["sourceSha256"]==r["projectSha256"]
assert sha(pathlib.Path("sample/blank-asset-benchmark/wetland/wetland-tileset.zip").read_bytes())==runtime["tileSourceSha256"]
assert runtime["sourceArchiveUnchanged"] and runtime["tileSourceUnchanged"] and runtime["noPropCollisions"] and runtime["allAnchorCellsPassable"]
proof={}
for a in r["reports"]:
    root=assets/a["id"]
    frames=[Image.open(root/f"frame-{i}.png").convert("RGBA") for i in range(8)]
    assert [sha(f.tobytes()) for f in frames]==a["frameHashes"]
    assert all(set(px[3] for px in f.get_flattened_data()) <= {0,255} for f in frames)
    assert all(all(bytes(px[:3]) in p for px in f.get_flattened_data() if px[3]) for f in frames)
    assert all(f.size==tuple(a["dimensions"]) for f in frames)
    with zipfile.ZipFile(root/"frames.zip") as z:
        assert z.testzip() is None
        assert all(Image.open(BytesIO(z.read(f"{i}.png"))).convert("RGBA").tobytes()==f.tobytes() for i,f in enumerate(frames))
        assert [f["duration"] for f in json.loads(z.read("metadata.json"))["frames"]]==a["frameDurationMs"]
    unique=len(set(f.tobytes() for f in frames))
    assert unique==a["uniqueFrames"]
    bounds=[f.getbbox() for f in frames]
    assert all(b[0]>0 and b[1]>0 and b[2]<f.width and b[3]<f.height for f,b in zip(frames,bounds)) if a["id"]!="feather-grass" else all(b[0]>=0 and b[1]>=0 and b[2]<=f.width and b[3]<=f.height for f,b in zip(frames,bounds))
    protected=None
    if a["id"]=="feather-grass":
        protected=(0,29,32,32)
    if a["id"]=="wind-chime":
        protected=(0,0,13,40)
    if protected:
        strips=[f.crop(protected).tobytes() for f in frames]
        assert len(set(strips))==1
    proof[a["id"]]={"unique":unique,"frames":8,"paletteLocked":True,"binaryAlpha":True,"bounds":bounds,"protectedStableRectangle":protected,"nativeRGBAExact":True,"frameZipExact":True}
with zipfile.ZipFile(scene/"godot.zip") as g,zipfile.ZipFile(scene/"phaser.zip") as ph:
    assert g.testzip() is None and ph.testzip() is None
    manifest=json.loads(g.read("scene.json"))
    assert manifest==json.loads(ph.read("assets/scene.json"))
    assert len(manifest["props"])==6
    n=0
    for prop in manifest["props"]:
        assert "animation" in prop and not prop.get("collision") and not prop.get("collisionFootprints")
        expected=next(a for a in r['reports'] if a['id']=={'breeze':'feather-grass','flight':'blue-butterfly','swing':'wind-chime'}[prop['animation']['tag']])
        for j,fr in enumerate(prop["animation"]["frames"]):
            b=g.read(fr["image"]);assert b==ph.read("assets/"+fr["image"]);assert sha(b)==fr["sha256"]
            assert sha(Image.open(BytesIO(b)).convert("RGBA").tobytes())==expected["frameHashes"][j]
            assert fr['duration']==expected['frameDurationMs'][j]
            n+=1
assert n==48
# Artifact crop only, nearest-neighbour 4x; original artwork remains unchanged.
img=Image.open(scene/"phaser-native.png").convert("RGB")
board=Image.new("RGB",(1024,580),(32,35,37));d=ImageDraw.Draw(board)
d.text((20,12),"Actual Phaser canvas - native crop 4x",fill="white")
for x,rect,label in [(20,(43,8,158,82),"North-west bank"),(520,(354,275,469,349),"South-east bank")]:
    crop=img.crop(rect);board.paste(crop.resize((crop.width*4,crop.height*4),Image.Resampling.NEAREST),(x,45));d.text((x,350),label,fill="white")
    # show exact native crop at 1x beside the same labeled zoom
    board.paste(crop,(x,380))
d.text((20,510),"No new terrain art. Local animation proof, not a premium finished environment.",fill="white")
board.save(scene/"runtime-crops-4x.png")
(scene/"python-native-proof.json").write_text(json.dumps({"assets":proof,"nativeFrameCount":24,"engineFrameOccurrences":n,"nativeSvg":False,"sourceUnchanged":True,"visualScore":None},indent=2)+"\n")
print("PASS independent native pixel/clip ZIP proof (24 authored frames, 48 engine occurrences)")
# Preview real captured canvas phases at nearest-neighbour zoom. One-time playback,
# because independent clips have different periods; don't pretend seamless loop.
phase_dir=scene/"phase-crops"
if (phase_dir/"phases.json").is_file():
    phases=json.loads((phase_dir/"phases.json").read_text())
    frames=[]
    for i in range(len(phases["states"])):
        frame=Image.open(phase_dir/f"phase-{i:02d}.png").convert("RGB")
        # one region where all three new asset types appear together
        frame=frame.crop((354,275,469,349))
        frames.append(frame.resize((460,296),Image.Resampling.NEAREST))
    assert len(set(f.tobytes() for f in frames))>=8
    frames[0].save(scene/"bank-actual-phaser-4x.apng",format="PNG",save_all=True,append_images=frames[1:],duration=100,loop=1,disposal=0,blend=0)
    frames[0].save(scene/"bank-actual-phaser-4x.gif",save_all=True,append_images=frames[1:],duration=100,loop=1,disposal=1,optimize=False)
    print("PASS actual phase crop animation (12 screenshots, non-seamless preview)")
