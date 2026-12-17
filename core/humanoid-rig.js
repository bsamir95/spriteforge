export const profileLimbs = [
  { side: 'Far', hip: 17, shoulder: 19 },
  { side: 'Near', hip: 16, shoulder: 13 },
]

// The reference humanoid and its costume art use the same 32 px rest canvas.
export function createProfileHumanoid(scale) {
  const bones = [], chains = []
  const addBone = (id, parentId, x, y) =>
    bones.push({ id, ...(parentId ? { parentId } : {}), offset: [x * scale, y * scale] })
  addBone('root', null, 16, 29)
  addBone('hips', 'root', 0, -8)
  addBone('torso', 'hips', 0, -3)
  addBone('head', 'torso', 0, -5)
  for (const { side, hip, shoulder } of profileLimbs) {
    const id = side.toLowerCase()
    addBone(id + '-thigh', 'hips', hip - 16, -1)
    addBone(id + '-shin', id + '-thigh', 0, 4)
    addBone(id + '-foot', id + '-shin', 0, 4)
    addBone(id + '-upper-arm', 'torso', shoulder - 16, 0)
    addBone(id + '-forearm', id + '-upper-arm', 0, 5)
    addBone(id + '-hand', id + '-forearm', 0, 5)
    chains.push(
      { id: id + '-foot', upperId: id + '-thigh', lowerId: id + '-shin', endId: id + '-foot', bend: -1 },
      { id: id + '-hand', upperId: id + '-upper-arm', lowerId: id + '-forearm', endId: id + '-hand', bend: 1 },
    )
  }
  return { bones, chains, addBone }
}
