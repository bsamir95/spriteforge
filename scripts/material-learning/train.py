"""Reproducible small supervised material classifier; no pretrained model/download."""
import argparse
import base64
import hashlib
import json
import os
from pathlib import Path
import sys
os.environ.setdefault('OPENBLAS_NUM_THREADS','1')
os.environ.setdefault('OMP_NUM_THREADS','1')
import numpy as np
import cv2
sys.path.insert(0,str(Path(__file__).resolve().parents[2]/'plugins/python-analysis/material-model'))
from features import features, probabilities

CLASSES=['wood','stone','vegetation','other']
SEED=7183


def sha(x): return hashlib.sha256(x).hexdigest()


def load(root):
    dataset=json.loads((root/'dataset.json').read_text());assert dataset['classes']==CLASSES
    rows=[];groups={};hashes=set()
    for item in dataset['examples']:
        assert groups.setdefault(item['group'],item['split'])==item['split']
        raw=json.loads((root/item['file']).read_text());h,w=raw['height'],raw['width']
        rgba_bytes=base64.b64decode(raw['rgba'],validate=True);labels_bytes=base64.b64decode(raw['labels'],validate=True)
        assert sha(rgba_bytes)==item['rgbaSha256'] and sha(labels_bytes)==item['labelSha256'] and item['rgbaSha256'] not in hashes
        hashes.add(item['rgbaSha256']);rgba=np.frombuffer(rgba_bytes,dtype=np.uint8).reshape(h,w,4);labels=np.frombuffer(labels_bytes,dtype=np.uint8).reshape(h,w)
        keep=labels<4;assert np.all(rgba[...,3][keep]==255)
        f=features(rgba);rows.append((item,rgba,labels,f,keep))
    return dataset,rows


def stack(rows,split):
    selected=[r for r in rows if r[0]['split']==split]
    return np.concatenate([r[3][r[4]] for r in selected]),np.concatenate([r[2][r[4]] for r in selected]).astype(np.int64)


def scores(y,p,confidence=None,threshold=0):
    keep=np.ones(len(y),dtype=bool) if confidence is None else confidence>=threshold
    cm=np.zeros((4,5),dtype=np.int64)
    np.add.at(cm,(y,np.where(keep,p,4)),1)
    tp=np.diag(cm[:,:4]);actual=cm.sum(axis=1);predicted=cm[:,:4].sum(axis=0)
    precision=tp/np.maximum(predicted,1);recall=tp/np.maximum(actual,1);f1=2*precision*recall/np.maximum(precision+recall,1e-9)
    return {'pixels':int(len(y)),'coverage':float(keep.mean()),'accuracy':float(tp.sum()/len(y)),
            'acceptedAccuracy':float(tp.sum()/max(int(keep.sum()),1)),'macroF1':float(f1.mean()),'confusion':cm.tolist(),
            'perClass':{c:{'precision':float(precision[i]),'recall':float(recall[i]),'f1':float(f1[i]),'support':int(actual[i])} for i,c in enumerate(CLASSES)}}


def nearest_palette(xtrain,ytrain,x):
    # Strong color-only baseline, exact nearest in RGB (no access to held-out data).
    palette=np.rint(xtrain[:,:3]*255).astype(np.int16);unique,inv=np.unique(palette,axis=0,return_inverse=True)
    counts=np.zeros((len(unique),4),dtype=np.int64);np.add.at(counts,(inv,ytrain),1);labels=counts.argmax(axis=1)
    parts=[]
    for i in range(0,len(x),512):
        rgb=x[i:i+512,:3]*255;d=((rgb[:,None,:]-unique[None,:,:])**2).sum(axis=2);parts.append(labels[d.argmin(axis=1)])
    return np.concatenate(parts)


