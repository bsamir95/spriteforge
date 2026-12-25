"""Bounded native anatomy evidence, not a semantic recognizer.

The host supplies authored pose joints, exact isolated layer masks and topmost
ownership for ordinary opaque layers. Unknown visibility is never treated as
missing artwork. Custom part roles need no specific humanoid naming scheme.
"""
import base64
import hashlib
import math
import re

import numpy as np
import cv2


def require(test):
    if not test:
        raise ValueError('invalid anatomy request')


def strict(obj, keys):
    require(isinstance(obj, dict) and set(obj) == set(keys))


def integer(value, lo, hi):
    require(type(value) is int and lo <= value <= hi)
    return value


def number(value, lo=0, hi=3000000):
    require(type(value) in (float, int) and math.isfinite(value) and lo <= value <= hi)
    return value


def point(value):
    require(isinstance(value, list) and len(value) == 2)
    return [number(v, -1000000, 1000000) for v in value]


def ident(value):
    require(isinstance(value, str) and re.fullmatch(r'[a-zA-Z0-9_-]{1,64}', value) and value != '__proto__')
    return value


def role_name(value):
    require(isinstance(value, str) and 1 <= len(value) <= 64)
    return value


def sha(value):
    require(isinstance(value, str) and re.fullmatch(r'[a-f0-9]{64}', value))
    return value


def decode(value, digest, length):
    raw = base64.b64decode(value, validate=True)
    require(len(raw) == length and hashlib.sha256(raw).hexdigest() == sha(digest))
    return np.frombuffer(raw, dtype=np.uint8)


def rounded(value):
    return round(float(value), 6) if value is not None else None


def nearest(mask, target):
    ys, xs = np.nonzero(mask)
    if not len(xs):
        return None
    return rounded(np.hypot(xs-target[0], ys-target[1]).min())


def separation(a, b):
    if not a.any() or not b.any():
        return None
    # Exact Euclidean distance between pixel centres, not antialiased contours.
    d = cv2.distanceTransform(np.ascontiguousarray((~a).astype(np.uint8)),
                              cv2.DIST_L2, cv2.DIST_MASK_PRECISE)
    return rounded(d[b].min())


