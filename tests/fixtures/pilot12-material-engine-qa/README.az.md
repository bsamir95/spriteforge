# Pilot 12 — müstəqil native material paylanması, kontakt və mühərrik QA

Təkrar icra:

    CHROMIUM=/path/to/chromium GODOT=godot node scripts/fixtures/asset-production/check-material-scene-quality.js output/pilot12-technical
    node --test tests/scene-path-prop-brush-independent.test.js

Bu sınaq 3 həqiqi native material cütü (track–meadow, stone–gravel, soil–sand), 3 fərqli 32×32 xəritə (qarışıq və hər iki bütöv material) və 4 variant rejimi (single, neighbor, quiet-balanced, quiet-weighted) istifadə edir. Hər xəritədə bütün **1 048 576 native RGBA piksel** atlasdan müstəqil oxunur; faktiki **1984** xəritə hüceyrə birləşməsində bütün 32 piksel bir-birinə uyğun gəlir. 4×3 və 3×4 lokal 4096+4096 binary neighborhood-lar ayrıca enumerasiya olunur: cəmi 392 legal mask rolu cütü, hər variant kombinasiyası ilə track–meadow üçün 642 və digər cütlərdə 574 atlas join. İstiqamətli kontaktın yalnız iki seçilmiş palitra rənginə məxsus daxili pikselləri dəyişdirməsi, əks istiqamətin ayrı nəticə verməsi, mask/variasiya ID və alpha dəyişməməsi təsdiqləndi. Seam xətası yoxdur.

## Kontrast və təkrarlanma: rəqəmlərin düz oxunuşu

0–255 luma üzrə bitişik material daxilində 2px kənar bandı xaric saxlanılıb. 32/64/128/256px lag eyni materialın daxili sahəsində eyni-fazalı şəkil piksel fərqi/luma korrelyasiyası və tam eyni tile ID payıdır; bu **bədii bal deyil**.

- **3 variant track:** neighbor → quiet-balanced rejimində 64px eyni tile payı 32.9% → 25.2%, 32px 17.6% → 16.6%; orta daxili kontrast demək olar sabit. Quiet-weighted [1,3,3] track orta kontrastı 0.759 → 0.630, >=12 luma fərqi olan bitişik piksel payını 1.82% → 1.31% endirir, amma 32px eyni tile payı 17.6% → 29.1% yüksəlir.
- **2 variant:** quiet-balanced 64px eyni tile payını bir qədər azaldır, 32px təkrar payı isə yüksələ bilir. Quiet-weighted [1,3] materialda az çəkili accent-i bitişik 8-neighbor kontroldan sonra təxminən 10%-ə endirir (məsələn 99/1024 gravel/sand fon hüceyrəsi); 32px eyni tile payı 29.6% → 80.9%. Bu, qəsdən az accent deməkdir, mütləq daha az təkrarlanma deyil. Cəmi iki şəkilli material üçün güclü ağırlıq məsləhət görülmür, əgər müxtəliflik əsas məqsəddirsə. Çəkilər dəqiq nisbətli faiz deyil.
- Native 32px grid art həndəsəsini bu mərhələ dəyişmir. Bütün bu metriklər real xəritələrdən ölçülüb; gözəllik və ya təbii sərhəd balı kimi təqdim edilmir.

## Əl ilə seçim və engine

Bir real 1024 hüceyrəli quiet-weighted map-də bir uyğun tile ID dəyişdi, atlas eyni qaldı; portable project və tileset ZIP export/import byte-exact xəritə və metadata. Tiled .tmj data tam native ID +1 uyğunluğu (Tiled tətbiqi açılmayıb).

- Godot 4.8 real headless: 1024 yerləşdirilmiş hüceyrə, 47 native Terrain Connect mask, 9 eyni-rol weighted tile girişi qorunub, Godot 4 mask üçün variasiyanı həqiqətən seçdi. Godot-un native brush çəkiləri SpriteForge-un quiet scheduler ilə eyni paylanma iddiası deyil; saxlanmış map ID-ləri dəqiqdir.
- Phaser Chromium: 1024 canlı native TileMapLayer ID və **1 048 576** real canvas RGBA piksel SHA256 dəqiq eyni; player real input ilə hərəkət edir, mövcud blocker qalır. Native editor terrain collision uydurmur.
- Path-safe prop brush müstəqil testi: false/default tam legacy response, true olan görünən yol anchor/offset collider sahəsində rədd; şəffaf olmayan qismən opacity 0.5 pixel də qorunur, hidden və opacity 0 qorunmur. Canopy örtməsi icazəlidir. Preset, canlı raster edit və portable project roundtrip; engine manifestdə yol avtomatik collision yaratmır.

material-qa.json ölçülmüş konkret nəticələri daşıyır. Qrafik Godot ekran görüntüsü və native Tiled tətbiqi bu QA-da işə salınmayıb.
