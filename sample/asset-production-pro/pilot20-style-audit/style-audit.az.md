# Pilot20 — Vahid vizual üslubun diaqnostikası

**Mənbə:** Pilot19-un saxlanmış 640×448 layihəsi, 32 yerləşdirilmiş prop, 18 unikal prop, 1 personaj, torpaq və ayrıca yol qatı. Orijinal fayl dəyişdirilməyib. Bütün ölçülər real native RGBA renderlərindən çıxarılıb.

## Nə fərqlidir?

Bütün yoxlanılmış assetlər eyni metadata daşıyır: 1px miqyas, 32px tile/worldScale, üçrüb perspektiv. Ağacların hündürlüyü personajın 2.63–2.74, böyük evin 3.81, əl arabasının 1.89 qatıdır. Bu, ölçü metadatası problemi deyil; ölçü və perspektiv yenə oyun səhnəsində vizual qiymətləndirilməlidir.

Əsas fərq kontur və detal kontrastıdır. CIELAB L* 0–100; sərhəd 4-qonşudan ən azı birinin qeyri-opaque olduğu opaque piksel; ΔE76 ≥15 iki opaque qonşu arasındakı güclü rəng keçididir. Bu göstəricilər estetik bal deyil.

| Kateqoriya | Opaque sərhəd median L* | Daxili median L* | Güclü qonşu keçidləri |
|---|---:|---:|---:|
| İki ev | 44.2–48.1 | 49.5 | 11.2–12.8% |
| Dörd ağac | 18.4 | 39.2 | 28.0–32.9% |
| Qaya | 18.4 | 44.5 | 20.4% |
| Ardıc | 18.4 | 39.2 | 38.0% |
| Araba | 23.7 | 36.3 | 27.5% |
| Səbət/yeşik | 18.4 | 55.8 | 44.6% |
| Hasar | 24.8 | 44.2 | 28.3% |
| Personaj | 12.2 | 38.4 | 47.1% |
| Torpaq/yol | 52.0/59.3 | 52.0/59.3 | 0.09/0.05% |

Ağacların tünd bənövşəyi-qəhvəyi `#342a32` konturu xarici opaque sərhədlərin 81–89%-ni tutur. Evlərdə sərhəd xeyli açıqdır; onların sərhəd statistikasında opaque yerə düşən kölgə də iştirak edir. Xüsusən yeşik evin fasadından və sakit torpaqdan daha çox yüksək kontrastlı detallara malikdir.

**Palitra:** layihənin default 40 rəngli palitrası kilidsiz, material rampaları boşdur. Faktiki səhnə 119 RGB rəngindən heç biri həmin default palitraya eyni RGB ilə daxil deyil (müstəqil QA). Buna görə mövcud prop kit exact-palette xəbərdarlığı estetik uyğunsuzluğun sübutu deyil. Material ailələrini, işıqlanma məntiqini və kontrast ritmini kalibrasiya etmək lazımdır.

## Tövsiyə edilən qaydalar

- Bir material ailəsi daxilində uyğun rəng rampaları: meşə yarpağı üçün sage/yaşıl, ağac üçün isti qəhvəyi, mineral üçün sakit isti boz, metal üçün tünd neytral. Eyni RGB hər materiala tətbiq edilməsin.
- Ətraf mühit konturları bir piksel qalınlığında, rəng ailəsinə uyğun yumşaq olsun. Ən tünd rəng seçilmiş dərin yarığa, təmas kölgəsinə və oxunaqlılıq tələb olunan kənara saxlanılsın. Personaj və kiçik gameplay obyektləri daha güclü kontrasta malik ola bilər.
- Evlərin aşağı kontrastlı fasadına uyğun prop detallarında iri pikselli qruplar və təbii boşluqlar istifadə edilsin. Hasar/yeşikdə hər pikseli ayrı-ayrı kontrastla vurğulamaqdan qaçmaq.
- Eyni istiqamətli üst-soldan işıq, aşağı-sağ kölgə, təmas sahəsi, 1px native render. Üçrüb kamera, obyektin ayaq nöqtəsi və gameplay miqyasını gözlə yoxlamaq; metadata təkbaşına vizual uyğunluğu sübut etmir.
- Təsdiqlənmiş native tikilinin pikselini sadə remap ilə dəyişmək onun placement provenance hash-ini köhnəldir. Tikili rəngi dəyişəcəksə, constructor recipe/material palitrası ilə yenidən render edilməli və yerləşdirmə yoxlanmalıdır.

## Reversiv A/B (diaqnostik namizəd, qəbul edilmiş final deyil)

Mövcud `palette.map_layers` aləti ilə ilkin namizəd ayrıca yaddaş layihəsində sınaqdan keçirildi. 13 əməliyyat, 6546 dəyişən səhnə pikseli. Orijinal layihə faylı, yerləşdirmə metadata-sı, hər dəyişdirilmiş sprite-ın alpha pikselləri, evlər/torpaq/personaj dəyişməyib. `candidate-ab.png` solda ilkin və sağda namizəddir.

- Ağac/ardıc canopy: `#342a32 → #3d443b`; `#28483d → #355642`; trunk/stem: `#342a32 → #49372f`.
- Qaya: seçilmiş daş qatlarında `#342a32 → #48413e`.
- Araba: kölgə və dam qatlarına toxunmadan `#3d3737 → #493e37`, `#302e32 → #393737`.
- Yeşik: seçilmiş yeşik/linen qatlarında `#342a32 → #493e37`.

Nəticə: ağaclar evlərin sakit konturuna yaxınlaşır, amma bütün dərin kölgə tonunun açıqlanması bəzilərini bir qədər yastılaşdırır. Buna görə namizəd olduğu kimi qəbul edilməməlidir. Xarici konturun seçilmiş hissələrini yumşaltmaq, dərin kölgəni qorumaq daha məqsədəuyğundur. Dəqiq əməliyyatlar, qat ID-ləri və hash-lər `candidate-mappings.json` faylındadır. Tam diaqnostik göstəricilər `style-metrics.json` faylındadır.

**Limit:** bu statistik göstəricilər material oxunaqlılığı, kamera bucağı, işığın məkan istiqaməti və peşəkar rəsm keyfiyyətini avtomatik təsdiqləmir. Bunlar oyun səhnəsinin 1× və yaxınlaşdırılmış görüntüsündə ayrıca yoxlanmalıdır.
