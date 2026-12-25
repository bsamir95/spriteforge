# Animasiya paketi: fərqli bədən nisbətlərinə uyğunlaşdırma

## Məqsəd və sərhədlər

İstifadəçi öz 2D piksel rəsmini laylara ayırır, skelet qurur, mövcud animasiya paketindən seçilmiş hərəkətləri yeni kadrlar kimi əlavə edir və əl ilə redaktə edir. Bu yeni generator və ya avtomatik şəkildən video xidməti deyil. Hədəf rəsmi, əvvəlki kliplər və mənbə dəyişmir. Eyni həndəsəli transfer əvvəlki qaydada işləyir.

**Fərqli həndəsə** yalnız eyni sümük topologiyası, eyni güzgü istiqaməti, açıq eyni görünüş və müsbət kollinear baza sümük ofsetləri ilə qəbul edilir. Hədəf kanvası fərqli ola bilər. Universal insan→heyvan və ya müstəqil orientasiya/topologiya transferi yoxdur. Sümük uzunluğu dəyişəndə rəsm avtomatik yenidən çəkilmir; istifadəçi uyğun yerli layı hazırlamalıdır.

## İstifadə

Animation → Rig → Append motion pack. Mənbəni, neytral rəsm kadrını və mövcud olmayan klipləri seç. Fərqli həndəsə üçün bütün mənbə sümüklərini unikal hədəf sümüklərinə bağla, istifadə olunan IK zəncirlərini göstər, kök hərəkətinin miqyasını seç. Eyni adlı sümüklər rahatlıq üçün əvvəlcədən seçilir, başqa adlar əl ilə. Ön baxışdan sonra təsdiq düyməsi açılır; seçim dəyişərsə əvvəlki önbaxış qüvvədən düşür.

```json
{
  "assetId": "my-character",
  "sourceAssetId": "authored-motion-source",
  "tags": ["run", "jump"],
  "targetFrame": 0,
  "retarget": {
    "boneMap": [
      {"sourceBoneId": "root", "targetBoneId": "root"},
      {"sourceBoneId": "head", "targetBoneId": "custom-head"}
    ],
    "chainMap": [],
    "rootScale": 0.9
  }
}
```

Nümunə iki sümükdən ibarət sadələşdirilmiş API müqaviləsidir: real rig-də bütün sümüklər uyğunlaşdırılmalıdır. `timeline.preview_motion_pack` nəticəsindən `reviewedVersion` və `reviewToken` götürüb eyni argumentlərlə `timeline.apply_motion_pack` çağırışına `expectedVersion` və token əlavə edilir. Mənbə FK translasiya açarı uyğun baza linkinin uzunluq nisbətinə görə miqyaslanır, lokal bucaq saxlanılır. Kök və sıfır uzunluqlu linklər istifadəçinin rootScale dəyərini istifadə edir. Aktiv IK üçün açıq xəritə və eyni zəncir bend/topologiyası, hər iki segmentdə eyni miqyas tələb edilir. Məkan hədəfi zəncirin başlanğıcına nisbətən, sümüyə bağlanmış hədəf həmin sümüyə nisbətən köçürülür. Bu dünya koordinatında ayaq kilidi deyil. Mövqe qalıq >0.01 piksel və ya tələb olunan istiqamət qalıq >0.01 dərəcə tətbiqi bloklayır. Boş kadrlar bloklanır, kanvas kənarı xəbərdarlıqdır.

Rastr kadr detalları, əşyalar, SFX və gameplay avtomatik daşınmır. Yerdən götürmə hərəkəti əl pozasını köçürür, qutu istifadəçinin ayrıca layıdır. Yeni kliplər native və ayrı tənzimlənən kadrlar kimi əlavə edilir; Undo ilə qaytarılır.

## Faktiki dəlil

- Əvvəlki native sağ görünüşlü insan action pack-dan ayrı rig: 10% daha kiçik bədən, baş sümüyünün adı və dörd zəncirin adı fərqli. 5 klip: qaçış 8, yerdən götürmə 7, hücum 3, tullanma 4, ölüm 3 unikal kadr. Saxlanmış hold-larla 27 yeni oynatma occurrence; neytral ilə 6 klip / 28 occurrence. EN1440 və AZ390 browser: xəritə yarımçıq olduqda rədd, seçim dəyişəndə stale preview ləğv, native preview, apply, old layers və donor exact, portable reopen və export atlas dəqiq.
- 48px sağ görünüşlü real ceyran: near-hind-hock [-3,6]→[-2,4], tail-tip [-4,0]→[-3,0], hock ID fərqli. 8/8 fərqli run kadrı, 2 klip / 9 occurrence. FK yalnız; bütün növlərə/görünüşlərə şamil edilmir. Mənbə, hədəfin neutral layı və portable reopen exact.
- Python/Pillow ayrıca native raster oxudu: insan 25/25 vahid 8-qonşuluq komponenti, 0 partial-alpha/blank/edge; ceyran 9 kadr (neytral daxil) 7 vahid, 2 ayrı kölgə komponentli, 0 partial-alpha/blank/edge. Kölgənin ayrı düşməsi avtomatik anatomiya qüsuru deyil.
- Faktiki Godot və Phaser oynatma hər ikisində insan 6/28 və ceyran 2/9. Native atlas RGBA, klip sırası, zaman, hadisə, loop yoxlanıldı. Bu real fiziki qaçış, qutu tutma və ya oyun dünyasındakı yer təması testi deyil.
- Bədii baxış: daha kiçik insan eyni üslubu saxlayır, lakin qaçışda ayaq örtülməsi, çanta/qutu kimi rastr detalının transfer olmaması, tullanmanın amplitudu hələ əl ilə işlənməlidir. Ceyranda diz fərqi görünür, görünüşlər və gait hələ tam deyil. Premium bədii qəbul yoxdur; yalnız texniki pilot.

## Təkrar icra

`sample/motion-retarget-pro/browser-native.mjs` və `gazelle-native.mjs` əvvəl göndərilmiş Editable Action Pack-ın uyğun iki `editable.spriteforge` girişini tələb edir. Python yoxlaması `inspect-native.py` yalnız Pillow tələb edir, runtime asılılığı deyil. Godot/Phaser real oynatma üçün mövcud `sample/character-native-interaction-pro/runtime/run-godot.sh` və `run-phaser.mjs` skriptləri istifadə olunur. Araşdırma sübutları default npm paketinə əlavə edilmir.

## Yekun yoxlamalar

**55/55 fokus regresiya (15 core/discovery/portable + 40 əlaqəli rig, character, animation, timeline/export), 0 fail/skip.** Həm yeni fərqli rig browser axını, həm köhnə exact rig və layer mapping browser axını EN1440/AZ390-da keçdi. MCP/SDK/CLI/REST açıq mapping contract eynidir; mövcud alət sayı 374 default, 19 compact dəyişmədi. 0.5.0 version saxlanılır. Bütün repozitoriyanın yeni branch üzrə tam regresiyası hələ icra edilməyib; merge/release öncəsi tələb olunur. Paket dry-run yeni core modulunu daxil edir, pilot materialını daxil etmir.
