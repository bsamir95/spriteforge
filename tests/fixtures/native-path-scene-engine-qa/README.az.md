# Pilot 11 — Müstəqil native xəritə + əyri yol qatı engine sınağı

Bu qəsdən seyrək texniki fixture vizual səhnə dizaynı/market demo deyil. İki əvvəlki original prop yolun üstündədir, beləliklə overlay sırasını həqiqi piksel səviyyəsində yoxlayırıq. Kiçik ayrı native atlas patch-i TileMapLayer qorunduğunu yoxlamaq üçündür.

Təkrar icra (real engine-lər, SDK-only deyil):

```
CHROMIUM=/path/to/chromium GODOT=godot node scripts/fixtures/asset-production/check-scene-path-overlay.js output/pilot11-engine-proof
```

- **SDK və arxiv:** 640×448 native scene, 286 720 piksel müstəqil RGBA kompozisiya ilə dəqiq eyni; 42 398 yol pikseli, 2 456 yol pikseli original prop-larla örtülür. Native atlas, map.json, tileset.json, Godot native terrain.png/tscn/tres və iki prop PNG dəyişmir. Manifestdə yeganə fərq overlay descriptorudur; prop anchor/footprint, blocked cells, spawn və native terrain hash eynidir. Preview yazmır; bir revision save; full project export/import sonrası scene PNG və hər iki engine ZIP byte-exact.
- **Godot 4.8 headless:** Həqiqi 280-cell editable TileMapLayer, ayrıca zero-origin native ContinuousPathOverlay Sprite2D; Terrain → overlay → Y-sort world node sırası. Bütün 286 720 alpha və bütün 42 398 görünən RGBA pikseli eynidir. Godot importerinin tam şəffaf piksellərinin görünməyən RGB-sində 11 426 piksel alpha-border repair müşahidə olundu; bu görünən piksel dəyişmir və nearest-filter saxlanır. 2 sprite, 3 prop collider, 2 blocked tile və 4 dünya sərhədi; faktiki CharacterBody2D gedişi, əngəldə dayanma, tac arxasında keçid uğurludur. Yanlış ölçülü foreign PNG və yanlış manifest ölçüsü exit 1 + aydın xəta. Yanlış məlumatda erkən exit zamanı Godot unparented-node leak warning-ları görünür, normal scene-də görünmür. Bu headless sınaq live Godot framebuffer screenshot iddiası deyil.
- **Phaser Chromium faktiki runtime:** 286 720 native framebuffer pikseli atlas+path independent oracle ilə tam eynidir; 2 417 yol üzərində prop opaq pikseli prop üst qatında görünür. 280 native tile ID və 5 gameplay blocker dəyişmir. Actor spawn x=48-dən hərəkət edir, mövcud bloklayan tile x=155-də saxlayır; overlay gameplay collision yaratmır. Yanlış ölçülü PNG və malformed manifest aydın error status verir, proof API yaranmır. Real runtime preview PNG sınaq qovluğunda yaradılır.
- **Məhdudiyyət:** Tiled overlay ayrıca scene formatı kimi sınaqdan keçirilməyib; Tiled/Godot atlas uyğunluğu barədə artıq iddia yoxdur. Overlay yalnız görüntü qatıdır, yeni navmesh və ya collision engine deyil.

`engine-proof.json` yoxlanmış konkret işin nəticələridir (vaxt/hərəkət fərqli maşında bir qədər dəyişə bilər; piksel hash-lər dəyişməməlidir). SDK-only rejim `--sdk-only` ilə engine sınağını aparmır və hesabatda bunu açıq qeyd edir.
