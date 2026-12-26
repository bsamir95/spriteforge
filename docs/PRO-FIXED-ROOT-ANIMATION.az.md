# Səhnə: animasiyalı ağac üçün müəllifin sabit kök toqquşması

Əvvəllər Scene Editor animasiyalı dekorun istənilən toqquşmasını rədd edirdi. Bu, ağacın külək animasiyasını saxlayarkən oyunçunun gövdədən keçməməsini mümkün etmirdi. Mövcud animasiya və lokal footprint mühərriklərini birləşdirdik; yeni MCP aləti və runtime asılılığı yoxdur.

## İstifadə

Scene Editor → **Animated decor** → animasiyalı asset və dövr → **Use authored fixed root collision**. Azərbaycan dilində bu seçim «Müəllifin sabit kök toqquşmasını istifadə et» adlanır. Seçim yalnız mənbədə uyğun native anchor və collision rectangle varsa göstərilir, əvvəlcədən seçili deyil. Klassik, maneəsiz dekor davranışı olduğu kimi qalır. Sonradan seçilmiş animasiyalı obyektin fazasını dəyişmək mümkündür; sabit kök parametrləri əl ilə ölçüləndirilə bilməz. Fərqli rejim üçün dekoru yenidən yerləşdirin.

SDK/CLI/MCP scene prop nümunəsi, faktiki Misli Meşə yay qarağacı:

```json
{
  "assetId": "6458d30c-9f7",
  "x": 112,
  "y": 144,
  "anchor": [41, 85],
  "animation": {"tag": "breeze", "phaseMs": 100, "collisionMode": "fixed-root"},
  "collisionFootprints": [{"dx": 0, "dy": 0, "width": 12, "height": 10}]
}
```

Source normalized anchor native tam pikselə çevrilir; collision x35,y80,w12,h10 native şəkil koordinatıdır. Scene footprint-in mərkəzi source anchor-a nisbətən hesablanır; world x106,y139,12×10. Yalnız 1 native düzbucaqlı, 1–64 px tam ölçü, bütöv source daxilində, integer mərkəz offset, exact anchor/footprint, heç bir əlavə override. Scene map və spawn yoxlanılır. Hər playback frame-də həmin sahədə ən azı bir eyni tam opaque piksel olmalıdır; bu sadə görünən-işğal yoxlamasıdır, ağacın anatomiyasının və ya fiziki həcminin avtomatik tanınması deyil. Dinamik kadr toqquşması, multiple boxes, half-pixel root, style override, carry/field və xüsusi worldGraph reallaşdırılmayıb. Əvvəlki brush və variant məhdudiyyətləri saxlanılır. Source collision metadata dəyişəcəyi halda bağlı səhnə uyğunluq yoxlaması rədd edir; piksel montajından sonra kök yox olubsa səhnə preview/export rədd edilir.

## Sübutlar

- Əvvəlki dekor testləri **5/5**, əlavə sabit-kök valid/adversarial/reopen/export testi **1/1**. Yanlış marker, uyğun olmayan anchor/footprint, başqa collision əlavə edilməsi, sərhəddən kənar, spawn üstü, style override və itirilmiş root texeli rədd edildi. Preview source versiyasını dəyişməyib; source collision metadata əlaqəli səhnə olduqda dəyişdirilməyib.
- Frozen MCP contract **4/4**. Yeddi mövcud schema hərəsi cəmi 55 byte əlavə optional literal; orijinal registry fixture dəyişməyib. Köhnə dekor-only real export tam ZIP byte baxımından ilkin kodla eynidir: Godot SHA256 `c060f4bb24acd8c1e92a5aab12f3e028a2fdeccdcde953fa33f135ffae957434`; Phaser SHA256 `b37ebd2f49eea50e25ca72a2ff956951b9cae7464ebb88b82adac39af8c9583f`.
- Actual Chromium **EN1440 və AZ390**, Misli Meşə yay qarağacı `6458d30c-9f7`, 86×94 native, anchor [41,85], 8 kadr. Bir rooted instance və eyni source-dan maneəsiz dekor, faza dəyişməsi, save/reopen exact, 8/8 source kadr dəyişməz, horizontal overflow və browser xətası yox. 
- Actual **Godot 4.8**: 64 editable terrain cell, 1 kök collision, 4 map sərhədi, 2 prop+player Y-sort. Native physical probe root-a yaxınlaşanda 12.99873px sonra dayanıb və texture frame dəyişib, dekorativ əkizdən 57.6001px maneəsiz keçib; fixed root və sprite anchor dəyişməyib. Oyunçu ağac tacının arxasındakı görünən regiondan 47+ px keçir.
- Actual **Phaser 4.0.0**: başlanğıc frame0 → frame4; rooted ağacın bədən x106,y139,w12,h10 düzbucaqlısı dəyişməz, player x101-də dayanıb (`prop-0:0` contact). Eyni ağacın dekorativ əkizi boyunca player x226.50-ə qədər keçib, collision yoxdur. Browser xətası yoxdur.

Təkrarlamaq: real F mərhələsi native ağac portable arxivini giriş kimi verin.

```sh
node --test tests/scene-animated-props.test.js tests/scene-rooted-animation.test.js tests/workflow-discovery-independent.test.js
SPRITEFORGE_BROWSER_PATH=/path/to/chromium node scripts/check-scene-rooted-animation-browser.js sample/pro-style-world-f/trees/trees.spriteforge /tmp/rooted-browser
SPRITEFORGE_BROWSER_PATH=/path/to/chromium node scripts/check-scene-rooted-animation-runtime.js /tmp/rooted-browser
```

Son iki sınaq actual UI native source, oyun ZIP-ləri, browser screenshots, `report.json` və `runtime-proof.json` yaradır. Godot 4.8 binary PATH-da və ya GODOT_PATH ilə göstərilməlidir. Yalnız scoped static-root opt-in üçün faktiki test; bütün heyvan, bina, döyüş, əkinçilik və dinamik collision sistemi barədə geniş iddia deyil.
