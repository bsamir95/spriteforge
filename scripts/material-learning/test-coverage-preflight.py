import copy
import importlib.util
import io
import json
import tempfile
import unittest
from pathlib import Path
from PIL import Image
HERE=Path(__file__).resolve().parent
spec=importlib.util.spec_from_file_location("coverage",HERE/"coverage-preflight.py")
coverage=importlib.util.module_from_spec(spec);spec.loader.exec_module(coverage)

def write_png(path,im):
    im.save(path,format="PNG")
    return coverage.sha(path.read_bytes())
def fixture(root):
    m={"version":1,"labels":list(coverage.LABELS),"domains":{},"files":{},"examples":[]}
    for split,n_authors in coverage.MIN_AUTHORS.items():
        for n in range(n_authors):
            domain=f"{split}-{n}"
            m["domains"][domain]={"author":domain,"split":split,"license":"CC0-1.0",
              "licenseUrl":coverage.LICENSES["CC0-1.0"],"pages":["https://example.test/fixture"]}
            for j,label in enumerate(coverage.LABELS):
                for fam in range(2 if split=="train" else 1):
                    idx=len(m["examples"])+1;ident=f"{domain}-{j}-{fam}"
                    img=Image.new("RGBA",(8,8),(idx,2*j+1,3*fam+1,255))
                    mask=Image.new("RGBA",(8,8),(*coverage.COLORS[j],255))
                    name=ident+"-original.png";a=root/name
                    h=write_png(a,img);source_key=ident
                    m["files"][source_key]={"path":name,"source":domain,"sha256":h,"downloadUrl":"https://example.test/fixture.png"}
                    b=ident+".png";c=ident+"-mask.png";h2=write_png(root/b,img);mh=write_png(root/c,mask)
                    m["examples"].append({"id":ident,"file":source_key,"member":None,"cropXYWH":None,"family":domain+"/"+ident,
                       "authorDomain":domain,"split":split,"sourceMemberSha256":h,"image":b,"reviewMask":c,
                       "pngSha256":h2,"rgbaSha256":coverage.sha(img.tobytes()),"maskSha256":mh,"labelsSha256":coverage.sha(bytes([j])*64),
                       "counts":{x:64 if x==label else 0 for x in coverage.LABELS},"unassessedOpaque":0,"width":8,"height":8})
    return m
