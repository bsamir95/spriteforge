import type { Buffer } from 'node:buffer'
export type Subject =
  | 'oak'
  | 'pine'
  | 'cherry'
  | 'palm'
  | 'bush'
  | 'mushroom'
  | 'flower'
  | 'grass'
  | 'rock'
  | 'cactus'
  | 'cloud'
  | 'cottage'
  | 'tower'
  | 'fence'
  | 'lantern'
  | 'chest'
  | 'potion'
  | 'gem'
export type Style = 'pixel' | 'flat' | 'cartoon' | 'watercolor' | 'ink' | 'neon'
export interface Recipe {
  kind: Subject
  projection?: 'item-kit'
  framing?: 'original' | 'full'
  revision?: 1 | 2
  name?: string
  description?: string
  style?: Style
  seed?: number
  width?: number
  height?: number
  season?: 'summer' | 'spring' | 'autumn' | 'winter'
  mood?: 'day' | 'dusk' | 'frost'
  light?: 'left' | 'right'
  accent?: string
  detail?: number
  wind?: number
  density?: number
  trunk?: number
  thickness?: number
  shadow?: boolean
  resolution?: number
}
export const subjects: Record<Subject, [string, string]>
export const styles: Record<Style, string>
export interface RenderProfile {
  palette?: string[]
  locked?: boolean
  lighting?: string
  outlineColor?: string
  materials?: { wood?: [string, string, string, string] }
}
export function render(options: Recipe, profile?: RenderProfile): {
  png: Buffer
  svg: string | null
  recipe: Recipe
  layers: Array<{ name: string; png: Buffer }>
  validation: {
    status: string
    sha256: string
    visual: string
    warnings: string[]
    bounds: { x: number; y: number; w: number; h: number }
  }
}
export function renderPack(items: Recipe[]): Buffer
export interface ResponseMeta {
  ok: true
  projectId: string
  operationId: string
  version: number
  tool: string
}
export function studio(options?: { projectId?: string; database?: string }): {
  call<T = Record<string, unknown>>(
    tool: string,
    args?: Record<string, unknown>,
  ): Promise<ResponseMeta & { result: T }>
  save(
    tool: string,
    args: Record<string, unknown>,
    path: string,
    options?: { overwrite?: boolean },
  ): Promise<ResponseMeta & { file: string; mimeType: string }>
  close(): void
}
