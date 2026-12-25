# Blank-to-Game Benchmark Pro — mərhələli iş planı

Məqsəd: mövcud SpriteForge alətlərinin əvvəldən çəkilməmiş müxtəlif assetləri real native piksellərlə yaratmaq qabiliyyətini yoxlamaq; eyni nümunəni sonsuz rəngləmək və ya yeni tool uydurmaq deyil.

**Baza** 67902d1; yeni work/blank-asset-benchmark-pro. GitHub push/merge/release yoxdur. UI/SDK/MCP/CLI nüvəsi qorunur. Mənbə faylları silinmir. Hər agent öz müvəqqəti blank layihəsində işləyir. Ortada vahid 32px logical tile, 1:1 native pixel, three-quarter, upper-left light, locked 28 color profile (`scripts/blank-asset-benchmark/profile.json`); geometry/palette profile not existing art. Different palette only as documented experimental need with comparison; do not force style badly. Original native pixel drawing with current existing tools; no downloaded art/imagegen, existing sample material not used as output.

## Qruplar
1. Tikili/prop: anvil+maşa, qəsr, şüşəli istixana, modul hasar. Native drawing/assembly and known edit/export.
2. Botanika/season: yeni fərqli struktur (söyüd, ağcaqayın, quru/əyilmiş forma), 4 fəsil/struktur dəyişiklikləri; no mere recolor.
3. Göl dekorları/terrain: su zanbağı, qamış, su kənarı daş/dekor, bataqlıq (və ayrıca yeni terrain material variant), edge/mask/seam.
4. Toyuq: 4 native istiqamət, yeriş/idle (və peck mümkünsə); actual four views, no human rig pretending.
5. Ceyran: 4 native istiqamət, walk/idle; ayaq anatomiyası/contact/baseline.
6. Hərəkətli mühit: külək, sahilə vuran su, kəpənək loop, fəsil fərqi ilə əlaqəli real mövcud animation routes. Native edit, timing, loop, export.
7. Lead/QA: hər nəticənin actual SDK tool log, input/output sha, 1× board, editable archive, source preserved, native context; compare tool calls/time/visual readability, Python only when meaningful (native pixel alpha, grid, palette, animation frame consistency, terrain repeats, mask). Record unsupported, abstain and exact tool gap. No score invention, no model re-training with unlicensed inputs. Independent visual review, technical pass not premium.

Maksimum 2 meaningful attempts per subject, no repeated micro-color. User explicitly wants all tested; if actual support missing, report precise gap instead of faking. Group milestones separate and restore bundles. Tool decision only based on observed concrete evidence: keep, improve, overlap/review candidate. Lack of use in this sample is not proof of redundancy; don't delete production code before dependency/coverage audit and explicit named scope approval.

