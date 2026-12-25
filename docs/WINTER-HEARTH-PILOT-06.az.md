# Winter Hearth — buraxılış öncəsi yeni kateqoriya pilotu

Baza: `182b972a`, ayrıca `work/release-06-winter-pilot`. Bu yeni generator və ya hazır oyun deyil; mövcud SpriteForge alətlərinin istifadəsi ilə orijinal qış səhnəsinin üfüqi sınağı. Orijinal ev və ağacların redaktə olunan arxivi ayrı `winter-props` işində hazırlanıb; aşağıdakı skript həmin arxivi asılılıq kimi oxuyur. Xarici oyun təsvirindən piksel götürülməyib.

## Təkrar icra

```sh
node sample/release-06-winter-pilot/replay.mjs output/winter \
  sample/release-06-winter-props/northwind-props.spriteforge \
  sample/release-06-winter-props/manifest.json \
  sample/release-06-winter-pilot/layout.json
SPRITEFORGE_BROWSER_PATH=/path/to/chromium node sample/release-06-winter-pilot/runtime.mjs output/winter
```

Əvvəlki orijinal insan pozu istiqamətləri yalnız hərəkət bələdçisi kimi istifadə olunub. Yeni qış geyiminin 36 kadrı (4 istiqamət × 1 Idle + 8 Walk) ayrıca 5 redaktə edilə bilən layla çəkilib. Yeni skelet/retarget təlimi deyil. Palto forması, papaq, əlcək, şərf və rənglər dəyişib. 12 fərqli tüstü kadrı 115 ms müddətlə ayrıca dekorativ animasiyadır, baca ağzının həqiqi koordinatına bağlanır.

Native 32 px tile, 512×384 səhnə, 1× və nearest 3× göstəriliş. 4 fərqli qar səthi və 4 yol səthi, 2 material; bütün 256 konnektivlik kombinasiyası, 47 maska, 420 yan-yana cüt yoxlanılıb, 0 seam. Tile boyama və geri qaytarma, eyni reseptin təkrar rasteri piksel-dəqiq. Əyri yolu mövcud `terrain.path.save` və redaktə olunan sayəsində qurduq; tile formasında qırıq görünən yolu yekun məpə qoymadıq. 25 prop, 2 müxtəlif ev, 4 ağac formasının ayrı əkinləri, xırda dekor, baca tüstüsü, yeriyən personaj. Laylı xəritə/asset arxivi fərqli layihəyə import olundu və 107 kompozit kadr, həmçinin SDK səhnə rasteri eynidir. 22 real core tool adı çağırılıb; 6 mənbə prop pikseli dəyişməyib. Animasiya dekoruna fiziki collision əlavə etmək rədd edildi; bu dəstəklənməyən müqaviləni gizlətmədik. Tüstü collision-sızdır; ev/Ağaclar ayrı footprint ilə.

## Görünüş və məhdudiyyət

İlkin draft çox qalın, vahid şerit kimi yol və həddən artıq təkrarlanan qar detallarına görə qəbul edilmədi. İkinci variantda yol daraldıldı, daha açıq torpaq tonu və sakit qar sahələri saxlandı; baca çıxışına bağlanan əyri, nazik tüstü axını ayrıca düzəldildi. Müstəqil art baxışı miqyas, siluet və palitra uyğunluğunda irəliləyiş təsdiqlədi. Hələ də yolun birləşməsində material keçidi çox sadə, qar izləri az da olsa periodik, tüstünün uzaq hissəsi hələ çox yüngül və yaxın axın bir qədər nazik qalır; premium deyil. Mövsüm simulyasiyası, yeni auto-rig, su/buz sistemi və bütün Terrain studio buraxılış iddiası scope-da deyil. Formanı əl ilə çəkmək üçün hazır raster planı native core əmrləri ilə replay edildi; UI simulyasiyası və tam MCP transport testi deyil. Şəkillər proof qovluğunda, tam arxivlər replay vasitəsilə alınır. 

İlham üçün oxunmuş ilkin mənbələr: [Slynyrd top-down tiles](https://www.slynyrd.com/blog/2019/8/27/pixelblog-20-top-down-tiles), [top-down tiles part 2](https://www.slynyrd.com/blog/2023/3/26/pixelblog-43-top-down-tiles-part-2), [top-down trees](https://www.slynyrd.com/blog/2023/5/22/pixelblog-44-top-down-trees), [top-down objects](https://www.slynyrd.com/blog/2019/9/18/pixelblog-21-top-down-objects). Orijinal formalar və rəng klasterləri hazırlanıb.

## Həqiqi oyun mühərrikləri

Godot 4.8.0 (headless, orijinal export kodu dəyişilmədən): 192 native editable TileMapLayer xanası; 12 fərqli smoke teksturası, loop və (191,69) sabit anchor, sağ istiqamətdə 23.99963 px yerimə və ev collision-u qarşısında şaquli −24.9985 px də dayanma. Phaser 4.0.0 Chromium: real elapsed loop-da 12/12 kadr müşahidə edildi; (272,304) spawn → (298.4,304) sağa yerimə; evə yaxınlaşanda (160,156) və `prop-0:0` collision; 0 səhifə xətası. Proof yalnız export olunan runtime-u işlədir, ayrıca verifier. UI screenshot `proof/phaser-winter-play.png`, ayrıca oyun seyrçisi yoxlamasıdır, SpriteForge redaktorunun bütün funksiyalarına UI testi deyil.

Müstəqil bədii qiymətləndirmə: yalnız yekun qış səhnəsi **7.8/10**. İsti-soyuq palitra və asset nisbətləri yaxşı, yolun sərt sərhədi və sakit sahələrdə qalan bərabər tekstura, nazik tüstü səbəbindən 8.5 qəbul həddindən aşağıdır. Funksional pilot keçib, premium art iddiası yoxdur.
