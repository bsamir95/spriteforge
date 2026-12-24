"""Run deterministic motion-QA proof against native frames supplied by repository renderer.
Only the optional output folder receives evidence; samples are never modified."""
import argparse
import base64
import hashlib
import json
import pathlib
import sys
import numpy as np
import cv2

ROOT = pathlib.Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "plugins/python-analysis"))
from motion_qa import analyze_motion


def unpack(record):
    h, w = record["height"], record["width"]
    return [np.frombuffer(base64.b64decode(x, validate=True), dtype=np.uint8).reshape(h,w,4).copy()
            for x in record["frames"]]


def digest(frames):
    return [hashlib.sha256(f.tobytes()).hexdigest() for f in frames]


def shifted(frame, dx):
    result = np.zeros_like(frame)
    result[:, dx:] = frame[:, :-dx]
    return result


def examples(report):
    return [example for row in report["temporal"]["frames"] for example in row["examples"]]


def pure_tests():
    # Exact stationary contour permits a 2px correction candidate.
    a = np.zeros((12,12,4), np.uint8)
    a[3:9,3:9] = [52,42,50,255]
    b = a.copy()
    b[5:7,2] = [52,42,50,255]
    r = analyze_motion([a,b,a],[0,1,2],{"loop": False})
    assert [(x["kind"],x["pixels"]) for x in examples(r)] == [("transient-addition",2)]
    # An all-frame intended semi-transparent effect is visible, not a temporal defect.
    half = a.copy(); half[5:7,5:7,3] = 127
    report = analyze_motion([half,half,half],[0,1,2],{"binaryAlpha":True})
    assert report["temporal"]["candidateCount"] == 0 and report["frames"][0]["partialAlpha"] == 4
    # Alpha attenuation is not a candidate without an explicit binary-alpha policy.
    one = a.copy(); one[5,5,3] = 127
    assert analyze_motion([a,one,a],[0,1,2],{"loop":False})["temporal"]["candidateCount"] == 0
    assert examples(analyze_motion([a,one,a],[0,1,2],{"loop":False,"binaryAlpha":True}))[0]["kind"] == "transient-partial-alpha"
    # Color-only effects and hidden RGB are not temporal silhouette defects.
    rgb = a.copy(); rgb[5,5,:3]=[210,80,35]; rgb[1,1]=[255,12,42,0]
    assert analyze_motion([a,rgb,a],[0,1,2],{"loop":False})["temporal"]["candidateCount"] == 0
    assert analyze_motion([a,rgb],[0,1])["transitions"][0]["changedPixels"] == 1
    # Non-loop endpoints are unobservable; boundary not scored.
    assert analyze_motion([a,b,a],[0,1,2],{"loop":False})["boundary"] is None
    assert analyze_motion([a,b,a],[0,1,2])["boundary"]["outlierCandidate"] is None
    # Edge contact alone cannot prove the full shape; no candidates for a clipped ring.
    clipped=a.copy(); clipped[0,4]=[52,42,50,255]
    assert analyze_motion([a,clipped,a],[0,1,2],{"loop":False})["temporal"]["candidateCount"] == 0
    # No access to image paths/URLs, arbitrary models or output types; malformed input fails closed.
    rejected=0
    for frames,indices,options in [
        ([a,a],[0,0],{}),([a],[True],{}),([a.astype(np.int8)],[0],{}),
        ([a,np.zeros((4,4,4),np.uint8)],[0,1],{}),
        ([np.zeros((513,32,4),np.uint8)],[0],{}),
        ([np.zeros((512,512,4),np.uint8)]*5,list(range(5)),{}),
        ([a],[0],{"loop":1}),([a],[0],{"maxArtifactPixels":0}),
        ([a],[0],{"filepath":"/tmp/example"}),([a,a],[0,1],{"pivots":[[0,0]]}),
        ([a,a],[0,1],{"contactTracks":[{"name":"foot","tolerance":float("nan"),"colors":[[52,42,50]],"samples":[]}]}),
    ]:
        try: analyze_motion(frames,indices,options)
        except ValueError: rejected+=1
        else: raise AssertionError("invalid input accepted")
    assert rejected==11
    # Bounded examples under huge noisy input; no unbounded candidate walk.
    quiet=np.zeros((128,128,4),np.uint8); noise=quiet.copy()
    noise[2::3,2::3]=[52,42,50,255]
    report=analyze_motion([quiet,noise,quiet],[0,1,2],{"loop":False})
    row=report["temporal"]["frames"][0]
    assert row["eligibleSmallChanges"]>256 and row["examinedSmallChanges"]==256 and row["truncated"]
    assert len(row["examples"])==12
    return {"malformedRejected":rejected,"noisyReportTruncated":row["truncated"],"noisyComponentsExamined":row["examinedSmallChanges"]}


