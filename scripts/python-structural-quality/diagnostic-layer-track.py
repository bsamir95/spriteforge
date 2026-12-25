"""Opt-in audit of a declared rigid, translation-only layer track, not anatomy QA.

Input: one approved native RGBA master, integer per-frame anchor, and rendered
isolated layer RGBA. An explicit absent/unsupported sample abstains. A hidden
layer cannot be judged from an isolated render (caller must mark it absent).
No file access, mutation, model, art scores, or automatic repair.
"""
import sys
import json
import base64
import hashlib
import binascii

MAX_SIDE = 128
MAX_SAMPLES = 120
MAX_BYTES = 5 * 1024 * 1024


def fail(message):
    raise ValueError(message)


def exact(obj, keys):
    if type(obj) is not dict or set(obj) != set(keys):
        fail("unexpected or missing fields")


def point(p, w, h):
    if type(p) is not list or len(p) != 2 or any(type(a) is not int for a in p):
        fail("integer anchor required")
    if not (0 <= p[0] < w and 0 <= p[1] < h):
        fail("anchor outside canvas")
    return tuple(p)


def raster(entry, w, h):
    try:
        data = base64.b64decode(entry["rgbaBase64"], validate=True)
    except (ValueError, binascii.Error, TypeError):
        fail("invalid base64")
    if len(data) != w*h*4 or hashlib.sha256(data).hexdigest() != entry["sha256"]:
        fail("raster length or sha256 mismatch")
    return data


def pixels(data, w, h, anchor):
    if any(a not in (0, 255) for a in data[3::4]):
        return None, "partial-alpha"
    ax, ay = anchor
    out = {}
    for y in range(h):
        for x in range(w):
            i = (y*w+x)*4
            if data[i+3] == 255:
                if x in (0,w-1) or y in (0,h-1):
                    return None, "touches-canvas-edge"
                out[x-ax,y-ay] = tuple(data[i:i+3])
    return out, None


def compare(master, actual, anchor, w, h):
    ax, ay = anchor
    if any(not (0 < ax+x < w-1 and 0 < ay+y < h-1) for x,y in master):
        return {"status":"abstain","reason":"expected-master-may-clip"}
    if not actual:
        result = {"status":"mismatch","missing":len(master),"extra":0,"recolored":0,
                  "exactShift":None,"examples":[{"kind":"missing","xy":[ax+x,ay+y]} for x,y in sorted(master,key=lambda p:(p[1],p[0]))[:12]]}
        return result
    missing = master.keys()-actual.keys()
    extra = actual.keys()-master.keys()
    color = [p for p in master.keys() & actual.keys() if master[p]!=actual[p]]
    shifts=[]
    if len(master)==len(actual) and (missing or extra):
        for dy in range(-2,3):
            for dx in range(-2,3):
                if dx==dy==0:
                    continue
                if all(actual.get((x+dx,y+dy))==rgb for (x,y),rgb in master.items()):
                    shifts.append([dx,dy])
    entries=[]
    for kind, group in (("missing",missing),("extra",extra),("recolored",color)):
        for p in sorted(group,key=lambda p:(p[1],p[0]))[:12]:
            x,y=p
            row={"kind":kind,"xy":[ax+x,ay+y]}
            if kind=="recolored":
                row.update(expected=list(master[p]),actual=list(actual[p]))
            entries.append(row)
    return {"status":"match" if not (missing or extra or color) else "mismatch",
            "missing":len(missing),"extra":len(extra),"recolored":len(color),
            "exactShift":shifts[0] if len(shifts)==1 else None,"examples":entries[:12]}


def analyze(payload):
    exact(payload,{"version","width","height","track","master","samples"})
    w,h=payload["width"],payload["height"]
    if type(payload["version"]) is not int or payload["version"]!=1 or any(type(n) is not int or not 3<=n<=MAX_SIDE for n in (w,h)):
        fail("version or dimensions")
    track=payload["track"]
    if type(track) is not str or not 1<=len(track)<=80:
        fail("track")
    master=payload["master"]
    exact(master,{"anchor","rgbaBase64","sha256"})
    ma=point(master["anchor"],w,h)
    source=raster(master,w,h)
    expected,reason=pixels(source,w,h,ma)
    if reason or not expected:
        fail("master must be non-empty, binary alpha and fully inside canvas")
    samples=payload["samples"]
    if type(samples) is not list or not 1<=len(samples)<=MAX_SAMPLES:
        fail("samples")
    seen=set()
    output=[]
    for s in samples:
        if type(s) is not dict:
            fail("sample")
        i=s.get("index")
        if type(i) is not int or not 0<=i<=239 or i in seen:
            fail("unique frame index required")
        seen.add(i)
        if s.get("state")=="unknown":
            exact(s,{"index","state","reason"})
            if s["reason"] not in ("intentional-change","non-translation-pose","unavailable","hidden-intentional","unreviewed"):
                fail("unknown reason")
            out={"status":"abstain","reason":s["reason"]}
        elif s.get("state")=="unexpected-hidden":
            exact(s,{"index","state"})
            out={"status":"mismatch","reason":"declared-required-layer-hidden"}
        elif s.get("state")=="observed":
            exact(s,{"index","state","anchor","sha256","rgbaBase64"})
            a=point(s["anchor"],w,h)
            data=raster(s,w,h)
            actual,reason=pixels(data,w,h,a)
            out={"status":"abstain","reason":reason} if reason else compare(expected,actual,a,w,h)
            out["sha256"]=s["sha256"]
        else:
            fail("sample state")
        output.append({"index":i,**out})
    return {"version":1,"track":track,"masterSha256":master["sha256"],
            "masterVisiblePixels":len(expected),
            "summary":{status:sum(s["status"]==status for s in output) for status in ("match","mismatch","abstain")},
            "samples":output,"scope":"declared-rigid-isolated-layer; no anatomy, art, composite, or automatic repair"}


def strict_pairs(pairs):
    d={}
    for k,v in pairs:
        if k in d:
            fail("duplicate key")
        d[k]=v
    return d


if __name__=="__main__":
    try:
        raw=sys.stdin.buffer.read(MAX_BYTES+1)
        if len(raw)>MAX_BYTES:
            fail("input too large")
        result=analyze(json.loads(raw,object_pairs_hook=strict_pairs))
        print(json.dumps(result,separators=(",",":"),allow_nan=False))
    except (ValueError, TypeError, KeyError, OverflowError, RecursionError) as ex:
        print(str(ex),file=sys.stderr)
        sys.exit(2)
