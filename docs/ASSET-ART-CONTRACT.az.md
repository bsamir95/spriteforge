# Altı yerli prop üçün ortaq vizual müqavilə

Bu sənəd yalnız seçilmiş altı obyektin keyfiyyət və uyğunluq meyarıdır. Hazır rəssam materiallarını kopyalamırıq. Bütün piksel məlumatı SpriteForge-un öz rastr əməliyyatları və redaktə edilən qatları ilə yaradılmalıdır.

## Üslub / ölçü

- Dünya toru **32×32 məntiqi piksel**. Hər görünən piksel eyni dünya vahididir; müxtəlif obyektləri ölçüyə uyğunlaşdırmaq üçün yumşaldıcı resize istifadə edilmir.
- Eyni 3/4 yuxarıdan kamera: ön fasad və üst səth aydın; sağ yan səth varsa, ön səthdən tünd. Üst-sol işıq, alt-sağ kontakt kölgəsi. Qatlı kölgə ayrıca söndürülə bilsin.
- Şəffaf kətan, tam opaq piksel sənəti və kəskin maska. Yalnız ayrıca kölgə qatının opacity-si dəyişə bilər; anti-alias və yumşaq kontur yoxdur. Rəsmin şəffaf fonu əsl şəffaflıqdır.
- İsti 1px seçici kontur; iki piksel yalnız iri obyektin dərin təmasında, zərurət olduqda. Daxili sərhəd materialdan daha tünd tonla, hər hissəni qapalı qara xəttə salmadan.
- Tonlar kiçik əlaqəli qruplar şəklində, həcm və material boyunca; təkrarlanan təsadüfi ağ/qara nöqtələr yox. Detal əvvəlcə 1× ölçüdə oxunmalıdır, 2× yalnız ölçmə və düzəliş üçündür.
- Pivot yerə toxunan hissənin alt-mərkəzində olmalıdır; ağacın yarpaq tacı və evin damı yer tutumu/collision deyil. Kölgə pivotu dəyişmir. Kətan kənarlarında (modul fəslidən ayrı) ən azı 2px boşluq tövsiyə olunur.
- Ayrı redaktə edilə bilən qatlar: əsas forma və material hissələri (məsələn dam/divar, ağac gövdəsi/tacı), ayrı kontakt kölgəsi. Mənbə, PNG və metadata çıxışı eyni pikselləri verməli, dəyişiklik bir obyektlə məhdud olmalıdır.

## 28 rəngdən ibarət ortaq palitra

| Rol | Rənglər |
|---|---|
| Kontur və dərin kölgə | #342A32 #503C42 |
| Taxta | #694936 #896047 #B47B52 #D9A36A #EAC58A |
| Daş | #51505B #6B6870 #8A8580 #ADA49A #D1C5B0 |
| Bitki | #28483D #3E6548 #58804D #79A15A #A9BC72 |
| Dam | #633E49 #94534D #BD7459 #DE9B70 |
| Şüşə/su | #31535A #47777C #70A2A0 #A4C7B8 |
| Metal/isti detal | #B18B52 #E0B969 #F1D79A |

Palitra yeni rənglərlə genişlənməməlidir; hər obyekt bütün rəngləri işlətməli deyil. Kölgə qatının ayrıca opacity-sindən çıxan son kompozit rəngləri ayrıca izah edilməlidir.

## Obyekt müqaviləsi (ölçülər başlanğıc hədəfləridir)

| Obyekt | Kətan hədəfi | Yerə oturan sahə | Oxunaqlı forma və detal |
|---|---|---|---|
| Kənd evi | 96×96 | ~64×48 | 10–14px enində, 22–26px hündür qapı; damın maili iki səthi, eyni istiqamətli plank və kirəmit qrupları; pəncərədə şüşə və çərçivə |
| Quyu | 48×56 | ~32×28 | açıq ellips, tünd daxili boşluq, bir neçə iri daş, dayaq/kənar; vedrə ayrı detal |
| Ağac | 64×80 | ~10×12 gövdə | qeyri-bərabər 3–5 əsas tac kütləsi, aşağıda tünd yarpaq qrupları, aydın gövdə və yerə təmas |
| Qaya | 40×30 | ~30×20 | iri qeyri-bərabər maili səthlər, aşağı kənar kölgəsi, məhdud çatlar; kərpic hörgüsü yox |
| Araba | 64×48 | ~48×28 | ox/təkər aydın, üst iç hissə görünür, ön/yan planda taxta forması; qara boş dairə yox |
| Hasar | 32px enli modul, ~20–24px hündür | 32×5 | rels/post təması, qoşulan segmentlərin sərhəd uyumu; yan və son post ayrıca variant ola bilər |

Hər obyekt kölgəsiz və kölgəli, hamısı eyni xəritədə native miqyasda göstərilsin. Bir xarici istinad pikseli idxal edilməməlidir.

## Qəbul və vizual QA

1. PNG-də kəsilmiş piksel və istənməyən yarı şəffaf siluet yoxdur, palitra uyğundur; native 1× və nearest 2× yoxlama.
2. Hər obyektin materialı və silueti fonu dəyişmədən oxunur. Dam, daş, yarpaq və taxta səthləri eyni rəngli düzbucaqlı forma kimi görünürsə rədd edilir.
3. Eyni xəritədə ölçü, işıq, dərinlik və kontur uyğundur; hasar qoşulanda aydın boşluq/seam yoxdur; ağacın tacı ayaq/collision maskası kimi qəbul edilmir.
4. Redaktə olunan qatlar, pivot, PNG/metadata ixracı, təkrar açılış piksel və məkan baxımından doğrulanır. Texniki keçid bədii qəbul deyil.
5. Native subjektiv qiymətləndirmə: siluet/ölçü 30%, həcm-işıq/material 30%, rəng və piksel qrupları 25%, paketlə uyğunluq 15%. Hər obyekt ayrıca; zəif obyekt orta balla gizlədilmir. Qiymət 0,3 addımla, konkret vizual səbəblə verilir.

## Rəssamların ilkin istinadları

- [Kenmi – Cute Fantasy RPG](https://kenmi-art.itch.io/cute-fantasy-rpg): müxtəlif kateqoriyaların ortaq kamera, oyun miqyası və modul çeviklik prinsipi.
- [Seliel the Shaper – Gentle Forest](https://seliel-the-shaper.itch.io/gentle-forest): təbiətdə əlaqəli formalar və materialın təkrarda vizual uyğunluğu.
- [SLYNYRD – Top Down Objects](https://www.slynyrd.com/blog/2019/9/18/pixelblog-21-top-down-objects): obyektlərin dünya toruna uyğun ölçülməsi; [Top Down Trees](https://www.slynyrd.com/blog/2023/5/22/pixelblog-44-top-down-trees): tacın kütlələrə bölünməsi, təmas kölgəsi və təkrarlanan səs-küyün azaldılması.

Bunlar yaradıcı qaydalardır; nə onların piksel məlumatı, nə də dəqiq obyekt forması kopyalanır. 32px miqyas və palitra SpriteForge-a aid orijinal qərardır.
