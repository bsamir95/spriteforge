// Reviewed complete workflow phrases and a bounded concept grammar for
// common task wording. Ordered IDs are real registry operations; unsupported
// requests abstain and unrelated phrases retain the original lexical search.
// This is not general semantic inference, and never executes a tool.
const normalize = value => value.toLowerCase().normalize('NFKD')
  .replace(/\p{M}/gu,'').replace(/ə/g,'e').replace(/ı/g,'i')
  .replace(/[^a-z0-9]+/g,' ').trim()

const intents = [
  { aliases:['layered variant transfer','seasonal overlay copy','authored overlay variants','laylı variasiya köçürməsi','qar layını köçür'], tools:['workflow.variant_overlay_preview','workflow.variant_overlay_commit'] },
  {
    aliases:['style pack audit','style dna audit','audit style pack','audit asset style consistency','üslub paketi auditi','assetlərin üslub uyğunluğunu yoxla'],
    tools:['quality.review_style_pack','reference_style.fit','quality.review_prop_kit'],
  },
  {
    aliases:['animation pack','motion pack','animation motion pack','append motion pack',
      'animasiya paketi','skelet animasiya paketi','animasiya paketini əlavə et'],
    tools:['timeline.preview_motion_pack','timeline.apply_motion_pack','skeleton.reuse','export.asset','export.engine'],
  },
  {
    aliases:['animation walk','walk animation','walking animation','create walk animation','create walking animation',
      'yerimə animasiyası','gəzinti animasiyası','yerimə animasiyası yarat','personajın yerimə animasiyası'],
    tools:['timeline.preview_clip_motion','character.preview_direction_set','quality.audit_animation','character.create_direction_set','timeline.apply_clip_motion','timeline.clip','generator.create_character'],
  },
  {
    aliases:['repair shape','shape repair','repair missing pixels','restore missing pixels','repair missing shape',
      'formanı düzəlt','formanı bərpa et','itkin pikselləri bərpa et','çatışmayan pikselləri bərpa et'],
    tools:['reference_repair.preview','reference_repair.apply','component_reshape.preview'],
  },
  {
    aliases:['material match','match material','match material style','adapt material style','match project palette','adapt reference style',
      'materialı uyğunlaşdır','material üslubunu uyğunlaşdır','materialı layihənin üslubuna uyğunlaşdır','referansı üsluba uyğunlaşdır'],
    tools:['reference_style.adapt_preview','reference_style.fit','reference_style.adapt_apply','material_regions.preview'],
  },
  {
    aliases:['tile seam','tile seams','check tile seams','validate tile seams','tileset seams',
      'tile tikişlərini yoxla','plitə tikişləri','tileset tikişlərini yoxla','tile kənarlarını yoxla'],
    tools:['autotile.validate_tileset','tileset.preview'],
  },
  {
    aliases:['export godot','godot export','export to godot','godot engine export',
      'godot ixracı','godot üçün ixrac','godota ixrac et','godot mühərrikinə ixrac et'],
    tools:['export.engine','scene.stage.export','tileset.export','terrain.world.engine_export','nine_slice.export'],
  },
  {
    aliases:['select material','select material by color','select exact material colors','material color selection','create material mask',
      'material seç','materialı rəngə görə seç','material maskası yarat','rənglərə görə material seç'],
    tools:['material_masks.preview','material_masks.save','material_regions.preview','reference_part.preview','selection.color'],
  },
  {
    // Explicitly saving a named protection is metadata write, not a palette
    // replacement or a selection edit. The overlay remains discoverable.
    aliases:['protect selected region','protect selected pixels','protect selected area',
      'protect current selection','save selected region as protected',
      'seçilən sahəni qoru','seçilmiş sahəni qoru','seçilən pikselləri qoru','cari seçimi qoru'],
    tools:['protected_regions.save','protected_regions.preview','protected_regions.list'],
  },
  {
    // Keep the existing multi-layer tonal preview first; expose its paired
    // reviewed commit and the single-selection alternative. Descriptions
    // identify the different input scopes instead of guessing the asset.
    aliases:['change material tones','adjust material tones','remap material tones',
      'material tonlarını dəyiş','material çalarlarını dəyiş','material tonlarını uyğunlaşdır'],
    tools:['reference_style.preview','material_ramp.preview','reference_style.apply','material_ramp.apply'],
  },
  {
    aliases:['change selected material tones','adjust material tones in selection',
      'seçilən material tonlarını dəyiş','seçimdə material tonlarını dəyiş'],
    tools:['material_ramp.preview','material_ramp.apply'],
  },
  {
    aliases:['select pixels','select area','make selection','create selection','canvas selection','select a shape',
      'piksel seç','pikselləri seç','sahəni seç','seçim yarat','formanı seç'],
    tools:['selection.create_mask','selection.polygon','selection.paint_mask'],
  },
  {
    aliases:['rectify surface','rectify visible face','rectify planar face','flatten visible plane','rectify perspective',
      'görünən səthi düzləşdir','müstəvini düzləşdir','səthi düz müstəviyə çevir','görünən müstəvini düzləşdir'],
    tools:['reference_rectify.preview','reference_rectify.apply'],
  },
  {
    aliases:['infer hidden geometry','reconstruct hidden surfaces','automatically reconstruct hidden sides',
      'gizli səthləri avtomatik yarat','gizli həndəsəni təxmin et','avtomatik görünməyən tərəfləri qur',
      'train a neural model','train neural model','neyron modeli öyrət','generate original music','original music generation','orijinal musiqi yarat'],
    tools:[],
  },
]
const byPhrase=new Map()
for(const row of intents) for(const alias of row.aliases) {
 const key=normalize(alias)
 const previous=byPhrase.get(key)
 if(previous&&previous!==row.tools)throw new Error('Duplicate search intent alias: '+alias)
 byPhrase.set(key,row.tools)
}
// Explicit concept groups require multiple independent cues. Single-keyword
// and namespace browsing continue through the legacy lexical ranking. Keep
// these rules small and auditable rather than training a language model.
function taskRoute(q) {
 const has = re => re.test(q)
 const motion = /\b(?:animation\w*|animasiya\w*|motion|clips?|action\w*|hereket\w*)\b/
 const transfer = /\b(?:transfer\w*|copy\w*|reuse\w*|append\w*|bring|move|kocur\w*|dasi\w*|kecir\w*)\b/
 const rig = /\b(?:rig\w*|skelet\w*|skeleton\w*)\b/
 const water = /\b(?:water|river\w*|lake\w*|su(?:yu|yun|ya|yunda|da|dan|lar|lari|larin|lara|larda|lardan)?|cay(?:i|in|a|da|dan|lar|lari|larin)?|gol(?:u|un|e|de|den|ler|leri|lerin)?)\b/
 const animate = /\b(?:animat\w*|animasiya\w*|motion|movement|hereket\w*)\b/
 const building = /\b(?:house\w*|building\w*|barn\w*|farmhouse\w*|cottage\w*|roof\w*|footprint\w*|ev\w*|bina\w*|dam\w*|anbar\w*|tikili\w*)\b/
 const build = /\b(?:build\w*|construct\w*|assembl\w*|preview|qur\w*|tik\w*)\b/
 const draw = /\b(?:draw\w*|paint\w*|sketch\w*|cek\w*)\b/
 const native = /\b(?:sprite\w*|pixel\w*|piksel\w*|native|raster|prop\w*|asset\w*|obyekt\w*|original|orijinal|tree\w*|agac\w*|rock\w*|das\w*|blank|canvas|outline|kontur\w*)\b/
 const exportOp = /\b(?:export\w*|save|ixrac\w*|saxla\w*)\b/
 const scene = /\b(?:scene\w*|map\w*|sehne\w*|xerite\w*)\b/
 const editable = /\b(?:editable|redakte\w*)\b/
 const style = /\b(?:style\w*|uslub\w*|palette\w*|palitra\w*|colors?|colours?|reng\w*|material\w*|tone\w*|calar\w*)\b/
 const reference = /\b(?:reference\w*|referans\w*|image\w*|sekil\w*|sprite\w*)\b/
 const match = /\b(?:match\w*|adapt\w*|fit|convert\w*|align\w*|uygunlas\w*|cevir\w*)\b/
 const inspect = /\b(?:check\w*|audit\w*|inspect\w*|review\w*|compare\w*|find|measure\w*|yoxla\w*|mua\w*|olc\w*)\b/
 // These requests have no corresponding supported registry workflow.
 // Explicitly refuse the unsupported operation even if it also mentions a
 // recognizable asset or game engine. Exact supported IDs remain reachable.
 if ((has(/\b(?:hidden|invisible|gizli|gorunmeyen)\b/) && has(/\b(?:infer\w*|reconstruct\w*|recover\w*|generat\w*|automati\w*|avtomati\w*|texmin\w*)\b/)) ||
     (has(/\b(?:train\w*|oyret\w*)\b/) && has(/\b(?:model\w*|neural|diffusion|network\w*)\b/)) ||
     has(/\b(?:music|musigi\w*|musiqi\w*)\b/) ||
     (has(/\b(?:3d|photorealis\w*)\b/) && has(/\b(?:mesh\w*|arbitrary|create|generat\w*)\b/)) ||
     (has(/\b(?:godot|tiled)\b/) && has(/\b(?:sync|sinxron\w*)\b/) && has(/\b(?:back|edits?|automati\w*|avtomati\w*)\b/)) ||
     (has(/\b(?:multiplayer|network)\b/) && has(/\b(?:server|backend)\b/)) ||
     (has(/\bunity\b/) && has(/\b(?:verified|fully|playback|runtime|controller)\b/)) ||
     (has(/\b(?:backup|ehtiyat)\b/) && has(/\b(?:recover\w*|restore\w*|berpa\w*)\b/))) return []
 if (has(transfer) && (has(motion) || has(rig)&&has(/\b(?:pack\w*|paket\w*|walk\w*|run\w*|qacis\w*|yerime\w*|hoppan\w*)\b/))) return ['timeline.preview_motion_pack','timeline.apply_motion_pack','skeleton.reuse','timeline.preview_clip_motion']
 if (has(/\b(?:walk\w*|yerime\w*|gezinti\w*)\b/) && has(motion)) return ['timeline.preview_clip_motion','quality.audit_animation','timeline.apply_clip_motion','character.preview_direction_set']
 if (has(/\b(?:anatom\w*|flicker\w*|jitter\w*|drift\w*|foot\w*|feet|ayaq\w*|sayris\w*)\b/) && (has(motion)||has(inspect)||has(/\b(?:remove\w*|fix\w*|azalt\w*)\b/))) return ['quality.audit_animation']
 if (has(water) && has(animate) && !has(/\b(?:watering|character\w*|personaj\w*)\b/)) return ['terrain.world.motion_preview','terrain.world.motion_atlas_preview','terrain.world.motion_godot_export','terrain.world.motion_export']
 if (has(/\b(?:tile\w*|tileset\w*|plite\w*)\b/) && has(/\b(?:seam\w*|gap\w*|tikis\w*|kenar\w*)\b/) && has(inspect)) return ['autotile.validate_tileset','tileset.preview']
 if (has(building) && has(build)) return ['building_constructor.preview','building_constructor.apply']
 if (has(exportOp) && has(editable) && has(/\b(?:asset\w*|project\w*|dependen\w*|reference\w*|layihe\w*|obyekt\w*)\b/)) return ['project.export_file','editable_asset.export']
 if (has(exportOp) && has(scene)) return ['scene.stage.preview','scene.stage.export','project.export_file']
 if (has(/\b(?:reduce\w*|smaller|limit\w*|azalt\w*|kicilt\w*)\b/) && has(/\b(?:palette\w*|palitra\w*|colors?|colours?|reng\w*)\b/)) return ['pixel_refinement.palette_preview','pixel_refinement.palette_create_copy']
 if (has(/\b(?:isolat\w*|orphan\w*|lone|tenha\w*)\b/) && has(/\b(?:pixel\w*|piksel\w*)\b/)) return ['pixel_refinement.diagnostic_inspect','pixel_refinement.diagnostic_preview','pixel_refinement.diagnostic_create_copy']
 if (has(/\b(?:grid|tor|sebek[e]?\w*)\b/) && has(/\b(?:upscal\w*|enlarg\w*|boyud\w*|restor\w*|repair\w*|recover\w*|qaytar\w*)\b/)) {
   if(has(/\b(?:approximat\w*|uneven|texmini\w*|qeyri)\b/)) return ['pixel_refinement.approx_grid_preview','pixel_refinement.approx_grid_inspect','pixel_refinement.approx_grid_create_copy']
   return ['pixel_refinement.grid_inspect','pixel_refinement.grid_preview','pixel_refinement.grid_create_copy','pixel_refinement.approx_grid_preview']
 }
 if (has(/\b(?:split|separat\w*|ayir\w*)\b/) && has(/\b(?:marked|material\w*|region\w*|hisse\w*|isare\w*)\b/)) return ['material_regions.preview','material_masks.preview','material_regions.select']
 if (has(/\b(?:rectif\w*|flatten\w*|duzlesdir\w*|mustev\w*|s[e]?th\w*)\b/) && has(/\b(?:face\w*|surface\w*|plane\w*|gorun\w*|visible|flat|yasti)\b/)) return ['reference_rectify.preview','reference_rectify.apply']
 if (has(style) && has(/\b(?:pack\w*|kit\w*|paket\w*)\b/) && has(inspect)) return ['quality.review_style_pack','reference_style.fit','quality.review_prop_kit']
 if (has(style) && has(match)) {
   if (has(reference)||has(/\b(?:material\w*|style\w*|uslub\w*)\b/)) return ['reference_style.adapt_preview','reference_style.fit','reference_style.adapt_apply']
   return ['reference_style.fit','reference_style.adapt_preview']
 }
 if (has(style) && has(reference) && has(inspect)) return ['reference_style.fit','quality.review_style_pack']
 if (has(/\b(?:create|new|yarat\w*|blank|sifirdan)\b/) && has(native) && (has(editable)||has(draw)||has(/\b(?:blank|canvas|sifirdan)\b/))) return ['asset.create','draw.native_path_preview','workflow.preview']
 if (has(draw) && (has(native)||has(building))) return ['draw.native_path_preview','asset.create','workflow.preview']
 return undefined
}
export function searchIntent(query){
 const normalized=normalize(query)
 const exact=byPhrase.get(normalized)
 if(exact!==undefined)return exact
 if(!normalized.includes(' '))return undefined
 return taskRoute(normalized)
}
