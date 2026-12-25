"""Bounded evidence-only critic for an explicitly reviewed native region.

JSON bytes in/out; no files, network, image decoding, drawing, model, or art
scoring. A user/independent reviewer must have approved the mask as safe for
isolated colour cleanup, not merely identified an object's material. Explicit
protected pixels can preserve intentional one-pixel highlights/eyes, etc.
"""
import base64
import collections
import hashlib
import json
import re
import sys

MAX_SIDE = 512
MAX_INPUT = 3 * 1024 * 1024
MAX_EDITS = 32
ACTION = 'isolated-color'
HEX = re.compile(r'#[0-9a-f]{6}\Z')
SHA = re.compile(r'[0-9a-f]{64}\Z')
CODE = re.compile(r'[a-z][a-z0-9-]{0,47}\Z')


def require(ok, message):
    if not ok:
        raise ValueError(message)


def exact_fields(obj, fields, name):
    require(type(obj) is dict and set(obj) == set(fields), 'invalid ' + name + ' fields')


def raw_base64(value, length, name):
    require(type(value) is str and len(value) == 4 * ((length + 2) // 3), 'invalid ' + name + ' length')
    try:
        b = base64.b64decode(value, validate=True)
    except Exception as exc:
        raise ValueError('invalid ' + name + ' base64') from exc
    require(len(b) == length and base64.b64encode(b).decode('ascii') == value, 'noncanonical ' + name)
    return b


def duplicate_safe(pairs):
    obj = {}
    for key, value in pairs:
        require(key not in obj, 'duplicate JSON key')
        obj[key] = value
    return obj


def sha(data):
    return hashlib.sha256(data).hexdigest()


def rgb_hex(rgb):
    return '#' + rgb.hex()


def detector(request):
    exact_fields(request, ['version', 'source', 'rgbaBase64', 'reviewMaskBase64', 'protectedMaskBase64', 'palette', 'complaints'], 'request')
    require(type(request['version']) is int and request['version'] == 1, 'invalid version')
    source = request['source']
    exact_fields(source, ['sha256', 'width', 'height'], 'source')
    w, h = source['width'], source['height']
    require(type(w) is int and type(h) is int and 1 <= w <= MAX_SIDE and 1 <= h <= MAX_SIDE, 'invalid native canvas dimensions')
    require(type(source['sha256']) is str and SHA.fullmatch(source['sha256']), 'invalid source sha256')
    pixels = w * h
    rgba = raw_base64(request['rgbaBase64'], pixels * 4, 'rgba')
    require(sha(rgba) == source['sha256'], 'source sha256 mismatch')
    review = raw_base64(request['reviewMaskBase64'], pixels, 'review mask')
    protected = raw_base64(request['protectedMaskBase64'], pixels, 'protected mask')
    require(all(v in (0, 1) for v in review) and all(v in (0, 1) for v in protected), 'masks must contain only 0/1')
    # Palette is the reviewed material's explicitly permitted colour list. It
    # is not inferred from an entire sprite, so unrelated material ramps are
    # excluded from the neighbourhood even when a similar RGB is available.
    palette = request['palette']
    require(type(palette) is list and 1 <= len(palette) <= 256 and all(type(c) is str and HEX.fullmatch(c) for c in palette), 'invalid reviewed palette')
    require(len(palette) == len(set(palette)), 'duplicate palette color')
    allowed = {bytes.fromhex(c[1:]) for c in palette}
    complaints = request['complaints']
    require(type(complaints) is list and 1 <= len(complaints) <= 16 and all(type(c) is str and CODE.fullmatch(c) for c in complaints), 'invalid complaint codes')
    require(len(complaints) == len(set(complaints)), 'duplicate complaint code')
    abstentions = [{'code': c, 'reason': 'unsupported-complaint'} for c in complaints if c != ACTION]
    counts = dict.fromkeys(['reviewedCenters', 'border', 'protectedNeighborhood', 'outsideReviewedRegion', 'nonOpaqueNeighborhood', 'paletteMismatch', 'connectedDetail', 'ambiguousNeighborhood', 'actionable', 'deferredBudget'], 0)
    edits, details = [], []
    if ACTION in complaints:
        for y in range(h):
            for x in range(w):
                p = y * w + x
                if not review[p]:
                    continue
                counts['reviewedCenters'] += 1
                if x == 0 or y == 0 or x == w - 1 or y == h - 1:
                    counts['border'] += 1
                    continue
                neighborhood = [p + dy * w + dx for dy in (-1, 0, 1) for dx in (-1, 0, 1)]
                if any(protected[q] for q in neighborhood):
                    counts['protectedNeighborhood'] += 1
                    continue
                if any(not review[q] for q in neighborhood):
                    counts['outsideReviewedRegion'] += 1
                    continue
                if any(rgba[q * 4 + 3] != 255 for q in neighborhood):
                    counts['nonOpaqueNeighborhood'] += 1
                    continue
                old = rgba[p * 4:p * 4 + 3]
                neighbors = [rgba[q * 4:q * 4 + 3] for q in neighborhood if q != p]
                if old not in allowed or any(c not in allowed for c in neighbors):
                    counts['paletteMismatch'] += 1
                    continue
                if old in neighbors:
                    counts['connectedDetail'] += 1
                    continue
                # Strong majority (at least 7 of all eight neighbours), all
                # sampled colours belong to the explicit material palette.
                # Never merge groups of two or more pixels or guess a tone.
                histogram = collections.Counter(neighbors)
                target, support = max(histogram.items(), key=lambda item: (item[1], item[0]))
                if support < 7:
                    counts['ambiguousNeighborhood'] += 1
                    continue
                counts['actionable'] += 1
                if len(edits) == MAX_EDITS:
                    counts['deferredBudget'] += 1
                    continue
                edit = {'x': x, 'y': y, 'from': rgb_hex(old), 'to': rgb_hex(target)}
                edits.append(edit)
                details.append({**edit, 'neighborSupport': support, 'sourceOccurrencesAmongNeighbors': 0})
        if not edits:
            abstentions.append({'code': ACTION, 'reason': 'no-high-confidence-reviewed-isolated-pixel'})
    mask_sha = sha(review)
    command = None if not edits else {'version': 1, 'operation': 'recolor-isolated-pixel', 'source': source,
        'reviewMaskSha256': mask_sha, 'edits': edits}
    return {'version': 1, 'source': source, 'reviewMaskSha256': mask_sha, 'command': command,
            'evidence': {'protectedMaskSha256': sha(protected), 'palette': palette, 'minimumNeighborSupport': 7,
                'maximumCommandEdits': MAX_EDITS, 'counts': counts, 'pixelContexts': details,
                'scope': 'explicit-reviewed-interior-color-only', 'automaticArtScore': False, 'sourceMutated': False},
            'abstentions': abstentions}


def main():
    try:
        raw = sys.stdin.buffer.read(MAX_INPUT + 1)
        require(len(raw) <= MAX_INPUT, 'input too large')
        request = json.loads(raw, object_pairs_hook=duplicate_safe, parse_constant=lambda _: (_ for _ in ()).throw(ValueError('nonfinite JSON number')))
        result = detector(request)
        # JSON-only evidence, deterministic order; compact output.
        print(json.dumps(result, ensure_ascii=True, separators=(',', ':')))
    except (ValueError, TypeError, UnicodeError, RecursionError) as exc:
        print('critic detector: ' + str(exc), file=sys.stderr)
        return 2
    return 0


if __name__ == '__main__':
    sys.exit(main())
