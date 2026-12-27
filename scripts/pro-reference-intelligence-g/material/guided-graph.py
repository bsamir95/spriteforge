"""Research-only selective segmentation with simulated explicit user marks.
No global model fitting, no weights, no semantic inference without marks.
Calibrate on validation before decoding test. Separate invocation freezes policy.
"""
from pathlib import Path
import argparse,hashlib,json,itertools
import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import dijkstra
ROOT=Path('sample/pro-reference-intelligence-g/material')
MANIFEST=ROOT/'frozen-inputs.json'
COLORS=np.array([[184,122,66],[125,145,166],[75,184,89],[208,105,152],[97,178,216],[232,164,88],[91,94,105]],dtype=np.uint8)
LABELS=['wood','stone','vegetation','cloth','metal','ceramic','out-of-scope']
# Fixed search choices. These are distance/margin thresholds, NOT probabilities.
RADII=[0.00001,3,6,9,12,18]
MARGINS=[0.00001,1,3]
GEO_LIMITS=[10,25,50,100]
POLICY={'markBudget':'two simulated labeled positive marks/class and two explicit unsupported negative marks if present; exclude all marks from metrics',
        'colorRadius':RADII,'margin':MARGINS,'geodesicLimit':GEO_LIMITS,
        'edgeCost':'4-neighbour opaque graph; 1 + OKLab deltaE / 4; competing marks use same symmetric nonzero cost',
        'acceptance':'color nearest positive (distance and margin); graph variant additionally requires same nearest geodesic positive and max geodesic distance',
        'safetyGate':{'knownAcceptedPrecisionMin':.90,'knownUnsupportedFalseAcceptMax':.10,'mixedUnsupportedFalseAcceptMax':.10,'unassessedAcceptedFractionMax':.15},
        'coverageTarget':.40,'selection':'largest validation material coverage among safety-pass thresholds per method; tie-break fewer unassessed/unsupported accepts then smaller thresholds; if none, abstain all',
        'testPolicy':'frozen thresholds, no tuning; report each author and class including absent classes. Incomplete hints drop largest material on mixed inputs only. Report unsafe color-only control at graph-selected color thresholds, diagnostic only.'}
def sha(p):return hashlib.sha256(Path(p).read_bytes()).hexdigest()
def ratio(a,b):return None if b==0 else float(a/b)
def load(e):
    assert sha(e['image'])==e['pngSha256'] and sha(e['reviewMask'])==e['maskSha256']
    im=np.asarray(Image.open(e['image']).convert('RGBA'));mask=np.asarray(Image.open(e['reviewMask']).convert('RGBA'));assert im.shape==mask.shape
    labels=np.full(im.shape[:2],255,dtype=np.uint8)
    for i,c in enumerate(COLORS):labels[(mask[:,:,3]==255)&np.all(mask[:,:,:3]==c,axis=2)]=i
    assert np.all((labels==255)|(im[:,:,3]==255))
    assert [int(np.sum(labels==i)) for i in range(7)]==[e['counts'][k] for k in LABELS]
    return im,labels
def oklab(rgb):
    s=rgb.astype(np.float64)/255
    linear=np.where(s<=.04045,s/12.92,((s+.055)/1.055)**2.4)
    lms=linear@np.array([[.4122214708,.5363325363,.0514459929],[.2119034982,.6806995451,.1073969566],[.0883024619,.2817188376,.6299787005]]).T
    return np.cbrt(lms)@np.array([[.2104542553,.793617785,-.0040720468],[1.9779984951,-2.428592205,.4505937099],[.0259040371,.7827717662,-.808675766]]).T*100.