def train(x,y,vx,vy):
    rng=np.random.default_rng(SEED);mean=x.mean(axis=0);scale=np.maximum(x.std(axis=0),.025);x=(x-mean)/scale;v=(vx-mean)/scale
    dims=[x.shape[1],48,24,4];W=[(rng.normal(size=(a,b))*np.sqrt(2/a)).astype(np.float32) for a,b in zip(dims,dims[1:])];B=[np.zeros(b,dtype=np.float32) for b in dims[1:]]
    params=[z for pair in zip(W,B) for z in pair];mom=[np.zeros_like(z) for z in params];var=[np.zeros_like(z) for z in params];step=0
    by=[np.flatnonzero(y==i) for i in range(4)];history=[];best=-1;best_model=None
    def forward(batch):
        acts=[batch]
        for i,(w,b) in enumerate(zip(W,B)):
            z=acts[-1]@w+b;acts.append(np.maximum(z,0) if i<2 else z)
        logits=acts[-1];p=np.exp(logits-logits.max(axis=1,keepdims=True));p/=p.sum(axis=1,keepdims=True)
        return acts,p
    for epoch in range(1,81):
        # Balanced batches by material; fixed repeatable seed and no holdout feedback.
        loss=0
        for _ in range(24):
            idx=np.concatenate([rng.choice(k,128,replace=True) for k in by]);rng.shuffle(idx);a,p=forward(x[idx]);target=y[idx];loss-=float(np.log(np.maximum(p[np.arange(len(idx)),target],1e-9)).mean());delta=p.copy();delta[np.arange(len(idx)),target]-=1;delta/=len(idx);grads=[]
            for j in range(2,-1,-1):
                grads[0:0]=[a[j].T@delta+1e-4*W[j],delta.sum(axis=0)]
                if j:delta=(delta@W[j].T)*(a[j]>0)
            step+=1
            for k,(param,g) in enumerate(zip(params,grads)):
                mom[k]=.9*mom[k]+.1*g;var[k]=.999*var[k]+.001*g*g;param-=.002*(mom[k]/(1-.9**step))/(np.sqrt(var[k]/(1-.999**step))+1e-8)
        _,vp=forward(v);metric=scores(vy,vp.argmax(axis=1))['macroF1'];history.append({'epoch':epoch,'trainLoss':round(loss/24,6),'validationMacroF1':round(metric,6)})
        if metric>best:
            best=metric;best_model={'version':1,'featureVersion':1,'classes':CLASSES,'seed':SEED,'epoch':epoch,'mean':mean.tolist(),'scale':scale.tolist(),'layers':[{'activation':'relu' if i<2 else 'linear','weights':w.tolist(),'bias':b.tolist()} for i,(w,b) in enumerate(zip(W,B))]}
    return best_model,history


def overlay(rgba,labels):
    pal=np.array([[184,122,66],[125,145,166],[75,184,89],[180,91,189]],dtype=np.uint8)
    img=np.full((*labels.shape,3),[27,29,34],dtype=np.uint8);m=labels<4;img[m]=pal[labels[m]];return img


def board(rows,model,threshold,path):
    chosen=[r for r in rows if r[0]['split']=='test'];tiles=[]
    col=max(170,max(r[1].shape[1]*3 for r in chosen)+14);width=col*3+12
    head=np.full((62,width,3),[27,29,34],dtype=np.uint8)
    cv2.putText(head,'Sinaga saxlanmis obyekt aileleri | Model: research-only' if model.get('status')=='research-only' else 'Sinaga saxlanmis obyekt aileleri | Review candidate',(8,19),cv2.FONT_HERSHEY_SIMPLEX,.46,(240,240,240),1,cv2.LINE_AA)
    legend=np.array([[184,122,66],[125,145,166],[75,184,89],[180,91,189]],dtype=np.uint8)
    for i,label in enumerate(['Taxta','Das','Bitki','Diger']):
        x=8+i*94;head[31:44,x:x+13]=legend[i];cv2.putText(head,label,(x+18,43),cv2.FONT_HERSHEY_SIMPLEX,.38,(240,240,240),1,cv2.LINE_AA)
    cv2.putText(head,'Tund: etiketsiz ve ya modelin imtinasi',(8,57),cv2.FONT_HERSHEY_SIMPLEX,.33,(200,200,200),1,cv2.LINE_AA)
    tiles.append(head)
    for item,rgba,labels,f,keep in chosen:
        probs=probabilities(f.reshape(-1,f.shape[-1]),model).reshape(*labels.shape,4);pred=probs.argmax(axis=-1).astype(np.uint8);pred[(probs.max(axis=-1)<threshold)|(rgba[...,3]<255)]=255
        bg=np.full(rgba.shape[:2]+(3,),[28,30,35],dtype=np.uint8);a=rgba[...,3:]/255.;orig=(rgba[...,:3]*a+bg*(1-a)).astype(np.uint8)
        # Compare only the independently annotated pixels; unknown stays unknown.
        pred[~keep]=255
        gt=overlay(rgba,labels);guess=overlay(rgba,pred)
        imgs=[cv2.resize(x,None,fx=3,fy=3,interpolation=cv2.INTER_NEAREST) for x in (orig,gt,guess)];height=imgs[0].shape[0]
        row=np.full((height+44,width,3),[27,29,34],dtype=np.uint8)
        cv2.putText(row,item['name'][:70],(8,18),cv2.FONT_HERSHEY_SIMPLEX,.46,(240,240,240),1,cv2.LINE_AA)
        for i,im in enumerate(imgs):
            x=8+i*col;row[36:36+height,x:x+im.shape[1]]=im
            cv2.putText(row,['Orijinal','Etiket','Model'][i],(x,32),cv2.FONT_HERSHEY_SIMPLEX,.4,(215,215,215),1,cv2.LINE_AA)
        tiles.append(row)
    full=np.vstack(tiles);cv2.imwrite(str(path),cv2.cvtColor(full,cv2.COLOR_RGB2BGR))


