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
