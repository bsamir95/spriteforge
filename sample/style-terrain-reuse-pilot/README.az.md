# Willow Market — mövcud quiet tile ailəsinin yenidən istifadə sınağı

Bu, yeni generator deyil, yalnız mövcud native Pilot10 materialının uyğunluq yoxlamasıdır. `sample/asset-production-pro/pilot10-quiet-materials/` qovluğundakı 3 meadow + 3 track arxivi asli 1×32px ölçü və 3–6 editable qatla restore olunub. Asset PNG və arxiv hash-ləri `proof.json`-dadır. Yeni rəsm, recolor, external image yoxdur. Mənbə Willow Market portable arxivi və orijinal gameplay scene dəyişmir.

`comparison-native.png` eyni 384×320 xəritənin 1× nəticələridir: solda orijinal rev7, ortada mövcud authored tile ailəsi (`neighbor`), sağda mövcud `quiet` çəkili paylanma ([1,3,3] hər material). Hər iki namizəd mövcud `baseTiles` SDK çağırışı ilə, Pilot9/Pilot10-da istifadə edilən eyni organic boundary qaydası və 2+2 manual alternativlə hazırlanıb. 256 mask→47; hər iki authored validation Passed, 420 seam cütü yoxlanıb, seam 0. Təkrar SDK preview eynidir. Binary grid və lookup eynidir; authored variant slotları fərqli olduğundan tile ID-lərin hamısının eyniliyi iddia edilmir.

## Faktiki ölçmə (native pure material hüceyrələri)

| Metrik | rev7 | neighbor | quiet |
|---|---:|---:|---:|
| Xəritədə layihə palitrası üzvlüyü | 70.72% | 0% | 0% |
| Çəmən yüksək kontrast piksel (>25 RGB məsafə) | 3.44% | 0.42% | 0.33% |
| Torpaq yüksək kontrast piksel | 6.86% | 2.48% | 1.87% |
| 32px çəmən eyni raster təkrarı | 36.36% | 16.36% | 16.36% |
| 64px çəmən eyni raster təkrarı | 21.88% | 28.13% | 53.13% |

Metriklər eyni xəritənin daxili 41 tam çəmən və 7 tam torpaq hüceyrəsinə aiddir; transition hüceyrələri ölçməyə daxil edilməyib. 64px təkrar 32 çəmən cütü ilə ölçülüb; torpaq nümunəsi çox kiçikdir. Rəng kontrastı aşağı ola bilər, amma rəng üslubu uyğunsuz və uzanan təkrar ritmi problemli ola bilər. Bu bədii bal deyil.

**Qərar: birbaşa transplant qəbul edilmir.** İki quiet namizəd açıq yaşıl və açıq loam tonları ilə Willow Market-in daha tünd, muted səhnəsinin palitrasından kənardadır. Xırda daş motivi transition-larda təkrar olunur; çəkili rejim uzun təkrar ritmini artırır. Orijinal rev7 saxlanır. Heç bir xəritə save-i, gameplay field dəyişikliyi və runtime sınağı edilməyib. Authored rev4 generic Foreground/Background vizual roludur (daxili recipe stone/grass); yeni soil semantikası və collision dəstəyi iddia edilmir.

## Bounded növbəti iş

Mövcud generatoru yenidən yazmaq əvəzinə, bu altı qatlı arxivdən nüsxələrdə mövcud `palette.map_layers` ilə məntiqli, explicit material ramp uyğunlaşdırması sınaqdan keçirilə bilər. Rəng xəritəsi təsdiqlənmədən force-colors tətbiq edilməməlidir; tünd Willow torpaq/çəmən bazası və sakit vurğu, original layer/anchor/border qorunsun. Eyni material ailəsinin alternativləri recolor nəticəsində eyniləşərsə və ya əsas vurğu çox kontrastlı olarsa dayandırmaq lazımdır; yeni alət yox, mövcud `draw.pixel_runs` ilə məqsədli bir kiçik native düzəliş daha faydalı ola bilər. Əvvəlki scene field crop ilə əlaqəli gameplay-ın bu yeni rənglərə avtomatik keçməsi iddia edilə bilməz; real map əsaslı art-only preview əvvəl, ayrıca field QA sonra.

Təkrar: `node scripts/style-terrain-reuse-pilot/preview.js`.
