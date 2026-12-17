const frontHood = [
  '.......dddd.......',
  '.....ddillidd.....',
  '...ddiilltittdd...',
  '..diilllttttttcd..',
  '.diilltttttttttcd.',
  '.diilttccccctttcd.',
  'diltccddddddccttcd',
  'dltcddhhhhhhddtccd',
  'dtcdhhhhhhhhhhdtcd',
  'dtcdhhhhhhhhhhdtcd',
  'dccdhhhhhhhhhhdccd',
  'dccdhhhhhhhhhhdccd',
  '.dcdhhhhhhhhhhddd.',
  '.dccddhhhhhhddddd.',
  '..dddddddddddddd..',
]
const backHood = [
  '.......dddd.......',
  '.....ddillcdd.....',
  '...ddiillctttdd...',
  '..diillltcttttcd..',
  '.diilltttctttttcd.',
  '.diilttttctttttcd.',
  'diltittttctttttccd',
  'dltitttttctttttccd',
  'dttitttttctttccctd',
  'dttttttttcttcccctd',
  'dtttttttcctccccctd',
  'dtccccttcctccccccd',
  '.dtccccccccccctdd.',
  '.dccccccccccccddd.',
  '..dddddddddddddd..',
]
const frontTunic = [
  '..dddddddddddd..',
  '.dCTIITTITTTTCd.',
  'dCITTTTTTTTCTTCd',
  'dCITTTggTTTCTTCd',
  'dCTTTTggTTTCCTCd',
  'dChhhbbbhhhhhCCd',
  'dCbbubgggubbbhCd',
  'dCTTTTTTTTTTCTCd',
  '.dCCCCCCCCCCCCd.',
  '..dddddddddddd..',
]
const backTunic = [
  '..dddddddddddd..',
  '.dCTTITTTTTTTCd.',
  'dCITTTTTTTTCTTCd',
  'dCITTTTTTTTCCCTd',
  'dCTTTTTTTTCCCCTd',
  'dChhhhhhhhhhhCCd',
  'dChhhhbbhhhhhCCd',
  'dCTTTTTTTTTTCTCd',
  '.dCCCCCCCCCCCCd.',
  '..dddddddddddd..',
]
const frontCan = [
  ['.ddd.....', 'd...d..d.', 'ddddd.dd.', 'dZZydZd..', 'dZZyZdd..', '.dddd....'],
  ['.ddd.....', 'd...d....', 'ddddd....', 'dZZyZdd..', '.dZZyZZd.', '..ddddddd'],
]
const backCan = [
  ['..d..ddd.', '..dd.d..d', '...ddddd.', '..dZZyZd.', '..dZZZyd.', '...dddd..'],
  ['dd.......', '.dd.ddd..', '..ddd..d.', '...dZZyd.', '...dZZZd.', '....ddd..'],
]
const frontHand = [[21, 22], [22, 17], [22, 19], [22, 19], [22, 20], [21, 22]]
const backHand = [[11, 22], [10, 18], [10, 19], [10, 19], [10, 20], [11, 22]]
const frontDrops = [
  [[28, 24], [30, 25], [29, 27]],
  [[29, 25], [28, 27], [30, 28]],
  [[28, 26], [30, 28], [29, 29]],
]
const backDrops = [
  [[4, 15], [5, 13], [3, 12]],
  [[4, 14], [2, 12], [3, 10]],
  [[3, 14], [4, 11], [2, 9]],
]
const walkLift = [0, 0, 0, 0, 1, 2, 4, 2]
const runLift = [1, 0, 0, 0, 2, 4, 5, 3]
const sway = [0, 1, 1, 0, 0, -1, -1, 0]
const armSwing = [3, 2, 0, -2, -3, -2, 0, 2]
const feather = ['ddd....', 'dwgdd..', 'dggugd.', '.duggd.', '..dudd.', '...dgd.', '....dd.']
const backFeather = feather.map((row) => [...row].reverse().join(''))

