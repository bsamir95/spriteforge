"""Explicit research-only inference on an authorized native PNG. No project writes."""
import argparse
import hashlib
import json
from pathlib import Path
import struct
import sys

import cv2
import numpy as np

sys.path.insert(0,str(Path(__file__).resolve().parents[2]/'plugins/python-analysis/material-model'))
from features import features, probabilities


def main():
    p=argparse.ArgumentParser();p.add_argument('weights',type=Path);p.add_argument('image',type=Path);p.add_argument('out',type=Path);args=p.parse_args()
    # Model is a closed numeric JSON format, not executable pickle.
    assert args.weights.stat().st_size<200_000,'Oversized model'
    model=json.loads(args.weights.read_text())
    assert model['version']==1 and model['featureVersion']==1 and model['classes']==['wood','stone','vegetation','other']
    assert model['status'] in ('research-only','review-candidate') and 0.5<=model['threshold']<=1
    mean=np.asarray(model['mean'],dtype=np.float32);scale=np.asarray(model['scale'],dtype=np.float32)
    dims=[29,48,24,4]  # update from feature shape below; bounded fixed architecture.
    expected=features(np.zeros((1,1,4),dtype=np.uint8)).shape[-1];dims[0]=expected
    assert mean.shape==scale.shape==(expected,) and np.all(np.isfinite(mean)) and np.all(np.isfinite(scale)) and np.all(scale>=.025-1e-6)
    assert len(model['layers'])==3
    for i,layer in enumerate(model['layers']):
        w,b=np.asarray(layer['weights'],dtype=np.float32),np.asarray(layer['bias'],dtype=np.float32)
        assert w.shape==(dims[i],dims[i+1]) and b.shape==(dims[i+1],) and np.all(np.isfinite(w)) and np.all(np.isfinite(b))
        assert np.max(np.abs(w))<100 and np.max(np.abs(b))<100 and layer['activation']==('linear' if i==2 else 'relu')
    assert args.image.stat().st_size<=6*1024*1024,'PNG exceeds input budget'
    raw=args.image.read_bytes();assert len(raw)>=24 and raw[:8]==b'\x89PNG\r\n\x1a\n' and raw[12:16]==b'IHDR','Only native PNG input'
    width,height=struct.unpack('>II',raw[16:24]);assert 1<=width<=512 and 1<=height<=512,'Native PNG maximum 512px'
    im=cv2.imdecode(np.frombuffer(raw,dtype=np.uint8),cv2.IMREAD_UNCHANGED)
    assert im is not None and im.dtype==np.uint8 and im.shape[:2]==(height,width),'Unsupported native PNG'
    if im.ndim==2: rgba=cv2.cvtColor(im,cv2.COLOR_GRAY2RGBA)
    elif im.shape[2]==3:rgba=cv2.cvtColor(im,cv2.COLOR_BGR2RGBA)
    elif im.shape[2]==4:rgba=cv2.cvtColor(im,cv2.COLOR_BGRA2RGBA)
    else:raise ValueError('Unsupported image channels')
    x=features(rgba);prob=probabilities(x.reshape(-1,x.shape[-1]),model).reshape(height,width,4);labels=prob.argmax(-1).astype(np.uint8)
    accepted=(rgba[...,3]==255)&(prob.max(-1)>=model['threshold']);labels[~accepted]=255
    colors=np.array([[184,122,66,255],[125,145,166,255],[75,184,89,255],[180,91,189,255]],dtype=np.uint8)
    overlay=np.zeros_like(rgba);overlay[accepted]=colors[labels[accepted]]
    args.out.mkdir(parents=True,exist_ok=False)
    encoded=cv2.imencode('.png',cv2.cvtColor(overlay,cv2.COLOR_RGBA2BGRA))[1]
    (args.out/'material-research.png').write_bytes(encoded.tobytes())
    report={'status':'research-only', 'modelSha256':hashlib.sha256(args.weights.read_bytes()).hexdigest(), 'sourcePngSha256':hashlib.sha256(raw).hexdigest(),'width':width,'height':height,'threshold':model['threshold'],'opaquePixels':int(np.count_nonzero(rgba[...,3]==255)),'acceptedPixels':int(np.count_nonzero(accepted)),'counts':{c:int(np.count_nonzero(labels==i)) for i,c in enumerate(model['classes'])},'warning':'Experimental predictions are not approved material segmentation.'}
    (args.out/'report.json').write_text(json.dumps(report,indent=2)+'\n');print(json.dumps(report,indent=2))

if __name__=='__main__':main()
