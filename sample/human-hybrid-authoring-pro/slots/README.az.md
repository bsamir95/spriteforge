# Seçilmiş kadrlar üçün müstəqil görünüş və detal

Məqsəd: eyni rig-i və zaman şkalasını qoruyaraq hazır native hissəni yalnız seçilmiş action kadrlarına daşımaq. Mövcud `character.swap_attachment` bütün modullu slot görünüşünü dəyişir; yeni seçmə scope donor rəsmini yalnız göstərilən kadrların cel-override sahəsinə qoyur, baza rəsmi dəyişmir.

Mövcud alətə əlavə giriş:

- `indices`: mövcud, təkrarsız 0-based kadr indeksləri. Əks halda əvvəlki bütün-slot davranışı eyni qalır.
- `sourceFrame`: mövcud donor kadrındakı **lokal raster cel**; kadr override yoxdursa donor baza pikseli. Bu sahə verilməzsə donor baza rəsmi. Mənbə offset/opacity/depth/rig köçürülmür; donor base view bir çox istiqamətlidirsə açıq donor kadrı tələb olunur.
- `slot:"custom"` və `layerPairs:[{targetLayerId,sourceLayerId}]`: birəbir açıq mapping (1–32 lay); yeni lay yaratmır. Qabaqcadan olan modullu slot adları da `indices` ilə işləyirlər, lakin seçmə rejim struktur lay əlavə etmir.
- `replaceCels:true` seçilmiş, müəllif tərəfindən boyanmış celi əvəz etmək üçün tələb olunur. Yalnız seçilən link ayrılır, digər bağlı cels toxunulmazdır. Hər iki tərəf eyni canvas və perspektiv, eyni native base offset/mask; eyni rigid bone ancestry/pivot və ya hər ikisi unbound. Mesh/legacy joint/layer socket, fərqli perspektiv, protected region/linked Style Family, palette lock-a zidd donor rəddi. Fiziki tutma və pozanın özü avtomatik düzəlmir.
- `workflow.preview` + `workflow.batch` bir atomik Undo əməliyyatı. MCP compact/lean cavabı scope-u qısa formada saxlayır, dəqiq nəticə structuredContent-dədir.

## Native insan dəlili

Əvvəlki istifadəçiyə verilmiş `SpriteForge-Editable-Action-Pack.zip`-ın 95 native kadr/16 klipli sağ görünüşündən iki ayrı draft kopyası. Donorun 85-ci kadrında Hair-a uyğun mövcud rəng rampında baş sarğısı çəkildi; donorda 27-ci kadrın taxta qutusuna kiçik kağız etiket. İki scope əməliyyatı: hücum və tullanmanın 7 kadrında Hair, eyni piksel koordinatında qutunun 4 kadrında (nümunə pickup/putdown/carry-idle) qutu. Qutu scope-u tam carry skin deyil; eyni qutu forması/yerləşməsi üçün seçilmiş dörd kadrı göstərir, digər qutu fazalarına ayrıca müəllif işi tələb olunur.

95 kadrdan 11-ində real RGBA dəyişdi, qalan 84 tam eyni; hər kadrın hash-i `slot-proof.json`; bütün rig, frame pose/IK, layer order, duration/event, donor və master dəyişməz; Undo/Redo və portable project-də 95/95 RGBA eyni. İxrac atlası Godot/Phaser 16 klip/97 playback occurrence exact; iki real mühərrik playback yoxlanılıb (timing, event callbacks, source index). Bu oyun dünyası mexanikasının yoxlanması deyil.

Vizual müqayisə `selected-slots-before-after-native.png`: birinci/ikinci sıra hücum və tullanma before/after, üçüncü/dördüncü sıra taxta qutu before/after. Baş sarğısı oxunur, qutunun etiketi əlin örtülməsinə görə qismən görünür. Art premium və bütün istiqamətlər iddiası deyil.

Təkrar icra:

```sh
node sample/human-hybrid-authoring-pro/slot-authoring-native.mjs \
  /path/to/SpriteForge-Editable-Action-Pack.zip \
  output/human-hybrid-authoring-pro/slots
GODOT=/path/to/godot CHROMIUM=/path/to/chromium \
 node sample/character-native-interaction-pro/runtime/verify.mjs \
  output/human-hybrid-authoring-pro/slots \
  output/human-hybrid-authoring-pro/slots/runtime
node --test tests/character-scoped-appearance.test.js tests/character-appearance.test.js tests/hybrid-cels.test.js
```
