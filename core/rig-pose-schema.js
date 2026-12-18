import { id, ikTarget, label, size, z } from './registry.js'

const degrees = z.number().min(-360).max(360)
const displacement = z.number().min(-4096).max(4096)
export const rotationLimitsSchema = z.strictObject({ min: degrees, max: degrees })
  .refine(({ min, max }) => min <= max, 'Minimum rotation cannot exceed maximum rotation')
const poseChannel = z.strictObject({ x: displacement.optional(), y: displacement.optional(), degrees: z.number().optional() })
export const poseLibrarySchema = z.array(z.strictObject({
  name: label,
  canvas: z.tuple([size, size]),
  origin: z.tuple([z.number(), z.number()]),
  mirrorX: z.boolean(),
  bonePose: z.record(id, poseChannel).refine((channels) => Object.keys(channels).length <= 128),
  ikTargets: z.record(id, ikTarget).refine((targets) => Object.keys(targets).length <= 64),
})).max(64)
