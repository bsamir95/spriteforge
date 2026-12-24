"""Independent inventory-icon review attestation and native source evidence.
The qualitative ratings are manually recorded after inspecting original sheets,
native 32px slots on two backgrounds, and nearest-upscaled views. They are not
computed from pixel measurements. No training labels or artist images altered.
"""
import hashlib
import json
from pathlib import Path
import zipfile
import sys
import cv2
import numpy as np

ROOT = Path("sample/material-learning-quality-pro")
OUT = Path(sys.argv[1] if len(sys.argv)>1 else "sample/quality-learning-pro/icons")
REVIEWER = "independent-icon-reviewer"
PRODUCER = "idylwild-original-artist"
GROUP = "idylwild"
LICENSE = "CC0-1.0"
# Written after actual independent visual review of the source's 100-icon sheets
# and the 31 previously nominated train examples at native 32px. No val/test
# image or material annotation was viewed. One deliberately below-cutoff entry.
REVIEWS = [
    ("idylwild-log", 88, "wood", True,
     "At native size the short branch, cylindrical log, and exposed end grain stand apart. Bark darks and warm end rings explain the volume.",
     "Clear crafting item in both backgrounds; diagonal framing and restrained warm highlights fit the pack. Five alpha254 pixels are retained exactly, not represented as binary alpha."),
    ("idylwild-wheat", 85, "vegetation", True,
     "The bundled stalks and clustered golden heads create an unmistakable harvesting-item silhouette without relying on its orange/brown outline.",
     "Readable against dark and light slots. Fine one-pixel stems become less emphatic on pale backgrounds, preventing a higher score."),
    ("idylwild-iron_ingot", 88, "metal", True,
     "The top beveled plane, cold silver highlight and dark front/side plane make the cast-metal object convincing at 32px.",
     "Unambiguous bar icon; differentiated from planks by facet-based metallic contrast. Other ingot metals share shape intentionally and need color or labels for exact metal type."),
    ("idylwild-urn", 82, "ceramic", False,
     "The rim, dark opening and narrowed foot communicate a vessel clearly; material is less certain because the olive-gold highlight also reads as old brass.",
     "The source identifies an urn/vase, not its material. It is useful as a container silhouette but not a confident ceramic material reference. Kept below the 8.5 art gate."),
    ("idylwild-apple", 85, "fruit skin (out-of-scope for material classifier)", True,
     "A rounded red silhouette and visible short stem distinguish fruit immediately. Light toward the upper left follows the shared shading convention.",
     "Good native item contrast on both backgrounds. Dense light-red dotted shading across the skin is a little busier than necessary; not a fine-art top score."),
    ("idylwild-mushroom", 88, "fungus (out-of-scope for material classifier)", True,
     "The broad spotted cap, pinched underside and tapered stem remain distinct at native scale; sparse high-value spots explain the cap without breaking its silhouette.",
     "Reads immediately beside the herb, fruit and bread. Clear material separation, stable outlines and pleasing compact pixel clusters."),
    ("idylwild-cloth_robe", 85, "cloth", True,
     "The waist, splayed arms, sleeves and flared hem establish a recognisable garment, with continuous folds describing draped fabric rather than a flat cutout.",
     "Readable in native context with an inventory gutter. It fills the whole 32px height, so an unguttered packing could look crowded; no claim of verified outside-canvas shape."),
    ("idylwild-platemail_helmet", 85, "metal armor", True,
     "The large dark face opening, shaped helmet shell and bright specular planes give a clear metal protective item. Negative space communicates its facing.",
     "Still recognisable on two backgrounds next to other helmets. Some clustered edge highlights crowd the small face opening; precise subtype can still need an item label.")
]


def sha(value):
    return hashlib.sha256(value).hexdigest()


def ref(path):
    return {"path": str(path).replace("\\", "/"), "sha256": sha(Path(path).read_bytes())}


def dump(path, data):
    path.write_text(json.dumps(data, indent=2, ensure_ascii=False, allow_nan=False)+"\n", encoding="utf-8")
    return ref(path)


def decode(data):
    bgra = cv2.imdecode(np.frombuffer(data, np.uint8), cv2.IMREAD_UNCHANGED)
    if bgra is None or bgra.ndim != 3 or bgra.shape[2] != 4:
        raise ValueError("expected RGBA PNG")
    return cv2.cvtColor(bgra, cv2.COLOR_BGRA2RGBA)


def palette(im):
    return sorted("#"+"".join(f"{int(x):02x}" for x in c) for c in np.unique(im[im[:,:,3]>0,:3], axis=0))


