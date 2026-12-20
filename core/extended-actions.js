import { humanoidFrame } from './humanoid-rig.js'

// Editable 32px pose recipes. Durations are gameplay data, not editor playback settings.
// [ms, hip drop, torso lean, near hand forward, near hand y, far hand forward, far hand y, wrist, marker]
const authored = [
  ['heavy-attack', false, [
    [140, 0, 0, 1, 22, 0, 23, -5],
    [210, .35, -13, -2, 18, -1, 21, -108],
    [130, -.2, -15, -2, 16, -1, 21, -125],
    [60, .1, 5, 3, 18, 1, 22, -22],
    [125, .85, 14, 4, 21, 1, 23, 22, 'heavy_impact'],
    [160, .35, 6, 2, 22, 0, 23, 38],
    [145, 0, 0, 1, 22, 0, 23, -5],
  ]],
  ['block', true, [
    [180, .68, -5, 1, 18, 1, 20, -20, 'guard_on'],
    [170, .85, -6, 1, 18.5, 1, 20.5, -15],
    [170, .75, -5, 1, 18, 1, 20, -20],
  ]],
  ['dodge', false, [
    [105, .6, 2, 1, 23, 0, 22, 0],
    [70, 1.55, 13, 2, 21, 0, 22, -15, 'dodge_start'],
    [85, 2.05, 21, 2, 22, 1, 21, -20],
    [110, 1.25, 9, 0, 23, 1, 22, -10],
    [140, 0, 0, 0, 23, 0, 23, 0, 'dodge_end'],
  ]],
  ['push', true, [
    [130, .5, 8, 3, 19, 3, 20, 0, 'push_contact'],
    [110, .95, 13, 4, 19, 3.5, 20, 0, 'push_drive'],
    [100, .3, 12, 4, 18.5, 3, 19.5, 0],
    [110, .65, 10, 3.5, 19, 3, 20, 0],
  ]],
  ['pull', true, [
    [145, .5, 5, 4, 20, 4, 20, 0, 'pull_grip'],
    [105, .85, -8, 2, 22, 2, 22, 0, 'pull_drive'],
    [95, .95, -12, 1, 22, 1, 23, 0],
    [115, .5, -5, 2.5, 21, 2, 21, 0],
  ]],
  ['sit', false, [
    [140, .35, -4, 0, 23, 0, 23, 0],
    [100, 1.3, -8, 1, 23, 1, 23, 0],
    [115, 2.6, -2, 2, 24, 1, 24, 0],
    [400, 3.2, 3, 2, 25, 2, 25, 0, 'seated'],
  ]],
  ['open', false, [
    [140, 0, 0, 0, 24, 0, 23, 0],
    [130, .3, 5, 2, 21, 0, 23, -15],
    [90, .55, 7, 4.5, 19, 0, 23, 0, 'open_contact'],
    [115, .4, 2, 3, 18, -1, 23, 12],
    [160, 0, 0, 0, 24, 0, 23, 0],
  ]],
  ['wave', false, [
    [110, 0, 0, 0, 23, 0, 24, 0],
    [130, -.25, -2, 1, 16, 0, 24, -30],
    [105, -.1, -3, 3, 13, 0, 24, 25],
    [105, -.25, -2, 1, 13, 0, 24, -30, 'wave_peak'],
    [105, -.1, -3, 3, 13, 0, 24, 25],
    [155, 0, 0, 0, 23, 0, 24, 0],
  ]],
  ['laugh', true, [
    [175, .1, -4, 2, 20, 0, 24, 0, 'laugh_beat'],
    [95, -.6, -8, 2, 19, 0, 23, 0],
    [100, .4, -2, 2, 21, 1, 23, 5],
    [120, -.35, -6, 2, 19, 0, 24, 0],
  ]],
  ['cry', true, [
    [240, .9, 8, 1, 16, 0, 23, 5],
    [170, 1.25, 12, 1, 15, 0, 22, 10, 'sob_beat'],
    [230, 1.05, 9, 0, 15, 0, 23, 8],
    [200, .75, 7, 1, 16, 1, 23, 5],
  ]],
  ['talk', true, [
    [185, 0, 0, 0, 23, 0, 24, 0],
    [160, .05, 2, 2, 21, 0, 24, -12, 'talk_beat'],
    [150, -.15, -2, 2, 19, 1, 22, -24],
    [180, 0, 1, 1, 22, 0, 24, 0],
  ]],
]
export const extendedActionTags = ['sprint', ...authored.map(([tag]) => tag), 'death']

