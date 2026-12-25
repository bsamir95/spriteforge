# Seçici mövcud kontur — native quyu pilotu

Mövcud outline aləti ətrafa yeni kontur əlavə edir; bu pilot isə müəllifin artıq çəkdiyi tünd konturun yalnız açıq seçilmiş işıqlanan dam hissəsini yumşaldır. Yeni generator, avtomatik işıq/forma tanıma və production aləti deyil.

Mənbə: `sample/native-quality/props/well-candidate.sfasset.zip` (52×56 native, Shingled canopy qatı). 15 reviewer nöqtəsi içərisindən 14-ü mövcud #342a32→#633e49 rənginə dəyişir. Bir izolyasiya olunmuş nöqtə təhlükəsiz şəkildə ötürülür. Məqsəd mövcud isti material kölgəsi ilə sərt dam rimini yumşaltmaqdır, silueti dəyişdirmək deyil.

- Python 4-qonşuluq exterior flood, opaque və material qonşusu, reviewer mask, qorunan sahə və 8-qonşuluq klasteri yoxlayır. JS nəticəni müstəqil yenidən hesablayır.
- Tək 1px kontur hissəsi, yalnız reviewer-in təyin etdiyi rəng qaydası. Sağ/eave, daxili dəliklər, kölgə və digər laylar saxlanır; duplikat, etibarsız mask/palitra və stale version rədd edilir.
- Faktiki SDK workflow.preview/batch vasitəsilə ayrıca redaktə olunan nüsxə; 14 RGB piksel dəyişir, alfa, orijinal görünüş, digər laylar, metadata, Undo və editable archive reopen saxlanır.
- Real əvvəlki scene rasterində təsdiqlənmiş yerləşdirmə koordinatlarında 14 mənbə rəngi exact uyğun gəlir; context A/B yalnız həmin 14 pikseli dəyişir. Bu, Godot/Phaser runtime replay deyil.
- Mis su qabında rim və spout ownership/thickness qeyri-müəyyəndir, ona bu qayda tətbiq edilmir.

`context-before-after-1x.png`, `context-before-after-4x.png`: solda əvvəlki, sağda yeni native kontur. Məncə işıqlı dam kənarı bir qədər isti görünür, uzaqdan fərq incədir; premium bal, reward və ümumi kontur keyfiyyətinin avtomatik yaxşılaşması iddia olunmur.

Təkrar:
```sh
SPRITEFORGE_TEST_PYTHON=python3 node --test tests/python-selective-outline*.test.js
SPRITEFORGE_TEST_PYTHON=python3 node scripts/python-selective-outline/pilot.js output/python-selective-outline
```
