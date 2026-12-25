# Style DNA Pack Pro — mövcud üslub müqaviləsinin auditi

Bu mərhələ yeni dizayn profili yaratmır. Mövcud Project Style Profile, Reference Style Fit, Prop Kit Review və Reusable Asset Export eyni SDK səviyyəsində birləşdirilib. Nəticə **mənbə-kod səviyyəsində, yalnız oxuyan diaqnostikadır**; UI/MCP registry, production render, palitra və mövcud assetlər dəyişmir.

## Prinsiplər

- Fiziki görünüş üçün vahid native 1× piksellər, canvas ölçüsü deyil, görünən tam qeyri-şəffaf (alpha=255) gövdənin sərhədi və açıq təyin olunmuş kateqoriya nisbətləri ölçülür. Bu, real dünya ölçüsünün avtomatik tanınması deyil.
- Kilidli palitrada görünən RGB uyğunsuzluğu dəqiq texniki xətadır. Açıq palitrada kənar rənglər tövsiyə və yoxlama siqnalıdır. Şəffaf RGB nəzərə alınmır; yarı-şəffaf kölgə yalnız binary-alpha tələb olunduqda bloklanır.
- Native şəbəkə müqaviləsi varsa, onun pozulması dəqiq yoxlanır. Təkcə təkrarlanan 2×2 raster naxışı məntiqi piksel ölçüsünün sübutu deyil; belə hallarda nəticə naməlum qalır.
- Kamera və işıq yalnız reviewer-in açıq deklarasiyası ilə müqayisə olunur. Assetə kopyalanmış metadata vizual istiqamətin sübutu deyil. Gizli qatlar, semantik material tanıma, perspektiv və bədii keyfiyyət avtomatik iddia edilmir.
- Qat/kadr kompoziti real renderer ilə oxunur; seçilmiş kadrın PNG/RGBA hash-i müqavilədən götürülür. Kadrların seçimi və ümumi sayı göstərilir.
- Dəyişən layihə reviziyası, naməlum asset, etibarsız ölçü və ya yanlış parametr auditin dayandırılmasına səbəb olur. Bədii bal və mükafat həmişə ayrıca insan baxışı tələb edir.
- Tək paket maksimum 32 asset/kadr və 4 megapiksel. Mənbə-only toplu runner maksimum 100 unikal asset-kadr / 16 megapiksel, eyni reviziya/profil hash-i üzrə hissələrə bölür. 100 kadrı 100 fərqli obyekt adlandırmır.

## Həqiqi Willow Market nümunəsi

Mənbə: `sample/scene-editable-closure-pro/evidence/field-selected.spriteforge`; SHA256 `6084db2822753a81910c0da1bac10afa4cf2853dda644ea1931aaef77db738a7`. Mövcud `Willow Market study` profili: 28 rəng, **kilid açıq**, 32px tile, pixelScale 1, üç-dörddəbir kamera, yuxarı-sol işıq deklarasiyası. Səhnə native 384×320. 14 fərqli real asset, 13 səhnə ilə bağlı, üç torpaq kadrı (original crop, dug, wet), bir atlas və bir map. Yeni rəsm çəkilməyib; mövcud native arxiv SDK-da açılıb, PNG/JSON/ZIP müqaviləsi yoxlanıb, portable yenidən açılışda eyni RGBA və səhnə hash-i saxlanıb.

| Göstərici | Nəticə |
|---|---:|
| 8 prop (bina, stall, workbench, quyu, ağac, qaya, hasar, arch) | 100% exact RGB palitra üzvlüyü |
| Personaj, ilk kadr | 36,31% (214/336 kənar piksel) |
| Üç torpaq tile | 0% exact üzvlük |
| Atlas (native stored atlas) | 23,1% |
| Map | 70,72% |
| Asset müqaviləsi | 14/14 |
| Metadata tileSize | 13 uyğun, 1 uyğunsuz (personaj 16, layihə 32) |
| Alpha | 5 yarı-şəffaf kölgə xəbərdarlığı |
| Grid/perspektiv/işıq | avtomatik təsdiqlənmir |
| Natural pack | 14/14 review-required; 0 avtomatik premium |

Mövcud xəritədə personaj, tikililər və ağaclar eyni native ekran piksellərində render olunur; personajın metadata tileSize uyğunsuzluğu avtomatik ölçü dəyişikliyinə əsas deyil. Bina və dekorun kontur/işıq ritmi ümumən uyğun görünür, lakin torpağın forması və ot teksturası təkrarlıdır; real görüntü yenidən çəkilməyib və ona yeni art balı verilməyib. Profil açıqdır: bu kənar rənglər hard fail deyil.

