# G — mürəkkəb yeni istinadların görünən hissələrini redaktə etmək

İki yeni orijinal AI istinadını əvvəlcə F Misli Meşə profilinə hazırladıq: əyirici 56×56 (1158 opaque piksel, 23 rəng), istixana 80×72 (3086 opaque piksel, 40 rəng). Hər ikisində exact/approx grid abstain; 2/2 native prepared raster portable reopen exact.

## Görünən hissələrin ayrılması
Məqsəd avtomatik material tanımasını uydurmamaqdır. Mövcud `reference_component.multi_preview/apply` alətinə baxılmış məkan və rəng maskaları verildi.
- Əyirici: 488 seçilmiş piksel (460 taxta, 15 dəmir, 13 sap işığı), 670 unassigned.
- İstixana: 879 seçilmiş piksel (617 görünən şüşə rəngi, 195 ön qapı taxtası, 67 görünən terakota), 2207 unassigned. Şüşə arxasındakı ting və materialın qeyri-müəyyən hissələri saxlanıldı; gizli həndəsə və real alpha şüşə yaratmaq iddiası yoxdur.
- 2/2 ayrılmış kompozit əvvəlki native mənbə ilə exact. Hər biri ayrı editable laylardır, residual qəsdən toxunulmamışdır.

## Material detallarının qorunması
Eyni maskalarda existing four-tone vs existing explicit detail-ramp müqayisəsi. Bütün rənglər əvvəlcədən seçilmiş profil daxilində, heç bir alpha dəyişikliyi. İlk/orta/son müqayisə board-ları ilkin, 4 ton və daha dolğun rampdır.
- Əyirici: kontrast çöküşü 163→19, tərs işıqlanma sərhədi 9→0, 442→257 dəyişmiş RGB piksel. Detail variantda güclü texniki irəliləyiş var; bədii görüntü hələ səs-küylüdür.
- İstixana: kontrast çöküşü 264→46, reversal 8→2, 535→104 dəyişiklik. Qalan reversal və qarışıq şüşə/karkas səbəbindən avtomatik qəbul edilmir. Detail preview ayrı editable namizəddir (API copy approval vizual premium təsdiqi deyil).
- Rəng/kontrastın qorunması siluetin və ya fiziki materialın avtomatik tanınmasını sübut etmir.

## Forma və nazik detal
Əyiricinin sapı nearest resize zamanı qırılırdı. Yüksək ölçülü orijinalda 3 konkret itirilmiş cell müşahidə olundu; həmin hüceyrələrdə opaque coverage 44%, 50%, 32%, bright coverage 39%,38%,23%. Mövcud native fırça ilə ayrı editable layda yalnız bu 3 nöqtə bərpa edildi. Yalnız baxılmış sap koridorunda 8-connectivity false→true. Orijinal çarx dəlikləri və digər bütün piksellər dəyişmədi. Bu manual görüb-təsdiqləmədir, universal kontur inference deyil. Namizəd mənbənin üzərinə yazılmır.

7 aktiv, 23 isolated lay portable export/import zamanı RGBA exact. Mənbə rastr, seçimdən kənar piksellər və standalone material partları qorunub.

Təkrar: `node scripts/pro-reference-intelligence-g/prepare-holdouts.mjs`; `node scripts/pro-reference-intelligence-g/visible-parts-review.mjs`. Orijinal G source PNG-lər source qovluğundadır. Premium və universal avtomatik konversiya iddia edilmir.