export function axialPose(action, frame, dy, back, hairstyle, withWater, { part, stamp, limb }) {
  const moving = action === 'walk' || action === 'run'
  const lateral = moving ? sway[frame] : 0
  const water = action === 'water'
  const waterHand = water ? (back ? backHand : frontHand)[frame] : null
  const pouring = water && frame >= 2 && frame <= 4

  function leg(far) {
    const phase = (frame + (far ? 4 : 0)) % 8
    const lift = moving ? (action === 'run' ? runLift : walkLift)[phase] : 0
    const left = far !== back
    const hip = left ? 12 : 19
    const ankle = hip + (lift > 1 ? (left ? 1 : -1) : 0)
    const name = far ? 'Far' : 'Near'
    const knee = [hip + Math.sign(lateral), Math.min(24, 25 - lift)]
    limb(name + ' leg', [[hip + lateral, 22 + dy], knee, [ankle, 26 - lift]], far ? 'p' : 'v', 'v')
    const boot = back
      ? ['.dddd.', 'dhhhhd', far ? 'dhbbhd' : 'dbuubd', '.dddd.']
      : ['.dddd.', far ? 'dhhbhd' : 'dhubhd', far ? 'dbbbbd' : 'duuuud', '.dddd.']
    stamp(name + ' boot', ankle - 2, 25 - lift, boot)
  }

  function arm(far) {
    const left = far !== back
    const side = far ? 'Far' : 'Near'
    const shoulder = (left ? 10 : 21) + lateral
    const swing = moving ? armSwing[(frame + (far ? 4 : 0)) % 8] : 0
    const [handX, handY] = !far && waterHand
      ? waterHand
      : [shoulder + (left ? -1 : 1), 22 + dy + Math.round((back ? -swing : swing) / 2)]
    const elbow = [shoulder + (left ? -1 : 1), Math.min(21 + dy, handY + 1)]
    limb(side + ' arm', [[shoulder, 18 + dy], elbow, [handX, handY - 1]], far ? 'C' : 'T', far ? 'T' : 'I')
    stamp(side + ' glove', 14, 21, ['.ddd.', far ? 'dbhhd' : 'dubbd', 'dhhhd', '.ddd.'], handX - 16, handY - 22)
  }

  function tool() {
    if (!withWater) return
    if (water) stamp('Watering can', back ? 10 : 16, back ? 18 : 21, (back ? backCan : frontCan)[+pouring])
    else part('Watering can')
  }

  function waterEffect() {
    if (!withWater) return
    const dot = part('Water drops')
    if (pouring) for (const [x, y] of (back ? backDrops : frontDrops)[frame - 2]) dot(x, y, 'W')
  }

  const tail = part('Scarf tail', lateral)
  for (let i = 0; i < 9; i++) {
    const x = back ? 19 + i : 12 - i
    const wave = Math.sin((frame * Math.PI) / 4 - i * 0.53)
    const y = 16 + dy + Math.round((i * wave) / 5 + i * 0.22)
    for (const [j, ink] of [...(i === 8 ? 'df' : 'dorf')].entries()) tail(x, y + j, ink)
  }
  leg(true)
  leg(false)
  arm(true)
  if (back) {
    waterEffect()
    tool()
    arm(false)
  } else {
    stamp('Backpack', 8, 16, [
      '.dddd......dddd.', 'duubbd....dbbhhd', 'duubbd....dbbhhd', 'dbubbd....dbbhhd',
      'dbubbd....dbbhhd', '.dddd......dddd.',
    ], lateral, dy)
  }
  stamp('Tunic', 8, 15, back ? backTunic : frontTunic, lateral, dy)
  if (back) stamp('Backpack', 10, 15, [
    '..dddddddd..', '.duuuubbhhd.', 'duubbubbbhhd', 'duuuubbbhhhd', 'dbubggbbhhhd',
    'dbbbggbhhhhd', 'dbbbbbbghhhd', 'dhhhbbbhhhhd', '.dhhhhhhhhd.', '..dddddddd..',
  ], lateral, dy)
  stamp('Hood', 7, 2, back ? backHood : frontHood, lateral, dy)
  stamp('Feather', back ? 19 : 6, 4, back ? backFeather : feather, lateral, dy)
  if (back) {
    part('Face')
    stamp('Hair', 10, 13, [
      'HBBBUUUBBBHH', '.HBBBBBBBHH.', '..HHBBBBHH..',
      ...(hairstyle === 'long' ? ['...HBBBBH...', '...HBBBHH...', '....HHHH....'] : []),
    ], lateral, dy)
    part('Eyes')
    stamp('Scarf', 10, 16, ['.dddddddddd.', 'droooooorrrd', 'ddrrrorrfddd', '...dddfd....'], lateral, dy)
  } else {
    stamp('Face', 10, 9, [
      '..ssssssss..', '.saakkkkaas.', 'saaakkkkaaas', 'saaakkkkaaas',
      'sjaaaaaaaajs', '.ssaaaaaass.', '..ssssssss..',
    ], lateral, dy)
    stamp('Hair', 10, 8, [
      '..HBUUBBBB..', '.HBUUBBHBBH.', 'HBUUBH..BHHH', 'HBH......HHH', 'HH........HH',
      ...(hairstyle === 'long' ? ['HB........BH', 'HBH......HBH', '.HH......HH.'] : []),
    ], lateral, dy)
    stamp('Eyes', 12, 11, action === 'idle' && frame === 6
      ? ['........', 'dd....dd', '........']
      : ['dd....dd', 'wd....dw', 'dd....dd'], lateral, dy)
    stamp('Scarf', 10, 16, ['.dddddddddd.', 'droooooorrrd', 'drrggrrrrrfd', '.ddfrfddddd.', '...ddd......'], lateral, dy)
    tool()
    arm(false)
    waterEffect()
  }
}