def board(frames, changed, positions, output):
    # Before/after native images side-by-side, with an independent QA coordinate
    # guide on the annotated 4× view. Pixels in native view are unchanged.
    clean=np.concatenate(frames,axis=1); corrupt=np.concatenate(changed,axis=1)
    def composite(row):
        bg=np.full(row.shape,(62,71,78,255),dtype=np.uint8)
        alpha=row[:,:,3:4].astype(np.float32)/255
        bg[:,:,:3]=np.rint(row[:,:,:3]*alpha+bg[:,:,:3]*(1-alpha)).astype(np.uint8)
        return bg
    rows=np.concatenate([composite(clean),composite(corrupt)],axis=0)
    cv2.imwrite(str(output/"native-before-after-1x.png"),cv2.cvtColor(rows,cv2.COLOR_RGBA2BGRA))
    up=cv2.resize(cv2.cvtColor(rows,cv2.COLOR_RGBA2BGRA),None,fx=4,fy=4,interpolation=cv2.INTER_NEAREST)
    # Markings lie on the 4x evidence image only; not an asset export.
    for frame,x,y in positions:
        u,v=(frame*32+x)*4,(32+y)*4
        cv2.rectangle(up,(u-1,v-1),(u+4,v+4),(0,245,255,255),1)
    cv2.imwrite(str(output/"native-before-after-4x.png"),up)


