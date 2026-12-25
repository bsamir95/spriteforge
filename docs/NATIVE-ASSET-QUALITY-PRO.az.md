# Native Asset Quality Pro — plan və ilkin audit (25 dekabr)

Məqsəd: yeni generator yığmaq deyil, SpriteForge-un özünün redaktə olunan native piksel iş axınında bədii nəticəni yüksəltmək. Keyfiyyət gate və təlim reseptləri mövcuddur; uğursuz avtomatik material modeli aktivləşmir. Öyrənmə məlumatı verilsə yalnız istifadəsi təsdiqlənmiş və müstəqil müəllif/ailə üzrə ayrılmış material istifadə olunacaq.

## 1. Baza audit — tamamlandı

Dünənki altı branch `57c70ca` checkpoint-dən bərpa edildi, bundle SHA256 eynidir. `work/native-asset-quality-pro` ayrıca branch yaradıldı. Native render-in aşağıdakı dəqiq təsdiq edilmiş faylları dəyişdirilməyib:

| Mənbə | Ölçü | SHA256 |
|---|---|---|
| `sample/quality-learning-pro/environment/review-context-town-native.png` | 768×576 | abc51c7c4dcaca635f1c66fe020170a72394ea352dcb9d14ad02beac16d0bf4e |
| `sample/nature-pro/tree.png` | 64×80 | bc1d546023aaeef0f4cea4f154aaaafb37d461edb3ca1bc5fb3ea28fdda17c43 |
| `sample/nature-pro/rock.png` | 40×32 | 2eb3ba9adf42482f7b3f097d2773c374a63442830e4524ac5cdd0327c7b43609 |

İlkin 1× səhnə baxışı: ağaclarda bənzər yuvarlaq tac lobları, evlərdə təkrarlanan dam/fasad ritmi, çay kənarında köhnə pilləli keçid, çəməndə az struktur, uzun boş sahələr və bəzi prop materiallarının üslub fərqi. Bu, əvvəlki auditorun nəticələri ilə uyğun gəlir; yeni bədii bal uydurulmur. Bu səhnə köhnə material sübutudur, mövcud daha yaxşı qıvrım çay və su animasiya variantını əvəz etmir. Baseline saxlanılır, yeni variantlar opt-in.

Dependency qurulması uğurlu; `node --test tests/quality-reference-index.test.js` 1/1 keçdi (rebuild gate, selected references, rejected fallback yoxdur). Bu yeni asset render testi deyil.

## 2. Bitki və daş pilotu

- Bir native ağac və bir qaya seç. Həqiqi kontur, təbii budaq/qatlanma, işıq istiqaməti, məqsədli pixel cluster; səs-küy və təkrarlanan dairələrdən qaç.
- Mövcud editable layer və material brush vasitəsilə variantı qur. Mövcud palette, 32px dünya grid-i, anchor/collision saxlanılsın. Universal alət ehtiyacı faktiki qüsurdan aşkar edilərsə əlavə et.
- 1× və tam 4× nearest-neighbor yoxlama, PNG/recipe editable replay, scene-də ölçü və kontakt yoxlaması, əvvəlki native ilə A/B. 8.5/10 yalnız müstəqil vizual review ilə; aşağı namizəd reject.

## 3. Bina/prop və material uyğunluğu

Bir bazar evi və iki prop: inandırıcı funksional siluet, damın həqiqi dərinliyi, materialın lokal klasteri, personajla qapının ölçüsü, təbii kölgə. Eyni köhnə generatoru təkrar-təkrar kosmetik dəyişdirmək yox; işlək konstruktor default qalır. Yeni layer-lər qeyri-dağıdıcıdır.

## 4. Real oyun konteksti

Mövcud qıvrım çay/su animasiyası, əvvəlki yol və körpü davranışı qorunur; native assetlər eyni miqyasda yan-yana görünür. Scene export/replay, collision, Godot/Phaser only actual runtimes, regression. Bədii və texniki keyfiyyəti ayrı qəbul et.

