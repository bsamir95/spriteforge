"""Reproducible local QA: original native fishing frames + known injected defects."""
import hashlib
import json
from pathlib import Path
import sys

import cv2
import numpy as np

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT/"plugins"/"python-analysis"))
from grid_palette import grid_sequence_report, palette_sequence_report


def digest(f):
    canonical=f.copy()
    canonical[canonical[:,:,3]==0]=0
    return hashlib.sha256(canonical.tobytes()).hexdigest()


def render_input(frame):
    return np.pad(np.repeat(np.repeat(frame,5,axis=0),5,axis=1),((3,2),(2,1),(0,0)))


def check():
    folder=ROOT/"sample/character-native-interaction-pro/fish-right"
    paths=[folder/f"frame-{i}.png" for i in range(7)]
    orig=[cv2.cvtColor(cv2.imread(str(p),cv2.IMREAD_UNCHANGED),cv2.COLOR_BGRA2RGBA) for p in paths]
    assert all(f.shape==(32,32,4) for f in orig)
    source_hashes=[hashlib.sha256(p.read_bytes()).hexdigest() for p in paths]
    expected=[digest(f) for f in orig]
    raw=[render_input(f) for f in orig]
    # A sparse authored-content test is intentionally synthetic: retain exactly
    # one known source texel to create a frame lacking two-axis evidence.
    sparse=np.zeros_like(orig[0])
    sparse[4,16]=orig[0][4,16]
    raw.append(render_input(sparse))
    expected.append(digest(sparse))
    clean=grid_sequence_report(raw,5,2,3)
    assert clean["status"]=="exact-compatible"
    assert clean["frames"][7]["informativeExactAnchor"] is False
    assert clean["informativeExactAnchorFrames"]==list(range(7))
    assert [r["nativeRgbaSha256"] for r in clean["frames"]]==expected
    assert (clean["nativeWidth"],clean["nativeHeight"])==(32,32)

    noisy=[f.copy() for f in raw]
    # Source (16,4) is a stable opaque skin color in these frames.
    noisy[1][3+4*5+2,2+16*5+2,:3]=[141,99,73]
    noisy[2][3+4*5+1,2+16*5+1,3]=254
    before=[f.copy() for f in noisy]
    repaired=grid_sequence_report(noisy,5,2,3)
    assert repaired["status"]=="repair-review"
    assert [r["nativeRgbaSha256"] for r in repaired["frames"]]==expected
    assert repaired["frames"][1]["changedPixelsAgainstCandidate"]==1
    assert repaired["frames"][2]["alphaChangedPixelsAgainstCandidate"]==1
    assert all(np.array_equal(a,b) for a,b in zip(noisy,before))

    conflict=[f.copy() for f in raw]
    # Introduce a non-majority cell: 12 red, 12 green, 1 blue.
    cell=np.array([[7,20,30,255]]*12+[[30,20,7,255]]*12+[[0,70,20,255]],dtype=np.uint8).reshape(5,5,4)
    conflict[1][3:8,2:7]=cell
    reject=grid_sequence_report(conflict,5,2,3)
    assert reject["status"]=="abstain"
    assert reject["frames"][1]["unresolvedBlocks"]==1
    assert reject["frames"][1]["nativeRgbaSha256"] is None
    exterior=[f.copy() for f in raw]
    exterior[0][0,0]=[10,20,30,255]
    assert grid_sequence_report(exterior,5,2,3)["frames"][0]["reasons"]==["visible-outside-complete-grid"]
    assert grid_sequence_report([raw[7]],5,2,3)["status"]=="abstain"
    shifted=[f.copy() for f in raw]
    shifted[1]=np.roll(shifted[1],1,axis=1)
    assert grid_sequence_report(shifted,5,2,3)["status"]=="abstain"

    palette=np.unique(np.concatenate([f[f[:,:,3]>0,:3] for f in orig]),axis=0).tolist()
    baseline=palette_sequence_report(orig,palette)
    assert all(f["outOfPalettePixels"]==0 for f in baseline["frames"])
    normal_excursions=sum(t["opaqueColorExcursions"] for t in baseline["triples"])
    assert normal_excursions>0
    assert all(t["isolatedSubtleOutOfPaletteCandidates"]==0 for t in baseline["triples"])
    altered=[f.copy() for f in orig]
    assert np.array_equal(altered[1][4,16],[137,96,71,255])
    altered[1][4,16,:3]=[141,99,73]
    assert [141,99,73] not in palette
    # A one-frame palette defect in a 3x3 unchanged neighborhood.
    stable_before=[f.copy() for f in altered]
    detected=palette_sequence_report(altered,palette)
    assert sum(f["outOfPalettePixels"] for f in detected["frames"])==1
    assert sum(t["isolatedSubtleOutOfPaletteCandidates"] for t in detected["triples"])==1
    assert detected["triples"][0]["reviewExamples"]==[{"x":16,"y":4,"from":"#896047","middle":"#8d6349"}]
    assert all(np.array_equal(a,b) for a,b in zip(altered,stable_before))

    # Same A-B-A excursion using a color legal in the approved palette must
    # remain a review hint, not a wrongly declared palette error.
    legal=palette_sequence_report(altered,palette+[[141,99,73]])
    assert legal["triples"][0]["isolatedExcursions"]==1
    assert legal["triples"][0]["isolatedSubtleOutOfPaletteCandidates"]==0
    # Edges and intentional persistent color are not an isolated temporal candidate.
    stable=np.full((8,8,4),[137,96,71,255],np.uint8)
    alt=stable.copy(); alt[0,0]=[141,99,73,255]
    assert palette_sequence_report([stable,alt,stable],palette)["triples"][0]["isolatedSubtleOutOfPaletteCandidates"]==0
    assert palette_sequence_report([stable,alt,alt],palette)["triples"][0]["opaqueColorExcursions"]==0
    timed=palette_sequence_report([alt,stable,stable],palette,loop=True)
    assert timed["triples"][0]["frames"]==[2,0,1]
    # No implicit permissive conversions, malformed palettes or budgets.
    for f in (lambda:grid_sequence_report(raw,True),lambda:grid_sequence_report(raw,5,-1,0),
              lambda:grid_sequence_report([np.zeros((513,3,4),np.uint8)],5),
              lambda:grid_sequence_report([np.zeros((512,512,4),np.uint8)]*5,4),
              lambda:palette_sequence_report(orig,[[0,0,256]]),
              lambda:palette_sequence_report(orig,[[1,2,3],[1,2,3]]),
              lambda:palette_sequence_report(orig[:2],palette)):
        try: f()
        except ValueError: pass
        else: raise AssertionError("invalid input accepted")
    assert [hashlib.sha256(p.read_bytes()).hexdigest() for p in paths]==source_hashes
    return {"source":"native original fish-right frame-0..6; injected defects and sparse test are synthetic",
            "sourcePngSha256":source_hashes,"nativeRgbaHashes":expected,
            "cleanGrid":clean,"degradedGrid":repaired,"nonMajorityGrid":reject,
            "paletteBaseline":baseline,"paletteInjected":detected,
            "ordinaryMotionExcursions":normal_excursions,
            "assertions":"all passed; actual source files untouched"},raw,noisy,orig,altered


