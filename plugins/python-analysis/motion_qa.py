"""Temporal raster evidence, not an anatomical or artistic judge.

No IO, writes or automatic repairs. Each alleged isolated alpha defect must be
supported by matching native RGBA before/after and an unchanged surrounding
one-pixel ring. Contacts are only measured from explicitly nominated visible
sole pixels, not inferred from silhouette bottoms or skeletal joints.
"""
import math
import re
import numpy as np
import cv2

MAX_SIDE = 512
MAX_FRAMES = 8
MAX_PIXELS = 1024 * 1024
MAX_COMPONENTS_INSPECTED = 256
MAX_EXAMPLES_PER_FRAME = 12
PHASE_LABEL = re.compile(r"[A-Za-z0-9][A-Za-z0-9_-]{0,31}")


def _point(value, low=-4096, high=4096, integer=False):
    if not isinstance(value, list) or len(value) != 2 or not all(
        type(v) in ((int,) if integer else (int, float)) and
        math.isfinite(v) and low <= v <= high for v in value
    ):
        raise ValueError("point")
    return value


def _same(a, b):
    # Source transparent RGB is not visually observable.
    return (a[:, :, 3] == b[:, :, 3]) & (
        (a[:, :, 3] == 0) | np.all(a[:, :, :3] == b[:, :, :3], axis=2))


def _transition(a, b, i, j):
    covered = int(np.count_nonzero((a[:, :, 3] > 0) | (b[:, :, 3] > 0)))
    changed = int(np.count_nonzero(~_same(a, b)))
    return {"from": i, "to": j, "coveredPixels": covered, "changedPixels": changed,
            "changedFraction": round(changed / covered, 6) if covered else None}


def _temporal(before, mid, after, index, maximum, binary_alpha):
    stable = _same(before, after)
    same = _same(before, mid)
    a, b = before[:, :, 3], mid[:, :, 3]
    # Deliberately do not diagnose RGB-only changes: blinking or lighting may
    # legitimately replace one opaque color for a single frame.
    delta = stable & (a != b)
    stable_ring = stable & same
    count, labels, stats, _ = cv2.connectedComponentsWithStats(
        np.ascontiguousarray(delta.astype(np.uint8)), connectivity=8)
    eligible = np.flatnonzero(stats[1:, 4] <= maximum) + 1
    h, w = delta.shape
    examples, candidates, inspected = [], 0, 0
    for i in eligible[:MAX_COMPONENTS_INSPECTED]:
        x, y, bw, bh, area = map(int, stats[i])
        inspected += 1
        # A clipped component or ring cannot prove what continues off canvas.
        if x == 0 or y == 0 or x + bw >= w or y + bh >= h:
            continue
        sl = np.s_[y-1:y+bh+1, x-1:x+bw+1]
        component = (labels[sl] == i)
        ring = (cv2.dilate(component.astype(np.uint8), np.ones((3, 3), np.uint8)) != 0) & ~component
        if not np.all(stable_ring[sl][ring]):
            continue
        old, new = a[sl][component], b[sl][component]
        if np.all(old == 0) and np.all(new > 0):
            kind = "transient-addition"
        elif np.all(old > 0) and np.all(new == 0):
            kind = "transient-removal"
        elif binary_alpha and np.all((old == 0) | (old == 255)) and np.all((new > 0) & (new < 255)):
            kind = "transient-partial-alpha"
        else:
            continue
        candidates += 1
        if len(examples) < MAX_EXAMPLES_PER_FRAME:
            yy, xx = np.nonzero(component)
            examples.append({"index": index, "kind": kind, "pixels": area,
                             "bounds": [x, y, bw, bh],
                             "coordinates": [[int(u+x-1), int(v+y-1)] for v, u in zip(yy, xx)],
                             "stableRingPixels": int(np.count_nonzero(ring))})
    return {"index": index, "candidateCount": candidates, "examinedSmallChanges": inspected,
            "eligibleSmallChanges": int(eligible.size), "truncated": bool(eligible.size > inspected or candidates > len(examples)),
            "examples": examples}


def _pivot_report(pivots, indices, width, height):
    if not isinstance(pivots, list) or len(pivots) != len(indices):
        raise ValueError("pivots")
    anchor = next((p for p in pivots if p is not None), None)
    rows = []
    for index, p in zip(indices, pivots):
        if p is None:
            rows.append({"index": index, "pivot": None, "delta": None})
            continue
        _point(p, -MAX_SIDE, MAX_SIDE)
        # Values outside canvas are valid authored pivots, not raster defects.
        rows.append({"index": index, "pivot": p,
                     "delta": [round(p[d]-anchor[d], 6) for d in range(2)]})
    return {"reference": anchor, "samples": rows,
            "changedCount": sum(r["delta"] is not None and any(r["delta"]) for r in rows),
            "unknownCount": sum(r["pivot"] is None for r in rows)}


