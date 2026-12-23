# Material və forma rekonstruksiyası — məhdud, yoxlanmış mərhələ

Baza: c480cab. Ayrı branch: `work/material-shape-reconstruction-pro`. Məqsəd referansın özünəməxsus piksel strukturunu itirmədən redaktə etməkdir; təkrar generator və ya lazımsız yeni ekran yaradılmayıb. Yeni funksiyanın mənbəsi `b2a7404`; dondurulmuş xarici fontan və maskalar `aa8ec53`.

## Sınaq meyarları

- Şəkil öz native ölçüsündə saxlanır, alpha, siluet, seçilməyən hissə və orijinal dəyişmir.
- Rənglər yalnız istifadəçinin seçdiyi layihə palitrasından gəlir. Qat, seçilmiş material, redaktə və Undo qorunur.
- Güclü qonşu kontrastlar (OKLab L məsafəsi ≥ 0.025) eyni seçilmiş sahədə dörd tonlu baza və yeni variant üçün müqayisə edilir. Bu göstərici bədii bal deyil; tekstura sıxlığını və perspektivi ayrıca 1× görünüşdə qiymətləndirmək vacibdir.
- [Fontan mənbə və lisenziya](../sample/reconstruction-holdouts/README.az.md); mangrov mənbəsi əvvəlki [holdout manifestində](../sample/reference-to-game-holdouts/sources.json). Xarici əsərlər nümunə sınağıdır, SpriteForge tərəfindən yaradılmış artwork deyil.

## 1. Mövcud material uyğunlaşdırmasını gücləndirmək

`reference_style.adapt_preview/apply` çağırışında seçilmiş hissənin optional `detailPalette` sahəsi: 5–12 dəqiq rəng, tünddən açığa, materialın dörd əsas tonu daxil olmaqla. Rənglər aktiv layihə palitrasında əvvəlcədən olmalıdır. Yeni rəng avtomatik əlavə edilmir. Əgər sahə verilməsə, əvvəlki dörd tonlu çıxış və fingerprint tam eyni qalır.

OKLab işıqlığı üzrə monoton, qonşu sərhəd cəzası olan dinamik optimallaşdırma ton seçimlərini hesablayır; heç bir forma, piksel koordinatı və ya işıq istiqaməti uydurmur. Qoruma, pin, kontur, qismən alpha, örtülü piksel, əvvəlki version/fingerprint və ayrıca redaktə olunan surət qaydaları dəyişməyib. 256×256 və ən çox 512 uyğun mənbə rəngi ilə məhdudlaşdırılır. Gain yoxdursa xəbərdarlıq göstərilir.

| Sınaq | Dörd ton: itirilən güclü sərhəd | Əlavə ton |
|---|---:|---:|
| CC0 Crawl mangrov, açıq role maskalı prototip | 188/521 (36.08%) | 53/521 (10.17%) |
| CC0 fontan, 318 daş pikseli, actual SDK | 155/432 (35.88%) | 8/432 (1.85%) |
| Actual browser desktop və AZ390 (ayrı maskalı mangrov fixture) | 173/436 (39.68%) | 38/436 (8.72%) |
| Müstəqil qorunan süni masonry test | 172/202 (85.15%) | 143/202 (70.79%) |

Bütün rəqəmlər yalnız uyğun seçilmiş sahənin sərhədlərinə aiddir. Browser nümunəsində qalan 215 xarici qara piksel və bir qlobal role-arası reversal hələ görünür; gizlədilmir. Əlavə yaşıllar sınaq üçün istifadəçinin təsdiqlədiyi ayrıca palitrada mövcuddur, əvvəlki Willow28 avtomatik dəyişdirilməyib.

![Mənbə, baza və material tonu variantları](../sample/reconstruction-holdouts/reviewed/crawl-ground-gray-4x.png)

## 2. Material səthini native fırça ilə düzəltmək

Fontan 32×32, 663 görünən piksel; istifadəçi/agent seçdiyi 318 boz daş pikseli və 345 qorunan su/kontur. Fırça sınağı dörd tonlu ayrıca surətdən başladı. 25 açıq, təkrar icra edilə bilən alpha-lock xətt əməliyyatı native `workflow.preview` / `workflow.batch` vasitəsilə bir əməliyyat kimi tətbiq olundu.

- 64 piksel dəyişdi; daşdan kənar 0 dəyişiklik, alpha/source/baza exact.
- Ön 60 daş pikselində 4-qonşu təcrid edilmiş piksellər 43 → 12 → 1; 8-qonşu 28 → 6 → 0.
- Bütün daş səthində sərt 2×2 checkerboard sayı 5 → 11 → 5. Əsas görünən üstünlük sakit, əyri ön daş bandı və alt kölgədir.
- Qatlı .sfasset.zip açılması, bir Undo, reviewed preview və icra PNG uyğunluğu təsdiqləndi.
- Tam perspektiv rekonstruksiyası və yeni obyekt generasiyası deyil. Su bu mərhələdə orijinaldır. Avtomatik tekstura təmizləmə cəmi 3 piksel dəyişdi və nəzərə çarpan fayda vermədi; əlavə edilmədi. Mövcud material_relief guide sınağı 112 pikseli dəyişsə də, bədii üstünlük cüzi oldu; ayrıca alət yaradılmadı.