if __name__=="__main__":
    result,raw,noisy,orig,altered=check()
    if len(sys.argv)==2:
        out=Path(sys.argv[1]);out.mkdir(parents=True,exist_ok=True)
        (out/"grid-palette-proof.json").write_text(json.dumps(result,indent=2)+"\n",encoding="utf-8")
        def save(path,frame):
            assert cv2.imwrite(str(path),cv2.cvtColor(frame,cv2.COLOR_RGBA2BGRA))
        save(out/"grid-sparse-fixture.png",raw[7])
        save(out/"grid-corrupted-fixture.png",noisy[1])
        save(out/"palette-injected-fixture.png",altered[1])
        # Technical evidence board: native pixels, exact nearest-neighbor
        # magnification, explicit marks for the injected diagnostic pixels.
        board=np.full((420,720,3),[24,29,37],dtype=np.uint8)
        def label(text,x,y,size=.46):
            cv2.putText(board,text,(x,y),cv2.FONT_HERSHEY_SIMPLEX,size,(225,231,239),1,cv2.LINE_AA)
        def tile(frame,x,y,zoom):
            rgb=frame[:,:,:3].astype(np.float32)
            alpha=frame[:,:,3:].astype(np.float32)/255
            yy,xx=np.indices(frame.shape[:2])
            bg=np.where(((xx//2+yy//2)%2)[:,:,None],64,83)
            pix=np.round(rgb*alpha+np.repeat(bg,3,2)*(1-alpha)).astype(np.uint8)
            scaled=cv2.resize(cv2.cvtColor(pix,cv2.COLOR_RGB2BGR),None,fx=zoom,fy=zoom,interpolation=cv2.INTER_NEAREST)
            board[y:y+scaled.shape[0],x:x+scaled.shape[1]]=scaled
        label("AUTHORED NATIVE FISH-RIGHT | TECHNICAL QA",16,25,.60)
        label("Original 32x32",16,55);tile(orig[1],16,66,5)
        label("Injected off-palette",208,55);tile(altered[1],208,66,5)
        cv2.rectangle(board,(208+16*5-2,66+4*5-2),(208+17*5+1,66+5*5+1),(80,100,250),1)
        label("Sparse frame / same canvas",400,55);tile(cv2.cvtColor(cv2.imread(str(out/"grid-sparse-fixture.png"),cv2.IMREAD_UNCHANGED),cv2.COLOR_BGRA2RGBA)[3:163:5,2:162:5],400,66,5)
        label("One marked RGB defect at (16,4); human review only.",16,255)
        label("7 authored frames + 1 synthetic sparse fixture",16,285)
        label("Reviewed shared grid: exact native ground-truth SHA 8/8",16,310)
        label("14 ordinary color excursions; 0 strict palette errors",16,335)
        label("Injected isolated off-palette excursion: detected 1/1",16,360)
        label("No edits to source art. No automatic intent inference.",16,390)
        assert cv2.imwrite(str(out/"grid-palette-evidence.png"),board)
    print(json.dumps(result,separators=(",",":")))