def _contacts(tracks, frames, indices):
    if not isinstance(tracks, list) or len(tracks) > 4:
        raise ValueError("contact tracks")
    by_index = dict(zip(indices, frames))
    ordinal = {idx: i for i, idx in enumerate(indices)}
    reports, names = [], set()
    for track in tracks:
        if not isinstance(track, dict) or set(track) != {"name", "tolerance", "colors", "samples"}:
            raise ValueError("contact track")
        name, tolerance, colors, samples = (track[k] for k in ("name", "tolerance", "colors", "samples"))
        if not isinstance(name, str) or not 1 <= len(name) <= 64 or name in names:
            raise ValueError("contact name")
        names.add(name)
        if type(tolerance) not in (int, float) or not math.isfinite(tolerance) or not 0 <= tolerance <= 64:
            raise ValueError("contact tolerance")
        if not isinstance(colors, list) or not 1 <= len(colors) <= 16:
            raise ValueError("sole palette")
        if not all(isinstance(c, list) and len(c) == 3 and all(type(v) is int and 0 <= v <= 255 for v in c) for c in colors):
            raise ValueError("sole palette")
        color_set = {tuple(c) for c in colors}
        if not isinstance(samples, list) or not 2 <= len(samples) <= len(frames):
            raise ValueError("contact samples")
        rows, points, last = [], [], -1
        for s in samples:
            if not isinstance(s, dict) or set(s) != {"index", "sole", "world", "anchor"}:
                raise ValueError("contact sample")
            idx = s["index"]
            if type(idx) is not int or idx not in by_index or ordinal[idx] <= last:
                raise ValueError("contact sample order")
            last = ordinal[idx]
            root = _point(s["world"])
            anchor = _point(s["anchor"], -MAX_SIDE, MAX_SIDE)
            p = s["sole"]
            pos, reason = None, None
            if p is None:
                reason = "not-nominated-or-occluded"
            else:
                x, y = _point(p, 0, MAX_SIDE-1, integer=True)
                image = by_index[idx]
                h, w = image.shape[:2]
                if not (x < w and y < h):
                    raise ValueError("sole outside canvas")
                if y == h-1:
                    reason = "edge-contact-cannot-prove-sole"
                elif image[y, x, 3] != 255:
                    reason = "sole-not-opaque"
                elif tuple(map(int, image[y, x, :3])) not in color_set:
                    reason = "sole-color-not-matched"
                elif image[y+1, x, 3] != 0:
                    reason = "sole-lower-edge-not-exposed"
                else:
                    pos = [round(root[d] + p[d] - anchor[d], 6) for d in range(2)]
                    points.append((idx, pos))
            rows.append({"index": idx, "sole": p, "worldSole": pos, "reason": reason})
        # World drift is reported against the first *observed* sample.
        # Never imply unseen samples are stationary or synthesize locations.
        worst, drift = None, None
        if len(points) >= 2:
            origin = points[0][1]
            worst, drift = max(((idx, math.hypot(pos[0]-origin[0], pos[1]-origin[1]))
                                for idx, pos in points), key=lambda item: item[1])
            drift = round(drift, 6)
        reports.append({"name": name, "tolerance": tolerance, "samples": rows,
                        "observed": len(points), "unknown": len(rows)-len(points),
                        "status": "unknown" if len(points)<2 else "partial" if len(points)<len(rows) else "measured",
                        "maxWorldDrift": drift, "worstIndex": worst,
                        "exceedsTolerance": None if drift is None else drift > tolerance})
    return reports



def _phase_boundary_samples(phases, frame_reports, transitions, boundary):
    """Use only interior repetitions of the same ordered, declared phase pair.

    One independent half-cycle is useful for an eight-frame run. Do not count
    neighbors sharing either seam endpoint, overlapping comparator pairs, or
    empty reference frames as independent samples. Labels are supplied by the
    caller (e.g. an authored rig/gait); no phase or semantic inference occurs.
    """
    pair = (phases[-1], phases[0])
    used = {boundary["from"], boundary["to"]}
    samples = []
    for pos, transition in enumerate(transitions):
        if (phases[pos], phases[pos+1]) != pair or transition["changedFraction"] is None:
            continue
        if not frame_reports[pos]["visible"] or not frame_reports[pos+1]["visible"]:
            continue
        ends = {transition["from"], transition["to"]}
        if ends & used:
            continue
        samples.append(transition)
        used |= ends
    reason = ("empty-boundary" if boundary["changedFraction"] is None else
              "insufficient-independent-pair" if not samples else None)
    return {"fromPhase": pair[0], "toPhase": pair[1], "samples": samples,
            "status": "measured" if reason is None else "abstain",
            "reason": reason}


