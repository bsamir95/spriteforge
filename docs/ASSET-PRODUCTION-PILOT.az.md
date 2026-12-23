# Orijinal pixel-art istehsal pilotu

Bu, yeni avtomatik generator deyil: eyni kamera, palitra, işıq və piksel ölçüsü ilə SpriteForge-un yerli rəsm alətləri vasitəsilə altı redaktə edilə bilən obyekt yaradılıb. Üçüncü tərəf şəkilləri köçürülməyib.

## Təkrar icra
Repo kökündən:
- `node scripts/fixtures/asset-production/assemble-pilot.js scripts/fixtures/asset-production/pilot-inputs.json output/asset-production --natural-backdrop`
- `node scripts/check-scene-godot.js output/asset-production/willow-court-godot.zip` (Godot tələb edir)
- `node scripts/fixtures/asset-production/check-pilot-phaser.js output/asset-production` (Chromium tələb edir)

`sample/asset-production-pro/Willow-Court.spriteforge` real redaktə olunan layihədir. 384×320 səhnə, 6 unikal obyekt və 11 yerləşdirmə. Fon mövcud terrain alətinin təkrar istifadəsidir, yeni terrain keyfiyyət iddiası deyil. Ayrı redaktə olunan arxivlər və A/B görüntüləri `tests/fixtures/native-art-qa` altındadır.

## Müstəqil vizual qiymətləndirmə
Ev 7.8→8.1; ağac 7.5→7.8; quyu 7.2→7.5; araba 7.2→7.5; qaya 6.9→7.2; hasar 6.6→7.2. 8.5 hədəfi keçilməyib. Qiymətlər subyektivdir; avtomatik QA bunu əvəz etmir. Ətraflı audit: `tests/fixtures/native-art-qa/README.az.md`.

## Texniki sübut
- Altı arxivdə qatlar və piksel nəticəsi eyni şəkildə bərpa olunur.
- Godot 4.8: 120 yerli tile hüceyrəsi, 11 prop anchor, hərəkət, toqquşma, canopy keçidi və Y-sort; terrain edit zamanı scene.json dəyişməyib.
- Phaser: 11 obyektin origin/depth/collision məlumatı, 44 real framebuffer pikseli, klaviatura ilə hərəkət; səhifə xətası yoxdur.
- Car/fence reseptinin normal icrası 175 çağırış və 36944 sorğu baytı, `--runs` 151 çağırış və 32812 bayt: eyni kart və hasar PNG-ləri. Konkret lokal nümunə, ümumi sürət zəmanəti deyil.
- Mosaic və ya fotodan avtomatik yeni obyekt öyrənilməsi bu pilotda sübut olunmayıb.