Konkret arxitektura səbəbi: rev7 `grass-soil` profile snapshot yalnız grass ramp-ını saxlayır, soil ramp fallback ilə işləyir (`core/tileset-pilot.js`, `core/terrain.js`, `core/trail-material-art.js`). Original soil crop-un dörd tonu (#81694e, #63503f, #947956, #70593f) profilin dörd torpaq rəngi ilə eyni deyil. Dug/wet bu rəngləri miras alır. Keçmiş asseti məcburi recolor etmək təhlükəlidir; bu audit səbəbi göstərir, legacy rasteri dəyişmir.

## Təkrar icra

```sh
node --test tests/style-dna-pack-audit.test.js tests/style-dna-pack-adversarial.test.js
node scripts/style-dna-pack/pilot.js
```

Real native 1×, 2× nearest-neighbor contact sheet, mövcud səhnə PNG, ölçü/sha256 və audit JSON: `sample/style-dna-pack/`. Kalibrasiya üçün ayrıca müvəqqəti layihədə məlum düzgün və qəsdən uyğunsuz nümunə işlədilir; bu nümunələr natural art deyil.

## Açıq işlər

1. Palette snapshot uyğunsuzluğunun köhnə assetləri dəyişmədən, yalnız yeni və ayrıca təsdiqlənən qaydalarla həlli. Yeni rev9 variantı ayrıca qiymətləndirilməlidir.
2. Məqsədli grid/majority downscale: qorunan detalları tanınmayan rasterdə avtomatik fərz etmək olmaz; əvvəl nəzarətli native sınaq.
3. 100 fərqli real asset üçün müxtəlif və lisenziyalı, müstəqil pack lazımdır; 100 kadr stress testi bunu əvəz etmir.
4. UI/MCP production vasitəsi yox, mənbə-only alət: yalnız real praktik fayda və vizual qəbul sübut olunandan sonra runtime inteqrasiyası.

### 87 real asset-kadr (tam personaj əhatəsi)

`actor-coverage.json`: 14 unikal asset, 13 statik + personajın bütün 74 native kadrı = 87 real giriş. 74/74 kadrda layihə palitrasından kənar rəng mövcud; exact üzvlük 30,08–42,80%. Hər kadrın tileSize metadata-sı 16, layihə 32. Açıq rol ölçü diapazonunda heç bir uyğunsuzluq yoxdur. Bütün 87 ixrac müqaviləsi keçib; 87/87 review-required. Səhnə və source dəyişməyib. Bundan ayrıca idarə olunan 100 kadr SDK stress testi 4 paketdə (32+32+32+4), reviziya sabitliyi ilə keçib; bu 100 fərqli asset demək deyil.

### Terrain: köhnə görünüşü niyə saxlayırıq?

Eyni seed73 və eyni map grid ilə rev7 və rev9 project preset preview. **Heç bir mövcud terrain və layihə profili dəyişdirilmədi.** Rev7 map 70,72% palette membership; rev9 açıq map 80,84%; uyğun expanded atlas 27,11%→75,64%. Hər iki variant 256 mask→47 və 338 canonical +412 variant cütü üzrə 0 seam, lakin rev9 açıq palette **64 rəng büdcəsini aşaraq Failed** qaytarır. Mövcud açıq reseptin ayrı surətində yalnız recipe.profile.locked=true seçimi 100% palette membership və Passed verir, 5 soil+5 grass variasiyası, 4 keçid ailəsində 3 variant və sıfır seam. Bu opt-in texniki namizəddir, yeni default deyil; profil açıq qalır.

Native müqayisə: solda rev7 sakit və muted; ortada açıq rev9 rəngli, ancaq eyni patch ritmi artıq nəzərə çarpır; sağda kilidli rev9 daha yastı/narıncı, ot ritmi təkrarlı. Köhnə səhnə estetika baxımından daha məqsədəuyğun göründüyündən saxlanılır. Yeni default üçün materiala uyğun rəng büdcəsi və tekstura ritmi ayrıca yaxşılaşdırılmalıdır. Rəng limitini kor-koranə qaldırmaq və ya legacy snapshot-u dəyişmək düzgün deyil. Sübut: `sample/style-dna-pack/terrain-comparison/`. Bu mərhələdə yalnız actual renderer/SDK preview və export yoxlandı, Godot/Phaser gameplay yenidən işə salınmadı.

### Yekun sınaq
Node24 ilə real Python (NumPy/OpenCV) və Chromium aktiv: 895 ümumi test, 894 pass, 0 fail, 1 əvvəlki optional skip. Ayrı Tileset Creator SDK/CLI/REST/MCP route: 4/4. Yeni Style DNA fokus: 7/7. Üç native proof driver ayrıca təkrar uğurla icra edildi. Runtime package yoxlaması 5 471 710 packed bayt / 8 911 657 unpacked / 455 fayl (bu yekun sənəd əlavəsindən əvvəl); yeni research skriptləri runtime registry və paketdə deyil.
