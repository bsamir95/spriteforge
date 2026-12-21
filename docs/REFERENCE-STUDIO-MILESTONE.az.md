# Referans studiyası: inteqrasiya edilmiş keyfiyyət mərhələsi

Bu artefaktlar yerli budaqdan hazırlanıb, GitHub və itch.io-da yayımlanmayıb.

## Nəticə

- **Yeni real tikili:** [Pixor Small House](https://pixor.art/library/village/house-small/) CC0 referansının 128×128 bucaqlı görünüşü. Soldan sağa: orijinal, yalnız palitra, yerli alətlərlə redaktə. Beş müstəqil material qatı, bağlı 32px xəritə və üç versiya üçün eyni qısa təmas kölgəsi. Orijinalın şəffaflıq maskası qorunub. Pəncərə ilə çərçivə 1× ölçüdə hələ daha aydın ayrılmalıdır.
- **Görüntü seçimi:** Brauzerdə nömrəli PNG, model cavabı üçün oxu rejimli yoxlama və dəyişiklik etməyən material maskası. Pis və ya köhnə cavab rədd olunur. Modelə heç bir avtomatik sorğu göndərilmir. Yeni evdə 16 maskadan 10-na müstəqil görüntü müştərisi təklif verdi; 6-sı naməlum qaldı. Bu, 10 düzgün material zəmanəti deyil.
- **Daşına bilən üslub:** JSON profilinə baxış, təsdiqdən sonra tətbiq, bir Undo. Əvvəlki rəsmlər dəyişmir. Əhatə və limitlər PORTABLE-STYLE-PROFILE.az.md-dədir.
- **Giriş:** PNG ilə yanaşı lokal JPEG, EXIF istiqamətinin tətbiqi və vahid fonu kənardan silmə. WebP bu əsas axında dəstəklənmir. Düz fon olmayan fotonu avtomatik ayırmaq sınaqdan keçməyib.
- **Yerli generator:** Fənər, butulka, sandıq və qaya materialı istehsalçı həndəsəsindən elan edir. Qarışıq və sonradan dəyişmiş laylar bu avtomatik etiketi almır.
- **İki düzəliş:** Üst təbəqə altında görünməyən piksel regiona daxil edilmir; dar rastrda nömrə xanası kəsilmir.

## Yoxlamalar

- Tam Node test dəsti: **218 keçdi, 0 uğursuz, 1 əvvəlcədən mövcud buraxılmış test**.
- Chromium: JPEG hazırlığı, üslub profilinin önizlənməsi, tətbiqi və Undo; görüntü etiketlərinin yoxlanması; yeni evin redaktə olunan qatları.
- Kompakt MCP: JPEG və yeni evin PNG-ləri brauzerlə eyni; brauzer profil çıxışı və tətbiqi ilə uyğun. Görüntü paketinin və cavab yoxlamasının CLI/SDK/REST/MCP cavabları eynidir.
- Godot 4.8: ev səhnəsi, 56 redaktə olunan xəritə xanası, bağlı ev və kölgə, eyni ayaq nöqtəsi qaydası. Fiziki ev kolliziyası və Unity yoxlanmayıb.

## Sonrakı qəbul meyarı

Kənar referansda modelin sözünü deyil, **neçə piksel düzəlişinin qaldığını** ölçmək. Xüsusilə şüşə və çərçivə bir maskaya düşəndə aydın seçim sərhədi lazımdır. Bu mərhələ səkkiz kateqoriya və avtomatik rekonstruksiyanın hamısı üçün yekun deyil.