def analyze_motion(frames, indices, options=None):
    """Analyze a single ordered clip of 1–8 native RGBA frames; return JSON-safe dict.

    Optional pivots are metadata only. Contacts are opt-in with explicit reviewed
    points, allowed RGB, world position and authored anchors. Only a lower edge
    visible on the composite is comparable. All temporal findings are review
    candidates; intentional effects can legitimately violate these heuristics.
    Optional phases are caller-declared labels for the complete looping clip.
    They restrict boundary evidence to disjoint same-phase-pair transitions,
    not a median over distinct movement phases. Missing comparable evidence
    abstains instead of falling back to the misleading aggregate.
    """
    if options is None:
        options = {}
    if not isinstance(options, dict) or set(options) - {"loop", "maxArtifactPixels", "binaryAlpha", "pivots", "contactTracks", "phases"}:
        raise ValueError("options")
    loop, maximum, binary_alpha = options.get("loop", True), options.get("maxArtifactPixels", 2), options.get("binaryAlpha", False)
    if type(loop) is not bool or type(binary_alpha) is not bool or type(maximum) is not int or not 1 <= maximum <= 4:
        raise ValueError("options")
    if not isinstance(frames, list) or not 1 <= len(frames) <= MAX_FRAMES or not isinstance(indices, list) or len(indices) != len(frames):
        raise ValueError("frames")
    if "phases" in options:
        phases = options["phases"]
        if (not loop or len(frames) < 2 or not isinstance(phases, list)
                or len(phases) != len(frames)
                or not all(isinstance(p, str) and PHASE_LABEL.fullmatch(p) for p in phases)):
            raise ValueError("phases need exactly one declared label per frame of a complete looping clip")
    else:
        phases = None
    if not all(type(i) is int and 0 <= i <= 239 for i in indices) or len(set(indices)) != len(indices):
        raise ValueError("indices")
    if not all(isinstance(f, np.ndarray) and f.dtype == np.uint8 and f.ndim == 3 and f.shape[-1] == 4 for f in frames):
        raise ValueError("native RGBA")
    h,w,_ = frames[0].shape
    if not 1 <= h <= MAX_SIDE or not 1 <= w <= MAX_SIDE or h*w*len(frames) > MAX_PIXELS or any(f.shape != frames[0].shape for f in frames):
        raise ValueError("frame dimensions/budget")
    cv2.setNumThreads(1)
    frame_reports = [{"index": i, "visible": int(np.count_nonzero(f[:, :, 3])),
                      "partialAlpha": int(np.count_nonzero((f[:, :, 3] > 0) & (f[:, :, 3] < 255)))}
                     for f, i in zip(frames, indices)]
    transitions = [_transition(a, b, i, j) for a, b, i, j in zip(frames, frames[1:], indices, indices[1:])]
    boundary = None
    if loop and len(frames) > 1:
        boundary = _transition(frames[-1], frames[0], indices[-1], indices[0])
        values = [t["changedFraction"] for t in transitions if t["changedFraction"] is not None]
        med, mad, limit, candidate = None, None, None, None
        # Without the optional labels, preserve the legacy aggregate exactly.
        # With labels, one independently sampled same-phase transition is useful
        # evidence; it is deliberately not treated as a reliable population.
        if phases is not None:
            phase_comparison = _phase_boundary_samples(phases, frame_reports, transitions, boundary)
            boundary["phaseComparison"] = phase_comparison
            values = [t["changedFraction"] for t in phase_comparison["samples"]]
            comparable = phase_comparison["status"] == "measured"
        else:
            comparable = len(values) >= 3 and boundary["changedFraction"] is not None
        if comparable:
            med = float(np.median(values))
            mad = float(np.median(np.abs(np.array(values)-med)))
            # Require both absolute and multiplicative separation and robust
            # deviation. A deliberately hard cut can still be a valid clip.
            limit = max(med * 1.25, med + .15, med + 4 * max(mad, .025))
            candidate = boundary["changedFraction"] > limit
        boundary.update(interiorMedian=round(med,6) if med is not None else None,
                        interiorMAD=round(mad,6) if mad is not None else None,
                        reviewThreshold=round(limit,6) if limit is not None else None,
                        outlierCandidate=candidate)
    temporal = []
    if len(frames) >= 3:
        for pos in (range(len(frames)) if loop else range(1, len(frames)-1)):
            temporal.append(_temporal(frames[pos-1], frames[pos], frames[(pos+1)%len(frames)],
                                      indices[pos], maximum, binary_alpha))
    pivot = _pivot_report(options["pivots"], indices, w, h) if "pivots" in options else None
    return {"width": w, "height": h, "loop": loop, "binaryAlphaPolicy": binary_alpha,
            "frames": frame_reports, "transitions": transitions, "boundary": boundary,
            "temporal": {"maxArtifactPixels": maximum, "frames": temporal,
                         "candidateCount": sum(r["candidateCount"] for r in temporal),
                         "truncated": any(r["truncated"] for r in temporal)},
            "pivot": pivot, "contacts": _contacts(options.get("contactTracks", []), frames, indices),
            "visualReview": "Human Review Required"}
