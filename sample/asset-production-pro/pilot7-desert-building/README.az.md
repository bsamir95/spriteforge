# Saffron Gate karvansaray binası — native prop

- Orijinal 112×104 1px art; 32×32 dünya xanası, üst-sol işıq, üç-çeyrək perspektiv. Heç bir hazır xarici piksel və ya generativ şəkil işlədilməyib.
- 227 SpriteForge SDK drawing stroke, 6 redaktə edilə bilən qat: kontakt kölgəsi, daş özül/kerpiç divar, terras/parapet, pilləkən evi/havalandırma çıxışı, tağlı giriş/pəncərə, parça örtüyü/oturacaq.
- Pilotun ortaq kilidli 26-rəng palitrası. 8163 görünən piksel; ayrıca .42 opacity olan kölgədən 648 yarı-şəffaf piksel, kölgə söndürüldükdə bütün alpha 0/255. Şəkil sərhədləri x6–108, y2–97. 3× şəkil yalnız nearest-neighbor yoxlama üçündür.
- Native pivot/anchor [51,90]. Yaşayış həcminin canvas collider-i x15, y72, w74, h18. Scene Editor-un maksimum 64px bir collider limitinə uyğun məhz həmin düzbucaqlını əhatə edən iki qonşu native footprint: `{dx:-18,dy:-9,width:36,height:18}` və `{dx:19,dy:-9,width:38,height:18}`. Bir-birilərini örtmür; prop mövqeyinə nisbətən yerə oturan hissəni bağlayır. Dam və kölgə fiziki maneə deyil.
- İki müstəqil SDK icrasında PNG byte-exact; editable archive preview və full project reimport PNG byte-exact. Native qatlar qorunur. Əsas şablon digər obyektin avtomatik yaradılması deyil; bu bir dəfə native alətlərlə hazırlanmış konkret əl ilə dizayn edilmiş reseptdir.

Təkrar icra: `node scripts/check-pilot7-adobe-lodge.js /tmp/lodge`. Mənbə: `scripts/fixtures/pilot7-adobe-lodge-art.js`. Engine/scene yoxlamaları inteqrasiya zamanı aparılmalıdır.
