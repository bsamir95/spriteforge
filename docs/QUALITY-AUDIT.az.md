# Spriteforge: keyfiyyət auditi və qəbul meyarları

Burada “mövcuddur”, “avtomatik testdən keçib” və “istifadəçi axınında yoxlanıb” ayrı statuslardır. Alətlərin sayı və yaşıl CI vizual keyfiyyətin sübutu deyil. Bu sənəd bütün 129 alətin yoxlanması iddiası deyil; hər qrupu yoxlamaq üçün ardıcıllıqdır.

## Müqayisə üçün istinadlar

- [Aseprite: sprite sheet](https://aseprite.org/docs/sprite-sheet/) və [linked cels](https://www.aseprite.org/docs/linked-cels/): teqlə ixrac, kadrların düzülüşü və eyni rəsmin bir neçə kadrda idarəsi.
- [Spine: dopesheet](https://esotericsoftware.com/spine-dopesheet) və [skins](https://en.esotericsoftware.com/spine-skins): kadr vaxtının ayrı redaktəsi, görünüş dəyişərkən skelet və animasiyanın saxlanması.
- [Pixelorama: timeline](https://pixelorama.org/user_manual/user_interface/timeline/), [palitra](https://pixelorama.org/user_manual/palettes/) və [tilemap](https://pixelorama.org/user_manual/tilemaps/): qat və kadr axını, təkrar istifadə edilən rənglər, xəritədə autotile önizləməsi.

- [Tiled: terrains](https://doc.mapeditor.org/en/stable/manual/terrain/): künc və kənar qaydaları, keçidlərin xəritədə tətbiqi.
- [TexturePacker: atlas settings](https://www.codeandweb.com/texturepacker/documentation/texture-settings): trim, kənar piksellərin təkrarı və bir neçə atlasa bölünmə.

Bunlar iş axını üçün meyardır, funksiya bərabərliyi iddiası deyil. Spriteforge-un yoxlanmalı fərqi Creator və MCP arasında eyni redaktə olunan nəticəni verməsidir.

## Mərhələ 1: Animasiya və ixrac

- **Təkrarlanan qüsur:** sol istiqamətdə bir kadrın vaxtını və ya hadisəsini dəyişmək bütün dörd istiqamətin PNG+JSON ixracını bloklayırdı. Artıq hər istiqamətin sırası, müddəti, hadisələri və dövr rejimi özündə saxlanır. İstiqamət zolaqları ən uzun sıraya görə eyni hündürlükdədir; boş hüceyrələr şəffafdır. Seçilən teqlər yenə dörd görünüşdə olmalıdır.
- **Vizual qüsur:** Orchard Keeper arxadan qaçanda palto 8 kadrın 3-də çəkmələri tam örtürdü. Yeni yaradılan arxa görünüşdə yalnız palto ətəyi iki piksel qısaldıldı. 1× ölçüdə həm gedişin, həm qaçışın 8 kadrında çəkmələr görünür. Skelet, pivotlar və kadr vaxtları dəyişməyib; mövcud sənədlər avtomatik yenilənmir.
- **Render:** tam şəffaf qatlar kompozitdə artıq rasterləşdirilmir. Tək qat önizləməsi saxlanır. 424 kadrdan ibarət standart Orchard Keeper sınağında 14 628 qat yerləşdirməsindən 712-si aradan qalxdı. Bu say vaxt və ya bütün tətbiqin sürət artımı deyil.
- **Hələ açıq:** real oyunda 1× canlı oxutmaya görə sürüşmə, dövrün birləşmə nöqtəsi, alət tutuşu və ixracdan sonra istiqamət keçidləri yenidən yoxlanmalıdır. Statik kadr zolağı canlı dövr testi deyil.

## Sonrakı mərhələlər

| Sıra | Sahə | Qəbul yoxlaması |
| --- | --- | --- |
| 2 | Timeline, rig və geyim | Eyni bədən şablonu ilə farmer, Temple Knight və ork üçün fərqli duruşlar. Bir kadrı köçür, birini retime et, geyim və saç dəyiş, undo et. Hər görünüşdə sağlam oynaqlar, görünən ayaqlar və sabit tutuş; oyun içində yoxla. |
| 3 | Qələm, seçim, rəng, qatlar | Bir referens sprite-da yalnız seçilmiş sahəni boya, maskala və yenidən rənglə. Qonşu piksellər dəyişməsin; undo/redo və save–reopen sonrası PNG pikselləri eyni qalsın. 1× önizləmədə yoxla. |
| 4 | Xəritə, autotile və generatorlar | Eyni seed və eyni kamera ilə grass–soil və grass–water çək. Daxili künclər, diaqonal birləşmələr, təkrar naxış və fasiləsiz fırça hərəkəti yoxlansın; texniki keçid vizual təsdiqi əvəz etmir. |
| 5 | Layihə və oyun ixracı | Redaktə olunan layihəni bağla və aç. PNG+JSON, Godot və Phaser test səhnələrini həqiqətən işə sal; ölçü, alfa, pivot, hadisələr və klip sırasını müqayisə et. |
| 6 | MCP və UI uyğunluğu | Eyni kiçik tapşırığı Creator və MCP-də icra et. PNG və JSON nəticələri eyni qaydaları saxlamalıdır. İki eyni ölçülü önizləmədən yalnız birində görünən qüsuru agentin pikselə baxaraq ayırmasını yoxla. |
| 7 | Performans | 32 və 64 px-lik 424 kadrı eyni maşında ixrac et. Soyuq və təkrar ixracı ayrı ölç; medianı, ən yavaş nəticəni və yaddaşı qeyd et. Yalnız ölçülən darboğazı optimallaşdır, əvvəl/sonra eyni sınağı təkrarla. |

Hər qüsur üçün minimum qeyd: təkrarlama addımı, gözlənilən və real nəticə, düzəliş, regresiya testi və yoxlanmamış hissə. Eyni işi həm texniki, həm vizual sınaqdan keçir; ayrıca istifadəçi təsdiqi olmayan dizayna “qəbul olunub” yazma.

## Mərhələ 2: İş alətləri

[The Mana Seed Farmer Sprite System](https://seliel-the-shaper.itch.io/farmer-base) iş animasiyalarının çeşidi üçün meyardır. Onun bütün çeşidini əhatə etdiyimizi və ya vizual baxımdan onu keçdiyimizi iddia etmirik. Spriteforge-da bu mərhələ eyni redaktə olunan dörd istiqamətli rig-də 24 klip və 572 kadr verir (hər görünüşdə 143 kadr).

- `mine`, `scythe` və `dig`: aləti ayrıca qat kimi redaktə et; kontakt animasiyada hadisə kimi gəlir, daş/ot/torpaq nəticəsini oyun özü qərarlaşdırır.
- `fish-cast` → `fish-wait` → `fish-reel`: atma və yığma bir dəfə oynayır, gözləmə dövr edir. Atmanın son kadrı və yığmanın ilk kadrı gözləmə başlanğıcına piksel üzrə bərabər olmalıdır. Lokal sap və üzgəc redaktə oluna bilir; uzaq su nöqtəsi üçün real oyunda sapı runtime idarə etməlidir.
- Qəbul meyarı: hər görünüşdə ayaqlar yerdə qalsın, ikiəlli alətlərdə ikinci əl tutuşdan ayrılmasın, alət kadr kənarından kəsilməsin, tilov sapı ucuna toxunsun, ixracda hadisələr və dövr növü saxlanılsın. Node testi ilə yanaşı Godot 4 ixracını `scripts/check-godot-animation.js` ilə oynat.
- Açıq: push/pull, climb və bug-net; bunlar hazır klip siyahısına daxil deyil. Phaser-də canlı qəbul və rəqibə qarşı eyni səhnədə yan-yana vizual qiymətləndirmə ayrıca qalır.