## 5. Yüksək nümunələr və öyrənmə

Yalnız reviewer ≥8.5 və texniki gate keçən nümunələri reward ledger-inə əlavə et. Aşağıları originaldan silmə, təlimdən çıxar. Dataset gələndə provenance, native ölçü, material/komponent maskaları, author/style/family split; yeni holdout model seçimindən əvvəl dondurulsun. Model fail olduqda production default dəyişmə. Ümumi modelə sadəcə çox şəkil verib uğur iddia etmə. Yeni assetlər və təlim tamamlanmadan bu mərhələni yekun sayma.

## 2. Bitki və daş pilotu — nəticə

- `Meadow old oak` 64×80, 5 editable layer, orijinal palitra/anchor/collision. Native SDK stroke recipe və PNG, archive, project, visibility/Undo, 1×/4× exact replay. 2/2 test. Əvvəlki 7,8 → 8,1/10 (müstəqil subyektiv AI review); iri tac səthləri və tünd qatlar hələ premium deyil.
- `Meadow split granite` 40×32, 6 editable layer, 42 native stroke, qırıq faset və yan fraqment. 3/3 test, həqiqi replay/restore. Əvvəlki 7,2 → 7,5/10; 1× daşı qatlara ayıran faset hələ kifayət deyil.
- Mövcud tam 384×320 field scene-dən ayrıca copy: əvvəlki tree/rock iki yerləşmədən biri dəyişdi. 2159 pixel (1,757%) fərq yalnız 2 native sərhəddə, 0 kənar dəyişmə. Mənbə, player, terrain, collision, digər prop eyni, portable reopen exact. 1/1 scene replay testi. Səhnə ümumi 7,5→7,5; yalnız iki prop düzəlişi ümumi bədii problemi həll etmir.
- **Əvvəlki Godot self-verifier problemi**: 10 tick-də >11px tələb edir, bu scene walkSpeed 10px/s olduğundan həm əvvəlki, həm yeni export eyni səhvə düşdü. Production runtime dəyişdirilmədi. Eyni export-larda source-only ayrıca real speed-aware physics probe: Godot 4.8 90 tick-də 14.9998px, 12 prop, 17 blocker, həqiqi prop collision; hər iki eyni. Phaser 4 real Chromium: 120 cell, 12 placement, sağ düymə ilə 7px hərəkət, terrain/collision/field state eyni, 0 browser error. Bu ayrıca məhdud runtime proof-dur; tam engine acceptance deyil.
- `sample/native-quality/quality/ledger.json`: 59 namizəd = 6 mükafat, 44 reject, 9 quarantine, yeni ağac/qaya reward=0. Mənbələr silinmədi, reference index əvvəlki 6 xarici ikonla məhdud qaldı. 1/1 real ledger rebuild testi. Növbəti mərhələ üçün building+prop müstəqil native iş axınları; yeni təlim datası istifadəçidən gələndə ayrıca lisenziya və split ilə qəbul ediləcək.

## 3. Bina və prop material uyğunluğu — nəticə

- Mövcud `Hearthstone workshop` 96×96 native layihəsindən `Hearthstone village provisions` kimi opt-in mağaza fasadı. 6 original layer byte-exact, 4 editable overlay, 82 native stroke, 975 pixel dəyişib, alpha silhouette və mövcud palette exact, anchor/collision eyni. 3/3 fokus. 7,8→8,1/10: satış funksiyası daha oxunaqlıdır, amma örtüyün planar səthi premium deyil. Bu yeni bina strukturu və ya universal avtomatik generator deyil.
- `Morning Harvest Market Stall` 88×80 (238 pixel), `Brookside draw well` 52×56 (114 pixel): hərəsinə 2 yeni editable overlay, palitra, alpha, original layer, anchor/collision, restore/visibility/Undo exact. 3/3 fokus test. Baza 8,1 və 7,8, yeni də eyni bədii bal; xırda material düzəlişi bütöv 0,3 bal artımına yetməyib.
- Müstəqil AI reviewer 1× və 4× nearest proof və aktual scene baxıb. Heç bir namizəd ≥8.5 deyil. Opt-in variantlar saxlanır; production default dəyişmir.

