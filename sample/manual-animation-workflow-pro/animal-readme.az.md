# Mövcud ceyran rasterindən redaktə olunan hərəkət — real pilot

Bu nümunə yeni generator deyil. Məqsəd istifadəçinin öz 2D heyvanını çəkdikdən sonra onu SpriteForge-un ümumi qat, skelet, kadr, IK, hərəkət paketi və ixrac alətləri ilə işlədə bildiyini ölçməkdir.

## Əvvəlki raster və yeni redaktə

- Əvvəlki native ceyranın sağ görünüşlü neytral skelet diaqnostikası mənbədir. Yeni ayrı nüsxədə 4 ayağın mövcud native rasterləri müəllifin artıq seçdiyi oynaq sıralarında bölünüb. Bir ortaq mövcud piksel sırası oynaqda qismən üst-üstə düşür; bu, yeni rəngli piksel yaratmır. 14 qat/13 bağlı qat və 19 sümük; kölgə sərbəst qalır. Bağlanmamış heyvanın avtomatik tanınması və ya rig qurulması iddiası yoxdur.
- Qatlar asset.create, layer.create, draw.pixel_runs ilə **rig-dən əvvəl** çəkilib, sonra skeleton.add_bone, skeleton.bind_layer. Neytral kompozit həm ayrılmadan, həm bağlandıqdan sonra byte-exact.
- Mövcud timeline.frame, skeleton.pose, timeline.clip və workflow.batch vasitəsilə 8 ayrıca FK poza açarı müəllif tərəfindən təyin edilir. Əvvəlki 1 neytral kadr, 8 orijinal asset və 80 orijinal kadr native RGBA byte-exact qorunur. İlk sınaqda buynuzun canvas kənarına dəyən 3 kadrı aşkar edib hündürlük açarlarını düzəltdik; yekunda 8/8 kadrda kənara dəymə yoxdur, hər kölgəsiz bədən 1 komponentdir. 8 müxtəlif RGBA hash, oynaq segment uzunluqları dəyişmir. Python anatomy 0 yoxlama namizədi; bu, mükəmməl vizual keyfiyyət və ya fiziki yeriş təsdiqi deyil.
- Sağ görünüşdə ayaqlar dörd ayrı zolaqda sərbəst hərəkət edir, ancaq bəzi bükülü pozalarda vizual örtülmə və tarazlıq artistin əlavə baxışını tələb edir. Bütün istiqamətlər və real qaçışda ayağın yerə təması/çəki keçidi hələ yoxlanmayıb. Faktiki Godot4.8/Phaser4 oynatma 2 klip, 9 kadr; sıra, müddət, hadısə və loop yoxlanıb.

## Faktiki UI və kontakt

EN 1440px/AZ 390px actual browser sınağında xüsusi skeletin 19 sümüyü edit menyusunda görünür. near-fore-knee 5°→12° dəyişdiriləndə ancaq seçilmiş kadrın native render-i dəyişir, digər 8 kadr və klip metadata toxunulmaz qalır; Undo əvvəlki hash-i tam qaytarır.

Ayrı disposable sınaq nüsxəsində 4 custom hoof chain müəllif tərəfindən yaradılıb, iki neutral/support kadrı hazırlandı (ikinci kadrda root 1px aşağı). Yeni **IK təmas nöqtəsini kilidlə** menyusunda 4 chain görünür; istifadəçi near-fore-contact seçib iki kadrı [29,40] nöqtəsinə bağlayır. Həll qalıq xətası 0 və 7.11e-15px. Orijinal 8 Run kadrı bu əməliyyatdan sonra eynidir. Bu iki kadrın deklarativ IK hədəf sübutudur, tam qaçışın biomekanik dünya təması deyil.

## Hərəkət paketi — fərqli şəkil, eyni rig

Eyni 19-sümük həndəsəli, eyni sağ görünüşlü ikinci variasiyanın **yalnız bir neytral kadrı** saxlanıb. Öz lokal coat palitrası palette.map_layers ilə dəyişir: 260 RGBA pikseli fərqlidir, maska eynidir. Sonra yeni timeline.preview_motion_pack → timeline.apply_motion_pack vasitəsilə 8 Run açarı əlavə olunur. Mənbə rəsmi transfer edilmir: hədəfin hər kadrında 235–267 RGB pikseli (toplam 2038) donordan fərqli qalır. Bütün bonePose-lar, müddətlər, event-lər, playback order və preview RGBA hash-ləri eynidir; donor və hədəfin əvvəlki neutral kadrı/layer/skeleton dəyişmir. Godot/Phaser atlases native RGBA exact, editable portable project reopen exact. Faktiki engine playback hər ikisində 2 klip / 9 occurrence. Fərqli sümük ölçüsü və ya növ üçün avtomatik retarget iddiası yoxdur; yalnız açıq uyğun rig.

Nəticə: custom quadruped manual rig, artist-in çəkdiyi native layer-lər və qeyri-humanoid adı olan IK chain-lər generic editor-dan istifadə edə bilir. skeleton.retarget_dimensions ayrıca humanoid-only məhdudiyyəti daşıyır; bunu universal heyvan ölçüsü aləti kimi təqdim etmək olmaz. Heç bir bədii bal təyin olunmur.

## Təkrar

Mənbə rest arxivi yoxdursa, əvvəlki native-animal pilotu ilə yaradın. Hər dəfə yeni output qovluğu seçin; mövcud DB üstünə yazılmır.

```bash
SPRITEFORGE_PYTHON_ANALYSIS=1 SPRITEFORGE_PYTHON_EXECUTABLE=/path/to/python \
  node sample/animation-anatomy-pro/native-animal-pilot.mjs output/native-animal-verified
SPRITEFORGE_PYTHON_ANALYSIS=1 SPRITEFORGE_PYTHON_EXECUTABLE=/path/to/python \
  node sample/manual-animation-workflow-pro/animal-run-pilot.mjs \
  output/native-animal-verified/gazelle-rest-diagnostic.spriteforge output/manual-animation-animal/new-run
CHROMIUM=/path/to/chromium node sample/manual-animation-workflow-pro/animal-run-browser.mjs \
  output/manual-animation-animal/new-run/gazelle-run-editable.spriteforge output/manual-animation-animal/new-browser
node sample/manual-animation-workflow-pro/animal-motion-pack-probe.mjs \
  output/manual-animation-animal/new-run/gazelle-run-editable.spriteforge output/manual-animation-animal/new-pack

CHROMIUM=/path/to/chromium node sample/character-native-interaction-pro/runtime/run-phaser.mjs \
  output/manual-animation-animal/new-run/phaser.zip output/manual-animation-animal/new-run/phaser-runtime
GODOT=/path/to/godot bash sample/character-native-interaction-pro/runtime/run-godot.sh \
  output/manual-animation-animal/new-run/godot.zip output/manual-animation-animal/new-run/godot-runtime
```

Hesabatlar: animal-run-summary.json, animal-browser-proof.json, animal-motion-pack-proof.json. Vizual proof ZIP hazırlananda output-dan 1× / nearest 4× sheet, EN/AZ screenshot, editable arxivlər və engine pack-lar götürülə bilər. Böyük yaradılmış spriteforge arxiv, SQLite və PNG-lər runtime/source paketə default daxil edilmir.
