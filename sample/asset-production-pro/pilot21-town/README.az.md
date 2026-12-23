# Pilot21 — Native Mini Town

24×18 native tile (768×576), 5 fərqli canonical bina, 32 prop, 2 çay sahili, bir ağac körpü, bazar arabası və yeşik, iki əkin zolağı və darvaza ilə birləşən xidmət yolu. 32px native tile və 32×32 personaj (23×27 görünən) saxlanılır. Yeni native xəritədir, əvvəlki Pilot20 səhnəsinin rəng dəyişməsi deyil.

## Təkrarlama

Pilot20-Coherent-Village-Kit.zip daxilində saxlanan `Village/coherent-village.spriteforge` faylını ayrıca iş qovluğuna çıxar. Mənbəyə toxunulmur. Əvvəlki Pilot20 native PNG SHA yoxlanılır. Bu mərhələnin seçilmiş, yenidən yaradılan çay resepti `river.json` və yerləşdirmə `layout.json` faylındadır; yeni native arxivlər qonşu `pilot21-town-buildings`, `pilot21-bridge`, `pilot21-sandstone` qovluqlarındadır.

```sh
node scripts/fixtures/asset-production/replay-pilot21-mini-town.js /path/to/coherent-village.spriteforge sample/asset-production-pro/pilot21-town/river.json sample/asset-production-pro/pilot21-town/layout.json output/pilot21-town
CHROMIUM=/path/to/working/chromium node scripts/fixtures/asset-production/check-building-constructor-runtime.js output/pilot21-town
```

`--preview-only` yalnız native namizəd önizləməsini yaratmaq üçündür. Əvvəlki mənbə bütöv saxlanır; final ayrı nüsxədə istifadə olunmayan 31 köhnə asset SDK qaydaları ilə çıxarılıb. Yeni səhnə və yol editable, əvvəlki 12 animasiya PNG-si byte-level eynidir. Profil unlocked: 190 rəng (185 faktiki görünən), yeni water ramp daxil; palette məcburi remap edilmir.

## Həqiqi mühərrik yoxlamaları

- Godot 4.8: 432 native TileMapLayer cell, 43 prop toqquşması, 34 bloklanan su tile və 4 dünya kənarı; native personajın real idle/walk, 5 qapı, araba və su sərhədi sınaqları.
- Phaser: native 442368 zəmin+yol framebuffer pikselləri byte-exact. Kompozitdə yalnız 87 sandstone şəffaf kölgə pikselində alpha107 səbəbindən ≤1 RGB browser blend fərqi; digər bütün piksellər exact. Bu məhdudiyyət fixture-də konkret prop/alpha/count ilə yoxlanılır, gizlədilmir.
- Hər iki mühərrikdə körpü x416↔544, y272 istiqamətinin real hər iki tərəfə keçidi; su sərhədi x443, y304 real dayandırır. Native bloklama bütün digər çay tile-lərində qalır.
- Çay 32px Blob47 native kanonik maskalarla, 338+480 texniki seam yoxlaması sıfır xəta. Makro künclər pilləli qalır, su animasiyası və həqiqi sərbəst əyri sahil bu mərhələdə yoxdur. Daha parlaq diagonal overlay sınağı bədii səbəblə rədd edildi; final sakit native su saxlanır.
- Körpüdə ayrıca məhəccər collider-i yoxdur; keçid bir tile cərgəsinin açıq qalması və qonşu bloklanan su tile-ləri ilə təşkil olunur. Daxili bina keçidi, ayrıca dam occlusion və premium səviyyə iddiası yoxdur.
