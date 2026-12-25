import { id, z } from './registry.js'

// Explicit, per-operation declarations: head/hips are bone IDs; limbs name
// actual IK chain IDs. No persisted platform-wide semantics are inferred.
export const bodyRolesSchema = z.strictObject({
  head: id, hips: id, nearFoot: id, farFoot: id, nearHand: id, farHand: id,
}).describe('Declare actual bone IDs for head and hips, and IK chain IDs (not endpoint bones) for the four independent humanoid limbs. Omit only when canonical endpoint bone IDs exist; arbitrary chain IDs are then resolved by endpoint.')
