export const orchardSecondary = [
  { layer: 'Braid upper', id: 'braid-root', parent: 'head', offset: [-7, 0], pivot: [9, 13] },
  { layer: 'Braid end', id: 'braid-tip', parent: 'braid-root', offset: [-1, 4], pivot: [8, 17] },
  { layer: 'Coat back', id: 'coat-root', parent: 'torso', offset: [-5, 1], pivot: [11, 19] },
  { layer: 'Coat hem', id: 'coat-hem', parent: 'coat-root', offset: [-2, 4], pivot: [9, 23] },
]

export function drawOrchardKeeper({ part, stamp }, longHair) {
  stamp('Hood', 7, 2, [
    '.......dddd.......', '.....ddgiidd......', '...ddgittttidd....', '..dgittttttttcd...',
    '.ditttttttttttcd..', '.dtttttcccccccddd.', 'dtttccdittttttccdd', 'dccccddccccccccddd',
    '.ddddd.dddddddddd.', '..dd.........dd...',
  ])
  stamp('Hair', 8, 8, [
    '..HBUUBBBBHH.', '.HBUUBBBHHHH.', 'HBUUBBH..HH..', 'HBBHH.......', 'HBBH........',
    '.HBH........', '..HH........',
  ])
  stamp('Feather', 6, 4, ['.dd..', 'digd.', 'dgggd', '.dgd.', '..d..'])
  stamp('Tunic', 10, 16, [
    '..dddddddd.', '.dIITTTTTCd', '.dIITgTTTCd', '.dTITTTTTCd', '.dTITgTTTCd',
    'dCThhbbhhCd', 'dCTITgTTTCd', 'dCTITTTTCCd', '.ddddddddd.',
  ])
  stamp('Scarf', 12, 16, ['.dddddddd.', 'droororrrd', '.drrrfrdd.', '..ddddd...'])
  part('Scarf tail')
  if (longHair) {
    stamp('Braid upper', 6, 12, ['..ddd', '.dBHd', 'dBUHd', 'dBHBd', '.dBBd', '.dHd.'])
    stamp('Braid end', 6, 16, ['.ddd.', 'dHBd.', 'dBUd.', '.dHd.', '..gd.', '..dd.'])
  } else {
    part('Braid upper')
    part('Braid end')
  }
  stamp('Coat back', 6, 18, ['...ddd', '..dTTd', '..dTCd', '.dTTCd', '.dTCCd', 'dTCCd.'])
  stamp('Coat hem', 4, 22, ['...dddd', '..dTTd.', '.dTTCd.', 'dTTCCd.', 'dTCCd..', '.ddd...'])
}

export function keyOrchardSecondary(asset) {
  for (const { tag, loop } of asset.clips) {
    const frames = asset.frames.filter((frame) => frame.tag === tag)
    for (const [index, frame] of frames.entries()) {
      const phase = (index / (loop ? frames.length : Math.max(1, frames.length - 1))) * Math.PI * 2
      const envelope = Math.sin(phase / 2)
      const motion = (shift, amplitude) => Math.round(Math.sin(phase - shift) * envelope * amplitude)
      frame.bonePose['braid-root'] = { degrees: motion(0.25, 10) }
      frame.bonePose['braid-tip'] = { degrees: motion(0.9, 15) }
      frame.bonePose['coat-root'] = { degrees: motion(0.15, 8) }
      frame.bonePose['coat-hem'] = { degrees: motion(0.75, 13) }
      if (tag === 'ko') {
        const lean = frame.bonePose.torso.degrees
        frame.bonePose['coat-root'].degrees = -lean * 0.55
        frame.bonePose['coat-hem'].degrees = -lean * 0.15
      }
    }
  }
}
