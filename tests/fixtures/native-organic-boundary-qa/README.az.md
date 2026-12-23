# Pilot 9 — müstəqil üzvi sərhəd QA

**Yoxlanmış inteqrasiya:** `0f90300`; üzvi kontur əsasının commit-i `030d647`. Müqayisə bazası `d1b8d23`. Bu opt-in imkan 32×32 Blob47 material keçidinin daxilində işləyir; əvvəlki raster əyri yol və relyef branch-i gətirilməyib. Testlər actual SDK nəticələrini müstəqil RGBA, topologiya, mask və xəritə rekonstruksiyası ilə yoxlayır.

## Geometriya (təcrid olunmuş iki rəngli sınaq)

- 47 mask × 9 konfiqurasiya (3 güc, 3 seed: 0, 1, 2147483647): bütün kənarlar əvvəlki ilə tam eyni; hər iki materialın 4-qonşulu komponentləri arasında qarşılıqlı birqiymətli əlaqə saxlanıb. 255 maskı və eyni parametrli təkrar render byte səviyyəsində eynidir.
- Dəyişən mask sayı konfiqurasiyadan asılı olaraq 45–46; atlasda materialı dəyişən piksel 799–2101.
- Köhnə rejimdə atlas SHA256 `97ff32a130964a5b74e2f8e971a4c8ac64b4509d07a9f28d6a84f8ce0ef819b7`, xəritə SHA256 `811553dbab8b88f334c91044bec4be60d83665034e7251c10e5958fe424e3680` (dondurulmuş baza ilə eyni).
- Meşənin altı native teksturası (iki əsas, dörd explicit variasiya), tam material tile-ları, palitra, alpha, normallaşdırılmış provenance və baked atlas replay təsdiqləndi. 12 yanlış input sinfi atomik rədd edildi.

| Güc | Sərhəd uzunluğu (piksel kənarları) | Orta düz hissə | Ən uzun düz hissə | Uzunluğu ≥12px hissələrin payı |
|---|---:|---:|---:|---:|
| Əvvəlki | 2752 | 6.78 | 246px | 82.41% |
| 1 | 2902 | 4.41 | 23px | 61.34% |
| 2 | 2902 | 4.27 | 24px | 60.79% |
| 3 | 3040 | 3.25 | 21px | 36.09% |

Uzunluq artımı 5.45–10.47%-dir; düz hissələrin azalması təbii görünüş üçün namizəd göstəricidir, öz-özlüyündə vizual keyfiyyət sübutu deyil. İlkin iti/dişli sınaq konturu çox uzatdığına görə rədd edildi. Cədvəl yalnız iki rəngli sintetik həqiqi renderlərə aiddir.

## Real sınaq mühitləri

Orijinal native səhra xəritəsi: strength3 seed97; FG guide #ecd0a0, BG guide #e0c293, FG kontakt #e0c293. Yeni meşə xəritəsi: strength2 seed97; FG guide #9a9180, #7d7c6b, #b1a18b; BG guide #506f4f, #7c9765; FG kontakt #94775c.

| Mühit | Hüceyrə | Aktiv tile | Dəyişməyən tam material tile | Dəyişən xəritə pikselləri | Əvvəl+sonra yoxlanmış bitişik kənar pikselləri |
|---|---:|---:|---:|---:|---:|
| Səhra | 252 | 55 | 7 | 1336 | 30208 |
| Meşə | 660 | 55 | 6 | 4176 | 81152 |

111360 bitişik kənar piksel müqayisəsi sıfır uyğunsuzluq verdi. Bütün hüceyrə ID-ləri, müstəqil hesablanan masklar, aktiv tile-ların dörd xarici kənarı, yerləşmə və variantlar saxlanıb. Hər xəritə atlasdan müstəqil yığılarkən native PNG ilə piksel-piksel eyni çıxdı. Bütün dəyişən piksellər keçid rollarındadır. Səhra səhnəsində 1068 dəyişən piksel yalnız xəritənin dəyişdiyi koordinatlardadır; prop geometriyası dəyişməyib. 15 prop PNG-si, Godot və Phaser paketlərinin scene/map/tileset manifestləri, atlası və Tiled GID-ləri yoxlandı. Portable project açılışı və əvvəlki atlas yenidən qurulması dəqiqdir. Bu yoxlama paket məlumatlarının paritetinə aiddir, ayrıca GUI oyun icrası iddiası deyil.

## Vizual nəticə və məhdudiyyət

1× actual əvvəl/sonra kəsikləri yoxlanıb. Meşədə sərt düzbucaqlı mikrokontur daha yuvarlaqlaşır, ağaclıq–yol təması yaxşılaşır. Ancaq 32px makro pilləsi qalır; ot tuşları və yol daşlarının ritmi hələ hiss olunur. Səhrada daşın qumla təması bir qədər daha təbii, lakin mikro dəyişiklikdir; ümumi səhnəyə yeni yüksək bal vermək üçün kifayət qədər fərq deyil. Kontaktlı kontur hər materialda ayrı baxış tələb edir. Bu sınaq dünya-koordinatlı elastik fırça, yeni collision graph, relyef və ya ümumi premium səviyyə təsdiqi deyil.

## Təkrar icra

Repository kökündə, bu faylların saxlandığı yeri `QA` olaraq təyin edin. Node (layihənin tələb etdiyi versiya) və Python Pillow lazımdır. Son real proof-u əvvəlcə mövcud pilot9 replay skripti ilə yaratmaq lazımdır; aşağıdakı əmrlər proof qovluğunu qəbul edir.

```sh
QA=tests/fixtures/native-organic-boundary-qa
PROOF=/tmp/sf-pilot9-proof
node "$QA/geometry.mjs" "$PWD" /tmp/p9-independent-geometry
python "$QA/contour-metric.py" /tmp/p9-independent-geometry/{legacy,organic-1,organic-2,organic-3}.png
node "$QA/material-contract.mjs" "$PWD"
node "$QA/freeze-before-atlas.mjs" "$PWD" "$PROOF" /tmp/p9-independent-atlas
python "$QA/check-final-proof.py" "$PROOF" /tmp/p9-independent-atlas /tmp/p9-indep-report.json
```

`geometry-results.json`, `contour-metrics.json`, `final-proof-results.json` bu sınaqda hesablanmış faktiki nəticələrdir.
