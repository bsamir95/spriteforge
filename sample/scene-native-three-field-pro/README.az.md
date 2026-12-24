# Native üç istiqamətli sahə sınağı

Bu məhdud pilot mövcud 420 kadr/64 kliplik redaktə edilə bilən personajı əvvəlki Willow Market səhnəsində istifadə edir. Yeni seçim `down-left-right`; köhnə `down-right` standart saxlanılır. Yalnız qazma (E) və suvarma (R), bir təyin edilmiş torpaq xanası. Arxa/diaqonal istiqamətlər, yeni balıqçılıq, ağac kəsmə gameplay və saxlanılan torpaq vəziyyəti bu sınağın nəticəsi deyil.

## Təkrar icra

Repo kökündən:

```sh
node sample/scene-native-three-field-pro/prepare.mjs /tmp/sf-three-field
bash sample/character-scene-three-field-pro/run-godot.sh /tmp/sf-three-field
node sample/scene-native-three-field-pro/check-phaser.mjs /tmp/sf-three-field
```

Godot 4.8 və Chromium/Phaser 4 istifadə olunur. Chromium yolu `CHROMIUM` dəyişəni ilə verilə bilər, yoxsa əvvəlki pilotun `/tmp/chromium` icra faylı istifadə olunur. Arxiv hazırlama skripti köhnə redaktə edilə bilən `field-selected.spriteforge`-i oxuyur, diskdəki orijinalı dəyişmir və yeni səhnəni ayrıca saxlayır. Qarışıq xanaya düşmə kimi mənfi ssenarilər üçün testin mövqe yerləşdirməsi var, amma istiqamət, E/R və hərəkət əmrləri real giriş vasitəsilə yoxlanılır. Ayrı `left-real-movement-proof.json` sınağında personaj başlanğıcdan yerləşdirmə köməyi olmadan real düymələrlə düzgün sol istiqamətli mövqeyə gəlib E/R ardıcıllığını bitirib.

## Nəticə

- Üç istiqamətdə 7 qazma + 8 suvarma kadrı = hər mühərrikdə **45 faktiki animasiya kadrı** və 6 yalnız bir dəfə baş verən hadisə. Dəyişiklik yalnız 3 indeksli native hadisə kadrında baş verir; animasiya bitənə qədər mövqe, istiqamət və hədəf kilidlənir.
- Phaser-də 18 faktiki framebuffer yoxlanılıb, o cümlədən altı hadisə kadrı. Görünən personaj və torpaq pikselləri native PNG ilə dəqiq müqayisə olunub. Saxlanan 4× görüntülər nearest-neighbor böyüdülməsidir, süni yenidən çəkilmiş şəkil deyil.
- Godot-da 15 mənfi manifest ssenarisi ayrıca yoxlanılıb; generatorun köhnə konfiqurasiya uyğunluğu ayrıca sübut edilib.
- Orijinal sahə səhnəsinin Godot və Phaser ZIP-ləri bayt-bayt dəyişməyib. Yeni səhnədə əvvəlki animasiyaların pikselləri, müddəti və hadisəsi dəyişməyib; yeni kliplərə görə ardıcıl PNG fayl adları dəyişə bilər. Sol istiqamətin əlavə 15 kadrı redaktə edilə bilən mənbə renderi ilə dəqiq eynidir.
- Yeni seçilmiş redaktə edilə bilən layihə: 70 asset, 15,367,695 bayt portable, 10,074,240 bayt raw; dəyişməyən 18/12 MB limitləri daxilində. Yenidən import və hər iki mühərrik ixracı dəqiq eyni nəticə verdi. Köhnə səhnə seçilmiş arxivdə yoxdur, amma mənbə qorunur.
- SDK/CLI/REST/compact lean MCP eyni mühərrik ZIP-lərini çıxarıb. Sübutlar `evidence/` qovluğundadır. Son yoxlanmış 70 assetli portable fayl `evidence/scene-three-field.spriteforge` kimi qorunur; bütün 18 tam PNG burada təkrar saxlanılmır, əmrlərlə yenidən yaradıla bilər. Yeni səhnə ID-si dinamikdir, ona görə portable SHA hər təkrar fərqli ola bilər; mühərrik ZIP-lərinin məzmunu sabitdir.
- Son mühərrik SHA-256: Godot `9910495872160f646834500c70f015fedb97cb025328cb2439af6be96fe67d24`; Phaser `3a3ae1b802867bac65d69c9e5104c3696b104b0588beb95c51cda1798f319b2c`.

Bu texniki yoxlamadır, bütün mümkün oyun səhnələri üçün bədii keyfiyyət və ya hər istiqamətli iş iddiası deyil.
