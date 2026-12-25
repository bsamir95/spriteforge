"""Offline curator-side data admission audit; never trains or changes runtime assets.

This reads reviewed labels to measure dataset coverage, not to choose a model.
Keep fresh test-set details with the curator; training/threshold selection still
uses train/validation only. Passing this gate is necessary, not accuracy proof.
"""
import argparse
import hashlib
import json
import io
import zipfile
import sys
from collections import Counter, defaultdict
from pathlib import Path
from PIL import Image

LABELS = ("wood", "stone", "vegetation", "cloth", "metal", "ceramic", "out-of-scope")
COLORS = ((184,122,66),(125,145,166),(75,184,89),(208,105,152),(97,178,216),(232,164,88),(91,94,105))
LOOKUP = {c:i for i,c in enumerate(COLORS)}
SPLITS = ("train", "validation", "test")
LICENSES = {"CC0-1.0":"https://creativecommons.org/publicdomain/zero/1.0/",
            "CC-BY-4.0":"https://creativecommons.org/licenses/by/4.0/"}
# Provisional admission floors, not a claim that this amount suffices for ML.
MIN_PIXELS_PER_AUTHOR = 64
MIN_AUTHORS = {"train":3, "validation":2, "test":2}
MIN_FAMILIES = {"train":6, "validation":2, "test":2}
MAX_TRAIN_AUTHOR_SHARE = .75
MAX_IMAGE_PIXELS = 2048*2048
MAX_SOURCE_IMAGE_PIXELS = 4096*4096
MAX_SOURCE_MEMBER_BYTES = 32*1024*1024

def sha(data): return hashlib.sha256(data).hexdigest()
def check(cond, why):
    if not cond: raise ValueError(why)
def local(root, text):
    check(isinstance(text,str) and text and not Path(text).is_absolute(),"Expected repository-relative path")
    p=(root/text).resolve()
    check(p.is_relative_to(root),"Path leaves source repository")
    check(p.is_file(),f"Missing reviewed source file: {text}")
    return p
def png(root, rel, expected):
    p=local(root,rel)
    check(sha(p.read_bytes())==expected,f"File hash mismatch: {rel}")
    with Image.open(p) as im:
        check(im.format=="PNG" and im.mode=="RGBA" and im.width*im.height<=MAX_IMAGE_PIXELS,
              f"Expected bounded native RGBA PNG: {rel}")
        return im.copy()
def pixels(im):
    return im.get_flattened_data() if hasattr(im,"get_flattened_data") else im.getdata()
def shape_hash(im):
    # Exact trimmed RGBA under reflection/rotation, not a near-duplicate classifier.
    # Transparent RGB cannot be a meaningful visual difference.
    rgba_values=[((r,g,b,a) if a else (0,0,0,0)) for r,g,b,a in pixels(im)]
    normalized=Image.new("RGBA",im.size);normalized.putdata(rgba_values)
    bbox=normalized.getchannel("A").getbbox()
    check(bbox is not None,"Empty source")
    cropped=normalized.crop(bbox)
    transforms=[cropped]+[cropped.transpose(t) for t in (
        Image.Transpose.FLIP_LEFT_RIGHT,Image.Transpose.FLIP_TOP_BOTTOM,
        Image.Transpose.ROTATE_90,Image.Transpose.ROTATE_180,Image.Transpose.ROTATE_270,
        Image.Transpose.TRANSPOSE,Image.Transpose.TRANSVERSE)]
    return min(sha(f"{x.width}x{x.height}:".encode()+x.tobytes()) for x in transforms)
def source_member(root, file, item):
    p=local(root,file["path"])
    member=item.get("member")
    if member is not None:
        with zipfile.ZipFile(p) as z:
            check(sum(info.filename==member for info in z.infolist())==1,"Ambiguous/missing archive member")
            info=z.getinfo(member)
            check(info.file_size<=MAX_SOURCE_MEMBER_BYTES,"Source member budget exceeded")
            raw=z.read(info)
    else:
        check(p.stat().st_size<=MAX_SOURCE_MEMBER_BYTES,"Source image byte budget exceeded")
        raw=p.read_bytes()
    check(sha(raw)==item["sourceMemberSha256"],f"Source member hash mismatch: {item['id']}")
    with Image.open(io.BytesIO(raw)) as src:
        check(src.format=="PNG" and src.width*src.height<=MAX_SOURCE_IMAGE_PIXELS,"Expected bounded source PNG")
        src=src.convert("RGBA")
        crop=item.get("cropXYWH")
        if crop is not None:
            check(len(crop)==4 and all(type(n) is int for n in crop),"Invalid native source crop")
            x,y,w,h=crop
            check(x>=0 and y>=0 and w>0 and h>0 and x+w<=src.width and y+h<=src.height,"Source crop out of bounds")
            src=src.crop((x,y,x+w,y+h))
        return src.copy()
