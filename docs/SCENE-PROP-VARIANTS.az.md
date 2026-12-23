# Səhnədə əl ilə yaradılmış variantlar

`scene.prop_variants.preview` mövcud prop-ları istifadəçinin açıq şəkildə seçdiyi ailə üzvləri ilə dəyişmək üçün oxuma rejimli plan hazırlayır. Heç bir yeni obyekt yaratmır və ağacı başqa ağaca oxşadığı üçün avtomatik ailəyə daxil etmir.

- Hər ailədə 2–8 ayrı static asset, hər plan üçün 1–8 ailə. Eyni asset iki ailədə ola bilməz.
- Hər üzv üçün kətan koordinatında native `anchor` və seçilmiş collider: `collision`, `collisionFootprints` və ya collider yoxdur. Mövcud prop yerləşməsinin faktiki anchor və collider məlumatı bu elanla dəqiq eyni olmalıdır.
- `seed` deterministik seçim verir. `maxNeighborDistance` (1–1024 px, standart 96) daxilində yalnız eyni ailə üzvlərinin bərabər asset ID-li cütləri təkrar sayılır.
- Mövcud x/y, qeyri-ailə prop-ları, xəritə, oyunçu və bloklanmış xanalar dəyişmir. İstifadəçinin təyin etdiyi yeni üzvün anchor və collider-i tətbiq edilir. Xəritə həddini və oyunçu başlanğıcını pozan collider həmin yerləşmə üçün namizəd sayılmır; `ineligiblePlacements` rədd edilmiş namizəd–yerləşmə cütlərinin sayıdır.
- Sıx qruplarda və ya məhdud variantlarda bütün təkrarları aradan qaldırmaq mümkün olmaya bilər. Alqoritm yaxın təkrar sayını əvvəlki vəziyyətdən artırmır, amma qlobal optimum zəmanəti vermir.
- Çıxış: normal scene qaralaması, PNG önizləmə, əvvəl/sonra eyni yaxın cütlər, dəyişən indekslər və ailə istifadəsi. İstifadəçi baxıb təsdiqlədikdən sonra `scene.stage.save` üçün həmin `scene` və önizləmənin versiyası `expectedVersion` kimi verilir. Bir saxlanma, bir Undo. Mənbə asset-ləri dəyişmir.

Bu alət bədii keyfiyyəti və ya görünüş oxşarlığını ölçmür; təkrarı yalnız elan olunmuş ailə və asset ID-ləri ilə hesablayır. Eyni siluetli, fərqli rəngli iki variantı fərqli sayır. Həqiqətən fərqli siluetlər əvvəlcədən rəssam tərəfindən yaradılmalıdır.
