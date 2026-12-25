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
export type ItemKitCamera =
  | {projection:'orthographic'; yaw:26; pitch:32}
  | {projection:'orthographic'; yaw:0; pitch:0}
export interface ItemKitGeometry {
  source: 'manual' | 'project'
  perspective: 'Three-quarter' | 'Front'
  camera: ItemKitCamera
  pixelScale: 1 | 2
  logicalResolution: 32
  width: 32 | 64
  height: 32 | 64
}
export interface Recipe {
  kind: Subject
  projection?: 'item-kit'
  geometrySource?: 'project'
  camera?: ItemKitCamera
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
  perspective?: string
  pixelScale?: number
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
  geometry?: ItemKitGeometry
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

export type KitEditOperation =
  | { type: 'remap'; mapping: { from: string; to: string }[] }
  | { type: 'normalize'; palette: string[] }
  | { type: 'outline'; color: string }
  | { type: 'shadow'; color: string; dx?: number; dy?: number }
  | { type: 'margin'; pixels: number }
  | { type: 'pivot'; x: number; y: number }
  | { type: 'resize'; scale: 1 | 2 | 3 | 4 }
  | { type: 'mirror'; axis: 'x' | 'y' }

export interface KitEditRecipe { version: 1; operations: KitEditOperation[] }
export interface KitEditRequest {
  assetIds: string[]
  recipe: KitEditRecipe
  mode?: 'copy' | 'in-place'
  expectedVersion?: number
}
export interface KitEditCommitRequest extends KitEditRequest {
  expectedVersion: number
  previewToken: string
}
export interface KitEditImage {
  width: number
  height: number
  pngSha256: string
  data?: string
  metadata: Record<string, unknown>
}
export interface KitEditResult {
  items: {
    assetId: string
    name: string
    outputAssetId?: string
    before: KitEditImage | null
    after: KitEditImage | null
    qa: { pass: boolean; issues: string[]; warnings: string[]; code?: string }
  }[]
  pass: boolean
  previewToken: string | null
  recipe: KitEditRecipe
  mode: 'copy' | 'in-place'
  committed: boolean
  assetIds?: string[]
}

export type TerrainLayout = 'blob47' | 'edge16'
export interface TilesetRecipe {
  version: 1
  rendererRevision: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9
  tileSize: 32
  foreground: 'grass' | 'stone' | 'soil'
  background: 'water' | 'grass'
  system: TerrainLayout
  edgeStyle: 'rounded' | 'classic'
  seed: number
  extend: boolean
  preset: 'shore' | 'project'
  profile: {
    palette: string[]
    locked: boolean
    materials: { grass?: [string, string, string, string]; water?: [string, string, string, string]; stone?: [string, string, string, string]; soil?: [string, string, string, string] }
  }
}
export interface OrganicBoundary {
  mode:'organic'
  strength:1 | 2 | 3
  seed?:number
  foregroundGuideColors?:string[]
  backgroundGuideColors?:string[]
  contact?:{ side:'foreground' | 'background'; color:string }
  /** Optional mutually exclusive contact profile: palette colors on their own material, native 1px clustered contact highlights/shadows. */
  contactProfile?:{
    light:'nw'|'ne'|'sw'|'se'; density:'sparse'|'balanced';
    foreground?:{color:string;facing:'light'|'shadow'|'both'};
    background?:{color:string;facing:'light'|'shadow'|'both'};
  }
}
export type AuthoredVariantDistribution = 'neighbor' | 'quiet'
export interface AuthoredVariantWeights { foreground:number[]; background:number[] }
export interface TileVariantOverride { x:number; y:number; tileId:number }
export type TilesetRequest = { grid?: string[]; variantOverrides?:TileVariantOverride[]; expectedVersion?: number } & (
  | { assetId: string }
  | { authored: { png: string; assignments?: { mask: number; tileId: number }[]; backgroundTileId?: number; variants?: { mask: number | null; tileId: number }[]; distribution?: AuthoredVariantDistribution; variantWeights?:AuthoredVariantWeights; boundary?: OrganicBoundary } }
  | { baseTiles: ({ foregroundPng: string; backgroundPng: string; foregroundVariantPngs?: string[]; backgroundVariantPngs?: string[] } | { foregroundAssetId: string; backgroundAssetId: string; foregroundVariantAssetIds?: string[]; backgroundVariantAssetIds?: string[] }) & { repairEdges?: boolean; variants?: boolean; distribution?:AuthoredVariantDistribution; variantWeights?:AuthoredVariantWeights; boundary?: OrganicBoundary } }
  | { recipe: TilesetRecipe }
  | { system?: TerrainLayout; edgeStyle?: 'rounded' | 'classic'; seed?: number; preset?: 'shore' | 'project'; surface?: 'natural' | 'original' | 'sandy'; materialPair?: 'grass-water' | 'grass-stone' | 'grass-flagstone' | 'grass-soil' | 'grass-soil-organic' }
)
export interface TilesetResult {
  tileset: {
    schemaVersion: 1
    tileSize: 32
    system: TerrainLayout
    columns: number
    rows: number
    waterTileId?: number
    backgroundTileId?: number
    image: 'atlas.png'
    tiles: { id: number; col: number; row: number; mask: number | null; material: 'grass' | 'water' | 'stone' }[]
    lookup: number[]
    variants?: { grass: number[]; water?: number[]; stone?: number[] }
    transitionVariants?: Record<string, number[]>
    directions: [number, number][]
    palette: string[]
    authored?: {
      image: 'source-atlas.png'
      assignments: { mask: number; tileId: number }[]
      backgroundTileId: number
      variants?: { mask: number | null; tileId: number }[]
      distribution?: AuthoredVariantDistribution
      variantWeights?:AuthoredVariantWeights
      boundary?: OrganicBoundary
      sha256: { png: string; rgba: string }
    }
    recipe: TilesetRecipe
    sha256: { png: string; rgba: string }
  }
  map: {
    schemaVersion: 1
    width: number
    height: number
    tileSize: 32
    tileset: 'tileset.json'
    grid: string[]
    cells: number[]
    variantOverrides?:TileVariantOverride[]
    atlasSha256: string
    sha256: { png: string; rgba: string }
  }
  validation: { status: 'Passed' | 'Warning' | 'Failed'; seams: number; unique: number; pairsChecked: number; errors: string[]; variants?: { pairsChecked: number; seams: number; distinctGrass: number; distinctWater?: number; distinctStone?: number; distinctSoil?: number; distinctTransitions?: Record<string, number> } }
  assetId?: string
  atlasId?: string
  data?: string
  atlasData?: string
  sourceAtlasData?: string
  baseTileRepair?: Record<'foreground' | 'background', { beforePng: string; afterPng: string; changedPixels: number }>
  fileName?: string
  mimeType?: string
}

export interface ScenePropFootprint { dx: number; dy: number; width: number; height: number }
export type ScenePropCollision =
  | { collision?: { width: number; height: number }; collisionFootprints?: never }
  | { collision?: never; collisionFootprints: ScenePropFootprint[] }
export type ScenePropMember = { assetId: string; anchor: [number, number] } & ScenePropCollision
export type ScenePropPlacement = {
  assetId: string; x: number; y: number; anchor?: [number, number]; style?: 'flat' | 'cartoon' | 'wash' | 'ink' | 'neon'
} & ScenePropCollision

export interface SceneStage {
  mapId: string
  /** Live native-size transparent raster layer, above ground and below props. Visual only. */
  pathOverlay?: { assetId: string; layerId: string }
  spawn: [number, number]
  style?: 'flat' | 'cartoon' | 'wash' | 'ink' | 'neon'
  player?: { assetId: string }
  props: ScenePropPlacement[]
  blocked: [number, number][]
}
export type SceneStageRequest = ({ scene: SceneStage } | { assetId: string }) & { expectedVersion?: number }
export type SceneStageExportRequest = SceneStageRequest & { target?: 'godot' | 'phaser' }
export interface SceneStageResult {
  scene: SceneStage
  width: number
  height: number
  tileSize: 32
  assetId?: string
  target?: 'godot' | 'phaser'
  terrainMode?: 'tilemap' | 'image'
  data?: string
  mimeType?: 'image/png' | 'application/zip'
  fileName?: string
}

/** Project-scoped native prop brush preset. No automatic artwork resizing. */
export interface PropBrushPresetSettings {
  radius: number
  requestedCount: number
  minSpacing: number
  seed: number
  maxNeighborDistance: number
  allowedTerrain?: ('0' | '1')[]
  /** Optional visual path exclusion for brush anchors and physical footprints. */
  avoidPathOverlay?: boolean
}
export interface PropBrushPreset {
  id: string
  name: string
  members: ScenePropMember[]
  settings: PropBrushPresetSettings
  status: 'ready' | 'stale' | 'missing'
  issues: { assetId: string; reason: 'missing' | 'changed' | 'invalid' }[]
}
export interface PropBrushPresetSaveRequest {
  name: string
  presetId?: string
  members: ScenePropMember[]
  settings: Omit<PropBrushPresetSettings, 'seed' | 'maxNeighborDistance'> & {
    seed?: number
    maxNeighborDistance?: number
  }
  expectedVersion?: number
}
export type PropBrushPresetPreviewRequest = SceneStageRequest & {
  presetId: string
  points: [number, number][]
  allowedCells?: [number, number][]
}
export interface PropBrushPresetListResult {
  total: number
  presets: PropBrushPreset[]
}
export interface PropBrushPresetResult {
  preset: PropBrushPreset
}

/** Continuous native raster path; not a TileMap or collision graph. */
export interface ContinuousPathRecipe {
  width:number
  height:number
  seed?:number
  edgeStrength?:0|1|2
  paths:{x:number;y:number;width:number}[][]
  contact?:{color:string}
}
export type ContinuousPathBaseTiles =
  | {foregroundPng:string;backgroundPng:string;foregroundVariantPngs?:string[];backgroundVariantPngs?:string[]}
  | {foregroundAssetId:string;backgroundAssetId:string;foregroundVariantAssetIds?:string[];backgroundVariantAssetIds?:string[]}
export type ContinuousPathRequest =
  | {recipe:ContinuousPathRecipe;baseTiles:ContinuousPathBaseTiles;expectedVersion?:number}
  | {assetId:string;recipe?:ContinuousPathRecipe;expectedVersion?:number}
export interface ContinuousPathMetadata {
  schemaVersion:1
  sourceHashes:{foreground:string[];background:string[]}
  layerHashes:{ground:string;path:string;composite:string}
}
export interface ContinuousPathResult {
  recipe:ContinuousPathRecipe
  metadata:ContinuousPathMetadata
  validation:{rendererRevision:1;tileSize:32;pixelScale:1;paths:number;controlPoints:number;paintedPixels:number;contactPixels:number;components:number;edgeStrengthApplied:number;edgeAdjustedPixels:number;topologyFilteredPixels:number;projectedSamples:number;projectionBudget:number;topologyPreserved:true;nativeTileMap:false;collisionGenerated:false;colors:string[]}
  data?:string
  mimeType?:'image/png'|'application/zip'
  fileName?:string
  assetId?:string
}

/** Native pixel module placement. Parts are ordered bottom to top. */
export interface ModularComponentDefinition {
  kind: string
  sockets: { name: string; point: [number,number]; accepts: string[] }[]
}
export interface ModularComponentRegistrationRequest {
  assetId: string
  definition: ModularComponentDefinition | null
  expectedVersion?: number
  projectId?: string
}
export type ModularAssemblyPart = { sourceAssetId: string; layerIds: string[]; name?: string } & (
  | { x: number; y: number; sourceAnchor?: [number,number] }
  | { attachment: { parentPart: number; parentSocket: string; socket: string } }
)
export interface ModularAssemblyRecipe {
  name: string
  width: number
  height: number
  category?: string
  /** Destination canvas pixel coordinate (not a normalized fractional pivot). */
  pivot?: [number, number]
  collision?: { x: number; y: number; width: number; height: number }
  parts: ModularAssemblyPart[]
  /** Opt in to local selected-layer raster contact at each named socket. */
  contactGuard?: { radius: number; minPixels: number }
}
export interface ModularAssemblyPreviewRequest { recipe: ModularAssemblyRecipe; expectedVersion: number; projectId?: string }
export interface ModularAssemblyApplyRequest extends ModularAssemblyPreviewRequest { fingerprint: string }

/** Native repeatable module track; count alters the number of unscaled sections. */
export interface ModularSpanModule { sourceAssetId: string; layerIds: string[]; name?: string }
export interface ModularSpanTrack {
  origin: [number,number]
  step: [number,number]
  count?: number
  start?: ModularSpanModule & { outSocket: string }
  repeat: ModularSpanModule & { inSocket: string; outSocket: string }
  end?: ModularSpanModule & { inSocket: string }
}
export interface ModularSpanRecipe {
  name: string; width: number; height: number; category?: string
  pivot?: [number,number]
  collision?: { x:number; y:number; width:number; height:number }
  count: number
  tracks: ModularSpanTrack[]
  overlays?: (ModularSpanModule & {x:number;y:number;sourceAnchor?:[number,number]})[]
}
export interface ModularSpanPreviewRequest { recipe: ModularSpanRecipe; expectedVersion:number; projectId?:string }
export interface ModularSpanApplyRequest extends ModularSpanPreviewRequest { fingerprint:string }

/** Native footprint constructor v1; review before saving a new editable draft. */
export type BuildingRoof = 'gable-x'|'gable-y'|'hip'|'shed'|'flat'|'gambrel-x'|'gambrel-y'|'barrel-x'|'barrel-y'
export type BuildingRoofCover = 'clay-tiles'|'slate'|'thatch'|'wood-shake'
export type BuildingFacade = 'timber'|'plaster'|'stone'
export type BuildingWindowStyle = 'pointed'|'oval'|'shutters'|'slot'|'none'
export type BuildingDoorStyle = 'double'|'pointed'|'round'
export type BuildingOrnament = 'stone-band'|'timber-brace'
export interface BuildingRoom {id:string;x:number;y:number;width:number;height:number;roof:BuildingRoof;roofCover?:BuildingRoofCover;facade?:BuildingFacade;kind?:'room'|'porch'|'terrace';wallHeight?:number}
export interface BuildingPlan {width:number;height:number;rooms:BuildingRoom[]}
export interface BuildingAppearance {seed?:number;cellSize?:16|24;roofPitch?:number;facade?:BuildingFacade;roofCover?:BuildingRoofCover;windowStyle?:BuildingWindowStyle;doorStyle?:BuildingDoorStyle;ornament?:BuildingOrnament;gableDetail?:'louver'|'oculus';chimney?:'none';entrance?:{x:number;y:number;side:'s'|'e'};doorClearance?:{width:number;height:number;margin?:number};palette?:Partial<Record<'outline'|'woodD'|'wood'|'woodL'|'plasterD'|'plaster'|'plasterL'|'stoneD'|'stone'|'stoneL'|'roofD'|'roof'|'roofL'|'glassD'|'glass'|'glassL'|'shade'|'woodH'|'plasterSide'|'roofShade'|'roofMid'|'brass',string>>}
export interface BuildingRecipe {name:string;plan:BuildingPlan;appearance?:BuildingAppearance}
export interface BuildingConstructorPreviewRequest {recipe:BuildingRecipe;expectedVersion:number;projectId?:string}
export interface BuildingConstructorApplyRequest extends BuildingConstructorPreviewRequest {fingerprint:string}
