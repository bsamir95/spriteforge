# Misli Meşə — orijinal native tikililər

Bu nümunə ayrıca yeni tikili generatoru deyil. Mövcud SpriteForge SDK vasitəsilə native polygon və pencil fırçaları ilə müəlliflik edilmiş üç fərqli strukturdan ibarətdir. Profil seçilmiş 42 rəngdən, 32px dünya taylından, 1:1 pikseldən, üç-rüb perspektivdən, yuxarı-sol işığından və aşağı-sağ kölgədən istifadə edir. Əvvəlki tikili generatorları dəyişdirilməyib.

| Tikili | Canvas | Qapının ölçüsü | Lay | Native stroke |
|---|---:|---:|---:|---:|
| Daş dəmirçixana — slate dam, baca, ocaq və dəmirçi nişanı | 132×116 | 19×28 | 10 | 176 |
| Geniş tövlə — mis/keramika dam, açıq giriş, ot və yan əlavə | 146×108 | 36×27 | 9 | 167 |
| Meşə gözətçi qülləsi — dörd maili dam səthi, taxta balkon və daş gövdə | 96×136 | 19×26 | 9 | 109 |

Qapı hündürlüyü əvvəlki 28px görünən boylu insanla müqayisə məqsədli seçilib; board-da insan sadəcə miqyas komparatorudur, onun palitrası cari F profilinin yeni personajı deyil. Bütün native tikililər 42-rəngli kilidli layihə palitrasının altçoxluğundan istifadə edir. Açıq krem, daş, slate, kərpic, taxta, şüşə və mühitə bağlı vurğu rəngləri müəllif tərəfindən laylara seçilib. Hər layın icazəli dəqiq rəngləri və RGBA hash-ləri manifestdədir.

- `board-native.png`: 430×150, 1×
- `board-2x.png`: 860×300, nearest-neighbor
- `misli-woodland-buildings.spriteforge`: 3 tikili, 28 editable lay, profil, anchor/pivot və collision
- `*.sfasset.zip`: ayrı-ayrı redaktə olunan assetlər
- `*.png`: oyun üçün native kompozitlər
- `manifest.json`: mənbə və profil hash-ləri, native layların düzülüşü, collision/anchor, palette və sınaq nəticələri
- `replay-proof.json`: ayrı ikinci boş layihədə eyni fırça resepti üzrə RGBA/metadata eyniliyi

Kölgə ayrı iki layda müəlliflik edilmiş sabit yer təmas/kölgə konturudur, dinamik fiziki kölgə deyil. Qapılar vizualdır və collision bütöv xarici tikili footprint-dir; daxili keçid mexanikası iddia edilmir. Bədii məhdudiyyətlər: dam yanlarının həndəsi konturu və iri səthlər hələ səhnə miqyasında ayrıca yoxlanmalıdır, dəmirçixana bacası qalındır. Premium balı, oyun mühərriki runtime qəbulu və ya peşəkar rəssam təsdiqi iddia edilmir. İnteqrasiya edilmiş səhnə ayrı mərhələdə yoxlanmalıdır.

## Təkrarlama

Repo kökündən:

```sh
node scripts/pro-style-world-f/buildings/build.mjs /tmp/style-buildings-a
node scripts/pro-style-world-f/buildings/build.mjs /tmp/style-buildings-b
node scripts/pro-style-world-f/buildings/check-replay.mjs /tmp/style-buildings-a /tmp/style-buildings-b
```

Hər build faktiki SDK-da 3/3 kompozit, 28/28 raw lay, profil kilidi, rəng üzvlüyü, anchor/collision və editable asset preview/reopen yoxlamalarını icra edir. İkinci sınaq eyni RGBA və metadata verir; təsadüfi project/asset/layer ID-ləri və portable faylın tam byte hash-i məqsədli olaraq fərqlənir. Mənbə skript və PNG-lər native 1:1-dir; yalnız board 2× böyüdülüb. PNG faylları sınaqdan sonra lossless sıxılıb; RGBA dəyişməyib.

## Dam topologiyası üzrə ikinci baxış

İlk tam portable pilot `a69aafbeed3f80a508d5bc8da25a5e8fc372cf8e` commit-də olduğu kimi saxlanılıb. Vizual baxış sağdakı iki damın gable/ridge əlaqəsinin qalxmış lövhə kimi görünməsini müəyyən etdi. Yeni namizəddə üfüqi ridge və front eave paraleldir; sağ gable üçbucaq şəklində faktiki ön/arxa eave nöqtəsinə bağlanır. `roof-before-after-native.png` 430×300 ölçüdə yuxarıda ilkin, aşağıda yeni native nəticəni göstərir. Yeni variant seçildi, çünki perspektiv və həcmi aydınlaşdırır; sadə rəng remap deyil.

Yalnız dəmirçixana dam layında 2 293 və tövlə dam layında 1 168 piksel dəyişib. Qalan 26 raw lay, qüllə kompoziti və üç assetin əvvəlki ID/anchor/collision məlumatları tam eyni saxlanılıb. Final portable 3/3 kompozit və 28/28 lay üzrə təkrar açılıb və tam yeni boş layihədəki 452 stroke reseptinin RGBA hash-ləri ilə eynidir. `correct-roofs.mjs` həmin arxivdə iki dam layını mövcud SDK native stroke vasitəsilə yenidən çəkir; ilk commit-dən çıxarılan source qovluğu, ayrıca yeni output qovluğu və fresh build namizəd qovluğu parametrləri ilə işləyir. 