def marks(labels,lab,drop=None):
    # SIMULATED user clicks: class interior near a boundary-distance maximum;
    # second mark prefers a different shade, then larger interior distance.
    # Never provide all class colors or pass the truth mask to the predictor.
    out={}
    for c in range(7):
        if c==drop:continue
        region=labels==c
        ids=np.flatnonzero(region.reshape(-1))
        if not len(ids):continue
        dist=distance_transform_edt(np.pad(region,1))[1:-1,1:-1].reshape(-1)
        first=int(ids[np.argmax(dist[ids])])
        v=np.linalg.norm(lab[ids]-lab[first],axis=1)
        score=v+dist[ids]*.05
        score[ids==first]=-1
        out[c]=[first]+([int(ids[np.argmax(score)])] if len(ids)>1 else [])
    return out
def prepare(im,clicks):
    # Predictor sees only native RGBA and explicit clicked positions/labels.
    h,w=im.shape[:2];n=h*w
    valid=(im[:,:,3]==255).reshape(-1)
    lab=oklab(im[:,:,:3].reshape(-1,3))
    cd=np.full((7,n),np.inf);gd=np.full((7,n),np.inf)
    if not clicks:return cd,gd
    ii=np.arange(n).reshape(h,w)
    a=np.concatenate([ii[:,:-1].ravel(),ii[:-1,:].ravel()])
    b=np.concatenate([ii[:,1:].ravel(),ii[1:,:].ravel()])
    edge=valid[a]&valid[b];a,b=a[edge],b[edge]
    cost=1.+np.linalg.norm(lab[a]-lab[b],axis=1)/4.
    graph=coo_matrix((np.r_[cost,cost],(np.r_[a,b],np.r_[b,a])),shape=(n,n)).tocsr()
    for c,ids in clicks.items():
        assert all(valid[i] for i in ids)
        cd[c]=np.min(np.linalg.norm(lab[:,None,:]-lab[ids][None,:,:],axis=2),axis=1)
        gd[c]=dijkstra(graph,directed=False,indices=ids,min_only=True)
    cd[:,~valid]=np.inf
    return cd,gd
def state(im,labels,drop=None):
    lab=oklab(im[:,:,:3].reshape(-1,3));click=marks(labels,lab,drop);cd,gd=prepare(im,click)
    order=np.argsort(cd,axis=0);best=order[0];dist=np.take_along_axis(cd,order[:2],axis=0)
    margin=np.full(best.shape,-np.inf);finite=np.isfinite(dist[0]);margin[finite]=dist[1,finite]-dist[0,finite]
    gbest=np.argmin(gd,axis=0);gdist=np.min(gd,axis=0)
    return {'im':im,'labels':labels.reshape(-1),'marks':click,'best':best,'dist':dist[0],'margin':margin,'gbest':gbest,'gdist':gdist,'shape':labels.shape}
def predict(s,method,params):
    pred=np.full(s['best'].shape,255,dtype=np.uint8)
    if params is None:return pred
    radius,margin,limit=params
    accepted=(s['best']<6)&(s['dist']<=radius)&(s['margin']>=margin)
    if method=='graph-consensus':accepted&=(s['gbest']==s['best'])&(s['gdist']<=limit)
    pred[accepted]=s['best'][accepted]
    # Simulated user marks are not model predictions and are excluded.
    for ids in s['marks'].values():pred[ids]=255
    return pred
def metrics(s,pred):
    truth=s['labels'];valid=s['im'][:,:,3].reshape(-1)==255
    evaluate=valid.copy()
    for ids in s['marks'].values():evaluate[ids]=False
    positive=evaluate&(truth<6);negative=evaluate&(truth==6);unknown=evaluate&(truth==255);accept=evaluate&(pred<6)
    good=int(np.sum(positive&accept&(pred==truth)));bad=int(np.sum(positive&accept&(pred!=truth)));false=int(np.sum(negative&accept));u=int(np.sum(unknown&accept))
    return {'material':int(positive.sum()),'unsupported':int(negative.sum()),'unassessed':int(unknown.sum()),'correct':good,'incorrectMaterial':bad,'falseUnsupported':false,'acceptedUnassessed':u,
            'marks':sum(len(ids) for ids in s['marks'].values()),'classes':[{ 'class':LABELS[c], 'material':int(np.sum(positive&(truth==c))), 'correct':int(np.sum(positive&(truth==c)&(pred==c))), 'incorrect':int(np.sum(positive&(truth==c)&accept&(pred!=c)))} for c in range(6)]}
