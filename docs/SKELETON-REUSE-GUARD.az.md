# Skelet şablonunun dürüst tətbiqi

Mövcud skeleton.reuse ilə real native humanoid donor-a uyğun adı və ya əl layer map-i olmayan artwork qoşulduqda 16 bone, 0 binding, 8 walk kadr və yalnız 1 distinct native render uğur kimi qaytarılırdı. Bu iş axınında heç bir real animasiya yaranmamışdı.

İndi motion reuse üçün neutral rest-də ən azı 1 görünən, canvas daxilində, qeyri-boş, mask və opacity nəzərə alınan artwork binding tələb olunur. Əlaqələndirilməmiş, blank, hidden, zero-opacity, mask-out və off-canvas layer yanlış uğura səbəb olmur; xəta atomikdir. Ən azı bir binding bütün animasiyanın semantik/bədii cəhətdən düzgün olduğunu sübut etmir.

İstifadəçi mövcud artwork-u hazırlamaq istəyirsə explicit rigOnly=true seçə bilər. Statik, unrigged və frame override/attachment olmayan artwork tələb olunur; bir neutral frame, donor skelet, mapped bindings, sıfır copied motion frame/clip/pose library verir. Sonra əl ilə qatları bağlayıb öz rig-sini yarada bilər. Legacy düzgün matching və explicit layerMap motion reuse işləyir. Mənbə və donor pixels eyni qalır, donor cels köçürülmür.

Actual native negative və positive: 2 valid layer bindings olan source ilə 8 distinct walk frame; no-bound art əvvəlki yanlış uğur əvəzinə refusal. Rig-only manually bind/pose works. Browser EN1440/AZ390 actual zero-bound refusal→explicit rig-only, 1 neutral frame, source PNG byte exact. Root 17/17 focused skeleton/custom/motion-event/registry tests, 0 fail/skip. Actual browser proof docs/audit-evidence altında.

Avtomatik role detection, arbitrary independent rig transfer, bütün kliplərin visual contact gate və quadruped anatomy hələ açıqdır. Yeni tool ID yoxdur; optional rigOnly schema audited. Main/push/release yoxdur.