![Orijinal, 4 ton baza və native fırça ilə redaktə](../sample/reconstruction-holdouts/reviewed/fountain-manual-ab-4x.png)

Təkrar icra:
```sh
node scripts/reconstruction-review/run-fountain-baseline.mjs /tmp/reconstruction-review
node scripts/reconstruction-review/run-fountain-manual.mjs /tmp/reconstruction-review
CHROMIUM=/path/to/chromium node --test --test-concurrency=4 tests/reference*.test.js tests/material-detail-mapping.test.js tests/detail-contrast.test.js tests/material-finish.test.js tests/material-relief.test.js tests/browser-module-routes.test.js
```

## 3. Üslub və əvvəldən yaxşı olan nümunələr

Eyni native fontanda daha sakit su və kontur üçün yalnız explicit `palette.map_layers` əməliyyatları istifadə edildi. İlkin solğun su rədd edildi; iki dəqiq rəng xəritəsi dərin kənarı və parlaq su işartısını bərpa etdi. Son 32×32 surətdə 11 rəng, 0 palitradan kənar piksel, 211 su və 134 kontur pikseli uyğunlaşdırıldı. Daş, alpha və mənbə dəyişmədi; qatlı arxiv və portativ layihə dəqiq açıldı. Mini scene 1× mock placement-də rəng uyğunluğu daha yaxşıdır, amma fontan sadədir və su şırnağının kontrastı zəifdir. Premium və ya yeni generasiya sayılmır.

![Su və kontur variantları](../sample/reconstruction-holdouts/reviewed/fountain-highlight-ab-4x.png)

Native qaya (56×52), kötük (56×48) və taxta meyvə yeşikləri (36×32) holdout qiymətləndirməsi: bütün görünən rənglər mövcud palitraya uyğundur, qayanın 104 qismən şəffaf kölgə pikseli məqsədlidir. Fərqli təsvirin sırf dəyişiklik xatirinə redaktəsi vizual keyfiyyətə fayda vermir; üçü də toxunulmaz saxlanılıb. Qaya və kötükdə avtomatik checkerboard təmizləmə də fayda göstərmədi. [Metriklər](../sample/reconstruction-holdouts/reviewed/holdout-style-review-metrics.json).

```sh
node scripts/reconstruction-review/run-fountain-water-ink-highlight.mjs /tmp/reconstruction-review --save
```

## 4. Yoxlamalar

Normal affected regression: **152/152 pass, 0 fail, 0 skip**. Buraya core/SDK sınaqları, dörd tonlu tarixi CLI cavabının exact digest-i, actual SDK/CLI/REST/compact lean MCP PNG/fingerprint parity, material və Reference Studio regresiyaları daxildir. Actual EN1440/AZ390 Chromium brauzer: əlavə ton seçimi, sıralama, razılığın invalidasiyası, native PNG, surət, Undo, responsive overflow. Test scope bütün repository deyil. Bu mərhələdə əvvəlki Godot/Phaser ixrac kodu dəyişdirilməyib.

## Sərhədlər

Əlavə tonlar detalları saxlamaq üçündür, materialın nə olduğunu və hansı obyektin necə çəkilməli olduğunu avtomatik anlamır. Yeni baxış bucağı, siluet və qaçırılmış detalları generasiya etmək, arbitrary reference semantic reconstruction və premium art səviyyəsi hələ təsdiqlənməyib. Layihənin artıq işlək generator, terrain, character, engine export və Reference Studio alətləri saxlanır. Main/push/release yox.

### Actual engine sınağı

Willow Market-in ayrıca surəti, 384×320 (12×10), 32px actor, 13 prop və 120 native terrain cell. Yeni fontan x240,y219, anchor [16,32], 24×8 əl ilə təyin olunmuş ayaq collision sahəsi, 11 project palette rəngi; heç bir rescale yoxdur. Əsas project style/terrain, original source və editable archive dəyişmədi. Portable reopen və Godot/Phaser scene asset PNG exact. Godot 4.8 headless 120 native TileMapLayer cell, actor idle/walk, Y-sort, 14 prop footprint və 4 world edge; Phaser 4 actual canvas 122880 terrain pixel, fontanın 663/663 görünən pikseli exact və konkret prop-12:0 collision stop y204 gözlənən y204. Bu, kiçik ornamentin mühərrikdə istifadəsinin sübutudur; daha mürəkkəb bədii keyfiyyət iddiası deyil.

![Eyni real səhnənin native A/B görünüşü](../sample/reconstruction-holdouts/reviewed/scene/scene-ab-native.png)

Reproduction: `node scripts/reconstruction-review/run-fountain-scene.mjs . sample/reconstruction-holdouts/reviewed /tmp/reconstruction-scene`. Native A/B byte-identical replay təsdiqləndi. Godot/Phaser actual runtime log və xüsusi fountain Phaser proof həmin scene qovluğundadır.
