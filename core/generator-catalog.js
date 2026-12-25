import { library } from './content.js'
import { styles, subjects } from './illustration.js'
import { capabilities } from './providers.js'
import { tools } from './registry.js'
import { itemKitCamera, itemKitCameras, itemKitFullSubjects, itemKitSubjects } from './item-kit.js'

const families = [
  ['built-in', 'Built-in procedural'],
  ['template-based', 'Template-based'],
  ['ai-assisted', 'AI-assisted'],
  ['imported-sample', 'Imported / sample artwork'],
  ['experimental', 'Experimental'],
]

function describe(tool, fields, options) {
  const info = tools.get(tool).info
  return {
    tool, ...options,
    parameters: Object.fromEntries(fields.map((key) => [key, info.inputSchema.properties[key]])),
    example: { ...info.inputSchema.examples[0], ...options.example },
  }
}

export const generatorGroupPixels = 4_194_304
export const illustrationDefaults=Object.freeze({width:192,height:192,resolution:80})

export function generatorCatalog(profile) {
  const renderStyles = Object.entries(styles).map(([id, name]) => ({
    id, name, vector: !profile.locked && !['pixel', 'watercolor'].includes(id),
  }))
  const renderSubjects = Object.entries(subjects).map(([id, [name, category]]) => ({
    id, name, category, source: 'built-in',
  }))
  const illustration = describe('generator.preview',
    ['width', 'height', 'style', 'seed', 'revision', 'resolution', 'season', 'mood', 'detail',
      'light', 'accent', 'shadow', 'density', 'trunk', 'wind', 'thickness'],
    { id: 'illustration', name: 'Layered illustrations', source: 'built-in', availability: 'local',
      subjects: renderSubjects.map(({ id }) => id), styles: renderStyles.map(({ id }) => id),
      note: 'Seeded transparent stills, not text-to-image. Pixel and Watercolor are raster-only; locking the project palette disables SVG.',
      example: { kind: 'oak', style: 'cartoon', seed: 221 } })
  for(const [key,value] of Object.entries(illustrationDefaults))
    illustration.parameters[key]={...illustration.parameters[key],default:value}
  const entries = [
    illustration,
    describe('generator.create_tree', ['species', 'width', 'height', 'style', 'seed'],
      { id: 'tree', name: 'Tree shortcut', source: 'built-in', availability: 'local',
        note: 'Oak and pine shortcut to the same illustration renderer.' }),
    describe('generator.create_building', ['width', 'height', 'style', 'seed'],
      { id: 'building', name: 'Cottage shortcut', source: 'built-in', availability: 'local',
        note: 'Cottage only; use the illustration family for tower and fence.' }),
    describe('texture.create_seamless', ['material', 'width', 'height', 'seed'],
      { id: 'texture', name: 'Seamless materials', source: 'built-in', availability: 'local',
        note: 'Periodic raster on registered material ramps; no illustration style setting.' }),
    describe('autotile.build', ['system', 'tileSize', 'edgeStyle', 'foreground', 'background'],
      { id: 'autotile', name: 'Autotile atlas', source: 'built-in', availability: 'local',
        note: 'Atlas with mask lookup. Tile size is not the atlas canvas size.' }),
    describe('scene.generate_environment', ['cols', 'rows', 'tileSize', 'edgeStyle', 'water', 'density', 'sources'],
      { id: 'environment', name: 'River-valley layout', source: 'built-in', availability: 'local',
        note: 'Grass/water with optional existing project sprites; not a generator of arbitrary scenes.' }),
    describe('particle.create_loop', ['kind', 'width', 'height', 'count', 'frames', 'fps', 'seed'],
      { id: 'particles', name: 'Particle effects', source: 'built-in', availability: 'local',
        note: 'Transparent seeded loops in four predefined kinds.' }),
    describe('asset.create_from_description', ['prompt', 'width', 'height', 'style','expectedKind'],
      { id: 'prompt-router', name: 'Local keyword routing', source: 'built-in', availability: 'local',
        routedSources: ['built-in', 'template-based'], note: 'Keyword selection only; unknown subjects can fail or match an unintended existing route. Set expectedKind to the exact route ID (oak/pine, grass-material or actual subject/material/template ID) to reject mismatches before generation; this does not enable unsupported subjects. Sample/material routes do not use the illustration style control.' }),
    describe('workflow.generate_asset_pack', ['items', 'seed'],
      { id: 'keyword-pack', name: 'Local keyword pack', source: 'built-in', availability: 'local',
        routedSources: ['built-in', 'template-based'], note: 'Batches the same local keyword router; optional expectedKind per item rejects a mismatched route atomically. No image model is called.' }),
    describe('asset.create_from_description', ['prompt', 'width', 'height', 'seed'],
      { id: 'sample-variation', name: 'Bundled raster sample variation', source: 'template-based',
        availability: 'local', subjects: library.filter(([id]) => !Object.hasOwn(subjects, id)).map(([id]) => id),
        note: 'Existing sample art can be seeded, recolored or mirrored; no new silhouette or independent style.',
        example: { prompt: 'Stone well' } }),
    describe('generator.create_character', ['character', 'motion', 'archetype', 'facing', 'scale', 'revision'],
      { id: 'character-template', name: 'Authored character templates', source: 'template-based', availability: 'local',
        note: 'Revision, template and motion restrict valid directions/options. Scale is a multiplier; no arbitrary character or canvas size from a prompt.' }),
    describe('image.generate', ['prompt', 'width', 'height', 'confirm'],
      { id: 'image-provider', name: 'Configured image model', source: 'ai-assisted',
        availability: capabilities().some((provider) => provider.enabled) ? 'configured' : 'not-configured',
        providers: capabilities().map(({ id, name, enabled, modes }) => ({ id, name, enabled, modes })),
        note: 'Example is illustrative. Set a configured provider/model and confirm explicitly. May cost money; dimensions are optional canvas post-processing, not provider resolution.' }),
    {
      id: 'bundled-sample', name: 'Woodland sample artwork', source: 'imported-sample',
      availability: 'bundled', subjects: library.map(([id, name, category]) => ({ id, name, category })),
      note: 'Pre-existing raster art loaded in Woodland Tales. Its original image-generation provenance does not turn it into a live generator.',
    },
    describe('image.import', [],
      { id: 'png-import', name: 'User-supplied PNG', source: 'imported-sample', availability: 'local',
        note: 'Imports a supplied PNG, up to 2048 pixels per side; creates no new artwork.',
        example: { png: '<base64 PNG>' } }),
  ]
  const { minItems, maxItems } = tools.get('generator.compare').info.inputSchema.properties.items
  return {
    defaultStyle: profile.renderer || 'pixel',
    styles: renderStyles,
    subjects: renderSubjects,
    itemKit: { projection: 'item-kit', subjects: itemKitSubjects, sizes: [32,64], resolution: 32,
      style: 'pixel', camera: itemKitCamera, cameras:{'three-quarter':itemKitCamera,front:itemKitCameras.Front}, revision: 2,
      projectGeometry: {geometrySource:'project', perspectives:Object.keys(itemKitCameras), pixelScales:[1,2],
        cameras:itemKitCameras, logicalResolution:32, omit:['camera','width','height','resolution']},
      projectGeometryExample: {kind:'lantern',projection:'item-kit',geometrySource:'project',seed:193},
      framing: { full: { subjects: itemKitFullSubjects } },
      example: { kind: 'lantern', style: 'pixel', width: 32, height: 32, resolution: 32, projection: 'item-kit', seed: 193 } },
    examples: [illustration.example, { kind: 'cottage', style: 'watercolor', mood: 'dusk' }],
    sources: families.map(([id, name]) => ({ id, name, entries: entries.filter((entry) => entry.source === id).map((entry) => entry.id) })),
    entries,
    limits: { items: { min: minItems, max: maxItems }, totalPixels: generatorGroupPixels },
  }
}
