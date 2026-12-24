# Reference-to-Asset Pro — görünən səthin çıxarılması və üzvi material

**24 dekabr 2026 · baza `7f081f5` · `work/reference-visible-surface-pro`**

## 1. Real problem, məhdud həll

Əvvəlki üçsəthli mühərrik üç ayrı düz mənbə tələb edirdi. Hazır oblique PNG-də görünən müstəvini çıxarmaq olmurdu. `reference_rectify.preview/apply` açıq işarələnmiş üç integer piksel kənarı (sol yuxarı, sağ yuxarı, sol aşağı) + explicit çıxış genişlik/hündürlüyü qəbul edir. Dördüncü künc affine hesablanır. Half-open native mənbə aperture, 1.5px daxilində uyğun ən yaxın mərkəz; bərabər məsafə sıra/sütun ardıcıllığında deterministik həll olunur. Çıxış düzbucaqlı və şəbəkə 1:1-dir, interpolasiya/new RGB yoxdur. Dəyişdirilməmiş mənbə, ayrı redaktə olunan bir qat, bir Undo; pivot/anchor/collision və perspektiv metadata-sı əl ilə baxış tələb edir.

Görünməyən üz, qıvrımlı səth və perspektiv avtomatik tanınmır. Şəffaf/yarımşəffaf, örtülü, qorunan, kilid palitrasından kənar, degenerasiya və bütöv rəng itkisi rədd olunur. İtki maskası, təkrar/dropped/rare texellər, rəng itkisi göstərilir. Optional vision xidmətindən istifadə edilməyib.

## 2. Dəqiq native sınaqlar

| Sınaq | Seçilmiş native | Saxlanmış fərqli | İtki / təkrar | Rəng |
|---|---:|---:|---:|---:|
| Əvvəlki CC0 box sağ üz, 6×14 | 84 | 84 | 0 / 0 | 5/5 |
| Eyni CC0 box üst üz, 14×6 | 84 | 84 | 0 / 0 | 4/4 |
| Yeni CC0 altar frontal panel, 10×9 | 90 | 90 | 0 / 0 | 3/3 |
| Əvvəlki yerli daş ön üz, müstəqil oracle | 240 | 240 | 0 / 0 | 4/4 |
| Yerli lövhə, genişləndirmə (432 çıxış) | 396 | 394 | 2 / 38 | 8/8 |

Box sağ üzündə 78 bərabər məsafəli seçim və seçilmiş aperture-də 6 edge mərkəzi var: deterministikdir, semantik kənar aşkarlanması deyil. Browser digər ölçülərdə real itkiləri göstərdi (7×12: 10 itki, 10 təkrar; 7×14: 2 itki, 16 təkrar); 5×14 bütün rəngi itirdiyi üçün rədd edildi. Saxlanan 6×14 nəticə exact PNG, bir Undo, mənbə unchanged. EN1440/AZ390 klik koordinatları, razılıq invalidation və read-only preview test edildi. Native və 4× sübutlar `sample/reference-visible-surface/`.

## 3. Üzvi materialın dəqiq seçilməsi

Yeni CC0 mangrove2 (32×32): baxışla müəyyən edilmiş 149 dəqiq yaşıl RGB 384 native pikselə uyğun gəlir. Öncə 48 rənglik core və 16 rənglik UI limiti ilə 4 API maska/save/activate keçidi lazım idi. `material_masks.preview/save` 256-dək dəqiq rəng qəbul edir; bir əməliyyatda əvvəlki 4-pass maska ilə **byte-identical** 384/384, 0 xarici piksel, digər rənglər/qara sərhəd və mənbə qorunur. 257 rəng rədd edilir, 1 qorunan piksel sınağında 383 qalır. UI EN/AZ multiline HEX paste, browser 149→384 exact, 0 üfüqi overflow; stamp/relyef limitləri 16 olaraq qalır, böyük maska avtomatik onların inputuna keçmir. Köhnə brush/Undo browser regresiyası keçdi. Ayrı 1/1 transport mask-capacity sınağında 149 RGB və 384 maska texeli SDK/CLI/REST/compact lean MCP üzrə eyni PNG, fingerprint, metrik; JSON-da təkrar base64 yoxdur. Xarici PNG-nin alpha=0 altında gizli RGB-si əvvəlki import qaydasına uyğun sıfırlanır, bütün görünən RGBA və alpha exact, importdan sonrakı mənbə snapshot dəyişmir. Bu üzvi formanı avtomatik bərpa etmək deyil; istifadəçi materialın rənglərini seçir.

