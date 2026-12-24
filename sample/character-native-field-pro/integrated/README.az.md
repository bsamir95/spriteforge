# Native Field Pro — vahid personaj layihəsinə inteqrasiya

Qəbul edilmiş 336 kadr / 52 kliplik vahid personajın redaktə olunan ayrıca dublikatına əvvəl müəllifləşdirilmiş ön və sağ Dig + Water əlavə edildi. Yenidən çəkilmə, raster bake, fərqli rig-ə avtomatik retarget, ya da yeni gameplay sistemi deyil.

## Mövcud funksiyalar qorunub

- Eyni 8 istiqamətli asset ID-ləri və reciprocal directionSet. Idle/Walk/Run bütün 8 istiqamətdə (168 kadr); Pickup/Putdown/Carry əvvəlki 7 istiqamətdə; düz arxa görünüşdə bu action-lar hələ yoxdur.
- 336 əvvəlki faktiki kompozit pixel üzrə tam eyni, **5691** izolə edilmiş köhnə lay renderi eyni. Old frame metadata (müddət, hadisə, sümük pozası, IK, lay sırası və digər channel-lər) dəyişməyib; yeganə əlavə yeni laylar üçün gizli opacity=0 override-dır.
- 126 asset-dən 124 obyekt bütün struktur məlumatı ilə dəyişməzdir. Dəyişən iki asset down və right istiqamətləridir. Project Style Profile, istinadlar, rig/bone/chain/binding və bütün əvvəlki klip sıraları qorunub.
- 450 əlavə izolə edilmiş qeyri-aktiv lay sınağı boş native rasterdir: qutu, beldə daşıma, su qabı, su damcıları və bağ kürəyi/torpaq cue bir-birinin animasiyalarına sızmır.

## Yeni field klipləri

- down: 7 Dig + 8 Water kadrı, əvvəlki 45-in ardınca 60 kadr.
- right: 7 Dig + 8 Water kadrı, əvvəlki 45-in ardınca 60 kadr.
- Ümumi nəticə: **366 kadr / 56 klip**. 30 yeni kadrın bütün 540 donor lay renderi və kompoziti eynidir; portable yenidən açılmasında 6681 lay renderi eyni. Hər iki mühərrik ixracının atlas və JSON metadata-sı bit üzrə eynidir.
- Field donorları mənbə eyni native personajın 9 əvvəlki kadrını və eyni skeleti saxlayır. Dörd IK zəncirinin upper/lower/end, bend, sırası və həndəsəsi eynidir. Alət fərqli chain ID-ni yalnız struktur ekvivalent olduqda uyğunlaşdırır; fərqli bend/topologiya zamanı əməliyyat rədd edilir. Eyni idarə olunan sümüklərə ikinci chain əlavə edilmir (portable validator bunu qəbul etmir).
- Hər iki görünüşdə 4 yeni ayrıca native lay: Gardening spade, Soil contact cue, Watering can, Water drops. Əvvəlki donor faylları və proof-ları dəyişməz. User-in digər personajlarını və qeyri-müəyyən rig-ləri avtomatik birləşdirmir.

## Məhdudiyyət

Dig və Water yalnız down/right istiqamətlərindədir; qalan 6 istiqamət açıq qalıb. Tam direction-set export bu iki field tag-i haqlı olaraq rədd edir. Idle/Walk/Run directional export və mövcud Scene Player seçimləri eynidir. Scene Editor-da bütün 8 istiqamətli Dig/Water düyməsi, torpaq dəyişməsi və suvarma mexanikası iddia edilmir. Bu mərhələ eyni native actor master-ə təhlükəsiz klip inteqrasiyasıdır.

Qovluq:
- field-actions.spriteforge — eyni actor editable master.
- proof.json — dəqiq render, frame, metadata, mənbə hash-ləri, istiqamət və ixrac sübutu.
- godot.zip / phaser.zip — generic animation paketləri.
- locomotion-directional.zip — köhnə 168 frame directional export.
- merge-field-actions.mjs — yalnız eyni mənbə aktoru, uyğun yerli rig və təsdiq edilmiş Dig/Water donorları üçün fixture-level alət; tətbiqin yeni ümumi API-si deyil.

Təkrar sınaq: boş nəticə qovluğu seçmək vacibdir (mövcud nəticəni üzərindən yazmır).

```sh
node sample/character-native-field-pro/integrated/merge-field-actions.mjs /tmp/field-integration
node sample/character-native-field-pro/integrated/check-merge-negative.mjs /tmp/field-integration
```

## Faktiki sınaqlar

- Godot 4.8 — 56 actual concurrent AnimatedSprite2D klip / 366 kadr. Phaser — 56 actual klip / 366 kadr. Hər ikisində tam kadr sırası və metadata, playback sübutları runtime/ qovluğunda.
- check-merge-negative.mjs: proof hash-i köhnəlmiş donor, eyni sümüyə fərqli bend və təkrar field donor rədd edilir; heç bir qismən çıxış yazılmır. Dig və Water üçün natamam direction set ixracı rədd edildi, əvvəlki 168 locomotion kadrı ixrac olundu. negative-proof.json.
- Godot sınaq skripti atlası diskdən Image kimi yükləyir; runtime jurnalı bunu standalone Godot export üçün resurs importu ilə əvəz etmək xəbərdarlığını göstərir. Burada Godot editor/headless AnimatedSprite2D playback yoxlanılıb, ayrıca standalone executable build təsdiqlənməyib.
