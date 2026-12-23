# Pilot 16 — Universal yerli piksel rəsm alətləri

## Məqsəd

SpriteForge yalnız ev, ağac və ya hazır mövzu generatoru deyil. İstifadəçi və AI agenti istənilən mövzu üçün boş kətandan orijinal, ayrıca redaktə edilən qatlarla rəsm hazırlaya bilməlidir. Bu mərhələ həmin istiqamətdə məhdud, işə yarayan bir addımdır; avtomatik bədii mükəmməllik vəd etmir.

## Mövcud olan və saxlanılan alətlər

Əvvəldən pencil, eraser, fill, line, rectangle, ellipse, gradient, polygon, tək kubik Bézier xətti (`draw.bezier`), seçim, maska, simmetriya, material detallaşdırması, laylar, Undo/Redo, rəng palitrası və editable arxiv mövcuddur. Yeni alətlər bunları əvəzləmir. Pilot15 tikili konstruksiyası və köhnə layihə formatları saxlanılır.

## Yeni: iki rəngləmə rejimi

- **Alpha-lock:** yalnız mövcud rəngli pikselin RGB-si dəyişir, siluet və alfa saxlanır. Qismən alfa da qorunur.
- **Shade-ramp:** rəssamın seçdiyi 2–16 fərqli rəngin sırasına əsasən bir fırça hər pikseli yalnız bir pillə işıqlandırır və ya tündləşdirir. Rampaya aid olmayan rənglər və şəffaf piksellər dəyişmir. Eyni fırçada təkrar toxunuş iki pillə dəyişiklik etmir.
- Kilidli palitrada rampanın bütün rəngləri həmin palitradan olmalıdır. Shade-ramp sərt, solid, tam opacity rejimidir. Qorunan sahəyə faktiki dəyişiklik bütün əməliyyatı rədd edir; əvvəlki normal fırça davranışı isə dəyişməyib.
- Manual UI-də fırçanın Ink menyusu; MCP/SDK/CLI/REST-də eyni `draw.stroke` parametrləri. `inkMode: 'alpha-lock'` və ya `inkMode: 'shade-ramp', shadeRamp: ['#573a35','#79483e','#a75a42','#c77950'], shadeStep: 1`. Rampanı rəssam sıralayır, alət özü material tanımır. Fırçanın ekrandakı xətti bələdçidir, yekun piksel nəticəsi buraxıldıqda mühərrikdən gəlir.

## Yeni: çoxkonturlu yerli yol

- Manual studiyada **Native polygon and path**: kətanda nöqtəyə klik, koordinat və kontrol nöqtələri, düz/kvadratik/kubik seqmentlər, qapalı-açıq konturlar, iç boşluğu, rəngli doldurma və kontur, açıq xəttdə tədricən dəyişən qalınlıq.
- `draw.native_path_preview` tam real kompozit PNG və fingerprint qaytarır; layihəni dəyişmir. 1×/2×/4× piksel önizləməsi eyni təsvirin yaxınlaşdırılmasıdır. `draw.native_path` təsdiqlənmiş fingerprint və revision ilə bir Undo yaradır.
- Konturlar even-odd qaydası ilə hesablanır; iç kontur deşik yarada bilər. Kənara çıxan kontrol nöqtəsi və fırça, qorunan sahəyə toxunma və köhnə fingerprint rədd edilir. Kilidli palitrada seçilmiş doldurma/kontur rəngi mövcud palitranın ən yaxın rənginə uyğunlaşdırılır; nəticə önizləmədə görünür.
- Əyri yolun pikselə çevrilməsi dəqiq raster əməliyyatıdır (antialias yoxdur). UI bələdçi formasını SVG ilə göstərir, amma tətbiq edilən görüntü PNG-dir, vektor deyil.
- Məhdudiyyət: yalnız eyni ölçülü, 1 kadr, düz yerləşdirilmiş, transform/maska/rig olmayan görünən rastr qatında ən çox 256×256; bağlı konturda eyni qalınlıq, açıq konturda müxtəlif başlanğıc/son qalınlığı. UI 8 kontur, API 16, cəmi 128 mənbə seqmenti; kontrollar tətbiqdən sonra ayrıca vektor kimi saxlanmır. Qatın piksellərini sərbəst redaktə etmək və editable arxivə çıxarmaq olur. Bu, avtomatik kontur tanıma deyil.
- Mövcud `draw.bezier` tək kubik xətt üçün işləməyə davam edir.

## Həqiqi boş kətan işləri

[`drawing-native.png`](../sample/asset-production-pro/pilot16-drawing/drawing-native.png) (180×64) · [3× müqayisə](../sample/asset-production-pro/pilot16-drawing/drawing-3x.png).

Üç müxtəlif orijinal nümunə: mis su qabı (48×40, inventar və detallı rəsm sınağı; xəritə miqyası kimi təqdim edilmir), parça tacir bayrağı (44×54), içiboş taxta kötük (56×48). Heç biri AI image generatoru, xarici PNG, vektor importu və ya generator presetindən çıxmayıb. Müxtəlif materiallar üçün müəllifin explicit native kontur/fırça əməliyyatları istifadə edilib; bu, öyrədilmiş semantik model deyil. Su qabının əyri sapında çoxkonturlu doldurma, su qabı və bayraq üzərində rəng pilləsi fırçası işlədilib. 65 və 47 görünən piksel dəyişib, alfa dəyişməyib; ilkin və son PNG-lər palitraya uyğundur. Kötükdə ayrıca 5 lay, 48 stroke mövcuddur. Hər üçü native editable arxiv kimi saxlanılır və bərpa piksel səviyyəsində yoxlanılıb. Nümunələr material və siluet sınağıdır, vahid oyun xəritəsi kiti iddiası deyil.

MCP-də yeni `draw-original` promptu əvvəlki üç promptu saxlayır, agenti hazır preset əvəzinə boş kətan, qatlar, native path və fırçalara yönəldir. Compact/lean rejimdə yeni alətlər `system.search/describe/invoke` ilə istifadə olunur.

## İstinadlar

- [Aseprite: rəngləmə rejimləri](https://www.aseprite.org/docs/ink/) və [palitra pillələri](https://aseprite.org/docs/shading/): mövcud siluet daxilində rəngləmə və rəng pilləsi məntiqi.
- [SLYNYRD: Texture](https://www.slynyrd.com/blog/2018/2/15/pixelblog-2-texture): az, oxunaqlı piksel qrupları; [Back to Basics](https://www.slynyrd.com/blog/2018/5/16/pixelblog-5-back-to-basics): siluet, piksel təmizliyi və 1×.
- İstinadların pikseli kopyalanmayıb.

## Təkrarlama

`node scripts/fixtures/asset-production/replay-drawing-pilot16.js /tmp/native-drawing` · `node scripts/fixtures/asset-production/draw-native-stump.js /tmp/native-stump` · `node --test tests/drawing-path.test.js tests/drawing-ink.test.js` · `CHROMIUM=/tmp/chromium node scripts/check-native-path-ink-browser.js /tmp/drawing-browser`.

Növbəti əsas istiqamət: native rəsm alətlərini hazır komponent/mühərrikdən asılı olmadan iri kompleks obyektlərdə sınamaq, seçilmiş material üçün rəngləmə maskasını qatlarda təkrar istifadə etmək, kontroldan ibarət yol reseptini saxlayıb yenidən redaktə etmək və real istifadəçi rahatlığını yoxlamaq. Art keyfiyyəti ayrıca qiymətləndirilməlidir.