## 4. Birləşmiş real oyun konteksti — nəticə

Beş native placement dəyişdi: tree 1587, rock 572, building 975, stall 238, well 114 = **3486 pixel (2,837%)**, hər native sərhəddən kənarda 0 dəyişmə. 384×320 scene, eyni player, terrain, collision, 12 prop. Source layihə dəyişməyib, portable reopen exact. Real Phaser 4.0.0 Chromium: əvvəl/sonra 7px sağ hərəkət, eyni spawn, 120 native tile, 12 prop, collision/field state parity, 0 browser error. Godot 4.8 speed-aware source-only proof: əvvəl/sonra 14,9998px, 17 blocker, prop collision real, eyni nəticə. Full legacy Godot verifier-in hardcoded slow-walk problemi əvvəlki və yeni iki-placement export-da eyni qalıb; yeni source-only proof onu ört-basdır etmir. Tiled əlavə iş deyil; bu pilot map mapping dəyişdirməyib. Mövcud water-motion, waterfall, world-motion atlas və elevation-waterfall 11/11 fokus test. Ümumi bədii scene 7,5→7,5, premium art iddiası yoxdur. Həqiqi daha geniş problem zəmin təkrar ritmi, boş səhnə kompozisiyası, material dərinliyi və struktur müxtəlifliyidir.

## 5. Öyrənmə bazası — nəticə

`sample/native-quality/quality-combined/ledger.json`: **62 namizəd, 6 reward, 47 reject, 9 quarantine**; beş yeni native variantın hamısı 0 reward (ağac 8,1, qaya 7,5, bina 8,1, stall 8,1, quyu 7,8). Source/palette/alpha/review exact binding, əvvəlki split lock saxlanıb. Yeni model təlimi başlamayıb, çünki yüksək qiymətli native data yoxdur; istifadəçinin gələcək lisenziyalı assetlərini ayrıca author/style/family split və reviewed mask ilə qəbul edəcəyik. Eyni source-un rəng/ölçü variantları müstəqil test deyil. İlk real istiqamət: geniş və müxtəlif müstəqil reference dataset + semantik mask, sonra modelin yeni müəllif holdout-u və ölçülə bilən nəticəsi; kosmetik overlay-ləri təkrar etmək kifayət etmir.

### Samirdən gələcək referans linkləri üçün qəbul qaydası

Birbaşa müəllifin pack səhifəsi və lisenziya məlumatı kifayətdir; istifadəçinin əvvəlcədən hər prop-u tək-tək label etməsi tələb edilmir. Açıq icazəli native PNG/spritesheet və source arxivi hash ilə saxlanır. Source qrupları: eyni müəllif və eyni üslub ailəsi train/validation/test arasında bölüşdürülmür. Material/komponent maskası reviewed və ya naməlum; yoxlanmamış model proqnozu ground truth deyil. Lisenziyası qeyri-müəyyən, qadağan edilən və ya yalnız referans baxışına icazə verən asset təlimdən kənar qalır. Texture, terrain, building, vegetation, props, character və animation ayrıca qiymətləndirilir. İstifadəçidən gələn link və arxivlər private source kimi baxılır, publication/push yalnız ayrıca razılıqla.

Yekun regression (Python NumPy/OpenCV real və Chromium): **853 test, 852 pass, 0 fail, 1 optional skip**; ayrıca tileset route 4/4 keçdi. 15 yeni fokus test hamısı keçdi. Main və production default toxunulmayıb.