def aggregate(rows):
    keys=['material','unsupported','unassessed','correct','incorrectMaterial','falseUnsupported','acceptedUnassessed','marks'];a={k:sum(r[k] for r in rows) for k in keys}
    cp=a['correct']+a['incorrectMaterial']+a['falseUnsupported']
    a.update(precision=ratio(a['correct'],cp),coverage=ratio(a['correct']+a['incorrectMaterial'],a['material']),correctCoverage=ratio(a['correct'],a['material']),
             knownUnsupportedFalseAccept=ratio(a['falseUnsupported'],a['unsupported']),unassessedAcceptedFraction=ratio(a['acceptedUnassessed'],a['unassessed']),
             conservativeAcceptedPrecisionFloor=ratio(a['correct'],cp+a['acceptedUnassessed']))
    mixed=[r for r in rows if r['material']>0 and r['unsupported']>0]
    a['mixedUnsupportedFalseAccept']=ratio(sum(r['falseUnsupported'] for r in mixed),sum(r['unsupported'] for r in mixed))
    a['classes']=[{'class':LABELS[c],'n':sum(r['classes'][c]['material'] for r in rows),'recall':ratio(sum(r['classes'][c]['correct'] for r in rows),sum(r['classes'][c]['material'] for r in rows))} for c in range(6)]
    return a
def safe(a):
    return a['precision'] is not None and a['precision']>=.90 and all(a[k] is not None and a[k]<=v for k,v in [('knownUnsupportedFalseAccept',.10),('mixedUnsupportedFalseAccept',.10),('unassessedAcceptedFraction',.15)])
def choose(states,method):
    grid=[(r,m,None) for r,m in itertools.product(RADII,MARGINS)] if method=='color-only' else list(itertools.product(RADII,MARGINS,GEO_LIMITS))
    results=[]
    for p in grid:
        a=aggregate([metrics(s,predict(s,method,p)) for s in states])
        results.append({'params':p,'safety':safe(a),'metrics':a})
    passed=[x for x in results if x['safety']]
    picked=max(passed,key=lambda x:(x['metrics']['coverage'] or 0,-x['metrics']['acceptedUnassessed'],-x['metrics']['falseUnsupported'],-x['params'][0],-x['params'][1],-(x['params'][2] or 0))) if passed else None
    return {'selected':picked,'candidates':results}
def draw_board(rows,states,preds,path):
    widths=[];heights=[];tiles=[]
    for e,s,pred in zip(rows,states,preds):
        im=s['im'];h,w=s['shape'];zoom=4 if w<=32 else 1
        t=s['labels'].reshape(h,w);truth=np.zeros_like(im);selected=np.zeros_like(im)
        for i,c in enumerate(COLORS):
            truth[t==i]=[*c,255]
            if i<6:selected[pred.reshape(h,w)==i]=[*c,255]
        # Marks are explicit user inputs, not predictions; white marker with black outline.
        hints=Image.fromarray(im.copy());from PIL import ImageDraw
        d=ImageDraw.Draw(hints)
        for c,ids in s['marks'].items():
            for idx in ids:y,x=divmod(idx,w);d.point((x,y),fill=tuple(COLORS[c])+ (255,))
        objs=[hints,Image.fromarray(truth),Image.fromarray(selected)]
        objs=[a.resize((w*zoom,h*zoom),Image.Resampling.NEAREST) for a in objs]
        ww=w*zoom;hh=h*zoom
        tile=Image.new('RGB',(ww*3+24,hh+22),(28,35,32));d=ImageDraw.Draw(tile);d.text((2,2),e['id']+' — source / reviewed / suggested',fill='white')
        for i,a in enumerate(objs):tile.paste(a,(i*(ww+6),20),a)
        widths.append(tile.width);heights.append(tile.height);tiles.append(tile)
    board=Image.new('RGB',(max(widths),sum(heights)+4*len(tiles)),(28,35,32));y=0
    for t in tiles:board.paste(t,(0,y));y+=t.height+4
    board.save(path,optimize=True)
