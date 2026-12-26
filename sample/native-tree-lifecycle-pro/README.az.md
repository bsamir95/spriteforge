# Native ağac ömür dövrü — eyni gövdədən beş vəziyyət

## Niyə yenidən generator deyil?

Mövcud `sample/blank-asset-benchmark/botany` dörd fəsli eyni gövdə ilə, ayrıca quru ağacı və ağcaqayın/söyüdü artıq çəkə bilir. `environment-seasonal-state-pro` bitki vəziyyətini səhnədə açıq əvəzləmə ilə dəyişir. Procedural generatorun season parametri də mövcuddur; SVG style-family palitra/rol çevirmə üçündür, native budaq həndəsəsini avtomatik bərpa etmir. Yeni generasiya aləti, yeni MCP əmri, model təlimi və ya üçüncü tərəfin hazır ağacını köçürmək lazım deyil. Burada **bir orijinal ağacın real strukturunu** mövcud `asset.create`, `asset.duplicate`, `layer.create/update`, `draw.stroke`, `workflow.batch`, Scene Stage və editable export ilə sınadıq.

Vizual prinsip referansları: [Slynyrd — top-down trees](https://www.slynyrd.com/blog/2023/5/22/pixelblog-44-top-down-trees), [Saint11 — visual consistency](https://saint11.art/blog/consistency/), Stage D original GPT ImageGen oak-64color 76×72. Referans yalnız ayrı müqayisə sütunudur: onun pikselləri və ya təxmin edilən gizli budaqları yeni ağaca daxil edilməyib. Yeni native ağac boş canvas-dan əl ilə təyin edilmiş polygon/pencil əməliyyatlarıdır.

## Müəllif işi və editable vəziyyət

- 76×82 native canvas, 1 px sıxlıq, 32 px tile, eyni [38,76] yer anchor/pivot. İki şəffaf alt sətir eyni görünən ağac və yer kontaktını saxlayaraq standalone collision-ı canvas daxilində saxlayır. Local collision [33,70,10,12], səhnədə [10×12] köhnə root collider ilə eyni. 28 rənglik mövcud Willow Market palitrası, upper-left işıq, down-right cast shadow.
- 9 editable lay: cast shadow, sabit kök/aşağı gövdə, arxa tac, sol iri budaq, sağ iri budaq, üst liderlər, incə terminal budaqlar, ön tac, mövsüm səthi/qırıq. `asset.duplicate` ortaq skeleti fork edir, quru və qırıq vəziyyətlərində artıq budaq layları **gizlədilir, silinmir**. Ortaq gövdə və budaq raster hash-ləri bütün vəziyyətlərdə eynidir; həndəsi görünüşü lay visibility və yeni material səthi müəyyən edir. Hər vəziyyət ayrıca redaktə edilir; birinin rəngini dəyişmək digərini məcburi dəyişmir.
- Yay: eyni ölçülü dairəvi canopy generatoru əvəzinə qeyri-bərabər üst yarpaq paketləri, daha kiçik terminal qrupları, görünən gövdə boşluğu. İlk hazırlıqda yuxarıda açıq qalan sağlam terminal budaqları və çox iri lobları bir vizual keçiddə həll etdik.
- Gec payız: tacda real həndəsi yarpaq itkisi və boşluqlar; az tökülmüş yarpaq. Qış: tac çıxarılır, ancaq yuxarıya baxan budaq səthlərində açıq qar kütlələri və alt kölgə; canlı budaq skeleti saxlanır, uzun teal xətt əvəzinə qısa təbii qarlı ledge. Torpaq temperaturu/qar təqvimi simulyasiyası deyil.
- Quru: üst bütöv liderlər və əksər incə twigs çıxarılır, bir neçə nizamsız incə budaq qalır; yerli qabıq yarığı və quru material. Qırılmış: bütün üst qol/terminal layları çıxarılıb, aşağı gövdədə ayrıca jagged exposed wood. Hər ikisində kök collider qalır, düşmüş ayrı ağac parçasına saxta collision verilmir.

## Vizual və texniki sübut

`lineup-native.png` (1×), `lineup-4x.png` (nearest): soldan köhnə native ağac, Stage D visual reference oak, yeni summer, late-autumn, winter, dead, broken. Müqayisə eyni yer xəttinə hizalanıb. `scene-state-grid-native.png`: 2×3, hər hüceyrə 384×320 faktiki Scene Stage önizləməsi; sıra original/summer/autumn, winter/dead/broken. Yalnız sol-alt ağacın ID və yerdəki native anchor metadata-sı dəyişir, köhnə yuxarı sağ ağac qalır. Xəritə, yol, binalar, digər 11 prop, original səhnə, palitra, spawn və bütün collider-lər olduğu kimi; dəyişiklik maskdan kənarda sıfır. Bu **ağac vəziyyəti** proof-udur, hər mövsümdə bütün xəritənin qar/ot dəyişdiyi iddiası deyil.

`proof.json` layer SHA, opaque pixel, anchor/collision, 5 saved native scene və hər iki engine ZIP-də exact PNG/terrain/other prop parity. `python-qa.json`: kök və visible yeri eyni, binary alpha, bütün visible rənglər exact palette, 5/5 8-connected grounded silhouette, 0 orphan component/edge clipping. 2906 → 1503 leaf layer opaque pixels (geometric thinning); winter/dead/broken leaf=0. Ortaq wood layers 1738 visible pixels summer/autumn/winter, dead 1311, broken 542 (upper branch itkisi 427/1196 px). Bu texniki ölçülər estetik bal deyil. Native səhnənin əvvəlki flat path və repetitive terrain-i qəsdən toxunulmazdır. Yeni ağac daha oxunaqlı struktur verir, amma GPT reference-in incə cluster detalına və əl işi premium səviyyəsinə çatdığını iddia etmirik. Reward və ya model təlimi aparılmayıb.

`summer.sfasset.zip` və digər 4 standalone state arxivi ayrıca native editable sprite; `standalone-qa.json` fresh project restore. Bütün vəziyyətlər və səhnələr üçün portable project `replay.mjs` ilə çıxır (böyük ZIP-i Git-ə əlavə etmirik). `tree.mjs` reusable native author recipe: `authorTreeFamily(go,{palette})`, go SDK result qaytaran closure, explicit existing Willow ramp. Bütün render/helper scriptləri core ilə işləyir, xarici raster synthesis yoxdur.

## Təkrar

```sh
node sample/native-tree-lifecycle-pro/replay.mjs output/native-tree-lifecycle
python sample/native-tree-lifecycle-pro/native-qa.py output/native-tree-lifecycle
node sample/native-tree-lifecycle-pro/standalone-qa.mjs output/native-tree-lifecycle
CHROMIUM=/your/chromium node sample/native-tree-lifecycle-pro/runtime.mjs output/native-tree-lifecycle
```

Həqiqi runtime test yalnız summer və broken – eyni fiziki kökün iki ekstremal görüntüsündə. Cloud bərpasından sonra native replay yenidən icra edildi: 5/5 vəziyyət RGBA SHA, 45/45 lay SHA və 5/5 səhnə native hash əvvəlki commit proof ilə exact. Faktiki engine sınaqları ardıcıl, ayrıca proseslərdə:
- Godot 4.8, hər vəziyyət 120 native editable TileMapLayer xana; CharacterBody2D 13 prop anchor collision + 4 dünya sərhədi (17/17), 12 prop+player Y-sort və arxadan canopy keçidi PASS.
- Phaser 4 actual Chromium, hər vəziyyət 76×82 crop = 6232/6232 native RGBA pikseli saved Scene Stage ilə exact (3504 summer, 633 broken opaque mənbə pikseli); 0 crop fərqi. Eyni keyboard root collision: soldan real hərəkət və [36,235] stop, [41,229,10,12] collider, depth 235, eyni integer anchor. Local-only request, 0 page error. `summer-phaser-native.png`, `broken-phaser-native.png` real 1× canvas; `*-godot-proof.txt`, `runtime-proof.json` faktiki sübut.
- `SF_TREE_RUNTIME=godot` və `SF_TREE_RUNTIME=phaser` ilə engine-ləri ayrı serial test etmək də mümkündür; default `both`. Digər state-lər PNG/lay, native Scene Stage, engine export və portable proof. Automatic calendar/season animation və ya Windows/macOS tam reqressiya bu pilotda test edilməyib. Köhnə fəsil, su, sahil, terrain və istifadəçinin asset-ləri qorunub.