Üçüncü yeni CC0 sarcophagus-sealed (32×32) relyefli və qeyri-düzdür. Bütün formanın rectangular surface seçimi qəti rədd edildi; əl ilə baxılmış 7 ochre RGB ilə 292/292 exact mask, 0 yanlış/missing, qara kontur və boz ornament saxlanıldı. Hər üç yeni istinadda actual SDK import, əvvəl/sonra, exact native və dəyişməz mənbə yoxlanılıb. Əvvəlki box əlavə kontrol, yeni holdout deyil. Lisenziya və raw/canonical SHA/pinned blob `sample/reference-visible-surface/sources.json` və README-dədir. Xarici əsərlər QA üçündür, məhsul showcase deyil.

## 4. Bədii baxış — qəbul edilməyən variantlar

Mangrove real Willow layihəsində ayrılıb (695 görünən piksel; 476 təyin, 219 residual). Tünd 4/5-ton variant 89 gövdə pikselini dəyişir, 927 başqa koordinatı eyni saxlayır; 11 collapsed və 2 reversed kənar. Açıq namizəd 24/6 idi. Native baxışda gövdə bənövşəyi/boz görünür. İsti alternativ 92 gövdə/384 yarpaq, 543 kontur+şəffaflıq qorundu, amma gövdə yastılaşdı (93 collapsed, bütün iki materialda 333), ona görə rədd edildi. Willow nümunəsi ilə eyni native miqyas müqayisəsi göstərir ki, sadəcə palitra remap ümumi forma/detail/işıq uyğunsuzluğunu həll etmir. `sample/reference-visible-surface/style/` sınaqları təkrar edilə bilir. Buna premium və ya tam avtomatik üslub uyğunluğu balı verilmir.

Eyni mövcud stil alətini yeni sarkofaqda fərqli materialla yoxladıq: açıq seçilmiş 292 ochre piksel, 7 mövcud Willow rəngi, 732 digər koordinat exact, alpha/siluet dəyişməyib. Dördtonlu xəritə 428 daxili güclü kənardan 86-sını birləşdirdi; yeddi tonlu detailPalette 428/428 saxladı, 0 daxili reversal; bütün kompozitdə material sərhədlərində 3 reversal qalır. Native görünüş daha isti qum/qızılı ton verir, metalın ilkin parıltısı bir qədər azalır. Bu, seçilmiş material üzrə uğurlu məhdud nümunədir, bütöv obyektin premium uyğunluğu yox.

## 5. Yoxlama sərhədi

`node --test tests/reference*.test.js tests/material*.test.js tests/native-contour*.test.js` — **236/236**, sıfır fail/skip; tam repository paketi deyil. Müstəqil rectifier test 2/2, native oracle, SDK/CLI/REST/compact lean MCP equality, Undo/Redo/reopen, invalid atomic. Actual browser rectifier və material maskası iki viewport; köhnə material brush browser regressiyası. Bu fazada xam çıxarılan teksturanı süni şəkildə oynana bilən prop kimi Godot/Phaser-ə yerləşdirmirik; əvvəlki real mühərrik sübutu dəyişdirilməyib, bu faza üçün yeni engine sübutu iddia edilmir.

**Növbəti açıq iş:** forma/material haqqında konkret istifadəçi işarələrindən kənara çıxmadan daha etibarlı fiziki kontur və işıq məlumatı; real qeyri-müstəvi formalar üçün manual contour və mask alətləri mövcuddur, lakin avtomatik semantik rekonstruksiya həll olunmayıb. Yeni kağız üzərində ballar və lazımsız generatorlar əlavə olunmur.
