"""Bounded read-only sequence QA for a *reviewed* pixel grid and approved palette.

Neither detector infers a native lattice, creates artwork, edits pixels nor
establishes that a temporal color excursion is an artistic error.
"""
import hashlib
import numpy as np

MAX_SIDE = 512
MAX_PIXELS = 1024 * 1024
MAX_FRAMES = 8


def _frames(frames, minimum=1):
    if not isinstance(frames, (list, tuple)) or not minimum <= len(frames) <= MAX_FRAMES:
        raise ValueError("frame count")
    first = frames[0]
    if not isinstance(first, np.ndarray) or first.ndim != 3 or first.shape[2] != 4:
        raise ValueError("RGBA shape")
    h, w, _ = first.shape
    if not (1 <= w <= MAX_SIDE and 1 <= h <= MAX_SIDE and w*h*len(frames) <= MAX_PIXELS):
        raise ValueError("frame budget")
    if not all(isinstance(f, np.ndarray) and f.shape == first.shape and f.dtype == np.uint8 for f in frames):
        raise ValueError("RGBA frame mismatch")
    # Fully transparent RGB carries no visible evidence; caller's buffers unchanged.
    canonical = []
    for f in frames:
        c = np.array(f, order="C", copy=True)
        c[c[:, :, 3] == 0] = 0
        canonical.append(c)
    return canonical


def _fraction(n, d):
    return round(n/d, 6) if d else 0.0