def summarize(manifest,root):
    root=Path(root).resolve()
    check(tuple(manifest["labels"])==LABELS,"Unexpected material label contract")
    domains=manifest["domains"]; files=manifest["files"]; entries=manifest["examples"]
    check(bool(domains) and bool(files) and bool(entries),"Empty dataset")
    seen_authors={}; seen_families={}; exact={}; shape={}; ids=set()
    stats={s:{l:defaultdict(lambda:{"pixels":0,"images":set(),"families":set()}) for l in LABELS} for s in SPLITS}
    duplicate=[]; reviewed=0; unassessed=0; opaque_total=0; partial_total=0
    for d,info in domains.items():
        author=info.get("author","").casefold().strip()
        split=info.get("split")
        check(author and split in SPLITS,f"Invalid domain {d}")
        check(info.get("license") in LICENSES and info.get("licenseUrl")==LICENSES[info["license"]],
              f"Missing/unsupported recorded license: {d}")
        check(isinstance(info.get("pages"),list) and info["pages"] and all(x.startswith("https://") for x in info["pages"]),
              f"No recorded source page for {d}")
        check(seen_authors.get(author,split)==split,f"Author appears across split: {author}")
        seen_authors[author]=split
    for name,record in files.items():
        check(record["source"] in domains,f"Unknown source archive domain: {name}")
        check(isinstance(record.get("downloadUrl"),str) and record["downloadUrl"].startswith("https://"),f"No source download provenance: {name}")
        p=local(root,record["path"])
        check(sha(p.read_bytes())==record["sha256"],f"Source archive hash mismatch: {name}")
    for item in entries:
        ident=item["id"];domain=item["authorDomain"];family=item["family"];split=item["split"]
        check(ident not in ids,f"Duplicate example id: {ident}");ids.add(ident)
        check(domain in domains and split==domains[domain]["split"] and family.startswith(domain+"/"),f"Domain/family split conflict: {ident}")
        check(item["file"] in files and files[item["file"]]["source"]==domain,f"Archive domain mismatch: {ident}")
        author=domains[domain]["author"].strip().casefold()
        fam=(author,family.split("/",1)[1])
        check(seen_families.get(fam,split)==split,f"Family across split: {ident}");seen_families[fam]=split
        im=png(root,item["image"],item["pngSha256"]);mask=png(root,item["reviewMask"],item["maskSha256"])
        check(im.size==mask.size==(item["width"],item["height"]),f"Dimensions mismatch: {ident}")
        rgba=sha(im.tobytes());check(rgba==item["rgbaSha256"],f"Decoded RGBA hash mismatch: {ident}")
        authored=source_member(root,files[item["file"]],item)
        check(authored.size==im.size and authored.tobytes()==im.tobytes(),f"Reviewed image is not exact source crop: {ident}")
        if rgba in exact:
            previous=exact[rgba]
            check(previous["split"]==split,f"Exact RGBA leakage across split: {previous['id']} / {ident}")
            duplicate.append({"kind":"same-split-exact","id":ident,"other":previous["id"]})
        else:exact[rgba]={"id":ident,"split":split}
        sig=shape_hash(im)
        if sig in shape:
            prior_shape=shape[sig]
            if prior_shape["split"]!=split:duplicate.append({"kind":"cross-split-trim-reflect-exact","id":ident,"other":prior_shape["id"]})
            elif prior_shape["family"]!=fam:duplicate.append({"kind":"same-split-cross-family-trim-reflect-exact","id":ident,"other":prior_shape["id"]})
        else:shape[sig]={"id":ident,"split":split,"family":fam}
        counts=Counter();labels=bytearray();unknown=0;opaque=0;partial=0
        for sp,mp in zip(pixels(im),pixels(mask)):
            if sp[3]==255:opaque+=1
            elif sp[3]>0:partial+=1
            check(mp[3] in (0,255),f"Mask contains partial alpha: {ident}")
            if mp[3]==0:
                labels.append(255)
                if sp[3]==255:unknown+=1
                continue
            check(sp[3]==255 and mp[:3] in LOOKUP,f"Unapproved or transparent material label: {ident}")
            idx=LOOKUP[mp[:3]];labels.append(idx);counts[LABELS[idx]]+=1
        check(sum(counts.values())>0,f"No reviewed labels: {ident}")
        check(sha(labels)==item["labelsSha256"],f"Decoded label hash mismatch: {ident}")
        check(dict(counts)=={k:v for k,v in item["counts"].items() if v},f"Label counts mismatch: {ident}")
        # Manifest unassessedOpaque counts only fully opaque source pixels.
        check(unknown==item["unassessedOpaque"],f"Unassessed count mismatch: {ident}")
        reviewed+=sum(counts.values());unassessed+=unknown;opaque_total+=opaque;partial_total+=partial
        for label,n in counts.items():
            a=stats[split][label][author];a["pixels"]+=n;a["images"].add(ident);a["families"].add(fam)
    rows={}; blockers=[]
    for split in SPLITS:
        rows[split]={}
        for label in LABELS:
            by=stats[split][label];total=sum(v["pixels"] for v in by.values())
            eligible={a:v for a,v in by.items() if v["pixels"]>=MIN_PIXELS_PER_AUTHOR}
            family_count=len(set().union(*(v["families"] for v in eligible.values()))) if eligible else 0
            share=max((v["pixels"]/total for v in by.values()),default=0)
            row={"reviewedPixels":total,"authors":len(by),"eligibleAuthors":len(eligible),
                 "eligibleFamilies":family_count,"dominantAuthorShare":round(share,6),
                 "byAuthor":{a:{"pixels":v["pixels"],"images":len(v["images"]),"families":len(v["families"])} for a,v in sorted(by.items())}}
            rows[split][label]=row
            if len(eligible)<MIN_AUTHORS[split]:blockers.append(f"{split}/{label}: {len(eligible)} eligible authors < {MIN_AUTHORS[split]}")
            if family_count<MIN_FAMILIES[split]:blockers.append(f"{split}/{label}: {family_count} independent families < {MIN_FAMILIES[split]}")
            if split=="train" and total and share>MAX_TRAIN_AUTHOR_SHARE:blockers.append(f"train/{label}: dominant author share {share:.1%} > {MAX_TRAIN_AUTHOR_SHARE:.0%}")
    for d in duplicate:
        blockers.append(f"Duplicate candidate ({d['kind']}): {d['other']} / {d['id']}")
    return {"scope":"Curator-side corpus coverage + exact byte/label verification; no training, no model promotion, no legal verification of claimed license beyond manifest checks; no near-duplicate classifier",
            "policy":{"minimumLabeledPixelsPerAuthorMaterial":MIN_PIXELS_PER_AUTHOR,"minimumAuthors":MIN_AUTHORS,
                      "minimumIndependentFamilies":MIN_FAMILIES,"maximumTrainAuthorShare":MAX_TRAIN_AUTHOR_SHARE},
            "integrityVerified":True,"sourceArchives":len(files),"examples":len(entries),"authorDomains":len(domains),
            "reviewedPixels":reviewed,"unassessedOpaquePixels":unassessed,"opaquePixels":opaque_total,"partialAlphaPixels":partial_total,
            "bySplitMaterial":rows,"exactDuplicateCandidates":duplicate,"admissionReady":not blockers,
            "blockers":blockers,"notes":["Admission floors are provisional; passing is not generalization or training quality proof.",
            "Keep fresh held-out details with the independent dataset curator; never tune on exposed test examples.",
            "Review near duplicates, artist attribution, source terms, labels and rights independently. Exact transformed hashes are not a semantic duplicate detector.",
            "No source or runtime state modified."]}

