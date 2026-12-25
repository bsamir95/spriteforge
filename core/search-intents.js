// Reviewed complete workflow phrases, not a guessed semantic classifier. The
// ordered IDs are real registry operations; unrecognized phrases retain the
// original lexical search. Do not match generic fragments or execute tools.
const normalize = value => value.toLowerCase().normalize('NFKD')
  .replace(/\p{M}/gu,'').replace(/ə/g,'e').replace(/ı/g,'i')
  .replace(/[^a-z0-9]+/g,' ').trim()

const intents = [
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
export function searchIntent(query){
 return byPhrase.get(normalize(query))
}
