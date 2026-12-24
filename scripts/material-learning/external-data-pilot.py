"""Source-disjoint partial-label pilot; no runtime registration or model approval."""
import argparse, base64, hashlib, importlib.util, json, os
from pathlib import Path
os.environ["OPENBLAS_NUM_THREADS"]="1"; os.environ["OMP_NUM_THREADS"]="1"
import cv2, numpy as np
HERE=Path(__file__).resolve().parent
spec=importlib.util.spec_from_file_location("v3",HERE/"train-v3.py")
v3=importlib.util.module_from_spec(spec);spec.loader.exec_module(v3)
mask_spec=importlib.util.spec_from_file_location("review_mask",HERE/"review-mask.py")
review_mask=importlib.util.module_from_spec(mask_spec);mask_spec.loader.exec_module(review_mask)
CLASSES=v3.CLASSES; REJECT=v3.REJECT
ROOT=Path("sample/material-data-pro")
sha=lambda b:hashlib.sha256(b).hexdigest()
def readjson(p):return json.loads(p.read_text())
def rgba(p):
    im=cv2.imread(str(p),cv2.IMREAD_UNCHANGED)
    if im is None or im.dtype!=np.uint8 or im.ndim!=3 or im.shape[2] not in (3,4):raise ValueError(f"not native RGB(A): {p}")
    return cv2.cvtColor(im,cv2.COLOR_BGRA2RGBA if im.shape[2]==4 else cv2.COLOR_BGR2RGBA)
def src_rows(manifest):
    rows=[]; seen=set()
    for x in manifest["examples"]:
        assert x["source"] in manifest["sources"] and manifest["sources"][x["source"]]["split"]==x["split"]
        assert x["family"].startswith(x["source"]+"/")
        p=Path(x["png"]); assert p.is_relative_to(ROOT/"sources"/x["source"])
        assert sha(p.read_bytes())==x["sha256"]
        image=rgba(p); h,w=image.shape[:2]
        assert 1<=h<=32 and 1<=w<=32
        hs=sha(image.tobytes());assert hs not in seen;seen.add(hs)
        mask=image[...,3]==255
        colors=(image[...,0].astype(np.uint32)<<16)|(image[...,1].astype(np.uint32)<<8)|image[...,2].astype(np.uint32)
        for col in x["excludeRgb"]:mask &= colors!=int(col,16)
        if "includeRgb" in x:mask &= np.isin(colors,[int(c,16) for c in x["includeRgb"]])
        if "regions" in x:
            inside=np.zeros((h,w),bool)
            for a,b,c,d in x["regions"]:
                assert 0<=a<c<=w and 0<=b<d<=h
                inside[b:d,a:c]=True
            mask &= inside
        assert mask.any(),x["id"]
        label=REJECT if x["material"]=="out-of-scope" else CLASSES.index(x["material"])
        labels=np.full((h,w),255,np.uint8);labels[mask]=label
        # Optional explicit artist-reviewed native mask. It must be hash-bound
        # to the source and its review; no prediction is accepted as a label.
        if "reviewMask" in x:
            review=x["reviewMask"]
            assert set(review)=={"path","sha256","sourceSha256","reviewNote"} and review["sourceSha256"]==x["sha256"]
            reviewed=Path(review["path"])
            assert reviewed.is_relative_to(ROOT/"review-masks") and ".." not in reviewed.parts
            assert isinstance(review["reviewNote"],str) and review["reviewNote"].strip()
            assert sha(reviewed.read_bytes())==review["sha256"]
            labels=review_mask.import_mask(reviewed,image)
            mask=labels<=REJECT
        extra={**x,"name":Path(x["sourceFile"]).stem,"group":x["family"],"evidenceKind":"external-reviewed-partial","rgbaSha256":hs,"labelSha256":sha(labels.tobytes()),
               "counts":{c:int(np.count_nonzero(labels==i)) for i,c in enumerate(CLASSES)},"unsupported":int(np.count_nonzero(labels==REJECT)),
               "unassessedOpaque":int(np.count_nonzero((image[...,3]==255)&~mask))}
        rows.append((extra,image,labels,v3.features(image),mask))
    return rows
