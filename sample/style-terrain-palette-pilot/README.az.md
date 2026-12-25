# Willow Market — material palitrasının məhdud, resept daxilində sınağı

**Qərar: texniki PASS, vizual buraxılış üçün ABSTAIN.** Yeni istehsal aləti və ya yeni asset deyil. Mövcud rev9 renderer-reseptinin rəng seçimi üzrə tədqiqatıdır. Runtime, layihə üslubu, mövcud rev7 xəritə və səhnə dəyişdirilməyib.

## Metod

`node scripts/style-terrain-palette-pilot/pilot.js`

Mənbə: `sample/scene-editable-closure-pro/evidence/field-selected.spriteforge`. Faktiki SpriteForge SDK, yaddaşda import edilmiş dəyişməyən workspace, `tileset.preview` və `tileset.export`. 12×10 xəritə, hər xana 32×32 native piksel. Rənglər render nəticələrini görməzdən əvvəl sabit seçilib; seed 73 əsas müşahidə, 509 ayrıca təkrar yoxlama. Eyni xəritə topologiyası və lookup, ayrı seed-lərdə müstəqil tekstura variasiyası. Bu, başqa material və ya başqa xəritə üslubu üzrə ümumiləşdirmə iddiası deyil.

Hər iki `*-comparison-1x.png` soldan sağa:
1. Rev7 — mövcud muted fallback soil.
2. Rev9 — aktiv layihə üslubu, kilid açıq; 64 rəng limiti pozulur.
3. Rev9 — canonical 28 rəng daxilində recipe lock; rənglər yastı və qızılı-narıncı görünür.
4. Rev9 — canonical 28 + 12 əvvəlcədən müəyyən edilmiş aşağı chroma rəng; fərqli material ramp-ı yalnız bu recipe daxilində sınaqdan keçirilir.

Aktiv layihənin soil ramp-ı `#694936, #896047, #B47B52, #D9A36A`dır. Eksperiment alternativ olaraq `#63503f, #81694e, #947956, #a88a61` əvvəlki fallback ramp-ını açıq şəkildə seçir. Bu seçim canonical material ramp-a tam uyğunluq deyil.

12 əlavə rəng:
- 4 əvvəlki muted soil tone: yuxarıdakı dörd rəng.
- 2 soil field: `#7b644b`, `#886f51`; 2 grass field: `#3a5f46`, `#486f4a`. Mövcud rev9 80% və 38% ramp-interpolasiya formulu.
- 4 material sərhəd tonu: `#74684d`, `#6a684c`, `#56664a`, `#466549`; torpaq/ot əsas tonlarının 20%, 35%, 64%, 88% sabit qarışığı.

OKLab chroma 0.03677–0.07291. Bunlar mənbə palitrasına əlavə təkliflərdir, layihə üslubuna tətbiq edilməyib. Rəng limiti dəyişməz; heç bir təsadüfi rəng, dithering və müstəqil səs-küy əlavə edilməyib.

## Texniki sübut

| Metrik | Seed 73 | Seed 509 |
|---|---:|---:|
| Rev7 faktiki atlas rəngləri | 49 | 42 |
| Rev9 açıq kilid atlas rəngləri (FAIL) | 93 | 88 |
| Rev9 sərt canonical kilid atlas rəngləri | 8 | 8 |
| Eksperiment atlas rəngləri (PASS) | 15 | 16 |
| Sərt lock xəritədə ≥1% istifadə olunan rənglər | 4 | 4 |
| Eksperiment xəritədə ≥1% istifadə olunan rənglər | 8 | 7 |
| Eksperiment canonical 28 rəngə uyğunluq (xəritə) | 59.26% | 60.37% |
| Eksperiment expanded 40 rəngə uyğunluq (xəritə / atlas) | 100% / 100% | 100% / 100% |
| Sərt lock ↔ rev7 orta piksel məsafəsi (OKLab ×100) | 1.59664 | 1.59592 |
| Eksperiment ↔ rev7 orta piksel məsafəsi (OKLab ×100) | 1.31073 | 1.19672 |

Hər iki seed: 256→47 mask, 338 əsas və 412 variant cütlük, 0 seam; 5 ot / 5 torpaq variasiyası və 4 keçid ailəsinin hərəsində 3 fərqli variant. Boş atlas tile yoxdur. SDK export daxilində atlas/preview PNG və map/tileset JSON faktiki preview ilə byte/payload exact; repeat ZIP byte-exact. Workspace revision/result, profil, stored map və scene preview digest dəyişməz. JSON sübutda exact hash-lər var. ZIP-lər Tiled/Godot metadata obyektlərini ehtiva edir; bu pilot mühərriklərin özünü açmır və real runtime test iddiası etmir.

## Vizual baxış / məhdudiyyət

Hər iki native müqayisədə sağdakı namizəd torpağın sakit, muted rənginə geri yaxınlaşıb və rev9 sərt kilidin narıncı yastılaşmasını aradan qaldırıb. Lakin otun periodik klasterləri və torpağın iri patch ritmi qalır; köhnə rev7 daha sakit, material/miqyas baxımından daha inandırıcıdır. Eyni səhnə grid-i kvadrat kənar topologiyası problemini yenidən həll etmir. Rəng məsafəsi yaxşı bədii bal deyil, çünki həm rəng, həm də yerləşmiş tekstura piksel fərqləri hesablanır. 

Ona görə texniki uyğun alternativ kimi dondurulur, istehsal resepti olaraq avtomatik qəbul edilmir. Bədii bal təyin edilməyib, reward 0, source map prioritetdir. 