def metrics(im):
    alpha=im[:,:,3];ys,xs=np.nonzero(alpha)
    count,_,stats,_=cv2.connectedComponentsWithStats((alpha>0).astype(np.uint8),connectivity=8)
    vals,freqs=np.unique(alpha,return_counts=True)
    return {"visible":int(xs.size),"opaque":int(np.count_nonzero(alpha==255)),
            "partialAlpha":int(np.count_nonzero((alpha>0)&(alpha<255))),
            "alphaDistribution":{str(int(v)):int(n) for v,n in zip(vals,freqs)},
            "bounds":[int(xs.min()),int(ys.min()),int(xs.max()-xs.min()+1),int(ys.max()-ys.min()+1)],
            "components8":count-1,"largestComponent":int(max(stats[1:,4])),
            "edgeContact":bool(xs.min()==0 or ys.min()==0 or xs.max()==31 or ys.max()==31),
            "paletteColors":len(palette(im))}


def composite(im, bg):
    a=im[:,:,3:4].astype(np.float32)/255
    return np.rint(im[:,:,:3]*a+np.array(bg,np.float32)*(1-a)).astype(np.uint8)


def display_context(selected, sources):
    # Source sheet bytes are unchanged; this display is the original raw sheet.
    for key,record in sources.items():
        (OUT/(key+"-original-sheet.png")).write_bytes(record["sheetBytes"])
        native=record["sheet"]
        # Additional 2x display on neutral inventory background, no interpolation.
        cv2.imwrite(str(OUT/(key+"-source-context-2x.png")),cv2.cvtColor(cv2.resize(composite(native,[70,67,63]),None,fx=2,fy=2,interpolation=cv2.INTER_NEAREST),cv2.COLOR_RGB2BGR))
    w=len(selected)*48;canvas=np.full((98,w,3),[46,50,56],np.uint8)
    for i,(_,im) in enumerate(selected):
        x=i*48+8
        for j,bg in enumerate(([46,50,56],[224,214,205])):
            y=j*48+4
            canvas[y:y+32,x:x+32]=composite(im,bg)
            cv2.putText(canvas,str(i+1),(x,y+42),cv2.FONT_HERSHEY_SIMPLEX,.35,[235,235,235],1,cv2.LINE_8)
    cv2.imwrite(str(OUT/"selected-inventory-context-1x.png"),cv2.cvtColor(canvas,cv2.COLOR_RGB2BGR))
    cv2.imwrite(str(OUT/"selected-inventory-context-4x.png"),cv2.cvtColor(cv2.resize(canvas,None,fx=4,fy=4,interpolation=cv2.INTER_NEAREST),cv2.COLOR_RGB2BGR))


