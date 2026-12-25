# Python struktur pilotu: lokallaşdırılmış kontur boşluğu

**Status:** mənbə kodunda opt-in tədqiqat; istehsalatda yeni UI/MCP aləti və ya öyrədilmiş model deyil. Python quraşdırılmasa əsas tətbiq işləməyə davam edir.

## Audit və seçim

Mövcud `native_contour.preview/apply` redaktə olunan vektor-reseptdən native raster qatını yaradır; `component_reshape.preview/apply` seçilmiş komponenti bir/tandem tikiş üzrə proporsional uzatmaq üçün işləyir; Reference Studio-dakı `reference_vision.review` kontur maskasının material sərhədlərini aşmamaqla seçimini dəqiqləşdirir. Bunları təkrar yazmadıq və işləyən alətlərə dəyişiklik etmədik. Yeni pilot artıq çəkilmiş adi raster qatında, reviewer tərəfindən əl ilə işarələnmiş, **çölə açılan birpiksellik** kontur boşluğuna məhdud dəstəkdir. Bu, zədələnmiş kənarın təmiri üçün köməkçi ola bilər; bütün ağacların konturunu standartlaşdırmaq üçün nəzərdə tutulmayıb.

## Müqavilə

- Python (standart kitabxana) şəffaf fonun canvas kənarı ilə 4-istiqamətli əlaqəsini yoxlayır; qapalı deşikləri doldurmur.
- Mütləq reviewer maskası; yalnız 3 eyni, tam qeyri-şəffaf kardinal dəstək pikseli, eyni seçilmiş qat, 1 şəffaf qonşu və təsdiqlənmiş mövcud palitra olduqda təklif.
- Maksimum 4 müstəqil nöqtə; bir-birinə yaxın və öz-özünü gücləndirən təkliflər, kənar, qorunan sahələr, başqa qatların pikselləri, anchor/pivot və collision sahələri istisna olunur. Qorunan regionların bounding box-ları konservativ olaraq bloklanır; bu, mümkünsüz deyil, ehtiyatlı abstention deməkdir.
- Hash-bağlı, sərt `fill-exterior-notch` təklifi JS tərəfində müstəqil yoxlanır; sərbəst mətn/kod icra edilmir. `workflow.preview` → mövcud `asset.duplicate` və `draw.stroke` → versiya və reviewToken ilə `workflow.batch`. Orijinaldan redaktə olunan yeni nüsxə, bir Undo, mənbə və digər qatlar dəyişmir. Mövcud aktiv seçimi, animasiyalı, maskalı, qoşulmuş və ya qarışıq raster qatlarını qəbul etmir.

## Real native nümunələr və nəticə

| Nümunə | Giriş | Nəticə |
|---|---|---|
| Meadow old oak | `sample/native-quality/tree/old-oak.sfasset.zip`, 64×80, reviewer konkret 2 boşluğu işarələdi | (39,8) və (17,46) rəngi mövcud `#28483d` ilə dolduruldu; 2 dəyişən alfa pikseli; yeni rəng və başqa sahə dəyişikliyi yoxdur. |
| Meadow split granite | `sample/native-quality/rock/candidate.sfasset.zip`, 40×32, geniş diaqnostik maska | uyğun dəlil yoxdur; heç bir struktur redaktəsi edilmədi. |

1× və 6× faktiki nəticəyə baxıldı: iki lokal kənar dəyişməsi ümumi siluetin vizual xarakterini dəyişdirmir. Buna görə art balı və mükafat verilmədi; bu, nəzərəçarpan bədii irəliləyiş, avtomatik tanıma, təlim və ya premium nəticə kimi təqdim edilmir. Sonrakı iş ayrı-ayrı material qatları və daha böyük, müstəqil yoxlanan forma redaktə kontraktıdır.

Yoxlama: yeni 3/3 test; mövcud native contour + component reshape daxil edilən 16/16 test keçdi. Python opt-in verilməyən və ya binary olmayan simulyasiya: yeni üç test gözlənilən qaydada skip, 0 xəta. Stale preview rədd edildi, source/qat/anchor/pivot/collision və palitra saxlanıldı, editable ZIP yenidən açıldıqda native piksel eyniliyi, bir Undo ilə nüsxənin ləğvi yoxlandı. Yeni UI/CLI/MCP səthi və mühərrik playback testi aparılmayıb; yalnız mövcud SDK shared-core entrypoint istifadə edilib.

## Təkrarlamaq

```sh
SPRITEFORGE_TEST_PYTHON=python3 node --test tests/python-structural-edit.test.js
SPRITEFORGE_TEST_PYTHON=python3 node scripts/python-structural-quality/structural-pilot.js output/python-structural-contour
```

Saxlanılan sübutlar (`sample/python-structural-quality/contour/`):

| Fayl | SHA-256 |
|---|---|
| `structural-report.json` | `730471dd206b0fc1e88a7951927f90ca3e9c15a255fde11b74df6927249c483b` |
| `tree-before-after-1x.png` | `d7106f11b63b5f07472b8cfaad6226c8b4acc3e38a5ada88f3ddc5153ee98500` |
| `tree-before-after-6x.png` | `9104745448b452c6900d3d1de263a86133feccdfc285a39414177fc706d9815a` |
| `tree-edited.sfasset.zip` | `fbef5b9ad8746a3cc76a21b5e1d419a7cbb666a2afc374476be86d588d05df9a` |

PNG nəticəsi deterministikdir. ZIP-də yaranma vaxtı və identifikatorlar dəyişə bildiyindən onun hər icrada byte-identical olması iddia edilmir. Mənbə-only skriptlər və nümunə qovluğu runtime paket whitelist-inə daxil deyil.
