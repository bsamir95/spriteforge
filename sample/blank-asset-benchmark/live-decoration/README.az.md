# Live decoration — native engine playback proof

Bu, artistic premium scene deyil, real runtime texniki sınaqdır. Əvvəlki blank benchmark-dakı **Wind bent river reed**, **Amber butterfly flutter**, **Shoreline wash transition** native animasiyaları və mövcud wetland tileset arxivi istifadə edilib. Yeni art, retouch, xarici fetch yoxdur. Hər animasiya iki ayrı instance/fərqli faza ilə, 6 props; 44 native PNG playback entries (2×8 + 2×6 + 2×8). Bütün export çərçivələri PNG/RGBA hash-i ilə təsdiqlənir. 512×384 native tilemap və source layer/pivots qorunur. `scene-native.png` SDK-nın phase 0 snapshot-ı, `phaser-native.png` faktiki runtime canvas screenshot-dur.

**Məhdudiyyət:** wave sprite sahilə yaxın yerləşdirilib, lakin onun açıq qum zolağı palçıqlı bankla uyğunlaşmır. Bu, animated terrain seam/mask və ya təbii sahil claim-i deyil. Anchor sabit dekorativ sprite layer-dir, terrain materialı dəyişmir. Qamış və kəpənək lokal vizual hərəkət göstərir. Gələcək mask-aligned animated shoreline və multi-material water sistemi ayrıca dizayn/QA tələb edir.

## Opt-in runtime contract

Yalnız seçilmiş animasiyada prop manifestinə `animation:{tag,loop:true,phaseMs,frames:[{image,sha256,duration}]}` əlavə olunur. Existing `prop-i.png` initial phase ilə eyni native frame hash-dir. `prop-i-anim-j.png` playback ordinalına uyğun; 2–32 frame, 10–60000ms duration, integer phase 0..total-1; explicit integer anchor, eyni native canvas. V1 collision/collisionFootprints/styleFamily/directional props və specialized carry/field ilə birləşmə qəbul edilmir. Statik scene export-da animasiya patch yoxdur; mövcud runtime bytes qorunur.

Godot `Sprite2D` yalnız texture dəyişir, native position və Y-sort offset qorunur; local PNG bytes birbaşa oxunur (Godot texture importer-in transparent RGB extension fərqi olmadan), packaged project-də resource loader fallback. Phaser texture key və display origin yenilənir, prop yerləşməsi/depth sabitdir. Scene delta ms hər instance üçün cycle modulo idarə olunur; frame intervalı cumulative durations ilə seçilir. Gerçək ekranda monitor update intervalından qısa frame skip ola bilər; sınaqdakı 75–165ms native frame müddətlərinin hamısı real runtime-da müşahidə olunub.

## Faktiki sınaq

`runtime-proof.json`:

- **Godot 4.8** headless real exported scene: 160 automatic `_process` ticks @60fps; hər 6 instance bütün native frame-ləri göstərib və cycle wrap edib. 130 exact boundary sample (before/at/after, böyük vaxtlar), 1740 displayed Texture2D RGBA/native anchor/Y-sort ölçməsi. Script output `godot-runtime.log`.
- **Phaser 4.0.0** Chromium: 3s real automatic update, 6 instance bütün frame-lər/wrap; 105 distinct exact time boundary sample, final icrada 1020 timeline+depth+anchor müşahidəsi və 72 faktiki opaque canvas framebuffer pikseli. Browser console runtime error yoxdur, request origin yalnız local server.
- Actual SDK scene preview / save / Godot, Phaser ZIP export / portable project re-import exact. `live-decoration.spriteforge` mövcud runtime project-dir.
- Focused adapter + static footprint/projection compatibility tests 6/6 (2 yeni adapter test, 4 mövcud regression). Old Godot runtime hash frozen. Mövcud ümumi static scene checker animasiya flag-ını reconstruct etmədiyindən burada focused real exported runtime probe istifadə edilir; əvvəlki static fixture checker dəyişdirilməyib.

Təkrar:

`node --test tests/scene-animated-engine-adapters.test.js tests/scene-walk-projection.test.js tests/building-scene-placement.test.js`

`CHROMIUM=/tmp/chromium GODOT=godot node scripts/blank-asset-benchmark/live-decoration-engine.js`

Mənbə arxivlər toxunulmayıb. Animated props-dan heç biri terrain collision və NPC davranışı qazanmır. Yeni art score/reward yoxdur.