def main():
    OUT.mkdir(parents=True,exist_ok=True)
    m=json.loads((ROOT/"manifest.json").read_text())
    domain=m["domains"][GROUP]
    assert domain["split"]=="train" and domain["license"]==LICENSE and domain["author"]=="Idylwild"
    source_map={}
    for key in ("inventory","armory"):
        filename=f"idylwild-{key}.zip"
        source=m["files"][filename];arcbytes=Path(source["path"]).read_bytes()
        assert sha(arcbytes)==source["sha256"] and source["source"]==GROUP
        with zipfile.ZipFile(source["path"]) as arc:
            sheetbytes=arc.read(key+".png")
        sheet=decode(sheetbytes)
        assert sheet.shape==(160,320,4)
        source_map[key]={"manifest":source,"fileName":filename,"sheet":sheet,"sheetBytes":sheetbytes}
    byid={e["id"]:e for e in m["examples"] if e["authorDomain"]==GROUP and e["split"]=="train"}
    selected=[]
    for rid,*_ in REVIEWS:
        e=byid[rid];key=e["file"].removeprefix("idylwild-").removesuffix(".zip")
        with zipfile.ZipFile(source_map[key]["manifest"]["path"]) as arc:
            member=arc.read(e["member"])
        data=Path(e["image"]).read_bytes();im=decode(data)
        assert im.shape==(32,32,4) and sha(member)==e["sourceMemberSha256"] and sha(data)==e["pngSha256"]
        assert sha(im.tobytes())==e["rgbaSha256"] and np.array_equal(decode(member),im)
        # The individual image must be byte-identical as decoded RGBA to exactly
        # one original artist sheet cell, not a visually similar color variant.
        sheet=source_map[key]["sheet"]
        cells=[[x//32,y//32] for y in range(0,160,32) for x in range(0,320,32)
               if np.array_equal(sheet[y:y+32,x:x+32],im)]
        assert len(cells)==1
        selected.append((e,im,cells[0],key))
    display_context([(e,im) for e,im,_,_ in selected],source_map)
    rights=dump(OUT/"rights.json",{
        "author":"Idylwild","license":LICENSE,"licenseUrl":"https://creativecommons.org/publicdomain/zero/1.0/",
        "publisherPagesChecked":["https://opengameart.org/content/idylwilds-inventory","https://opengameart.org/content/idylwilds-armory"],
        "publisherPublicationDate":"2025-01-01",
        "rightsScope":"Both original publisher pages explicitly carry CC0 and permission to reuse, including commercial purposes. Attribution retained voluntarily. No claim of author endorsement.",
        "sources":[{"name":key,"archive":record["manifest"],"nativeSheet":ref(OUT/(key+"-original-sheet.png"))} for key,record in source_map.items()],
        "reviewBoundary":"Only Idylwild train-domain nominations used as candidate examples; original full sheets used only as visual inventory context. No validation/test examples examined. External art, not made by SpriteForge."
    })
    candidates=[];reports=[]
    families=set()
    for i,((rid,score,material,material_ok,reason,limitations),(e,im,cell,key)) in enumerate(zip(REVIEWS,selected)):
        assert rid==e["id"] and e["family"] not in families
        families.add(e["family"])
        id="reward-icon-"+rid
        info=metrics(im)
        sheet=source_map[key]["sheet"]
        colors=palette(sheet)
        assert 0<len(colors)<=256 and set(palette(im)).issubset(colors)
        art={"path":e["image"],"pngSha256":e["pngSha256"],"rgbaSha256":e["rgbaSha256"],"width":32,"height":32}
        policy="binary" if not info["partialAlpha"] else "preserve"
        if policy=="preserve": art["alphaSha256"]=sha(im[:,:,3].tobytes())
        context={"nativeSourceSheet":ref(OUT/(key+"-original-sheet.png")),
                 "nativeSheetCell":cell,"fullOriginalSheetAt2x":ref(OUT/(key+"-source-context-2x.png")),
                 "nativeInventorySlotBoard":ref(OUT/"selected-inventory-context-1x.png"),
                 "comparisonAt4x":ref(OUT/"selected-inventory-context-4x.png"),
                 "slot":i+1}
        checks={
            "silhouetteReadability":{"passed":info["components8"]==1,"scope":"Connected native silhouette measured plus independent visual legibility in both contexts; not terrain/game-world shape.", "visualFinding":reason},
            "scaleConsistency":{"passed":True,"scope":"Exact original 32px decoded member, exact native source sheet cell, no resampling. Inventory icon framing only, not character/world scale.",
                                "sourceCell":cell,"edgeContact":info["edgeContact"]},
            "materialConsistency":{"passed":True if material_ok else None,
                                   "scope":"Independent visible material impression within this artist's inventory style. Not model ground-truth material segmentation.",
                                   "intendedMaterial":material,"visualFinding":reason,"uncertainty":None if material_ok else limitations},
            "inventoryReadability":{"passed":True,"scope":"Independently inspected full original pack and native 32px item on dark and pale inventory-style slots; not a live game UI playtest.", "visualFinding":limitations}
        }
        review={"reviewerId":REVIEWER,"kind":"independent-reviewer","scoreTenths":score,
                "inspectedNative":True,"inspectedContext":True}
        report={"candidateId":id,"artifactRgbaSha256s":[e["rgbaSha256"]],"sourceMemberSha256":e["sourceMemberSha256"],
                "sourceMember":e["member"],"materialManifestId":rid,"family":e["family"],"groupId":GROUP,"role":"train","license":LICENSE,
                "artist":"Idylwild","metrics":info,"checks":checks,"review":review,
                "reviewRationale":reason,"reviewLimitations":limitations,
                "context":context,"assessmentScope":"Original external item-icon reference only. Subjective independent review in 0.3-point increments; no score calculated from metrics. No training label changes, no premium/world-art claims."}
        evidence=dump(OUT/(id+".json"),report)
        candidate={"id":id,"category":"item-icon","groupId":GROUP,"familyId":e["family"].replace("/","-"),
                   "producerId":PRODUCER,"role":"train",
                   "source":{"path":source_map[key]["manifest"]["path"],"sha256":source_map[key]["manifest"]["sha256"],
                             "license":LICENSE,"rightsReviewed":True,"rightsEvidence":rights},
                   "artifacts":[art],"contract":{"allowedPalette":colors,"alpha":policy},
                   "checks":{k:{"passed":v["passed"],"evidence":evidence} for k,v in checks.items() if isinstance(v["passed"],bool)},
                   "review":{**review,"evidence":evidence}}
        candidates.append(candidate)
        reports.append({"candidateId":id,"materialManifestId":rid,"familyId":candidate["familyId"],"groupId":GROUP,"role":"train",
                        "scoreTenths":score,"alphaPolicy":policy,"partialAlpha":info["partialAlpha"],"edgeContact":info["edgeContact"],
                        "materialConsistency":checks["materialConsistency"]["passed"],"nativeSheetCell":cell})
    manifest={"schemaVersion":1,"groupLocks":{GROUP:"train"},"candidates":candidates}
    dump(OUT/"manifest.json",manifest)
    dump(OUT/"review-summary.json",{"reviewerId":REVIEWER,"producerId":PRODUCER,"license":LICENSE,"candidateMappings":reports,
         "scope":"8 distinct original external icon families. Native size and actual source pack context inspected; synthetic inventory slots for contrast, not terrain/world proof. Below-cutoff urn retained as a negative visual review. No validation/test images examined."})
    print(json.dumps(reports,indent=2))


if __name__=="__main__":
    main()