def main():
    parser=argparse.ArgumentParser();parser.add_argument('dataset',type=Path);parser.add_argument('out',type=Path);args=parser.parse_args();args.out.mkdir(parents=True,exist_ok=True)
    dataset,rows=load(args.dataset);x,y=stack(rows,'train');vx,vy=stack(rows,'validation');tx,ty=stack(rows,'test')
    model,history=train(x,y,vx,vy);vp=probabilities(vx,model);tp=probabilities(tx,model)
    # Use validation only to set threshold. Pick 80% accepted accuracy with >=40%
    # coverage, maximize coverage; otherwise use highest validation accepted accuracy.
    candidates=[(t,scores(vy,vp.argmax(1),vp.max(1),t)) for t in [.55,.6,.65,.7,.75,.8,.85,.9,.95]]
    viable=[(t,m) for t,m in candidates if m['acceptedAccuracy']>=.8 and m['coverage']>=.4]
    threshold,val=max(viable,key=lambda z:z[1]['coverage']) if viable else max(candidates,key=lambda z:(z[1]['acceptedAccuracy'] if z[1]['coverage']>=.1 else -1,z[1]['coverage']))
    test=scores(ty,tp.argmax(1),tp.max(1),threshold);unrestricted=scores(ty,tp.argmax(1));baseline=scores(ty,nearest_palette(x,y,tx));model['threshold']=threshold
    # Never approve a model from same-project pixel accuracy. Held-out family gates.
    approved=(test['acceptedAccuracy']>=.85 and test['coverage']>=.4 and unrestricted['macroF1']>=.70 and all(test['perClass'][c]['recall']>=.4 for c in CLASSES))
    model['status']='review-candidate' if approved else 'research-only'
    (args.out/'weights.json').write_text(json.dumps(model,separators=(',',':'))+'\n')
    report={'seed':SEED,'classes':CLASSES,'samples':{s:{'images':sum(r[0]['split']==s for r in rows),'families':len(set(r[0]['group'] for r in rows if r[0]['split']==s)),'pixels':int(sum(r[4].sum() for r in rows if r[0]['split']==s))} for s in ('train','validation','test')},'bestEpoch':model['epoch'],'validationThreshold':threshold,'validationAccepted':val,'testRaw':unrestricted,'testAccepted':test,'testNearestPalette':baseline,'status':model['status'],'history':history,'dataset':dataset,'weightsSha256':sha((args.out/'weights.json').read_bytes())}
    per=[]
    for item,rgba,labels,f,keep in rows:
        if item['split']!='test':continue
        p=probabilities(f[keep],model);per.append({'name':item['name'],'group':item['group'],'metrics':scores(labels[keep],p.argmax(1),p.max(1),threshold)})
    report['testByImage']=per;(args.out/'evaluation.json').write_text(json.dumps(report,indent=2,ensure_ascii=False)+'\n');board(rows,model,threshold,args.out/'holdout.png')
    print(json.dumps({k:report[k] for k in ['samples','bestEpoch','validationThreshold','testRaw','testAccepted','testNearestPalette','status']},indent=2))

if __name__=='__main__':main()
