# Rustwater toyuğu — blank native pilot

24×24 şəffaf kanvas, 32px logical tile, 1:1 piksel, vahid locked palitra. Dörd istiqamət fərqli native görünüşdür. Şəkil importu/generator/human skeleton istifadə edilməyib: orijinal pixel run təlimatları faktiki `draw.stroke` ilə dörd redaktə olunan qata çəkilib. `workflow.batch`, `timeline.frame`, `timeline.keyframe`, `timeline.cel` vasitəsilə hər istiqamətdə 2 idle + 4 walk + 3 peck kadrı qurulub. 4 istiqamət / 36 orijinal kadr / 12 clip. Mövcud generic `character.create_direction_set` rig template olmadan ayrıca clone-ları bağladı; 36/36 exact linked kadr. Mənbə görünüşlər dəyişmədi.

İki bədii iterasiya: birincinin qanad və gövdə detalları qarışıq idi; ikincidə daha sakit iri feather klasterləri, yumru bədən, qısa ayaq, beak/comb və rear tail ayrılığı seçildi. İkinci iterasiyanın QA mərhələsində idle bob-da ayrılan ayaq pikselləri və sol peck-də qalan bir highlight texniki düzəldildi. Nəticə oxunaqlı kiçik kənd heyvanıdır, **premium və anatomik mükəmməllik iddiası deyil**. Xüsusən ön/arxa görünüş daha da rəssamlaşdırıla bilər, hərəkət lokal stilizə edilmiş sprite loop-udur, oyun AI və fiziki hərəkət deyil.

- Native `neutral-1x.png` və `all-frames-1x.png`: sıralar **down, up, left, right**; sütunlar idle 0–1, walk 2–5, peck 6–8. Magnified board-lar nearest-neighbor.
- 36/36 native binary alpha və locked palitra; kölgədən ayrı 36/36 görünən bədən 8-connected; 16/16 walk kadrında ən azı bir authored toe y21-ə təmas edir. Bu biomekanik QA deyil.
- `chicken.spriteforge` full layered original + linked assets: restore 72/72 exact frame instances. `editable_asset.export` animasiyalı standalone arxivi rədd edir; düzgün portfolio format **project** export-dur.
- `direction-set.zip`: 36/36 PNG/JSON raster parity; Godot və Phaser `atlas.png`: 36/36 native RGBA parity hər birində.
- Actual headless Godot və Phaser exporter playback: 12/12 clip, 36/36 frame visited, idle/walk loop döndü, peck non-loop bitdi. Oyun səhnəsində canlı controller yoxdur.
- APNG: 36/36 görünən rəng/alfa və frame duration exact. GIF lossy: alpha exact, 4–7 məntiqi piksel rəngi hər frame kvantlaşdırılıb, 145ms walk 150ms-ə yuvarlaqlaşdırılıb. APNG dəqiq vizual sübut kimi üstün tutulur.

Reproduksiya: `node scripts/blank-asset-benchmark/chicken-pilot.js sample/blank-asset-benchmark/chicken`; optional `python3 scripts/blank-asset-benchmark/chicken-qa.py sample/blank-asset-benchmark/chicken` (Pillow+NumPy); `node scripts/blank-asset-benchmark/chicken-godot-check.js`; `SPRITEFORGE_BROWSER_PATH=/path/to/chromium node scripts/blank-asset-benchmark/chicken-phaser-check.js`.

`summary.json` maşın-oxunaqlı ölçü, çağırışlar, məhdudiyyətlər, fayl SHA-ları; `proof.json` native SDK builder hesabatıdır. Builder özü engine playback etmir; ayrıca runtime report-lar bunu təsdiqləyir.