class CoveragePreflightTests(unittest.TestCase):
    def test_frozen_corpus_verified_but_blocked(self):
        root=HERE.parents[1];m=json.loads((root/"sample/material-learning-quality-pro/manifest.json").read_text())
        r=coverage.summarize(m,root)
        self.assertEqual((r["sourceArchives"],r["examples"],r["authorDomains"]),(11,68,7))
        self.assertTrue(r["integrityVerified"]); self.assertFalse(r["admissionReady"])
        self.assertEqual(r["bySplitMaterial"]["train"]["stone"]["eligibleAuthors"],0)
        self.assertEqual(r["bySplitMaterial"]["train"]["vegetation"]["eligibleAuthors"],1)
        self.assertEqual(r["reviewedPixels"],23713);self.assertEqual(r["unassessedOpaquePixels"],9799)
        self.assertEqual(len(r["blockers"]),36)
    def test_new_author_validation_and_test_candidates_still_block_fit(self):
        root=HERE.parents[1]
        m=json.loads((root/"sample/material-test-intake-dec25/combined-manifest.json").read_text())
        r=coverage.summarize(m,root)
        self.assertEqual((r["examples"],r["authorDomains"],r["sourceArchives"]),(93,12,19))
        self.assertTrue(r["integrityVerified"]);self.assertFalse(r["admissionReady"])
        self.assertEqual((r["reviewedPixels"],r["unassessedOpaquePixels"]),(26851,12312))
        self.assertEqual(len(r["blockers"]),31);self.assertEqual(r["exactDuplicateCandidates"],[])
        val=r["bySplitMaterial"]["validation"];test=r["bySplitMaterial"]["test"]
        self.assertEqual((val["cloth"]["eligibleAuthors"],val["metal"]["eligibleAuthors"]),(2,2))
        self.assertEqual((val["ceramic"]["eligibleAuthors"],val["stone"]["eligibleAuthors"]),(1,1))
        self.assertEqual(test["metal"]["eligibleAuthors"],2)
        self.assertEqual(test["cloth"]["byAuthor"]["alex's assets"]["pixels"],48)
        self.assertEqual(test["cloth"]["eligibleAuthors"],1) # below 64 pixel gate
        self.assertEqual(m["domains"]["pixel-boy-sparklin"]["split"],"validation")
        self.assertEqual(m["domains"]["alexs-assets"]["split"],"test")
    def test_balanced_control_passes_and_missing_class_fails(self):
        with tempfile.TemporaryDirectory() as d:
            root=Path(d);m=fixture(root);r=coverage.summarize(m,root);self.assertTrue(r["admissionReady"],r["blockers"])
            m["examples"]=[e for e in m["examples"] if not(e["split"]=="train" and e["counts"]["stone"]>0)]
            r=coverage.summarize(m,root);self.assertFalse(r["admissionReady"]);self.assertTrue(any(x.startswith("train/stone:") for x in r["blockers"]))
    def test_verified_label_counts_and_source_crop_cannot_be_faked(self):
        with tempfile.TemporaryDirectory() as d:
            root=Path(d);m=fixture(root);item=m["examples"][0];item["counts"]["wood"]+=1
            with self.assertRaisesRegex(ValueError,"Label counts mismatch"):coverage.summarize(m,root)
            item["counts"]["wood"]-=1
            im=Image.open(root/item["image"]).copy();im.putpixel((0,0),(210,3,4,255));item["pngSha256"]=write_png(root/item["image"],im);item["rgbaSha256"]=coverage.sha(im.tobytes())
            with self.assertRaisesRegex(ValueError,"not exact source crop"):coverage.summarize(m,root)
    def test_author_leakage_and_cross_split_exact_rejected(self):
        with tempfile.TemporaryDirectory() as d:
            root=Path(d);m=fixture(root);m["domains"]["validation-0"]["author"]="TRAIN-0 "
            with self.assertRaisesRegex(ValueError,"Author appears across split"):coverage.summarize(m,root)
            m["domains"]["validation-0"]["author"]="validation-0"
            a=m["examples"][0];b=next(x for x in m["examples"] if x["split"]=="test" and x["counts"]["wood"])
            img=Image.open(root/a["image"]).copy();b["pngSha256"]=write_png(root/b["image"],img);b["rgbaSha256"]=coverage.sha(img.tobytes())
            source=m["files"][b["file"]];source["sha256"]=write_png(root/source["path"],img);b["sourceMemberSha256"]=source["sha256"]
            with self.assertRaisesRegex(ValueError,"Exact RGBA leakage"):coverage.summarize(m,root)
    def test_reflected_padded_cross_split_reported(self):
        with tempfile.TemporaryDirectory() as d:
            root=Path(d);m=fixture(root);a=m["examples"][0];b=next(x for x in m["examples"] if x["split"]=="test" and x["counts"]["wood"])
            old=Image.open(root/a["image"]).copy();img=Image.new("RGBA",(10,8));img.paste(old,(2,0))
            mask=Image.new("RGBA",(10,8));mask.paste(Image.new("RGBA",(8,8),(*coverage.COLORS[0],255)),(2,0))
            b["pngSha256"]=write_png(root/b["image"],img);b["rgbaSha256"]=coverage.sha(img.tobytes())
            b["maskSha256"]=write_png(root/b["reviewMask"],mask);b["labelsSha256"]=coverage.sha((bytes([255,255])+bytes([0])*8)*8);b["width"]=10
            source=m["files"][b["file"]];source["sha256"]=write_png(root/source["path"],img);b["sourceMemberSha256"]=source["sha256"]
            r=coverage.summarize(m,root);self.assertFalse(r["admissionReady"]);self.assertTrue(any(x["kind"]=="cross-split-trim-reflect-exact" for x in r["exactDuplicateCandidates"]))
    def test_unknown_license_and_partial_label_rejected(self):
        with tempfile.TemporaryDirectory() as d:
            root=Path(d);m=fixture(root);item=m["examples"][0];domain=item["authorDomain"];m["domains"][domain]["license"]="UNKNOWN"
            with self.assertRaisesRegex(ValueError,"unsupported recorded license"):coverage.summarize(m,root)
            m["domains"][domain]["license"]="CC0-1.0";mask=Image.open(root/item["reviewMask"]).copy();mask.putpixel((0,0),(*coverage.COLORS[0],128));item["maskSha256"]=write_png(root/item["reviewMask"],mask)
            with self.assertRaisesRegex(ValueError,"partial alpha"):coverage.summarize(m,root)
if __name__=="__main__":unittest.main(verbosity=2)