def analyze(request):
    keys = ('command', 'width', 'height', 'scope', 'frames', 'options')
    strict(request, keys + ('proportionProfile',) if 'proportionProfile' in request else keys)
    require(request['command'] == 'anatomy')
    w, h = integer(request['width'], 1, 512), integer(request['height'], 1, 512)
    pixels = w*h
    scope = request['scope']
    require(scope in ('skeletal-pixel', 'declared-pixel-parts'))
    frames, options = request['frames'], request['options']
    strict(options, ('lengthTolerance', 'connectionTolerance', 'contactTolerance'))
    length_t = number(options['lengthTolerance'], 0, 1)
    connect_t = number(options['connectionTolerance'], 0, 16)
    contact_t = number(options['contactTolerance'], 0, 16)
    require(isinstance(frames, list) and 1 <= len(frames) <= 8 and pixels*len(frames) <= 1048576)
    require(all(isinstance(f, dict) and isinstance(f.get('bones'), list) and
                isinstance(f.get('parts'), list) and isinstance(f.get('contacts'), list) for f in frames))
    require(sum(len(f['bones']) for f in frames) <= 192 and sum(len(f['parts']) for f in frames) <= 128 and
            sum(len(f['contacts']) for f in frames) <= 128 and
            pixels*sum(len(f['parts']) for f in frames) <= 2097152)
    sources, reports = [], []
    last_position = None
    identities = None
    for frame in frames:
        strict(frame, ('index', 'position', 'durationMs', 'rgba', 'sha256', 'bones', 'parts', 'contacts'))
        index, pos = integer(frame['index'], 0, 239), integer(frame['position'], 0, 239)
        require(last_position is None or pos == last_position + 1)
        last_position = pos
        duration = integer(frame['durationMs'], 1, 60000)
        # Verify the native composited source, even though the anatomy geometry
        # uses isolated masks and does not attempt to segment the image itself.
        decode(frame['rgba'], frame['sha256'], pixels*4)
        sources.append({'index': index, 'rgbaSha256': frame['sha256']})
        bones, reports_bones, masks = {}, [], {}
        require(len(frame['bones']) <= 128)
        for b in frame['bones']:
            strict(b, ('boneId', 'parentId', 'point', 'restLength'))
            name = ident(b['boneId'])
            require(name not in bones)
            parent = None if b['parentId'] is None else ident(b['parentId'])
            if parent is None:
                require(b['restLength'] is None)
            else:
                number(b['restLength'])
            bones[name] = {'point': point(b['point']), 'parentId': parent, 'restLength': b['restLength']}
        require(scope != 'declared-pixel-parts' or not bones)
        for name, b in bones.items():
            parent, rest = b['parentId'], b['restLength']
            require(parent is None or parent in bones)
            seen, ancestor = {name}, parent
            while ancestor is not None:
                require(ancestor in bones and ancestor not in seen)
                seen.add(ancestor)
                ancestor = bones[ancestor]['parentId']
            length = math.dist(b['point'], bones[parent]['point']) if parent else None
            change = abs(length-rest)/rest if rest is not None and rest > 1e-9 else None
            candidate = bool((change is not None and abs(length-rest) > 1.0 and change > length_t) or
                             (rest is not None and rest <= 1e-9 and length > 1.0))
            reports_bones.append({'boneId': name, 'parentId': parent, 'point': b['point'],
                                  'restLength': rounded(rest), 'posedLength': rounded(length),
                                  'relativeDelta': rounded(change), 'candidate': candidate})
        reports_parts, by_bone, seen_roles, seen_layers = [], {}, set(), set()
        require(1 <= len(frame['parts']) <= 32)
        for p in frame['parts']:
            strict(p, ('role', 'boneId', 'minPixels', 'jointTolerance', 'layers', 'alpha', 'alphaSha256',
                       'sourcePixels', 'activeLayers', 'visiblePixels'))
            role, b_id = role_name(p['role']), p['boneId']
            require(role not in seen_roles)
            seen_roles.add(role)
            if b_id is not None:
                require(ident(b_id) in bones and b_id not in by_bone)
                by_bone[b_id] = role
            target = bones[b_id]['point'] if b_id is not None else None
            min_pixels = integer(p['minPixels'], 1, 262144)
            joint_t = number(p['jointTolerance'], 0, 16)
            require(isinstance(p['layers'], list) and 1 <= len(p['layers']) <= 8)
            for layer in p['layers']:
                strict(layer, ('layerId', 'rgbaSha256'))
                name = ident(layer['layerId'])
                require(name not in seen_layers)
                seen_layers.add(name)
                sha(layer['rgbaSha256'])
            source_pixels = integer(p['sourcePixels'], 0, pixels*len(p['layers']))
            active = integer(p['activeLayers'], 0, len(p['layers']))
            alpha = decode(p['alpha'], p['alphaSha256'], pixels).reshape(h, w)
            require(not np.any(alpha > 1))
            mask = alpha.astype(bool)
            placed = int(mask.sum())
            visible = p['visiblePixels']
            if visible is not None:
                integer(visible, 0, placed)
            if not active:
                state = 'hidden'
            elif not source_pixels:
                state = 'empty-source'
            elif not placed:
                state = 'placed-empty'
            elif visible is None:
                state = 'ambiguous-visibility'
            elif not visible:
                state = 'occluded'
            elif visible < placed:
                state = 'partly-occluded'
            else:
                state = 'visible'
            # For visible masks, distance is independent of the composited
            # overlay; uncertain linework is not called missing or detached.
            comparable = state in ('visible', 'partly-occluded') and active == len(p['layers'])
            masks[role] = (mask, comparable)
            joint = nearest(mask, target) if comparable and target is not None else None
            components = int(cv2.connectedComponents(np.ascontiguousarray(alpha), connectivity=8)[0])-1
            issues = []
            if active == len(p['layers']):
                if state in ('empty-source','placed-empty'):
                    issues.append(state)
                if comparable and placed < min_pixels:
                    issues.append('below-minimum')
                if joint is not None and joint > joint_t:
                    issues.append('joint-detached-candidate')
            reports_parts.append({'role': role, 'boneId': b_id, 'layers': p['layers'],
                                  'alphaSha256': p['alphaSha256'], 'sourcePixels': source_pixels,
                                  'placedPixels': placed, 'visiblePixels': visible, 'state': state,
                                  'components8': components, 'nearestJointDistance': joint, 'issues': issues})
        static_identity = [(p['role'], p['boneId'], [l['layerId'] for l in p['layers']]) for p in frame['parts']]
        if identities is not None:
            require(static_identity == identities)
        identities = static_identity
        connections = []
        for bone_id, child in by_bone.items():
            parent = by_bone.get(bones[bone_id]['parentId'])
            if parent is None:
                continue
            a, a_ok = masks[child]
            b, b_ok = masks[parent]
            gap = separation(a, b) if a_ok and b_ok else None
            connections.append({'child': child, 'parent': parent, 'distance': gap,
                                'candidate': gap > connect_t if gap is not None else None})
        contacts = []
        require(len(frame['contacts']) <= 64 and (scope != 'declared-pixel-parts' or not frame['contacts']))
        contact_ids = set()
        for c in frame['contacts']:
            strict(c, ('chainId', 'endBoneId', 'target', 'actual'))
            chain, end = ident(c['chainId']), ident(c['endBoneId'])
            require(end in bones and chain not in contact_ids and c['actual'] == bones[end]['point'])
            contact_ids.add(chain)
            target, actual = point(c['target']), point(c['actual'])
            error = math.dist(target, actual)
            end_role = by_bone.get(end)
            closest = nearest(masks[end_role][0], target) if end_role and masks[end_role][1] else None
            contacts.append({'chainId': chain, 'endBoneId': end, 'target': target, 'actual': actual,
                             'error': rounded(error), 'candidate': error > contact_t, 'endPartDistance': closest})
        count = sum(b['candidate'] for b in reports_bones) + sum(len(p['issues']) for p in reports_parts) + \
            sum(c['candidate'] is True for c in connections) + sum(c['candidate'] for c in contacts)
        reports.append({'index': index, 'position': pos, 'durationMs': duration, 'bones': reports_bones,
                        'parts': reports_parts, 'connections': connections, 'contacts': contacts, 'candidateCount': count})
    report = {'scope': scope, 'frames': reports, 'candidateCount': sum(f['candidateCount'] for f in reports),
              'visualReview': 'Human Review Required', 'semanticRecognition': False, 'groundContactInferred': False}
    if 'proportionProfile' in request:
        profile = request['proportionProfile']
        strict(profile, ('name', 'checks', 'restJoints'))
        name = role_name(profile['name'])
        require(scope == 'skeletal-pixel')
        require(isinstance(profile['restJoints'], list) and 1 <= len(profile['restJoints']) <= 128)
        rest = {}
        for joint in profile['restJoints']:
            strict(joint, ('boneId', 'point'))
            b = ident(joint['boneId'])
            require(b not in rest)
            rest[b] = point(joint['point'])
        require(all(set(rest) == {b['boneId'] for b in f['bones']} for f in frames))
        checks = []
        seen = set()
        require(isinstance(profile['checks'], list) and 1 <= len(profile['checks']) <= 16)
        for check in profile['checks']:
            strict(check, ('name', 'numerator', 'denominator', 'min', 'max'))
            label = role_name(check['name'])
            require(label not in seen)
            seen.add(label)
            low, high = number(check['min'], 0, 1000), number(check['max'], 0, 1000)
            require(low <= high)
            lengths = []
            for pair in (check['numerator'], check['denominator']):
                require(isinstance(pair, list) and len(pair) == 2 and all(ident(b) in rest for b in pair))
                lengths.append(math.dist(rest[pair[0]], rest[pair[1]]))
            numerator, denominator = lengths
            ratio = numerator/denominator if denominator > 1e-9 else None
            # Inclusive declared limits with small numeric guard on exact equalities.
            candidate = not (low-1e-9 <= ratio <= high+1e-9) if ratio is not None else None
            checks.append({**check, 'numeratorLength': rounded(numerator), 'denominatorLength': rounded(denominator),
                           'ratio': rounded(ratio), 'status': 'unknown' if candidate is None else
                           'outside-range' if candidate else 'within-range', 'candidate': candidate})
        report['proportionProfile'] = {'name': name, 'checks': checks,
                                       'candidateCount': sum(c['candidate'] is True for c in checks)}
    return {'protocol': 1, 'backend': 'opencv', 'mode': 'anatomy', 'width': w, 'height': h, 'sources': sources, 'report': report}
