# G — ölçü kiçiltmə və seçilmiş detalın saxlanması (mənbə səviyyəli araşdırma)

**Qərar: hazırkı mərhələdə məhsula yeni alət əlavə olunmur.** Reference Studio-nun mövcud `reference.prepare_preview/asset` axını, nearest, exact/approximate grid bərpası və palitra uyğunlaşdırması dəyişməyib. Bu sınaq yalnız ölçüsü açıq seçilmiş rəngli rasteri müqayisə edir; orijinal piksel şəbəkəsini tapmaq, materialı tanımaq, silueti yenidən çəkmək və ya itmiş nazik xətti yaratmaq iddiası yoxdur.

## Metod

- Bütün variantlar eyni kəsim, 128 alpha həddi, 2 piksel haşiyə və eyni seçilmiş palitra ilə işləyir. Şəffaflıq mövcud nearest nəticəsindən **tam eyni** götürülür; buna görə kəsilmiş sap və ya nazik xarici forma bu eksperimentlə bərpa oluna bilməz.
- Sahə səsverməsinin sahə çəkiləri tam tamədəd kəsişmə ilə hesablanır. Palitraya uyğun ən böyük rəng payı görünən sahənin ən azı 55%-ni təşkil etmirsə, mərkəzi seçim saxlanır.
- Detal variantında əvvəlcədən açıq seçilmiş ən çox 4 palitra rəngi işlənir: mərkəzdəki seçilmiş rəng saxlanır; başqa seçilmiş rəng tam hüceyrənin ən azı 15%-nə və qalib rəngə qarşı RGB məsafəsi ən azı 80-ə malikdirsə, yalnız rəqib seçilmiş rəng olmadıqda irəli çəkilir. Eyni rəngin bütün formadakı mənasını tanımır; rəqib və ya şəffaf sahədəki nəticəsiz dəlillər ayrıca bildirilir.
- Sahə uyğunsuzluğu (yalnız nearest maskası içindəki görünən mənbə sahə çəkiləri), eynirəng 8-qonşusu olmayan piksel sayı və seçilmiş rənglərin nəticədəki sayı **estetik bal deyil**. Məsələn, qəsdən bir piksel işarə bu sayda arta bilər.
- Əvvəlki F apiary yalnız kalibrləmədir. Parametrlər dondurulduqdan sonra iki orijinal GPT referansı (root tərəfindən ayrıca yaradılmış çarx və şüşəli istixana) və müstəqil müəllifin native ölçülü field gauge fixture-i yoxlanıldı. Gauge-ın orijinal rəng palitrası və iki nadir rəng əvvəlcədən müəyyən edildi. Əlavə orijinal vektor saat mənfi nəzarətdir. Üçüncü tərəf oyununun şəkli/kodu istifadə edilmədi.

## Faktiki nəticələr (nearest → sahə səsvermə → seçilmiş detal)

| Referans / canvas | Rəngi dəyişən piksel (səs/detal) | Qərarsız səs hüceyrəsi | Tək piksel sayı | Sahə uyğunsuzluğu (%) |
|---|---:|---:|---:|---:|
| Spinning wheel 56×56 | 48/49 (1158 görünən) | 726 | 315 → 303 → 301 | 55.94 → 54.03 → 54.03 |
| Greenhouse 80×72 | 112/121 (3086) | 2106 | 870 → 826 → 827 | 59.50 → 57.84 → 57.88 |
| Survey gauge 32×32 | 6/9 (601) | 41 | 0 → 2 → 3 | 16.62 → 16.32 → 16.63 |
| Apiary 48×48 (kalibr) | 30/43 (798) | 474 | 161 → 156 → 155 | 52.74 → 51.48 → 51.53 |
| Clock 48×64 (mənfi) | 17/104 (2040) | 179 | 84 → 74 → 64 | 18.31 → 17.90 → 18.72 |

Wheel-in nazik sapı qırıq/pilləli qaldı. İstixananın şüşəsində səs-küy azca azaldı, amma şüşə altında örtülən bitkinin gizli pikselləri məlum deyil. Gauge-da qızılı işarə 0→2, çəhrayı aksent 0→1 piksel görünür; pointer qalınlaşır, bir uyğun dəlil hüceyrəsi yenə təmsil edilməyib. Saat mənfi nəzarətində 88 rəng irəli çəkməsi əqrəbləri və kənar haşiyəni həddən çox qalınlaşdırdı: aşağı tək-piksel sayı avtomatik keyfiyyət deyil.

Müstəqil native 1× / 4× vizual baxış: wheel 7.5/10, greenhouse 7.8/10 yalnız kiçildilmiş referansın oxunaqlılığı üzrə; sahə səsverməsi xırda sakitlik verir, pinlərin təsiri həlledici deyil. Saat mənfi nəzarəti detalların geniş rəng üzrə gücləndirilməsinin etibarlı olmadığını göstərir. Premium/reward yoxdur. Buradakı yeni şəkillər hazır oyun asseti deyil.

## Təkrar yoxlama

`benchmark.json` — bütün ölçülər, SHA256, dəqiq rəng və sahə metrikləri. Hər müqayisənin solda mövcud nearest, ortada sahə səsi, sağda seçilmiş detal variantı var; `*-1x.png`, `*-4x.png` eyni native piksel matrisidir.

Mövcud **real** `reference.prepare_preview` API ilə hər 5 nearest variantının bütün RGBA-sı bit-bit müqayisə olundu; preview layihəni dəyişmədi. Python (Pillow) müstəqil yoxlaması 5/5 mənbə SHA256, 15/15 nəticə alpha+palitra, dəyişən piksel sayı, izolyasiya və 4× nearest lövhə yoxlamasını keçdi. JS 6/6 nəzarət testi (təkrarlanan exact grid, rogue rəng, məqsədli detal və şəffaf çuxur, rəqib pin, qeyri-tam nisbət, səhv giriş) keçdi.

Repo kökündən aşağıdakı əmrlər inteqrasiya olunmuş mənbələr mövcud olduqda eyni müqayisəni yenidən yaradır. Pillow yalnız müstəqil yoxlama üçündür.

```bash
node --test scripts/pro-reference-intelligence-g/resample/controls.mjs
node scripts/pro-reference-intelligence-g/resample/clock-control.mjs sample/pro-reference-intelligence-g/resample/clock-source.png
node scripts/pro-reference-intelligence-g/resample/benchmark.mjs scripts/pro-reference-intelligence-g/resample/manifest.json sample/pro-reference-intelligence-g/resample
python scripts/pro-reference-intelligence-g/resample/verify.py scripts/pro-reference-intelligence-g/resample/manifest.json sample/pro-reference-intelligence-g/resample
```

Növbəti real istiqamət: yalnız müəllifin görünən detal bölgəsinə verdiyi konkret təsdiq və mövcud editable mask/pencil alətləri ilə işləmək. Bu geniş rəng pin metodu UI, MCP, CLI və SDK-ya bağlanmayıb. Yeni model, gizli forma, unzoom bərpası və ya avtomatik qəbul yoxdur.