def main():
    ap=argparse.ArgumentParser();ap.add_argument("--evidence",type=pathlib.Path);args=ap.parse_args()
    req=json.load(sys.stdin)
    f=unpack(req["herbalist"]);h0=digest(f)
    clean=analyze_motion(f,list(range(1,9)),{"binaryAlpha":True})
    assert clean["temporal"]["candidateCount"]==0 and not clean["boundary"]["outlierCandidate"]
    # Deliberately corrupt a detached speck, a stable interior pinhole, and
    # a partial-alpha change in the original 8-frame sequence. Known coordinates
    # were reviewed against the actual native frame, not trained data.
    changed=[x.copy() for x in f]
    changed[3][6,2]=[200,80,50,255]
    changed[3][5,16,3]=0
    changed[7][5,16,3]=128
    corrupt=analyze_motion(changed,list(range(1,9)),{"binaryAlpha":True})
    actual={(x["index"],x["kind"],tuple(x["coordinates"][0])) for x in examples(corrupt)}
    expected={(4,"transient-addition",(2,6)),(4,"transient-removal",(16,5)),(8,"transient-partial-alpha",(16,5))}
    assert actual==expected and corrupt["temporal"]["candidateCount"]==3
    assert digest(f)==h0
    # Previously stored original Orchard frames, not newly synthesized showcase.
    orchard={k:unpack(v) for k,v in req["orchard"].items()}
    all_hashes={k:digest(v) for k,v in orchard.items()}
    views={}
    for direction,frames in orchard.items():
        idle=analyze_motion(frames[:4],list(range(4)),{"binaryAlpha":True})
        walk=analyze_motion(frames[4:],list(range(4,12)),{"binaryAlpha":True})
        assert walk["temporal"]["candidateCount"]==0 and not walk["boundary"]["outlierCandidate"]
        views[direction]={"idleCandidates":examples(idle),"walkCandidates":walk["temporal"]["candidateCount"],
                          "walkSeam":walk["boundary"]}
    # Actual back-view clip plus deliberately translated final frame. A severe
    # seam transition is now an outlier relative to the original clip.
    up=orchard["up"][4:]
    up_bad=[x.copy() for x in up]
    up_bad[-1]=shifted(up_bad[-1],3)
    seam=analyze_motion(up_bad,list(range(4,12)))["boundary"]
    assert seam["outlierCandidate"]
    # Historical genuine Phaser frame onsets (prior proof, not a new run).
    # Explicit nominated sole pixels correspond to the original rendered boot.
    # No inferred world location; source anchors are the actual engine metadata.
    proof_dir=ROOT/"sample/character-final-visual-pro/evidence/engine"
    proof=json.loads((proof_dir/"sole-contact-proof.json").read_text())
    phaser=json.loads((proof_dir/"phaser-proof.json").read_text())
    scene=json.loads((proof_dir/"scene-proof.json").read_text())
    r=next(x for x in proof["results"] if x["direction"]=="right" and x["start"]==0)
    timeline=next(x["samples"] for x in phaser["measurements"] if x["facing"]=="right")
    samples=[]
    for i,t in enumerate(r["runtimeWindows"][0]["frameOnsets"]):
        rec=next(x for x in timeline if x["t"]==t)
        assert rec["frame"]==i and rec["clip"]=="walk"
        sole=r["visibleSolePixels"][i]
        assert int(sole["x"])==sole["x"]
        samples.append({"index":4+i,"sole":[int(sole["x"]),sole["y"]],
                        "world":[rec["x"],rec["y"]],"anchor":scene["sceneAnchor"]})
    track={"name":"Near boot","tolerance":0.5,"colors":[[52,42,50]],"samples":samples}
    walk=orchard["right"][4:]
    pivots=[[16,16] for _ in walk]
    options={"contactTracks":[track],"pivots":pivots}
    contact=analyze_motion(walk,list(range(4,12)),options)
    assert contact["contacts"][0]["status"]=="measured" and contact["contacts"][0]["maxWorldDrift"]==0.4
    assert contact["contacts"][0]["exceedsTolerance"] is False
    assert contact["pivot"]["changedCount"]==0
    # Corrupt a physical raster frame by shifting it 2px; nominate the moved
    # visible sole, keep the actual historical world onset/anchor unchanged.
    walk_bad=[x.copy() for x in walk];walk_bad[1]=shifted(walk_bad[1],2)
    samples_bad=json.loads(json.dumps(samples));samples_bad[1]["sole"][0]+=2
    pivots_bad=[p.copy() for p in pivots];pivots_bad[1][0]+=1
    bad=analyze_motion(walk_bad,list(range(4,12)),{"contactTracks":[dict(track,samples=samples_bad)],"pivots":pivots_bad})
    assert bad["contacts"][0]["maxWorldDrift"]==2.4 and bad["contacts"][0]["exceedsTolerance"]
    assert bad["pivot"]["changedCount"]==1
    # Occluded/corrupt source sample must not be silently counted as no slip.
    obscured=[x.copy() for x in walk]
    x,y=samples[1]["sole"];obscured[1][y,x,3]=0
    unknown=analyze_motion(obscured,list(range(4,12)),options)["contacts"][0]
    assert unknown["status"]=="partial" and unknown["unknown"]==1
    assert unknown["samples"][1]["reason"]=="sole-not-opaque"
    assert {k:digest(v) for k,v in orchard.items()}==all_hashes
    report={"source":"Native SpriteForge authored herbalist and Orchard V5; controlled corruptions only",
            "herbalistSourceHashes":h0,"orchardSourceHashes":all_hashes,
            "clean":{"candidates":clean["temporal"]["candidateCount"],"seam":clean["boundary"]},
            "corrupt":{"candidates":examples(corrupt),"partialAlpha":corrupt["frames"][-1]["partialAlpha"]},
            "orchard":views,"damagedBackWalkSeam":seam,
            "recordedContact":{"clean":contact["contacts"][0],"corrupted":bad["contacts"][0],"occluded":unknown,
                               "pivotClean":contact["pivot"],"pivotCorrupted":bad["pivot"]},
            "pureTests":pure_tests(),"sourceUnchanged":True,
            "limitations":"Candidates only; three real Orchard idle frames contain one micro-motion candidate each. No semantic inference or certainty of foot identity. Historical Phaser sample replay, not live engine retest. No automatic repair."}
    if args.evidence:
        args.evidence.mkdir(parents=True,exist_ok=True)
        (args.evidence/"motion-proof.json").write_text(json.dumps(report,indent=2,allow_nan=False)+"\n",encoding="utf8")
        board(f,changed,[(3,2,6),(3,16,5),(7,16,5)],args.evidence)
    print(json.dumps(report,separators=(",",":"),allow_nan=False))


if __name__=="__main__":
    main()