def main():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--root",type=Path,default=Path.cwd())
    ap.add_argument("--manifest",type=Path,default=Path("sample/material-learning-quality-pro/manifest.json"))
    ap.add_argument("--out",type=Path,required=True)
    ap.add_argument("--require-ready",action="store_true",help="Fail candidate admission (code 3) if coverage floor is not satisfied.")
    a=ap.parse_args()
    try:
        root=a.root.resolve(); manifest=(root/a.manifest).resolve() if not a.manifest.is_absolute() else a.manifest.resolve()
        check(manifest.is_relative_to(root),"Manifest outside permitted repo")
        r=summarize(json.loads(manifest.read_text(encoding="utf8")),root)
        r["manifestSha256"]=sha(manifest.read_bytes());a.out.parent.mkdir(parents=True,exist_ok=True)
        a.out.write_text(json.dumps(r,indent=2)+"\n",encoding="utf8")
        print(json.dumps({k:r[k] for k in ("integrityVerified","sourceArchives","examples","authorDomains","reviewedPixels","unassessedOpaquePixels","admissionReady")},indent=2))
        print(f"Admission blockers: {len(r['blockers'])}")
        return 3 if a.require_ready and not r["admissionReady"] else 0
    except (ValueError,KeyError,TypeError,OSError,Image.DecompressionBombError,zipfile.BadZipFile) as e:
        print(f"Data integrity failure: {e}",file=sys.stderr);return 2
if __name__=="__main__":sys.exit(main())