## Reference principles (visual benchmarks, not copied assets)
- [Slynyrd Top Down Trees](https://www.slynyrd.com/blog/2023/5/22/pixelblog-44-top-down-trees): volumetric branching and foliage bundles. [Plant Life](https://www.slynyrd.com/blog/2019/3/7/pixelblog-15-plant-life)
- [Noricsqu Pixel Tree Pack](https://noricsqu.itch.io/pixel-tree-pack): birch/pine/willow and seasonal form variety. [Pinterest pixel-art sprite inspiration](https://www.pinterest.com/ideas/pixel-art-game-sprites/898503547606/): general discovery only, no downloading/copying.
- [Slynyrd Top Down Objects](https://www.slynyrd.com/blog/2019/9/18/pixelblog-21-top-down-objects), [Top Down Tiles Part 2](https://www.slynyrd.com/blog/2023/3/26/pixelblog-43-top-down-tiles-part-2): logical tile scale, layer composition, calm texture.
- [Water in Motion](https://www.slynyrd.com/blog/2018/10/12/pixelblog-10-water-in-motion): staged loop and shoreline/water animation.

## 25 dekabr — icra olunmuş benchmark və qərarlar

### Nəticə: alətləri yeni mövzularda sınamaq

| Qrup | Orijinal native nəticə | Sübut/limit |
|---|---|---|
| Memarlıq | Zindan və maşa, daş qəsr, şüşəli istixana, 4 hasar komponenti və 3 modul düzülüş (10 asset) | 292 stroke; 10/10 redaktə olunan arxiv və PNG/JSON. Dam şüşəsi real optik şəffaflıq deyil; qəsr forması hələ həndəsi və sərtdir. |
| Botanika | Söyüd, ağcaqayın, quru ağac; eyni bağ ağacının 4 fəsli | 403 stroke; 35/35 lay eyni; gövdə eyni, fəsillərin tac həndəsəsi fərqlidir. Söyüd yarpaq ritmi təkrarlanır. |
| Su və material | 5 göl dekoru, 12 tile; bataqlıq və qar–ot; real brush və 512×384 xəritə | Hər cütdə 47 mask/420 seam yoxlaması, 0 tikiş; 14 prop, 60 əl ilə bloklanmış xana. Qarın təsviri inandırıcı deyil, göl sərhədi böyük addımlıdır. |
| Toyuq | 4 görünüş, 36 native kadr, 12 animasiya (idle, walk, peck) | 72/72 original+linked kadr round-trip. Ön/arxa vizual quruluş daha yaxşı ola bilər. |
| Ceyran | 4 görünüş, 40 kadr, 8 animasiya (idle/walk), 48×48 1:1 | 40/40 directional atlas; skelet topologiyası ayrıca texniki probe. Yan görünüş oxunaqlı, ön/arxa ayaq perspektivi zəif; avtomatik quadruped gait yoxdur. |
| Hərəkətli mühit | Küləkdə qamış, uçan kəpənək, sahil dalğası, cəmi 22 kadr | 44 GIF/APNG raster müqayisəsi (toyuq GIF ayrıca itkilidir), loop/vaxt və dalğada 768 üfüqi sərhəd yoxlaması. Dalğa ayrıca animasiyadır, animated terrain brush deyil. |

Hamısı boş layihə, ümumi 28 rənglik profil, əvvəlki sample obyektlərindən kopya yoxdur. SDK sənədlərindəki vaxtlar yalnız alət icrasıdır, dizayn və insan/agent işi deyil. `sample/blank-asset-benchmark/` altında native PNG-lər, 1×/yaxın zoom, recipe kodu, redaktə edilə bilən `.spriteforge`, PNG/JSON, engine ZIP, texniki sübutlar saxlanır. Cəmi 228 **arxivdəki kadr nümunəsi** (orijinal, linked/clone və törəmə atlaslar daxil) müstəqil `qa-archive.js` ilə native RGBA və Python hash yoxladı; mənbə və project revision dəyişmədi. Bu, 228 ayrı original kadr demək deyil.

### Python harada dəyər verdi

- NumPy/OpenCV: native piksel palitrası, alpha bütövlüyü, sərhəd, bədən əlaqəliliyi, frame dəyişimi, ritm, kontur və texture ölçüləri; Python hesabatı müstəqil native hash ilə yoxlanır.
- Pillow: GIF və APNG fayllarını həqiqətən decode edib hər kadrın rastr/vaxtını müqayisə etdi. GIF bəzi 145ms müddətləri 150ms edir və toyuq RGB-də 4–7 piksel/kadr dəyişir; APNG dəqiqdir. GIF oyun masteri yox, preview formatıdır.
- Morphology/shape: ağac gövdəsi, tac formalarının IoU və bütün layların qorunması; ceyranda dırnaq koordinatları. Bu ölçülər bədii mühakiməni əvəz etmir. Yeni öyrədilmiş model və ya avtomatik keyfiyyət artımı iddiası yoxdur.

### Real alət qərarları

**Saxla:** native draw.stroke/pixel_runs, workflow.batch, lay və manual frame, character direction set (rig tələb etmədən), editable asset və project archive, authored terrain atlas/brush, component registration/assembly, export, Python optional QA. Hamısında real yaradılmış nəticə var. Yeni generasiya tool-u əlavə edilmədi.

**Düzəlt:** keyword router açıq semantik anlayış deyil. 26 EN/AZ blank sorğu: 12 rədd; 14 render; onlardan 13 başqa mövzu/forma, 1 İngilis fence uyğun. Daş qəsr daş tekstura, söyüd palıd, istixana cottage, su zanbağı su teksturası. `expectedKind` açıq marşrut təsdiqi ilə yanlış route-u yazmadan əvvəl rədd etmək mümkündür; bu, açıq-domen generasiya deyil. Köhnə çağırışın davranışı qorunur.

**Düzəlt:** real Phaser 4 brauzerində qeyri-bərabər kadr müddətləri sürətlənirdi (wind 408/1020ms, shoreline 373/1100ms, butterfly 240/520ms). Phaser 3 əlavə interval, Phaser 4 absolute override semantikası; exporter versiyaya uyğun hesablayır. Düzəlişdən sonra real Phaser 4: wind 1026, shoreline 1092, butterfly 525ms; 29 clip/104 native frame entry hər iki engine, real Godot və Phaser playback. Phaser 3 üçün encoding unit check, real Phaser 3 cihaz sınağı yoxdur. Köhnə ZIP-lər avtomatik dəyişmir, yenidən export edilməlidir. Mənbə şəkli dəyişməyib.

**Növbəti böyük iş:** animasiyalı NPC/prop qəbul edən scene actor modeli; dörd ayaqlı anatomiyaya özəl rig+gait; daha ümumi forma/material çəkim mexanizmi və animasiyalı shoreline terrain. Bunlar eyni assetin rəngini təkrar dəyişməkdən daha çox fayda verəcək. Castle, greenhouse, willow və bataqlıqda iki iterasiya həddi saxlanıb; heç biri premium sertifikat deyil. Real sınaq olmadan aləti silmək olmaz; istifadə edilməyən route redundancy sübutu deyil.

### Birləşmiş native səhnə (heç bir asset yenidən çəkilmədi)

Rustwater bağının 20×14, 640×448 native xəritəsi; eyni authored atlasın hash-i, 14 prop, 52 bloklanmış su xanası, 13 native collision rectangle (qəsr, istixana, ağaclar, zindan), source RGBA və editable project reopen exact. Dayaqların real native union-u qorunur. Hasar su sərhədinə vizual uyğun gəlmədiyi üçün səhnədən çıxarıldı (asset/komponent saxlanılır). Phaser 4 real browser: 286720 terrain pixeli exact, görünən 56 prop nümunəsi, dörd collider contact, free walk, behind/front traversal, world bounds və framebuffer Y-sort keçdi. Godot 4.8 runtime-only: native 280 xana, 13 prop anchor +20 su +4 world edge contact, 14 prop+player Y-sort, opacity canopy traversal keçdi. Full Godot path-endpoint edit yoxlaması bu göl layout-unda uyğun endpoint tapmadı; runtime-only ayrı protokoldur. Əvvəlki decor-only wetland Phaser checker terrain və blocked cell yoxlamalarından sonra prop footprint fixture tələbində dayandı; bu ayrıca məhdudiyyət, yeni səhnə isə real footprint ilə keçdi. Log və screenshot `sample/blank-asset-benchmark/combined-scene/` və `qa/runtime/`.

**Bədii nəticə:** göl dekoru və söyüd bir arada oxunaqlıdır; tikililər həddən artıq ayrı dayanır, torpaq səthi yastıdır, göl sərhədi hələ kvadrat/pilləlidir, qar materialı zəifdir. Bu görüntü kontekst testi, hazır oyun xəritəsi deyil. Köhnə generatorlar və işləyən çay/sahil/rampa branch-ları silinməyib, yenidən sıfırdan yazılmayıb.

## Növbəti plan — yalnız sübut olunmuş darboğazlar

1. **Canlı dekor:** `scene.stage` hazırda yalnız bir kadrlıq prop qəbul edir. Mövcud scene modelinə optional clip/phase (ilk olaraq 2–32 frame loop), eyni native canvas və anchor, deterministik t=0 preview; `wind-reed`, `butterfly`, `shoreline-wave` öz mənbə animasiyası ilə işləməlidir. Bütün yerləşmələr üçün pixel/frame/bytes limit; static prop köhnə davranışı qorunsun.
2. **İxrac və UI:** eyni clip/timing resolver ilə editor, Godot, Phaser və portable archive. Hər instansın öz phase-i; nearest-native, depth/feet anchor, statik collision. İki fərqli phase, həqiqi loop və PNG kadr müqayisəsi, malformed/import/undo/reopen testləri. Scene terrain üçün ayrıca əvvəlki `terrain.world.motion_*` qorunur; yeni animated overlay yalnız native routing mask dəyişmədən işləyəndə qəbul edilir.
3. **Müstəqil NPC actor:** player modelini saxtalaşdırmadan ayrıca optional `actors` list, mövcud directional clip resolver. İlk idle, sonra məhdud deterministic waypoint patrol; iki heyvan və ayrıca player, Y-sort, collision, fərdi timing. Carry/field gameplay dəyişməsin, propIndex qorunsun, dependency graph və selection import/export actor views-i əhatə etsin.
4. **Dörd ayaqlı gait:** custom bone/IK/target topology var, manual 4-view cels işləyir, human-specific gait/retarget isə heyvanı düzgün həll etmir. Reusable limb/phase rig; eyni skeleton ilə ayrı toyuq (iki ayaq) və ceyran (dörd ayaq) məcburi eyni deyil. Hoof/stance, foreshortening, foot-lock, left/right, real gameplay miqyasında vizual baxış; frame-by-frame həll qorunsun. Əvvəlcə canlı dekor/NPC, sonra riskli skeletal compiler.
5. **Material/forma:** yeni obyektlərdə görünən zəifliklərdən seçilmiş native reusable raster konstruksiyası (yaş odun, şüşə, qaya faseti, təbii tac). Yeni template və ya rəng çevirmə yığını yox. Daha sərt real kontekst müqayisəsi; keçmiş sahil/çay variantını qorumaq, qar və bataqlıqda təbii material sərhədini ayrıca test etmək. Python geometry/texture/foot-contact ölçsün; vizual qəbul ayrı.

Hər mərhələ ayrı commit, real engine proof və köhnə fixture-lərin qorunması. Hər yeni vasitənin faydası native mövzu sınağı ilə ölçülür; lazımsız olduğu sübut olunmayan alət silinmir. Main-ə merge/push və release yalnız ayrıca təsdiqdən sonra.

## Yekun texniki qəbul

`npm test` real Python/Chromium ilə **912 test: 911 keçdi, 0 uğursuz, 1 şərti skip** (322,84s). Əlavə `SPRITEFORGE_TILESET_ROUTE_CHECK=1 node --test tests/tileset-pilot.test.js` **4/4** keçdi, əvvəlki şərti skip də yoxlanıldı. Ümumi 912 fərqli test keçdi. Xam nəticələr `qa/regression/` altında. Bu branch üzrə Linux cloud real testdir, GitHub cross-platform CI deyil. Köhnə main ayrıca 4/4 CI keçib. Runtime npm audit keçib, benchmark mənbə nümunələri və tədqiqat şəkilləri runtime paketi daxilində deyil. Rəqəmsal testlər premium bədii nəticə demək deyil.