def grid_sequence_report(frames, scale, phase_x=0, phase_y=0):
    """Verify a user-selected square lattice shared by equal-sized RGBA frames.

    Candidate crop retains every complete logical cell, not per-frame tight bounds.
    Nontransparent exterior, nonmajority blocks and excessive damage abstain.
    An exact, structurally informative frame is required as corroborating evidence
    for the chosen lattice; harmonics are NOT ruled out. Hashes describe canonical
    strict-majority samples, never applied edits. Frame ordinals are zero-based.
    """
    if type(scale) is not int or not 2 <= scale <= 16:
        raise ValueError("scale")
    if any(type(p) is not int or not 0 <= p < scale for p in (phase_x, phase_y)):
        raise ValueError("phase")
    images = _frames(frames)
    h, w, _ = images[0].shape
    nw, nh = (w-phase_x)//scale, (h-phase_y)//scale
    if nw < 3 or nh < 3:
        raise ValueError("reviewed lattice must cover at least 3 by 3 complete cells")
    right, bottom = phase_x+nw*scale, phase_y+nh*scale
    reports = []
    anchors = []
    for i, rgba in enumerate(images):
        packed = rgba.view("<u4").reshape(h, w)
        inside = packed[phase_y:bottom, phase_x:right]
        exterior_visible = int(np.count_nonzero(packed)-np.count_nonzero(inside))
        blocks = inside.reshape(nh, scale, nw, scale).transpose(0, 2, 1, 3).reshape(nh, nw, scale*scale)
        area = scale*scale
        # The median equals any strict-majority value; never pick a tie or average.
        medians = np.partition(blocks, area//2, axis=-1)[:, :, area//2]
        matched = blocks == medians[:, :, None]
        count = matched.sum(axis=-1)
        unresolved = count*2 <= area
        unresolved_count = int(unresolved.sum())
        changed = int((~matched).sum())
        alpha_changed = int(np.count_nonzero((blocks >> 24) != (medians[:, :, None] >> 24)))
        visible_union = int(np.count_nonzero((blocks != 0) | (medians[:, :, None] != 0)))
        xcoords = int(np.count_nonzero(np.any(inside[:, 1:] != inside[:, :-1], axis=0)))
        ycoords = int(np.count_nonzero(np.any(inside[1:, :] != inside[:-1, :], axis=1)))
        colors = np.unique(medians[medians != 0])
        anchor = (not exterior_visible and not changed and xcoords >= 3 and ycoords >= 3
                  and len(colors) >= 2)
        if anchor:
            anchors.append(i)
        reasons = []
        if exterior_visible:
            reasons.append("visible-outside-complete-grid")
        if unresolved_count:
            reasons.append("nonmajority-blocks")
        if changed > visible_union*.08:
            reasons.append("changed-visible-budget")
        if alpha_changed > visible_union*.03:
            reasons.append("alpha-change-budget")
        status = "abstain" if reasons else ("repair-review" if changed else "exact-compatible")
        locs = np.argwhere(count != area)
        examples = [{"cell": [int(x), int(y)], "majorityVotes": int(count[y, x]),
                     "unresolved": bool(unresolved[y, x])} for y, x in locs[:8]]
        # Do not present a hash for an invalid candidate. A median of unresolved
        # blocks is not a reconstruction.
        native_hash = hashlib.sha256(medians.astype("<u4", copy=False).tobytes()).hexdigest() if not reasons else None
        reports.append({"index":i, "status":status, "reasons":reasons,
                        "visibleOutsideCrop":exterior_visible, "informativeExactAnchor":bool(anchor),
                        "nonUniformBlocks":int(np.count_nonzero(count != area)),
                        "unresolvedBlocks":unresolved_count,
                        "changedPixelsAgainstCandidate":changed if not unresolved_count else None,
                        "alphaChangedPixelsAgainstCandidate":alpha_changed if not unresolved_count else None,
                        "visibleUnionPixels":visible_union if not unresolved_count else None,
                        "changedVisibleFraction":_fraction(changed,visible_union) if not unresolved_count else None,
                        "nativeRgbaSha256":native_hash,"blockExamples":examples})
    if not anchors or any(f["status"] == "abstain" for f in reports):
        status = "abstain"
    elif any(f["status"] == "repair-review" for f in reports):
        status = "repair-review"
    else:
        status = "exact-compatible"
    return {"status":status, "scale":scale, "phaseX":phase_x, "phaseY":phase_y,
            "crop":{"x":phase_x,"y":phase_y,"width":nw*scale,"height":nh*scale},
            "nativeWidth":nw,"nativeHeight":nh, "informativeExactAnchorFrames":anchors,
            "latticeInference":False, "harmonicAmbiguityResolved":False, "frames":reports}


def _palette_rgb(colors):
    if not isinstance(colors, (tuple, list)) or not 1 <= len(colors) <= 256:
        raise ValueError("approved palette")
    parsed = []
    for rgb in colors:
        if (not isinstance(rgb, (list, tuple)) or len(rgb) != 3 or
                any(type(x) is not int or not 0 <= x <= 255 for x in rgb)):
            raise ValueError("approved RGB")
        parsed.append((rgb[0] << 16) | (rgb[1] << 8) | rgb[2])
    if len(set(parsed)) != len(parsed):
        raise ValueError("duplicate approved RGB")
    return np.array(sorted(parsed), dtype=np.uint32)


def _rgb(frame):
    rgb = frame[:, :, :3].astype(np.uint32)
    return (rgb[:, :, 0]<<16) | (rgb[:, :, 1]<<8) | rgb[:, :, 2]


def palette_sequence_report(frames, approved_palette, *, loop=False):
    """Palette membership + local A-B-A excursions in chronological frames.

    Palette membership includes partial-alpha (visible) RGB. Temporal excursion
    requires the center opaque in all 3 frames. A stricter isolated excursion
    requires all 8 surrounding RGBA samples stable and at least four neighbors
    matching the returned center value in both endpoint frames. Edges do not
    count as isolated because their neighborhoods are incomplete. RGB proximity
    uses maximum channel difference <= 24 (not perceptual distance).
    No automatic correction, registration, or intention claim.
    """
    if type(loop) is not bool:
        raise ValueError("loop")
    images = _frames(frames, 3)
    approved = _palette_rgb(approved_palette)
    h,w,_ = images[0].shape
    rgbs = [_rgb(f) for f in images]
    outside = [(f[:,:,3]>0) & (~np.isin(r, approved)) for f,r in zip(images,rgbs)]
    frame_reports=[]
    for i,(f,r,o) in enumerate(zip(images,rgbs,outside)):
        colors, counts = np.unique(r[o], return_counts=True)
        order = np.argsort(-counts, kind="stable")[:8]
        frame_reports.append({"index":i, "visiblePixels":int(np.count_nonzero(f[:,:,3])),
                              "outOfPalettePixels":int(o.sum()),"outOfPaletteColors":len(colors),
                              "examples":[{"color":f"#{int(colors[j]):06x}","pixels":int(counts[j])} for j in order]})
    triples=[]
    mids=range(len(images)) if loop else range(1,len(images)-1)
    for i in mids:
        prior=(i-1)%len(images)
        after=(i+1)%len(images)
        a,b,c = images[prior], images[i], images[after]
        stable=np.all(a==b, axis=-1)&np.all(b==c, axis=-1)
        trip = ((a[:,:,3]==255)&(b[:,:,3]==255)&(c[:,:,3]==255)&
                (rgbs[prior]==rgbs[after])&(rgbs[prior]!=rgbs[i]))
        subtle=np.max(np.abs(a[:,:,:3].astype(np.int16)-b[:,:,:3].astype(np.int16)),axis=-1)<=24
        isolation=np.zeros((h,w), dtype=bool)
        if h>=3 and w>=3:
            core=a[1:-1,1:-1]
            neighbor_stable=np.ones((h-2,w-2),dtype=bool)
            similar=np.zeros((h-2,w-2),dtype=np.uint8)
            for dy in (-1,0,1):
                for dx in (-1,0,1):
                    if dx==dy==0:
                        continue
                    sl=(slice(1+dy,h-1+dy),slice(1+dx,w-1+dx))
                    neighbor_stable &= stable[sl]
                    similar += np.all(a[sl]==core,axis=-1)
            isolation[1:-1,1:-1]=neighbor_stable & (similar>=4)
        isolated=trip&isolation
        # Strong review candidates: approved, opaque, spatially stable color
        # departed subtly into a non-approved value, then returned.
        review=isolated&subtle&outside[i]&~outside[prior]
        examples=[]
        for y,x in np.argwhere(review)[:12]:
            examples.append({"x":int(x),"y":int(y),
                             "from":f"#{int(rgbs[prior][y,x]):06x}",
                             "middle":f"#{int(rgbs[i][y,x]):06x}"})
        triples.append({"frames":[prior,i,after],"opaqueColorExcursions":int(trip.sum()),
                        "isolatedExcursions":int(isolated.sum()),
                        "isolatedSubtleOutOfPaletteCandidates":int(review.sum()),"reviewExamples":examples})
    return {"frames":frame_reports,"triples":triples,"loop":loop,
            "approvedPaletteColors":len(approved),"automaticCorrection":False,
            "interpretation":"review-only; movement or intentional effects may cause excursions"}