export function appendExtendedActions(asset, scale, direction, limbs, axial = false) {
  const back = direction === 'up'
  const near = limbs.find(({ side }) => side === 'Near'), far = limbs.find(({ side }) => side === 'Far')
  const sword = asset.layers.find(({ name }) => name === 'Sword').id
  const prop = asset.layers.find(({ name }) => name === 'Hand prop').id
  const stand = { 'near-foot': [near.hip, 27], 'far-foot': [far.hip + (axial ? 0 : 2), 27] }
  const make = (tag, ms, targets, body, wrist, lean) =>
    humanoidFrame(asset.skeleton, scale, tag, ms, targets, body, wrist, lean, 0, true)
  const hide = (pose, keepSword = false) => {
    if (!keepSword) pose.overrides[sword] = { opacity: 0 }
    pose.overrides[prop] = { opacity: 0 }
    return pose
  }
  function append(tag, loop, poses) {
    asset.clips.push({ tag, direction, loop })
    asset.frames.push(...poses)
  }
  const foot = [[20, 27], [18, 27], [15, 27], [13, 25], [12, 24], [15, 22], [18, 23], [21, 24]]
  const lift = [0, 0, 0, 2, 3, 5, 4, 2]
  const drive = [-3, -2, 0, 2, 3, 2, 0, -2]
  append('sprint', true, foot.map((nearFoot, i) => {
    const j = (i + 4) % 8
    // The far foot starts its side-view plant at sample four. Lower the hips
    // at first contact so the branching stride lands without exceeding reach.
    const y = [0.45, .85, .38, -.65, axial ? -1 : .20, -.8, -.65, -.4][i]
    const pose = hide(make('sprint', [54, 48, 48, 48, 54, 48, 48, 48][i], {
      'near-foot': axial ? [near.hip, 27 - lift[i]] : nearFoot,
      'far-foot': axial ? [far.hip, 27 - lift[j]] : foot[j],
      'near-hand': [near.shoulder + (back ? -1 : 1) * drive[i], 21 + y],
      'far-hand': [far.shoulder + (back ? -1 : 1) * drive[j], 21 + y],
    }, y, 0, axial ? 0 : 13))
    if (i % 4 === 0) pose.event = i ? 'step_far' : 'step_near'
    return pose
  }))

  for (const [tag, loop, poses] of authored) append(tag, loop, poses.map((key, i) => {
    const [ms, body, torso, n, ny, f, fy, angle, marker] = key
    const handX = (limb, forward) => axial
      ? limb.shoulder + (limb.shoulder >= 16 ? 1 : -1) * Math.min(2.1, forward * .4)
      : limb.shoulder + forward
    const feet = structuredClone(stand)
    if (tag === 'sit') {
      feet['near-foot'][0] += axial ? 0 : i * .65
      feet['far-foot'][0] += axial ? 0 : i * .38
    }
    if ((tag === 'push' || tag === 'pull') && i % 2) feet['far-foot'][1] -= 1.2
    if (tag === 'dodge' && i === 2) feet['near-foot'][1] -= 1.8
    const nearX = handX(near, n) - (axial && !back && tag === 'heavy-attack' ? 2.4 : 0)
    const pose = hide(make(tag, ms, { ...feet, 'near-hand': [nearX, ny], 'far-hand': [handX(far, f), fy] },
      body, back ? -angle : angle, torso * (axial ? (back ? -.42 : .42) : 1)), tag === 'heavy-attack')
    if (tag === 'wave' || tag === 'laugh' || tag === 'cry' || tag === 'talk') {
      const amplitude = tag === 'wave' ? 2 : tag === 'laugh' ? 9 : tag === 'cry' ? 5 : 3
      pose.bonePose.head = { degrees: (i % 2 ? 1 : -1) * amplitude * (back ? -1 : 1) }
    }
    if (marker) pose.event = marker
    return pose
  }))
  const down = asset.frames.filter(({ tag }) => tag === 'ko').map((pose, index, all) => {
    const settled = { ...structuredClone(pose), tag: 'death', duration: index === all.length - 1 ? 650 : pose.duration,
      event: index === all.length - 1 ? 'death_settled' : pose.event === 'down' ? 'death_fall' : undefined }
    if (axial && index >= 2) {
      // Keep the lowered front/rear silhouette inside the cell without stretching the IK chains.
      const lift = (index === 2 ? -.65 : -1.4) * scale
      const root = settled.bonePose.root ??= {}
      root.y = (root.y ?? 0) + lift
      for (const target of Object.values(settled.ikTargets)) if (Array.isArray(target)) target[1] += lift
    }
    return settled
  })
  append('death', false, down)
}
