"""Experimental V3 candidate masks, always review-only. No project/asset writes."""
import argparse
import hashlib
import json
from pathlib import Path
import struct
import sys
import cv2
import numpy as np
sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "plugins/python-analysis/material-model"))
from features import features, probabilities

CLASSES=["wood","stone","vegetation","cloth","metal","ceramic"]
OUTPUTS=CLASSES+["out-of-scope"]
COLORS=np.array([[184,122,66,255],[125,145,166,255],[75,184,89,255],[208,105,152,255],[97,178,216,255],[232,164,88,255]],np.uint8)
def require(ok,msg):
    if not ok:raise ValueError(msg)
def sha(raw):return hashlib.sha256(raw).hexdigest()

def read_model(path):
    require(path.stat().st_size<=250000,"Oversized numeric model")
    raw=path.read_bytes();model=json.loads(raw)
    require(model["version"]==2 and model["featureVersion"]==1 and model["classes"]==CLASSES and model["outputs"]==OUTPUTS,
        "Unsupported V3 schema")
    require(model["status"] in ("research-only","review-candidate"),"Invalid model status")
    require(.5<=model["threshold"]<=1 and 0<=model["margin"]<=1,"Invalid selection threshold")
    expected=features(np.zeros((1,1,4),np.uint8)).shape[-1]
    dims=[expected,64,32,7]
    mean=np.asarray(model["mean"],np.float32);scale=np.asarray(model["scale"],np.float32)
    require(mean.shape==scale.shape==(expected,) and np.isfinite(mean).all() and np.isfinite(scale).all() and np.all(scale>=.025-1e-6),
        "Invalid feature normalization")
    require(len(model["layers"])==3,"Invalid layer count")
    for i,layer in enumerate(model["layers"]):
        w,b=np.asarray(layer["weights"],np.float32),np.asarray(layer["bias"],np.float32)
        require(w.shape==(dims[i],dims[i+1]) and b.shape==(dims[i+1],) and np.isfinite(w).all() and np.isfinite(b).all() and np.max(np.abs(w))<100 and np.max(np.abs(b))<100 and layer["activation"]==("linear" if i==2 else "relu"),
            "Invalid layer")
    return model,sha(raw)

def read_image(path):
    require(path.stat().st_size<=6*1024*1024,"PNG exceeds input budget")
    raw=path.read_bytes()
    require(len(raw)>=24 and raw[:8]==b"\x89PNG\r\n\x1a\n" and raw[12:16]==b"IHDR","Native PNG only")
    w,h=struct.unpack(">II",raw[16:24])
    require(1<=w<=512 and 1<=h<=512,"Maximum native 512 pixels per axis")
    im=cv2.imdecode(np.frombuffer(raw,np.uint8),cv2.IMREAD_UNCHANGED)
    require(im is not None and im.dtype==np.uint8 and im.shape[:2]==(h,w),"Unsupported native PNG")
    if im.ndim==2:rgba=cv2.cvtColor(im,cv2.COLOR_GRAY2RGBA)
    elif im.shape[2]==3:rgba=cv2.cvtColor(im,cv2.COLOR_BGR2RGBA)
    elif im.shape[2]==4:rgba=cv2.cvtColor(im,cv2.COLOR_BGRA2RGBA)
    else:raise ValueError("Unsupported image channels")
    return rgba,sha(raw)

def encode(rgba):
    ok,data=cv2.imencode(".png",cv2.cvtColor(rgba,cv2.COLOR_RGBA2BGRA))
    require(ok,"Cannot encode candidate mask");return data.tobytes()

def main():
    p=argparse.ArgumentParser()
    p.add_argument("weights",type=Path);p.add_argument("image",type=Path);p.add_argument("out",type=Path)
    args=p.parse_args();model,model_sha=read_model(args.weights)
    im,png_sha=read_image(args.image);h,w=im.shape[:2];x=features(im)
    prob=probabilities(x.reshape(-1,x.shape[-1]),model)
    order=np.sort(prob,axis=1);pred=prob.argmax(1).reshape(h,w)
    conf=order[:,-1].reshape(h,w);margin=(order[:,-1]-order[:,-2]).reshape(h,w)
    accepted=(im[...,3]==255)&(pred<6)&(conf>=model["threshold"])&(margin>=model["margin"])
    overlay=np.zeros_like(im);overlay[accepted]=COLORS[pred[accepted]]
    residual=im.copy();residual[accepted]=0
    # Candidate masks can be inspected and manually corrected in existing
    # Reference Studio. No fingerprints supplied as approval: review required.
    args.out.mkdir(parents=True,exist_ok=False)
    masks=[];recomposed=residual.copy()
    for i,c in enumerate(CLASSES):
        take=accepted&(pred==i)
        if not take.any():continue
        mask=np.zeros_like(im);mask[take]=[255,255,255,255]
        layer=np.zeros_like(im);layer[take]=im[take]
        recomposed[take]=layer[take]
        raw=encode(mask);name=f"{c}-candidate-mask.png";(args.out/name).write_bytes(raw)
        masks.append({"material":c,"pixels":int(take.sum()),"maskFile":name,"maskPngSha256":sha(raw)})
    require(np.array_equal(recomposed,im),"Unexpected pixel reconstruction mismatch")
    (args.out/"research-overlay.png").write_bytes(encode(overlay))
    (args.out/"residual.png").write_bytes(encode(residual))
    require(sha(args.image.read_bytes())==png_sha,"Source changed during inference")
    report={"status":"research-only-review-required","sourcePngSha256":png_sha,"sourceRgbaSha256":sha(im.tobytes()),
        "modelSha256":model_sha,"modelStatus":model["status"],"width":w,"height":h,"threshold":model["threshold"],"margin":model["margin"],
        "opaquePixels":int(np.count_nonzero(im[...,3]==255)),"partialAlphaPixels":int(np.count_nonzero((im[...,3]>0)&(im[...,3]<255))),
        "acceptedPixels":int(accepted.sum()),"masks":masks,"sourceRecomposesExactly":True,
        "warning":"Not approved semantic material segmentation. Masks may be wrong. User must review/correct them before using existing reference_component.multi_preview and separately approving apply."}
    (args.out/"report.json").write_text(json.dumps(report,indent=2)+"\n")
    print(json.dumps(report,indent=2))

if __name__=="__main__":main()
