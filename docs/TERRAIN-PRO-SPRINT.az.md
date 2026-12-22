# Terrain Pro — 20 tapşırıq

Baza: 3ab128b, 320 test. 23 dekabr, 00:53 Bakı. Yeni branch; main və release dəyişməyəcək.

Məqsəd: ayrı-ayrı raster pilotları həqiqətən redaktə və ixrac edilən vahid xəritə axınına bağlamaq. Mövcud atlas, Blob47 və digər alətlər qorunur. İlk inteqrasiya v1-in sərhədləri sənəddə açıq yazılır.

## Sprint 1 (00:53–01:15)
1. Vahid terrain resepti və koordinat sistemi.
2. Yol, su, körpü və relyef kompozisiyası.
3. Qat ardıcıllığı və örtülmə qaydaları.
4. Saxla, yenidən aç, Undo/Redo.
10. Hündürlük fırçası.
11. Material fırçası, doldurma və silmə.
12. Yol/çay kontrol nöqtələri.
13. Körpü/rampa yerləşdirmə.
14. Piksel dəqiq önizləmə, grid/maska diaqnostikası.

## Sprint 2 (01:15–01:40)
5. Ot və torpaq teksturası.
6. Qaya, relyef və künclər.
7. Çay/göl/sahil.
8. Körpü kölgələri/materialı.
9. Su animasiyası və şəlalə.
15. Collision qaydaları.
16. Real Godot sınağı.
17. Phaser sınağı.
18. Tiled xəritə/atlas ixracı.

## Sprint 3 (01:40–02:05)
19. SDK/CLI/REST/MCP/UI uyğunluğu.
20. Böyük qarışıq xəritə, vizual QA, regresiya, sənədləşdirmə, yoxlanmış ehtiyat nüsxə.

Vaxt təxminidir. Hər iş üçün vəziyyət ayrıca qeyd edilir: tamamlandı, qismən, yoxlanmadı və ya bloklandı. Uğurlu texniki nəticə vizual keyfiyyətin avtomatik təsdiqi deyil.

Referanslar (yalnız bədii və texniki prinsiplər):
- https://www.stardewvalley.net/media/ — landşaftın oxunaqlılığı, təbii xətlər, sadə işıq qaydaları.
- https://www.slynyrd.com/blog/2023/3/26/pixelblog-43-top-down-tiles-part-2 — künc və yamacların əlaqəsi, piksel klasterləri.
- https://kenmi-art.itch.io/cute-fantasy-rpg — vahid rəng və piksel sıxlığı, prop/terrain uyğunluğu.
- https://doc.mapeditor.org/en/latest/manual/terrain/ — terrain brush və edge/corner əlaqələri.
- https://docs.godotengine.org/en/stable/tutorials/2d/using_tilesets.html — real atlas və collision məlumatı. Raster ixracı native TileMapLayer kimi təqdim edilməməlidir.

Heç bir xarici oyun asseti köçürülmür. Bütün yeni render Moto/SDK vasitəsilə SpriteForge-un özündə yaranır.

## Qəbul nəticələri (01:09 Bakı, yekun təsdiq)