def main():
    parser=argparse.ArgumentParser();parser.add_argument('action',choices=['calibrate','test']);parser.add_argument('--out',type=Path,default=ROOT/'results');args=parser.parse_args()
    args.out.mkdir(parents=True,exist_ok=True)
    manifest=json.loads(MANIFEST.read_text());selection=args.out/'selection-before-test.json'
    split='validation' if args.action=='calibrate' else 'test'
    rows=[e for e in manifest['examples'] if e['split']==split]
    methods=['color-only','graph-consensus']
    if args.action=='test':
        selected=json.loads(selection.read_text())
        assert selected['manifestSha256']==sha(MANIFEST) and selected['programSha256']==sha(__file__) and selected['policy']==POLICY
    # Test branch opens source/mask ONLY after immutable selection read.
    states=[state(*load(e)) for e in rows]
    if args.action=='calibrate':
        report={m:choose(states,m) for m in methods}
        picked={m:report[m]['selected'] for m in methods}
        selection.write_text(json.dumps({'manifestSha256':sha(MANIFEST),'programSha256':sha(__file__),'testDecoded':0,'policy':POLICY,'selected':picked},indent=2)+'\n')
        (args.out/'validation-grid.json').write_text(json.dumps(report,indent=2)+'\n')
        print(json.dumps(picked,indent=2));return
    results={}
    methods.append('color-control-at-same-threshold')
    for m in methods:
        chosen=selected['selected']['graph-consensus' if m=='color-control-at-same-threshold' else m];params=chosen['params'] if chosen else None
        preds=[predict(s,m,params) for s in states]
        measures=[metrics(s,p) for s,p in zip(states,preds)]
        authors={d:aggregate([r for e,r in zip(rows,measures) if e['authorDomain']==d]) for d in sorted(set(e['authorDomain'] for e in rows))}
        mixed=[(e,s) for e,s in zip(rows,states) if np.unique(s['labels'][s['labels']<6]).size>1]
        incomplete=[]
        for e,s in mixed:
            largest=int(np.argmax(np.bincount(s['labels'][s['labels']<6],minlength=6)))
            partial=state(s['im'],s['labels'].reshape(s['shape']),largest)
            p=predict(partial,m,params);v=metrics(partial,p)
            v.update(id=e['id'],omittedClass=LABELS[largest],omittedPixels=int(np.sum(partial['labels']==largest)),omittedFalseAccepted=int(np.sum((partial['labels']==largest)&(p<6))))
            incomplete.append(v)
        per=[{**measures[i],'id':e['id'],'authorDomain':e['authorDomain'],'family':e['family'],'marksByClass':{LABELS[c]:[[idx%s['shape'][1],idx//s['shape'][1]] for idx in ids] for c,ids in s['marks'].items()}} for i,(e,s) in enumerate(zip(rows,states))]
        results[m]={'params':params,'aggregate':aggregate(measures),'perAuthor':authors,'perImage':per,'incompleteHints':incomplete}
        draw_board(rows,states,preds,args.out/(m+'-test-board.png'))
    (args.out/'test-results.json').write_text(json.dumps({'manifestSha256':sha(MANIFEST),'selectionSha256':sha(selection),'programSha256':sha(__file__),'testImages':len(rows),'results':results},indent=2)+'\n')
    for m in methods:print(m,json.dumps(results[m]['aggregate']))
if __name__=='__main__':main()
