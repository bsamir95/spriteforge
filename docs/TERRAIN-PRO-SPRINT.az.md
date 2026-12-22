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
