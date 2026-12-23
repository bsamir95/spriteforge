# SpriteForge — beşinci pilot: ağıllı prop fırçası

**Məqsəd:** əvvəl hazırlanmış orijinal forma ailələrini bir-bir əl ilə yerləşdirmədən, yaradıcı tərəfindən göstərilən ərazi və sıxlıqla işlətmək. Yeni şəkil generatoru və ya yeni terrain alqoritmi deyil.

## Native fırça
`scene.prop_brush.preview` : 1–8 native prop variantı, onların explicit anchor və collision məlumatı, 1–128 piksel nöqtəli fırça izi, radius, minimum anchor məsafəsi, yerləşdirmə sayı, seed və yaxın eyni forma məsafəsi. Yazmayan önizləmə qaytarılır. Mövcud 32 prop limiti saxlanılır; sığmayan obyektlərin sayı və rədd edilmə səbəbləri göstərilir. Eyni seed + eyni mövcud səhnə və prop ailəsi eyni nəticə verir.

- Əvvəl qoyulmuş əl ilə yerləşdirmələr dəyişmir.
- Hər yeni obyektin real native görünən sərhədləri, anchor, toqquşma sahəsi, dünya sərhədi və mövcud collider-lər yoxlanılır.
- İstifadəçinin seçdiyi binary terrain sinfi və ya explicit hüceyrələr məhdudiyyət kimi işləyir. Su/ot/yol rəngindən təxmin edilmir; map məlumatı əsasdır. Qadağan edilmiş terrain və spawn üzərinə yeni gameplay footprint qoyulmur.
- Tam xəritədə keçilə bilmə və ya canopy görüntülərinin heç vaxt üst-üstə düşməməsi zəmanəti yoxdur. Tacın arxasında keçmək oyun üçün istənilən ola bilər, artwork-in üst-üstə düşməsi isə vizual QA tələb edir.
- Qayda ilə yerləşdirmə üçün minimum məsafəli nümunə götürmə prinsipi istifadə olunub; müstəqil yeni bounded sampling (maksimum 8192 nöqtə) həllidir, tam optimal Poisson packing iddiası yoxdur. İstinad: [Robert Bridson, minimum-distance sampling](https://www.cs.ubc.ca/~rbridson/docs/bridson-siggraph07-poissondisk.pdf) və [Blender Distribute Points](https://docs.blender.org/manual/en/5.0/modeling/geometry_nodes/point/distribute_points_on_faces.html).
- SDK/CLI/REST/compact MCP eyni plan və PNG verir. Scene Editor-da fırça izini mouse drag və touch ilə çək, əvvəlcədən bax, versiya ilə qorunan saxlanma; bir Undo. Hələlik UI variantları həmin səhnədə əvvəlcədən yerləşdirilmiş explicit nümunələrdən seçir (metadata-nı uydurmur).

## Real iki pilot
### Meşə
576×448, üç fırça izi. 8 şimal ağacı + 6 cənub ağacı + 6 ardıc = 20/20 yeni prop, bir əvvəlki broadleaf qalır. Üç ağac forması 5/4/5 dəfə. İlk 24 obyektli sınaq sıx və xətti idi; radius/məsafə/say yenidən seçildi. Müstəqil QA ikinci 20 obyektli variantı seçdi. Yolun 40 bağlı hüceyrəsinə collision girmir, spawn açıq, eyni seed təkrarı dəqiqdir. Meşə artıq daha müxtəlif görünür, lakin sıx təbii meşə deyil; bəzi taclar bir-birinə yaxın və bir neçə ardıc qismən örtülür. V1 ilə V2 fərqli sayda obyekt olduğu üçün yalnız bu fərqə əsaslanaraq anti-repetition artımı ölçülmür.

### Qaya sahəsi
576×416, 10/10 yeni qaya, 5 əvvəlki prop saxlanıldı, üç native şist forması istifadə olundu. 107 namizəd nöqtə yoxlanıldı. Bütün yeni collider hüceyrələri seçilən quru fon sinfindədir; bir qadağan hüceyrə və başlanğıc qorunur. Mövcud prop-larla minimum 44px anchor məsafəsi və collider-lərin toxunmaması müstəqil yoxlandı. 10 eyni növün qəsdən nizamlı sıralanması ilə 10 fırça çıxışının müqayisəsi fərqli forma və yerləşdirmədə görünən yaxşılaşmanı göstərir. Bu, usta rəssamın əl işi ilə ədalətli keyfiyyət yarışı deyil; hələ təbii geoloji damar yaratmır.

Hər iki səhnədə orijinal native palitra, ölçü, forma və oyun toru saxlanılıb. Əvvəl/sonra editable layihə bərpası və seed təkrar sınaqları piksel səviyyəsində dəqiqdir. Mövcud tile yollarının kvadrat görünüşü bu mərhələdə dəyişdirilməyib.

## Yoxlamalar
- **Godot 4.8:** meşə 252 native tile, 21 prop; qaya sahəsi 234 tile, 15 prop və 1 blok hüceyrə. Faktiki hərəkət, toqquşma və Y-sort, ağac tacı arxasında keçid.
- **Phaser:** real Chromium 21/15 prop, müvafiq 84/60 faktiki framebuffer pikseli SDK ilə eyni; klaviatura hərəkəti.
- Desktop 1440 və AZ390 mobil: real fırça izi, radius, icazə verilən terrain, dəqiq preview, versiya qoruması, save/reopen, bir Undo.
- Müstəqil stress: 32×32 map, 128 stroke nöqtəsi, 8 üzv; 32 yerləşdirmə, tam bloklanmış halda 0; 8192 namizəd limitinə çatanda yanlış yerləşdirmə yoxdur. Konkret cloud ölçmələri 354–460ms-dir, universal sürət zəmanəti deyil.
- İki həqiqi layihənin təkrar brush planları və final PNG-ləri tam avtomatik reqressiyada yoxlanılır.

## Təkrar icra
```sh
node scripts/fixtures/asset-production/forest-grove-brush.js output/pilot5-forest
node scripts/fixtures/asset-production/check-native-prop-brush.js scripts/fixtures/asset-production/pilot5-quarry.json output/pilot5-quarry
```
Redaktə olunan səhnələr və yoxlama planları `sample/asset-production-pro/pilot5-forest/` və `sample/asset-production-pro/pilot5-quarry/` daxilindədir. Müstəqil QA: `tests/fixtures/native-prop-brush-qa/README.az.md`.

Növbəti istifadəçi rahatlığı addımı: ailə preset-lərini əvvəlki nümunə yerləşdirməsindən asılı olmayan, açıq redaktə edilən və təkrar istifadə olunan kitabxana formasında saxlamaq; sonra prop ağıllı yerləşdirmə qaydalarını actual terrain mərhələsinə inteqrasiya etmək. Daha mövcud funksiyalar yoxlanılmadan yeni art generatoru əlavə etmək məqsədəuyğun deyil.
