# Fərqli ölçülü aktivlər üçün birgə palitra baxışı

Bu, mövcud Adaptive Shared Palette alətinin **yalnız oxuna bilən** genişləndirilməsidir. Yeni MCP aləti və avtomatik rəngləmə yoxdur. Məqsəd: fərdi rəng sayını azaltmağın ümumi üslub palitrasını məhdudlaşdırmadığı vəziyyətdə bir neçə aktivin vahid namizəd palitrasını müqayisə etmək.

## İş axını və məhdudiyyətlər

- Layihənin Asset Library bölməsində statik sprite açın. Reference Studio → Prepare → Adaptive shared palette → Review with other sprites.
- Aktiv sprite və maksimum 7 əlavə uyğun statik raster sprite seçin. Eyni layihə, fərqli ID-lər; hər ölçü maksimum 256 piksel, cəmi 4 MP, lay renderi üçün əlavə yaddaş limiti.
- Rəng sayı, qorunan regionlar, görünən mənbə rənglərindən seçilmiş pinlər və kilidli layihə palitrası birgə nəzərə alınır.
- Hər piksel alpha ilə çəkilən vahid histoqrama qatılır. Böyük görünən sahəsi olan aktiv daha çox təsir edir; hər aktivə bərabər çəki verilmir.
- Aktiv sprite üçün iki native şəkil, digər sprite-lar üçün ölçülər, rəng sayı, dəyişən piksellər, orta/P95/maksimum OKLab × 100 fərqi verilir. Digər sprite-ları aktiv edib eyni dəsti yenidən seçərək ayrıca görüntünü yoxlamaq mümkündür.
- Laylı sprite görünən kompozit kimi qiymətləndirilir; layların birləşmiş görüntüsü hesablanır, lakin orijinal laylar düzləşdirilmir və layihəyə yazılmır. **Birgə baxışda Save yoxdur**. Kompozitlər yalnız preview-dur. Seçim və rəng parametrləri dəyişəndə köhnə nəticə etibarsızlaşır.
- Animasiya, rig/vector/attachment, bağlı atlas və digər struktur aktivlər birgə statik baxışa daxil edilmir. İstifadəçilərin əvvəlki tək-aktiv və animasiya palitra axını olduğu kimi qalır. Birgə preview fingerprint-i tək aktivin Save əməliyyatına icazə vermir.
- Ortada eyni rəng sayı üslub uyğunluğu və ya bədii keyfiyyətin zəmanəti deyil; avtomatik yenidən rəngləmə, material təsnifatı və qeyri-dağıdıcı çoxaktivli yazma bu mərhələyə daxil deyil.

## Real pilot (mövcud native SpriteForge aktivləri)

| Aktiv | Ölçü (px) | Lay | Orta rəng fərqi | P95 |
| --- | --- | ---: | ---: | ---: |
| River willow | 80×82 | 10 | 0.7361 | 2.5124 |
| River poplar | 64×90 | 4 | 0.8239 | 2.5124 |
| Storm snag | 76×78 | 5 | 2.2060 | 2.9857 |
| Wind-shaped poplar | 72×86 | 7 | 0.7427 | 2.3681 |
| Ridge lodge | 112×104 | 6 | 0.9828 | 4.6526 |

Mövcud portable layihələrdəki 5 aktivin 32 layı və orijinal RGBA renderləri yoxlanılıb. İlkin birləşmiş palitra 43 rəng; hər aktiv ayrıca maksimum 16 rənglə işləyəndə birləşmiş 33 rəng; vahid 16 rəng namizədi ilə cəmi 16. 36 088 canvas pikselindən 13 974 görünən piksel, 5 468 rəngi dəyişən piksel. Ümumi orta 0.977, P95 4.3523, maksimum 12.0275. Hər aktivin native ölçüsü və alpha müstəvisi, orijinal layihə və laylar tam eyni qalıb.

![Native müqayisə: üst sırada orijinal, aşağı sırada ümumi palitra preview](../sample/pro-shared-palette-review/native-comparison.png)

Quru ağacın 846 görünən pikselinin hamısı rəng dəyişir; orta fərq digər dörd aktivdən daha yüksəkdir. Evin 8 133 görünən pikseli nəticəyə güclü təsir göstərir. Native müqayisədə formalar və əsas kontrastlar qalır, amma ağac qabığı və evin kölgə rəngləri bəzi ton fərqlərini itirir. Bu rəng razılaşdırma təcrübəsidir, premium bədii nəticə deyil. Mövcud iki üslubun bir oyunda birlikdə işləyəcəyini iddia etmirik.

Mövcud `pixel_refinement.palette_preview` çağırışına istəyə bağlı `companionAssetIds` (1–7 başqa aktiv) verilir. Nəticədə `groupReview` metrikləri və yalnız seçilmiş aktivin əvvəl/sonra PNG-ləri mövcuddur. SDK/CLI və compact lean MCP eyni hesablamadan istifadə edir. Heç bir save əməliyyatı çağırılmır.

Sübut: [native nəticələr və metriklər](../sample/pro-shared-palette-review/), tam Git checkout-da mövcuddur. Chromium-da təmiz layihə importu ilə EN 1440px və AZ 390px brauzer viewport-u yoxlanıldı; 390px touch-capable emulyasiyadır, real telefon istifadəçisi sınağı deyil. Hər iki baxışda 5 laylı aktiv, iki pin (biri yalnız evdə olan rəng), Save-in olmaması və dəyişiklikdən sonra köhnə nəticənin etibarsızlaşması təsdiqləndi.