| № | Vəziyyət | Doğrulanan nəticə / məhdudiyyət |
|---:|---|---|
| 1 | Hazır | Vahid versiyalı source resepti, 32px grid və dünya/proyeksiya koordinatları. |
| 2 | Hazır, məhdud | Eyni xəritədə çay, göl, körpü, yol, relyef; su/yol quru aşağı səviyyədədir. |
| 3 | Hazır, məhdud | Qat prioriteti, qorunan körpü və sübut olunmuş rampa enişi; cənub üzlü relyef. |
| 4 | Hazır | Resept saxlama, açma, fingerprint, atomik Undo, UI draft Undo/Redo; dinamik browser yoxlanmayıb. |
| 5 | Hazır, vizual pilot | Üzvi ot/torpaq, sakit tonlar, deterministik dekorasiya. |
| 6 | Qismən | Üzvi relyef, qaya bantları və kölgə; bütün istiqamətli uçurum və yüksəklikli su inteqrasiyası yoxdur. |
| 7 | Hazır | Çay/göl, sahil və su dərinliyi; köhnə resept qorunur. |
| 8 | Hazır | Taxta körpü, dirək/kölgə və quru qalxış-enmə nöqtələri. |
| 9 | Qismən | Vahid xəritədə altı su kadrı, native Godot dövr; şəlalə ayrıca grid pilotudur. |
| 10 | Hazır, runtime yoxlanmayıb | Hündürlük fırçası, doldurma, atomik rədd; real HTTP/SDK keçdi. |
| 11 | Hazır, məhdud | Torpaq/çınqıl/daş/ot fırçası, üzvi/klassik variant, yalnız təhlükəsiz quru aşağı səth. |
| 12 | Hazır, runtime yoxlanmayıb | Yol/çay/göl nöqtələri və dəqiq JSON redaktəsi. |
| 13 | Hazır, məhdud | Körpü və cənub rampası, təhlükəsiz bağlantı; digər istiqamətlər bu MVP-də yoxdur. |
| 14 | Qismən | Zoom, grid, projection anchor və blocked-cell diaqnostikası; canlı browser təsdiqi yoxdur. |
| 15 | Hazır, məhdud | Su/relief/körpü route qrafı və piksel maskası; sərbəst fizika iddia edilmir. |
| 16 | Hazır | Godot 4.8 real: 806 graph addımı, 123 bloklu kənar, 308 körpü piksel addımı, 4 graph körpü bağlantısı, 1 rampa, 1 bloklanmış su/rail sınağı. Qarışıq map animasiyası altı frame, faktiki loop 722ms. |
| 17 | Bloklandı | Phaser paketi və real keyboard ssenarisi var, Chromium socket məhdudiyyəti və cloud browser localhost xətası səbəbindən canlı icra mümkün deyil. |
| 18 | Hazır, məhdud | Native Tiled 1.11.0 raster crop exact, əlavə şəffaf alt padding, 404 route obyekti round-trip: exact. Vahid səhnə raster+obyektlərdir; əvvəlki Blob47 native atelier ayrıca saxlanılır. |
| 19 | Qismən | SDK/CLI/REST/compact MCP byte parity, real HTTP, UI dinamik yoxlama çatışmır. |
| 20 | Hazır, məhdud | Kiçik və 24×24 map, material/dekor/motion/3 export proof, native vizual baxış, ehtiyat nüsxələr. 352/352 regresiya keçdi; brauzer/Phaser runtime bloklandı. |

Əlavə paralel personaj: uyğun skeletlərdə müxtəlif kadr sayı və müddətinə görə normalizə olunmuş zamanla pose transfer; Godot 4 kadr/timing/events. Müstəqil custom Orc: 4 istiqamət, 572 kadr, 2288 IK kontaktı, 156 nümunədə avadanlıq/ayaq kəsilməsi yoxdur. Görünüşə əsaslandırılmış yeni qüsur tapılmadığı üçün işlək render alqoritmi boş yerə dəyişdirilmədi.

Vizual qiymət: əvvəlkindən daha təbii ot, birləşən yol/körpü/rampa, oxunaqlı su və materiallar; hələ böyük kommersiya oyun paketinin vizual səviyyəsi deyil. Xüsusilə bütün istiqamətli relyef, daha mürəkkəb material keçidləri, canlı UI istifadəsi və sərbəst oyun fizikasında əlavə iş lazımdır. Native Tiled sübutu üçün `scripts/check-world-tiled-native.js`, bütün qarışıq qatlar üçün `scripts/check-terrain-pro-integration.js`, canlı Godot dövrü üçün `scripts/check-world-motion-godot.js <world.json>`.

### Son yoxlama

- Kod snapshot: `ea0d7c0`. Təmiz Git bundle clone, `SPRITEFORGE_TILESET_ROUTE_CHECK=1 node --test --test-concurrency=3 tests/*.test.js`: 352/352, 0 uğursuz, 0 buraxılmış.
- Qarışıq material/dekor xəritəsinin native Godot 4.8 animasiyalı sınağı və Tiled 1.11.0 raster/route round-trip sınağı ayrıca keçdi.
- Agentlər və müstəqil QA vizual olaraq nəticəni yoxladı. Eyni anda çox geniş ot sahəsi və dekorasiyanın azlığı, qısa cənub üzlü qayalıqlar hələ referans səviyyəsində deyil. Bu mərhələ bağlanır; yeni sınaq olmadan növbəti keyfiyyət iddiası verilmir.