def native_train_val(dataset_path):
    # Do not even read exposed V3 test rasters.
    ds=readjson(dataset_path/"dataset.json");rows=[];seen=set()
    for item in ds["examples"]:
        if item["split"] not in ("train","validation"):continue
        raw=readjson(dataset_path/item["file"]);h,w=raw["height"],raw["width"]
        rb,lb=base64.b64decode(raw["rgba"],validate=True),base64.b64decode(raw["labels"],validate=True)
        assert sha(rb)==item["rgbaSha256"] and sha(lb)==item["labelSha256"] and sha(rb) not in seen
        seen.add(sha(rb));image=np.frombuffer(rb,np.uint8).reshape(h,w,4);labels=np.frombuffer(lb,np.uint8).reshape(h,w).copy();labels[labels==254]=REJECT
        known=labels<=REJECT;assert np.all(image[...,3][known]==255)
        rows.append((item,image,labels,v3.features(image),known))
    return rows
def assess(rows, model):
    x,y,_=v3.stack(rows,"test"); probs=v3.probabilities(x,model)
    return {"raw":v3.metrics(y,probs.argmax(axis=1)),
            "accepted":v3.metrics(y,v3.selective(probs,model["threshold"],model["margin"]))}
def review_board(rows, model, path):
    # Visual evidence from the actual native 16px holdout; unknown shown dark.
    cellw, cellh = 224, 128
    cols=3
    top=np.full((82,cellw*cols,3),[28,30,35],np.uint8)
    cv2.putText(top,"External style holdout - research only",(10,22),cv2.FONT_HERSHEY_SIMPLEX,.62,(240,240,240),1,cv2.LINE_AA)
    cv2.putText(top,"DawnLike: DragonDePlatino + DawnBringer; named crops: Tommy Ettinger (CC BY 4.0)",(10,40),cv2.FONT_HERSHEY_SIMPLEX,.35,(220,220,220),1,cv2.LINE_AA)
    for i,c in enumerate(v3.OUTPUTS):
        x=10+(i%4)*160;y=47+(i//4)*16
        top[y:y+10,x:x+10]=v3.COLORS[i]
        cv2.putText(top,c,(x+15,y+10),cv2.FONT_HERSHEY_SIMPLEX,.36,(240,240,240),1,cv2.LINE_AA)
    boards=[top]
    for k in range(0,len(rows),cols):
        row=np.full((cellh,cellw*cols,3),[28,30,35],np.uint8)
        for j,(item,img,labels,features,known) in enumerate(rows[k:k+cols]):
            pred=v3.selective(v3.probabilities(features.reshape(-1,features.shape[-1]),model),model["threshold"],model["margin"]).reshape(labels.shape).astype(np.uint8)
            pred[~known]=255
            bg=np.full(img.shape[:2]+(3,),[28,30,35],np.uint8);alpha=img[...,3:]/255.;original=(img[...,:3]*alpha+bg*(1-alpha)).astype(np.uint8)
            images=[original,v3.view_labels(labels),v3.view_labels(pred)]
            x=j*cellw+5
            cv2.putText(row,item["name"][:28],(x,18),cv2.FONT_HERSHEY_SIMPLEX,.42,(240,240,240),1,cv2.LINE_AA)
            for q,im in enumerate(images):
                doubled=cv2.resize(im,(64,64),interpolation=cv2.INTER_NEAREST)
                xx=x+70*q;row[42:106,xx:xx+64]=doubled
                cv2.putText(row,["Source","Reviewed","Prediction"][q],(xx,38),cv2.FONT_HERSHEY_SIMPLEX,.31,(230,230,230),1)
        boards.append(row)
    cv2.imwrite(str(path),cv2.cvtColor(np.vstack(boards),cv2.COLOR_RGB2BGR))

def main():
    p=argparse.ArgumentParser();p.add_argument("native_dataset",type=Path);p.add_argument("out",type=Path);args=p.parse_args()
    args.out.mkdir(parents=True,exist_ok=False)
    manifest=readjson(ROOT/"manifest.json")
    # All train/valid selection and model fitting are finished before test evaluation.
    external=src_rows(manifest)
    training=native_train_val(args.native_dataset)+[r for r in external if r[0]["split"]=="train"]
    test=[r for r in external if r[0]["split"]=="test"]
    assert not set(r[0]["rgbaSha256"] for r in training)&set(r[0]["rgbaSha256"] for r in test)
    x,y,groups=v3.stack(training,"train");vx,vy,_=v3.stack(training,"validation")
    model,history=v3.train(x,y,groups,vx,vy)
    (threshold,margin,val),calibrated=v3.calibrate(vy,v3.probabilities(vx,model))
    model.update(threshold=threshold,margin=margin,status="research-only")
    weight=args.out/"weights.json";weight.write_text(json.dumps(model,separators=(",",":"))+"\n")
    old=readjson(Path("sample/material-learning-pro/research-v3/weights.json"))
    old_test=assess(test,old);new_test=assess(test,model)
    holdout_support={c:len({r[0]["family"] for r in test if r[0]["counts"][c]}) for c in CLASSES}
    training_support={c:len({r[0]["group"] for r in training if r[0]["split"]=="train" and r[0]["counts"][c]}) for c in CLASSES}
    m=new_test["accepted"];raw=new_test["raw"];g=v3.GATE
    gates={"validationCalibrated":calibrated,"acceptedAccuracy":m["acceptedAccuracy"]>=g["acceptedAccuracy"],"coverage":m["coverage"]>=g["coverage"],
           "macroF1":raw["macroF1"]>=g["macroF1"],"acceptedRecallPerClass":all(m["perClass"][c]["recall"]>=g["acceptedRecallPerClass"] for c in CLASSES),
           "unsupportedFalseAcceptance":m["unsupportedFalseAcceptance"]<=g["unsupportedFalseAcceptanceMax"],
           "independentTestFamilies":all(v>=2 for v in holdout_support.values()),
           "trainingSourceDiversity":False} # only one added train source, not sufficient for production evidence
    rows=[r[0] for r in external]
    report={"status":"research-only","manifestSha256":sha((ROOT/"manifest.json").read_bytes()),"weightsSha256":sha(weight.read_bytes()),
            "external":{"trainImages":len([r for r in rows if r["split"]=="train"]),"testImages":len(test),"trainFamilies":len({r["family"] for r in rows if r["split"]=="train"}),
                        "testFamilies":len({r[0]["family"] for r in test}),"trainLabeledPixels":sum(sum(r["counts"].values())+r["unsupported"] for r in rows if r["split"]=="train"),
                        "testLabeledPixels":sum(sum(r["counts"].values())+r["unsupported"] for r in rows if r["split"]=="test"),
                        "testUnassessedOpaquePixels":sum(r["unassessedOpaque"] for r in rows if r["split"]=="test")},
            "trainFamiliesByMaterial":training_support,"testFamiliesByMaterial":holdout_support,
            "validation":val,"gateChecks":gates,"oldV3OnSameExternalHoldout":old_test,"enrichedOnSameExternalHoldout":new_test,
            "epoch":model["epoch"],"threshold":threshold,"margin":margin,"sources":manifest["sources"],"records":rows}
    (args.out/"evaluation.json").write_text(json.dumps(report,indent=2,ensure_ascii=False)+"\n")
    review_board(test,model,args.out/"holdout.png")
    print(json.dumps({k:report[k] for k in ("external","trainFamiliesByMaterial","testFamiliesByMaterial","gateChecks","oldV3OnSameExternalHoldout","enrichedOnSameExternalHoldout")},indent=2))
if __name__=="__main__":main()
